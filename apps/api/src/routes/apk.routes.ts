import { Router } from "express";
import { ApkHandshakeSchema } from "../schemas/validation.js";
import { evaluateApkHandshake } from "../services/apkControlService.js";

export const apkRouter = Router();

apkRouter.post("/handshake", (req, res) => {
  const parsed = ApkHandshakeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      code: "VALIDATION_ERROR",
      message: "Invalid APK handshake payload",
      requestId: res.locals.requestId,
    });
  }

  const decision = evaluateApkHandshake({
    subscriptionActive: true,
    deviceRevoked: false,
    gpsLockFeatureEnabled: true,
    gpsEnabled: parsed.data.gpsEnabled,
    installedVersion: parsed.data.installedVersion,
    releasePolicy: {
      versionTag: "v1.0.0-stable",
      minApkVersion: "1.0.0",
      latestApkVersion: "1.0.2",
      apkDownloadUrl: "https://a1ops.yourdomain.com/downloads/a1ops-v1.0.2.apk",
      forceUpdate: false,
    },
  });

  return res.json({ decision });
});
