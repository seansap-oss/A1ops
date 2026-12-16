import { ApkRelease, FeatureFlags, TenantCompany, BillingCycle } from "../types/domain";

export const INITIAL_TENANTS: TenantCompany[] = [
  {
    id: "ten_1",
    slug: "heavy-parts-co",
    companyName: "Heavy Parts & Fleet Co.",
    ownerEmail: "ops@heavyparts.example",
    billingCycle: "monthly",
    planStatus: "active",
    pinnedVersion: "v1.0.0-stable",
    apkVersionAssigned: "1.0.2",
    apkLoginEnabled: true,
    maxStaff: 24,
    maxBranches: 4,
    features: {
      gps_lock_fleet: true,
      walkie_talkie_audio: true,
      whatsapp_cloud_api: true,
      ai_voice_assistant: true,
      gst_nil_filing: true,
    },
  },
  {
    id: "ten_2",
    slug: "metro-service-hub",
    companyName: "Metro Service Hub",
    ownerEmail: "admin@metroservice.example",
    billingCycle: "yearly",
    planStatus: "active",
    pinnedVersion: "v1.0.0-stable",
    apkVersionAssigned: "1.0.0",
    apkLoginEnabled: true,
    maxStaff: 8,
    maxBranches: 1,
    features: {
      gps_lock_fleet: true,
      walkie_talkie_audio: true,
      whatsapp_cloud_api: false,
      ai_voice_assistant: false,
      gst_nil_filing: true,
    },
  },
  {
    id: "ten_3",
    slug: "solo-contractor-pro",
    companyName: "Solo Contractor Studio",
    ownerEmail: "founder@solocontractor.example",
    billingCycle: "weekly",
    planStatus: "trial",
    pinnedVersion: "v1.1.0-beta",
    apkVersionAssigned: "1.1.0",
    apkLoginEnabled: true,
    maxStaff: 2,
    maxBranches: 1,
    features: {
      gps_lock_fleet: false,
      walkie_talkie_audio: false,
      whatsapp_cloud_api: false,
      ai_voice_assistant: true,
      gst_nil_filing: true,
    },
  },
];

export const INITIAL_APK_RELEASES: ApkRelease[] = [
  {
    version: "1.0.2",
    minRequired: "1.0.0",
    channel: "stable",
    downloadUrl: "/downloads/a1ops-field-v1.0.2.apk",
    forceUpdate: false,
    notes: "Opus 128kbps walkie-talkie lock + improved GPS battery efficiency.",
  },
  {
    version: "1.1.0",
    minRequired: "1.0.2",
    channel: "beta",
    downloadUrl: "/downloads/a1ops-field-v1.1.0-beta.apk",
    forceUpdate: false,
    notes: "Offline QR stock take batch scanner + voice chime selector.",
  },
];

export function estimatePriceInr(
  maxStaff: number,
  maxBranches: number,
  cycle: BillingCycle,
  features: FeatureFlags
): number {
  let monthly = 1499 + maxStaff * 149 + Math.max(0, maxBranches - 1) * 499;
  if (features.gps_lock_fleet) monthly += 799;
  if (features.walkie_talkie_audio) monthly += 499;
  if (features.whatsapp_cloud_api) monthly += 999;
  if (features.ai_voice_assistant) monthly += 1299;
  if (features.gst_nil_filing) monthly += 299;

  if (cycle === "weekly") return Math.round(monthly * 0.28);
  if (cycle === "yearly") return monthly * 10;
  return monthly;
}
