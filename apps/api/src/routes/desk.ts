import { handle, check, uuid } from "../http.js";
import { transaction, testing, demo } from "../db.js";
import { initial, change, scope, Desk } from "../services/desk.js";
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
      const w = {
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
        change(d, w, a);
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
