import { Router } from "express";
import { CreateTenantSchema } from "../schemas/validation.js";
import { calculateMeteredPrice } from "../services/pricingService.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const devAdminRouter = Router();

// In-memory store for initial local testing before Supabase wiring
const tenantsStore: any[] = [
  {
    id: "ten_001",
    slug: "heavy-parts-co",
    companyName: "Heavy Parts & Fleet Co.",
    ownerEmail: "owner@heavyparts.example",
    billingCycle: "monthly",
    planStatus: "active",
    maxStaff: 24,
    maxBranches: 4,
    pinnedVersion: "v1.0.0-stable",
    features: {
      gps_lock_fleet: true,
      walkie_talkie_audio: true,
      whatsapp_cloud_api: true,
      ai_voice_assistant: true,
      gst_nil_filing: true,
    },
    pricing: calculateMeteredPrice({
      maxStaff: 24,
      maxBranches: 4,
      billingCycle: "monthly",
      features: {
        gps_lock_fleet: true,
        walkie_talkie_audio: true,
        whatsapp_cloud_api: true,
        ai_voice_assistant: true,
        gst_nil_filing: true,
      },
    }),
  },
];

devAdminRouter.use(requireAuth, requireRole(["developer_super_admin"]));

devAdminRouter.get("/tenants", (_req, res) => {
  return res.json({ tenants: tenantsStore });
});

devAdminRouter.post("/tenants", (req, res) => {
  const parsed = CreateTenantSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      code: "VALIDATION_ERROR",
      message: "Invalid tenant payload",
      details: parsed.error.flatten(),
      requestId: res.locals.requestId,
    });
  }

  const pricing = calculateMeteredPrice({
    maxStaff: parsed.data.maxStaff,
    maxBranches: parsed.data.maxBranches,
    billingCycle: parsed.data.billingCycle,
    features: parsed.data.features,
  });

  const newTenant = {
    id: `ten_${Date.now()}`,
    ...parsed.data,
    planStatus: "active",
    pricing,
  };
  tenantsStore.push(newTenant);

  return res.status(201).json({ tenant: newTenant });
});
