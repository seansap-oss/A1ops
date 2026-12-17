export type BillingCycle = "weekly" | "monthly" | "yearly";

export interface FeatureFlags {
  gps_lock_fleet: boolean;
  walkie_talkie_audio: boolean;
  whatsapp_cloud_api: boolean;
  ai_voice_assistant: boolean;
  gst_nil_filing: boolean;
}

export interface TenantCompany {
  id: string;
  slug: string;
  companyName: string;
  ownerEmail: string;
  billingCycle: BillingCycle;
  planStatus: "active" | "trial" | "suspended";
  pinnedVersion: "v1.0.0-stable" | "v1.1.0-beta" | "custom-build";
  apkVersionAssigned: string;
  apkLoginEnabled: boolean;
  maxStaff: number;
  maxBranches: number;
  features: FeatureFlags;
  branding?: {
    logo?: string;
    accent?: string;
    managers?: number;
    manager?: boolean;
    discount?: number;
  };
}

export interface ApkRelease {
  version: string;
  minRequired: string;
  channel: "stable" | "beta";
  downloadUrl: string;
  forceUpdate: boolean;
  notes: string;
}
