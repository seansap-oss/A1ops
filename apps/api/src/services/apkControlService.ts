export interface ReleasePolicy {
  versionTag: string;
  minApkVersion: string;
  latestApkVersion: string;
  apkDownloadUrl: string;
  forceUpdate: boolean;
}

export interface HandshakeDecision {
  allowed: boolean;
  reason?: string;
  updateStatus: "up_to_date" | "update_available" | "force_update_required";
  downloadUrl?: string;
  gpsLockRequired: boolean;
}

function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] ?? 0) > (pb[i] ?? 0)) return 1;
    if ((pa[i] ?? 0) < (pb[i] ?? 0)) return -1;
  }
  return 0;
}

export function evaluateApkHandshake(params: {
  subscriptionActive: boolean;
  deviceRevoked: boolean;
  gpsLockFeatureEnabled: boolean;
  gpsEnabled: boolean;
  installedVersion: string;
  releasePolicy: ReleasePolicy;
}): HandshakeDecision {
  if (!params.subscriptionActive) {
    return {
      allowed: false,
      reason: "SUBSCRIPTION_EXPIRED",
      updateStatus: "up_to_date",
      gpsLockRequired: params.gpsLockFeatureEnabled,
    };
  }

  if (params.deviceRevoked) {
    return {
      allowed: false,
      reason: "DEVICE_ACCESS_REVOKED_BY_ADMIN",
      updateStatus: "up_to_date",
      gpsLockRequired: params.gpsLockFeatureEnabled,
    };
  }

  if (
    (params.releasePolicy.forceUpdate &&
      compareSemver(
        params.installedVersion,
        params.releasePolicy.latestApkVersion,
      ) < 0) ||
    compareSemver(params.installedVersion, params.releasePolicy.minApkVersion) <
      0
  ) {
    return {
      allowed: false,
      reason: "APK_VERSION_OUTDATED",
      updateStatus: "force_update_required",
      downloadUrl: params.releasePolicy.apkDownloadUrl,
      gpsLockRequired: params.gpsLockFeatureEnabled,
    };
  }

  if (params.gpsLockFeatureEnabled && !params.gpsEnabled) {
    return {
      allowed: false,
      reason: "MANDATORY_GPS_REQUIRED_FOR_DUTY",
      updateStatus: "up_to_date",
      gpsLockRequired: true,
    };
  }

  const hasNewer =
    compareSemver(
      params.installedVersion,
      params.releasePolicy.latestApkVersion,
    ) < 0;

  return {
    allowed: true,
    updateStatus: hasNewer ? "update_available" : "up_to_date",
    downloadUrl: hasNewer ? params.releasePolicy.apkDownloadUrl : undefined,
    gpsLockRequired: params.gpsLockFeatureEnabled,
  };
}
