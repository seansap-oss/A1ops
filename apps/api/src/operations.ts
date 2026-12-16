import { Query, testing } from "./db.js";
import { check } from "./http.js";
import { Action, next } from "./services/workflow.js";
import { calculateGst } from "./services/gstService.js";
export async function mutate(q: Query, t: string, user: string, a: Action) {
  const one = async (sql: string, ...args: unknown[]) => {
    const [row] = await q(sql, [t, ...args]);
    check(row, "Record unavailable, insufficient stock or invalid state", 409);
    return row;
  };
  const tenant = await one("select * from tenants where id=$1 for update");
  const event = (kind: string, data: unknown) =>
    one(
      "insert into operations(tenant_id,kind,data) values($1,$2,$3) returning id",
      kind,
      JSON.stringify(data),
    );
  if ("branch" in a)
    await one("select id from branches where tenant_id=$1 and id=$2", a.branch);
  if (
    !testing &&
    tenant.enabled_features.gps_lock_fleet &&
    ["advance", "receive"].includes(a.kind)
  ) {
    await one(
      "select id from gps_telemetry_logs where tenant_id=$1 and user_id=$2 and recorded_at>now()-interval '2 minutes'",
      user,
    );
  }
  switch (a.kind) {
    case "branch":
      return one(
        "insert into branches(tenant_id,branch_name,branch_number) select $1,$2,coalesce(max(branch_number),0)+1 from branches where tenant_id=$1 having count(*)<$3 returning id",
        a.name,
        tenant.max_branches,
      );
    case "custom":
      return one(
        "update tenants set custom_build_requested=true where id=$1 returning id",
      );
    case "part": {
      const p = await one(
        "insert into parts_catalog(tenant_id,sku_code,category,part_name,unit_price_inr,gst_rate_pct,qr_payload) values($1,$2,$3,$4,$5,$6,$2) returning id",
        a.sku,
        a.category,
        a.name,
        a.price,
        a.rate,
      );
      return one(
        "insert into branch_inventory(tenant_id,branch_id,part_id,bin_location,qty_on_hand) values($1,$2,$3,$4,$5) returning id",
        a.branch,
        p.id,
        a.bin,
        a.qty,
      );
    }
    case "audit": {
      const p = await one(
        "select qty_on_hand from branch_inventory where tenant_id=$1 and branch_id=$2 and part_id=$3",
        a.branch,
        a.part,
      );
      return event("audit", { ...a, difference: a.count - p.qty_on_hand });
    }
    case "transfer":
    case "reserve": {
      if (a.kind === "transfer") {
        check(a.to !== a.branch, "Choose another branch", 400);
        await one("select id from branches where tenant_id=$1 and id=$2", a.to);
      }
      await one(
        "update branch_inventory set qty_reserved=qty_reserved+$4 where tenant_id=$1 and branch_id=$2 and part_id=$3 and qty_on_hand-qty_reserved>=$4 returning id",
        a.branch,
        a.part,
        a.qty,
      );
      if (a.kind === "transfer")
        return event("transfer", { ...a, status: "In transit" });
      const job = await one(
        "insert into workshop_jobs(tenant_id,branch_id,part_id,quantity,job_code,customer_name) values($1,$2,$3,$4,$5,$6) returning id,status",
        a.branch,
        a.part,
        a.qty,
        crypto.randomUUID().slice(0, 8),
        a.customer,
      );
      return one(
        "update workshop_jobs set status=$3 where tenant_id=$1 and id=$2 returning id,status",
        job.id,
        next(job.status, "intake"),
      );
    }
    case "receive": {
      const { data: d } = await one(
        `update operations set data=data||'{"status":"Received"}' where tenant_id=$1 and id=$2 and kind='transfer' and data->>'status'='In transit' returning data`,
        a.id,
      );
      await one(
        "update branch_inventory set qty_reserved=qty_reserved-$4,qty_on_hand=qty_on_hand-$4 where tenant_id=$1 and branch_id=$2 and part_id=$3 returning id",
        d.branch,
        d.part,
        d.qty,
      );
      return one(
        "insert into branch_inventory(tenant_id,branch_id,part_id,qty_on_hand) values($1,$2,$3,$4) on conflict(branch_id,part_id) do update set qty_on_hand=branch_inventory.qty_on_hand+$4 returning id",
        d.to,
        d.part,
        d.qty,
      );
    }
    case "complete":
    case "pay": {
      const j = await one(
        "select j.*,p.unit_price_inr,p.gst_rate_pct from workshop_jobs j join parts_catalog p on p.id=j.part_id and p.tenant_id=j.tenant_id where j.tenant_id=$1 and j.id=$2 for update",
        a.id,
      );
      const status = next(
        j.status,
        a.kind === "complete" ? "in_progress" : "completed_pending_pos",
      );
      await q(
        "update workshop_jobs set status=$3 where tenant_id=$1 and id=$2",
        [t, a.id, status],
      );
      if (a.kind === "complete")
        return one(
          "insert into pos_invoices(tenant_id,branch_id,workshop_job_id,idempotency_key,status) values($1,$2,$3,$4,'draft') returning id",
          j.branch_id,
          j.id,
          j.id,
        );
      const gst = calculateGst(
        j.unit_price_inr * j.quantity,
        Number(j.gst_rate_pct),
        a.interstate,
        false,
      );
      await one(
        "update branch_inventory set qty_reserved=qty_reserved-$4,qty_on_hand=qty_on_hand-$4 where tenant_id=$1 and branch_id=$2 and part_id=$3 returning id",
        j.branch_id,
        j.part_id,
        j.quantity,
      );
      await q(
        "delete from gst_monthly_filings where tenant_id=$1 and is_nil_filing and filing_month=to_char(now() at time zone 'Asia/Kolkata','YYYY-MM')",
        [t],
      );
      const invoice = await one(
        "select status from pos_invoices where tenant_id=$1 and workshop_job_id=$2",
        j.id,
      );
      return one(
        "update pos_invoices set taxable_amount_inr=$3,cgst_inr=$4,sgst_inr=$5,igst_inr=$6,total_payable_inr=$7,payment_method=$8,approved_by=$9,status=$10,created_at=now() where tenant_id=$1 and workshop_job_id=$2 returning *",
        j.id,
        gst.taxableAmountInr,
        gst.cgstInr,
        gst.sgstInr,
        gst.igstInr,
        gst.totalPayableInr,
        a.method,
        user,
        next(invoice.status, "draft"),
      );
    }
    case "task":
      return event("task", { ...a, status: "Pending" });
    case "advance": {
      const { data } = await one(
        "select data from operations where tenant_id=$1 and id=$2 and kind='task'",
        a.id,
      );
      check(data.status !== "Completed", "Already completed", 409);
      if (data.status === "In transit")
        await one(
          "select id from media_objects where tenant_id=$1 and id=$2 and mime like 'image/%'",
          a.proof || null,
        );
      return one(
        "update operations set data=$3 where tenant_id=$1 and id=$2 returning id",
        a.id,
        JSON.stringify({
          ...data,
          proof: a.proof,
          signature: a.signature,
          status: data.status === "Pending" ? "In transit" : "Completed",
          updated: new Date(),
        }),
      );
    }
    case "gps":
      return one(
        "insert into gps_telemetry_logs(tenant_id,user_id,latitude,longitude,speed_kmh) values($1,$2,$3,$4,$5) returning id",
        user,
        a.lat,
        a.lng,
        a.speed,
      );
    case "alert":
      return event("alert", { user, status: "GPS unavailable" });
    case "nil": {
      check(tenant.enabled_features.gst_nil_filing);
      return one(
        `insert into gst_monthly_filings(tenant_id,filing_month,is_nil_filing) select $1,$2,true where not exists(select 1 from pos_invoices where tenant_id=$1 and status!='draft' and to_char(created_at at time zone 'Asia/Kolkata','YYYY-MM')=$2) returning *`,
        a.month,
      );
    }
    case "broadcast":
      check(tenant.enabled_features.walkie_talkie_audio);
      return one(
        "insert into voice_broadcasts(tenant_id,sender,target_scope,opus_storage_key,english_transcript) select $1,$2,$3,id::text,$5 from media_objects where tenant_id=$1 and id=$4 and mime like 'audio/%' returning id",
        user,
        a.targets,
        a.media,
        a.text,
      );
    case "read":
      return one(
        "update voice_broadcasts set read_receipts=read_receipts||jsonb_build_object($3::text,now()) where tenant_id=$1 and id=$2 returning id",
        a.id,
        user,
      );
    case "attach":
      return one(
        `insert into job_media_logs(tenant_id,job_id,uploaded_by,storage_key,media_type) select $1,j.id,$3,m.id::text,case when mime like 'image/%' then 'photo' when mime like 'video/%' then 'video_10s' else 'opus_audio_128k' end from workshop_jobs j join media_objects m on m.tenant_id=j.tenant_id where j.tenant_id=$1 and j.id=$2 and m.id=$4 returning id`,
        a.id,
        user,
        a.media,
      );
    case "draft":
      return event("draft", { ...a, status: "Review" });
    case "review":
      return one(
        "update operations set data=data||$3::jsonb where tenant_id=$1 and id=$2 and kind='draft' and data->>'status'='Review' returning id",
        a.id,
        JSON.stringify({
          text: a.text,
          status: a.approve ? "Queued" : "Dismissed",
          approvedBy: user,
        }),
      );
  }
}
