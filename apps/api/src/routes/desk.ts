import { statuses } from "../services/delivery.js";
import { handle, check, uuid } from "../http.js";
import { transaction, testing, demo } from "../db.js";
import { mutate } from "../operations.js";
import { label } from "../http.js";
import { applyAccess, initial, change, scope, Desk } from "../services/desk.js";
export const desk = handle(async (req, res) => {
  const u = req.user!,
    admin = u.role === "developer_super_admin";
  const id =
    admin && req.query.tenant ? uuid.parse(req.query.tenant) : u.tenantId;
  check(id);
  res.json(
    await transaction(async (q) => {
      const [t] = await q(
        "select * from tenants where id=$1 and plan_status in ('active','trial') and (subscription_expires_at is null or subscription_expires_at>now()) for update",
        [id],
      );
      check(t);
      const [row] = await q(
        "select id,data from operations where tenant_id=$1 and kind='desk'",
        [id],
      );
      const d: Desk =
        row?.data ?? initial(testing && id === demo, t.company_name);
      const full = admin || u.role === "company_owner",
        b = t.enabled_features.branding;
      const locations = await q(
        "select id,branch_name name from branches where tenant_id=$1 order by branch_number",
        [id],
      );
      const sales = full
        ? await q(
            "select id,branch_id branch,to_char(created_at at time zone 'Asia/Kolkata','YYYY-MM-DD') date, 'POS' kind,total_payable_inr::float amount, payment_method note,'Sales' department from pos_invoices where tenant_id=$1 and status!='draft' order by created_at desc",
            [id],
          )
        : [];
      const w = {
        syncStatus: full ? statuses.get(id) : undefined,
        user: u.id,
        managerLimit: b?.managers ?? 2,
        managersEnabled: b?.manager !== false,
        pushKey: testing ? "" : process.env.VAPID_PUBLIC_KEY,
        locations,
        limit: t.max_branches,
        sales,
        id,
        name: t.company_name,
        cap: t.max_staff,
        logo: b?.logo || "",
        accent: b?.accent || "#3259e8",
        radio: !!t.enabled_features.walkie_talkie_audio,
        manage: full || (u.role === "ops_manager" && b?.manager !== false),
        full,
        me: d.people.find((p) => p.account === u.id)?.id || "",
        testing,
      };
      applyAccess(d, w);
      if (req.method === "POST") {
        const a = req.body;
        if (a?.kind === "save" && a.node?.account) {
          check(
            full &&
              (
                await q(
                  "select id from users where id=$1 and tenant_id=$2 and is_active",
                  [uuid.parse(a.node.account), id],
                )
              ).length,
            "Unknown staff account",
          );
        }
        if (a?.kind === "location") {
          check(full);
          const name = label.parse(a.name);
          check(
            !locations.some((x) => x.name.toLowerCase() === name.toLowerCase()),
            "Location already exists",
            409,
          );
          const created = await mutate(q, id, u.id, { kind: "branch", name });
          locations.push({ id: created.id, name });
          change(d, w, { ...a, kind: "link", branch: created.id });
        } else change(d, w, a);
      }
      if (req.method === "POST" || !row) {
        if (row)
          await q("update operations set data=$1 where id=$2", [
            JSON.stringify(d),
            row.id,
          ]);
        else
          await q(
            "insert into operations(tenant_id,kind,data) values($1,'desk',$2)",
            [id, JSON.stringify(d)],
          );
      }
      return scope(d, w);
    }),
  );
});
