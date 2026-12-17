import { Router } from "express";
import { z } from "zod";
import { query } from "../db.js";
import { handle, check, uuid, label } from "../http.js";
import { CreateTenantSchema } from "../schemas/validation.js";
import { calculateMeteredPrice } from "../services/pricingService.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
export const devAdminRouter = Router();
devAdminRouter.use(requireAuth, requireRole(["developer_super_admin"]));
devAdminRouter.get(
  "/tenants",
  handle(async (_, res) => {
    const tenants = await query(
      `select t.id,(select data->>'request' from operations where tenant_id=t.id and kind='desk' limit 1) as capacity,slug,company_name "companyName",owner_email "ownerEmail",billing_cycle "billingCycle",plan_status "planStatus",max_staff "maxStaff",max_branches "maxBranches",enabled_features-'branding' features,enabled_features->'branding' branding,version_tag "pinnedVersion",latest_apk_version "apkVersionAssigned",apk_login_enabled "apkLoginEnabled",custom_build_requested "requested",computed_price_inr::float price from tenants t left join release_versions r on r.id=pinned_release_id order by t.created_at desc,company_name`,
    );
    const releases = await query(
      'select version_tag tag,channel,latest_apk_version version,min_apk_version "minRequired",apk_download_url "downloadUrl",force_apk_update "forceUpdate",release_notes notes,apk_sha256 sha from release_versions order by channel desc',
    );
    res.json({
      tenants,
      releases,
      devices: await query(
        "select id,tenant_id,device_uuid,is_revoked from apk_devices",
      ),
    });
  }),
);
devAdminRouter.post(
  "/tenants",
  handle(async (req, res) => {
    const t = CreateTenantSchema.extend({
      id: uuid.optional(),
      apkLoginEnabled: z.boolean(),
      planStatus: z.enum(["active", "trial", "suspended", "past_due"]),
    }).parse(req.body);
    const args = [
      t.slug,
      t.companyName,
      t.ownerEmail,
      t.maxStaff,
      t.maxBranches,
      t.billingCycle,
      t.planStatus,
      JSON.stringify({ ...t.features, branding: t.branding }),
      calculateMeteredPrice(t).cycleTotalInr,
      t.pinnedVersion,
      t.apkLoginEnabled,
    ];
    const result = t.id
      ? await query(
          `update tenants set slug=$1,company_name=$2,owner_email=$3,max_staff=$4,max_branches=$5,billing_cycle=$6,plan_status=$7,enabled_features=$8,computed_price_inr=$9,pinned_release_id=r.id,apk_login_enabled=$11,subscription_expires_at=case when $7='active' and plan_status='trial' then null else subscription_expires_at end,updated_at=now() from release_versions r where r.version_tag=$10 and tenants.id=$12 and coalesce(($8::jsonb->'branding'->>'managers')::int,2)>=(select count(*) from operations o cross join lateral jsonb_array_elements(o.data->'grants') g where o.tenant_id=$12 and o.kind='desk' and g->>'manager'='true') and $5 >= (select count(*) from branches where tenant_id=$12) and $4 >= (select count(*) from operations o cross join lateral jsonb_array_elements(o.data->'people') p where o.tenant_id=$12 and o.kind='desk' and p->>'kind'='person') and $4 >= (select count(*) from users where tenant_id=$12 and is_active) returning tenants.id`,
          [...args, t.id],
        )
      : await query(
          `insert into tenants(slug,company_name,owner_email,max_staff,max_branches,billing_cycle,plan_status,enabled_features,computed_price_inr,pinned_release_id,apk_login_enabled,subscription_expires_at) select $1,$2,$3,$4,$5,$6,$7,$8,$9,id,$11,case when $7='trial' then now()+interval '14 days' end from release_versions where version_tag=$10 returning id`,
          args,
        );
    check(
      result.length,
      "Invalid release or capacity below current usage",
      409,
    );
    res.json(result[0]);
  }),
);
devAdminRouter.post(
  "/device",
  handle(async (req, res) => {
    const { id, revoked } = z
      .object({ id: uuid, revoked: z.boolean() })
      .parse(req.body);
    await query("update apk_devices set is_revoked=$1 where id=$2", [
      revoked,
      id,
    ]);
    res.json({ ok: true });
  }),
);
devAdminRouter.post(
  "/release",
  handle(async (req, res) => {
    const version = z.string().regex(/^\d{1,5}\.\d{1,5}\.\d{1,5}$/);
    const r = z
      .object({
        tag: label,
        version,
        minRequired: version,
        downloadUrl: z.url({ protocol: /^https$/ }),
        sha: z.string().regex(/^[\da-f]{64}$/i),
        forceUpdate: z.boolean(),
      })
      .parse(req.body);
    check(
      r.version.localeCompare(r.minRequired, "en", { numeric: true }) >= 0,
      "Minimum exceeds latest",
      400,
    );
    const rows = await query(
      "update release_versions set latest_apk_version=$1,min_apk_version=$2,apk_download_url=$3,apk_sha256=$4,force_apk_update=$5 where version_tag=$6 returning id",
      [r.version, r.minRequired, r.downloadUrl, r.sha, r.forceUpdate, r.tag],
    );
    check(rows.length, "Release missing", 404);
    res.json(rows[0]);
  }),
);
