import { Router } from "express";
import { ApkHandshakeSchema } from "../schemas/validation.js";
import { evaluateApkHandshake } from "../services/apkControlService.js";
import { requireAuth } from "../middleware/auth.js";
import { query } from "../db.js";
import { handle, check } from "../http.js";
export const apkRouter = Router();
apkRouter.post(
  "/handshake",
  requireAuth,
  handle(async (req, res) => {
    const a = ApkHandshakeSchema.parse(req.body),
      u = req.user!;
    const [t] = await query(
      `select t.*,r.*,u.apk_login_enabled as permitted, (subscription_expires_at is null or subscription_expires_at>now()) as valid from tenants t join release_versions r on r.id=t.pinned_release_id join users u on u.tenant_id=t.id where t.id=$1 and t.slug=$2 and u.id=$3`,
      [u.tenantId, a.tenantSlug, u.id],
    );
    check(t);
    const [d] = await query(
      `insert into apk_devices(tenant_id,user_id,device_uuid,installed_version,gps_compliance_ok) values($1,$2,$3,$4,$5) on conflict(device_uuid) do update set installed_version=$4,gps_compliance_ok=$5,last_seen_at=now() where apk_devices.tenant_id=$1 and apk_devices.user_id=$2 returning is_revoked`,
      [u.tenantId, u.id, a.deviceUuid, a.installedVersion, a.gpsEnabled],
    );
    const decision = evaluateApkHandshake({
      ...a,
      subscriptionActive:
        t.valid && ["active", "trial"].includes(t.plan_status),
      deviceRevoked: !d || d.is_revoked || !t.apk_login_enabled || !t.permitted,
      gpsLockFeatureEnabled: !!t.enabled_features.gps_lock_fleet,
      releasePolicy: {
        versionTag: t.version_tag,
        minApkVersion: t.min_apk_version,
        latestApkVersion: t.latest_apk_version,
        apkDownloadUrl: t.apk_download_url,
        forceUpdate: t.force_apk_update,
      },
    });
    res.json({ decision, sha256: t.apk_sha256 });
  }),
);
