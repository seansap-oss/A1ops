import { fileTypeFromBuffer } from "file-type";
import { z } from "zod";
import { Router, raw } from "express";
import { createHash } from "node:crypto";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { query, transaction, testing } from "../db.js";
import { handle, check, uuid, label } from "../http.js";
import { action, authorize } from "../services/workflow.js";
import { mutate } from "../operations.js";
import { calculateGst } from "../services/gstService.js";
import { GstCalculateSchema } from "../schemas/validation.js";
export const companyAdminRouter = Router();
const router = companyAdminRouter;
router.use(
  requireAuth,
  requireRole([
    "developer_super_admin",
    "company_owner",
    "ops_manager",
    "branch_lead",
    "mechanic",
    "driver",
    "pos_cashier",
    "stock_tech",
    "accountant",
  ]),
);
router.use((req, res, next) => {
  handle(async (r) => {
    const t = r.user!.tenantId;
    check(
      t &&
        (
          await query(
            "select id from tenants where id=$1 and ($2::text <> 'ops_manager' or coalesce(enabled_features->'branding'->>'manager','true') <> 'false') and plan_status in ('active','trial') and (subscription_expires_at is null or subscription_expires_at>now())",
            [t, r.user!.role],
          )
        ).length,
    );
    next();
  })(req, res, next);
});
router.post(
  "/gst/calculate",
  handle(async (req, res) => {
    const a = GstCalculateSchema.parse(req.body);
    check(
      !(a.isNilMonth && a.taxableAmountInr),
      "Sales prevent nil filing",
      409,
    );
    res.json({
      gst: calculateGst(
        a.taxableAmountInr,
        a.gstRatePct,
        a.isInterState,
        a.isNilMonth,
      ),
    });
  }),
);
router.post(
  "/action",
  handle(async (req, res) => {
    const a = action.parse(req.body),
      key = label.parse(req.get("Idempotency-Key")),
      user = req.user!,
      t = user.tenantId!;
    authorize(a.kind, user.role, testing);
    const digest = createHash("sha256")
      .update(user.id + JSON.stringify(a))
      .digest("hex");
    const result = await transaction(async (q) => {
      await q("select id from tenants where id=$1 for update", [t]);
      const [prev] = await q(
        "select * from receipts where tenant_id=$1 and key=$2",
        [t, key],
      );
      if (prev) {
        check(prev.digest === digest, "Key already used", 409);
        return prev.response;
      }
      const response = await mutate(q, t, user.id, a);
      await q("insert into receipts values($1,$2,$3,$4)", [
        t,
        key,
        digest,
        JSON.stringify(response),
      ]);
      return response;
    });
    res.json(result);
  }),
);
router.get(
  "/state",
  handle(async (req, res) => {
    const u = req.user!,
      q = (sql: string) => query(sql, [u.tenantId]);
    const manager =
      testing || ["company_owner", "ops_manager"].includes(u.role);
    const finance =
      manager || ["accountant", "branch_lead", "pos_cashier"].includes(u.role);
    const [tenant] = await q(
      "select slug,company_name,enabled_features,custom_build_requested from tenants where id=$1",
    );
    res.json({
      tenant,
      user: u.id,
      branches: await q(
        "select * from branches where tenant_id=$1 order by branch_number",
      ),
      parts: await q(
        "select p.*,i.branch_id,i.qty_on_hand,i.qty_reserved,i.bin_location from parts_catalog p join branch_inventory i on i.part_id=p.id and i.tenant_id=p.tenant_id where p.tenant_id=$1 order by p.created_at desc",
      ),
      jobs: await q(
        "select * from workshop_jobs where tenant_id=$1 order by created_at desc limit 200",
      ),
      invoices: finance
        ? await q(
            "select * from pos_invoices where tenant_id=$1 and status!='draft' order by created_at desc",
          )
        : [],
      filings: finance
        ? await q("select * from gst_monthly_filings where tenant_id=$1")
        : [],
      events: await q(
        "select * from operations where tenant_id=$1 and kind not in ('desk','webpush') " +
          (manager ? "" : "and kind in ('task','transfer','audit')") +
          " order by created_at desc limit 300",
      ),
      gps: manager
        ? await q(
            "select distinct on(user_id) * from gps_telemetry_logs where tenant_id=$1 order by user_id,recorded_at desc",
          )
        : [],
      audio: await query(
        "select * from voice_broadcasts where tenant_id=$1 and (sender=$2 or target_scope && $3::text[]) order by created_at desc limit 50",
        [u.tenantId, u.id, ["All staff", u.role, u.id]],
      ),
    });
  }),
);
router.post(
  "/media",
  raw({ type: ["image/*", "video/*", "audio/*"], limit: "16mb" }),
  handle(async (req, res) => {
    const b = req.body,
      type = req.get("content-type")?.split(";")[0] || "";
    check(Buffer.isBuffer(b) && b.length > 32, "Invalid upload", 400);
    const hex = b.subarray(0, 12).toString("hex");
    const valid: Record<string, boolean> = {
      "image/jpeg": hex.startsWith("ffd8ff"),
      "image/png": hex.startsWith("89504e470d0a1a0a"),
      "video/mp4": hex.slice(8, 16) === "66747970",
      "video/webm": hex.startsWith("1a45dfa3"),
      "audio/webm": hex.startsWith("1a45dfa3") && b.includes("OpusHead"),
      "audio/ogg": hex.startsWith("4f676753") && b.includes("OpusHead"),
      "audio/mp4": hex.slice(8, 16) === "66747970",
    };
    const detected = await fileTypeFromBuffer(b).catch(() => undefined);
    check(
      valid[type] &&
        detected &&
        ["png", "jpg", "webm", "mp4", "m4a", "opus", "ogg", "mp4v"].includes(
          detected.ext,
        ),
      "Unsupported media",
      415,
    );
    const id = crypto.randomUUID();
    await query("insert into media_objects values($1,$2,$3,$4)", [
      id,
      req.user!.tenantId,
      type,
      b,
    ]);
    res.json({ id });
  }),
);
router.get(
  "/media/:id",
  handle(async (req, res) => {
    const [row] = await query(
      `select mime,payload from media_objects m where tenant_id=$1 and id=$2 and (mime not like 'audio/%' or exists(select 1 from voice_broadcasts v where v.tenant_id=m.tenant_id and v.opus_storage_key=m.id::text and (v.sender=$3 or v.target_scope && $4::text[])))`,
      [
        req.user!.tenantId,
        uuid.parse(req.params.id),
        req.user!.id,
        ["All staff", req.user!.role, req.user!.id],
      ],
    );
    check(row);
    res.type(row.mime).send(Buffer.from(row.payload));
  }),
);

router.post(
  "/month",
  requireRole([
    "developer_super_admin",
    "company_owner",
    "accountant",
    "ops_manager",
    "branch_lead",
    "pos_cashier",
  ]),
  handle(async (req, res) => {
    const { month, itc, today } = z
      .object({
        month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
        itc: z.number().min(0).max(1e10),
        today: z.boolean().optional(),
      })
      .parse(req.body);
    const [totals] = await query(
      `select coalesce(sum(taxable_amount_inr),0)::float "Taxable",coalesce(sum(cgst_inr),0)::float "CGST",coalesce(sum(sgst_inr),0)::float "SGST",coalesce(sum(igst_inr),0)::float "IGST", coalesce(sum(cgst_inr+sgst_inr+igst_inr),0)::float "Output",greatest(0,coalesce(sum(cgst_inr+sgst_inr+igst_inr),0)-round($3::numeric,2))::float "Net payable" from pos_invoices where tenant_id=$1 and status!='draft' and case when $4 then (created_at at time zone 'Asia/Kolkata')::date=(now() at time zone 'Asia/Kolkata')::date else to_char(created_at at time zone 'Asia/Kolkata','YYYY-MM')=$2 end`,
      [req.user!.tenantId, month, itc, !!today],
    );
    res.json(totals);
  }),
);
