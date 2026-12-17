import { isPhoto } from "../services/desk.js";
import { z } from "zod";

export const FeatureFlagsSchema = z.object({
  gps_lock_fleet: z.boolean().default(false),
  walkie_talkie_audio: z.boolean().default(false),
  whatsapp_cloud_api: z.boolean().default(false),
  ai_voice_assistant: z.boolean().default(false),
  gst_nil_filing: z.boolean().default(true),
});

export const CreateTenantSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9-]+$/),
  companyName: z.string().min(2).max(100),
  ownerEmail: z.string().email(),
  billingCycle: z.enum(["weekly", "monthly", "yearly"]),
  maxStaff: z.number().int().min(1).max(500),
  maxBranches: z.number().int().min(1).max(100),
  pinnedVersion: z.string().min(3).default("v1.0.0-stable"),
  features: FeatureFlagsSchema,
  branding: z
    .object({
      logo: z.string().refine(isPhoto).optional(),
      accent: z
        .string()
        .regex(/^#[a-f0-9]{6}$/i)
        .optional(),
      managers: z.number().int().min(0).max(500).optional(),
      manager: z.boolean().optional(),
      discount: z.number().int().min(0).max(100).optional(),
    })
    .nullish(),
});

export const ApkHandshakeSchema = z.object({
  tenantSlug: z.string().min(2),
  deviceUuid: z.string().uuid(),
  installedVersion: z.string().regex(/^\d{1,5}\.\d{1,5}\.\d{1,5}$/),
  gpsEnabled: z.boolean(),
});

export const GstCalculateSchema = z.object({
  taxableAmountInr: z.number().min(0).max(1e10),
  gstRatePct: z.number().min(0).max(28),
  isInterState: z.boolean().default(false),
  isNilMonth: z.boolean().default(false),
});

export const LoginPasswordSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const OtpRequestSchema = z.object({
  identifier: z.string().min(5),
});
