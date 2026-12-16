import { Router } from "express";
import { GstCalculateSchema } from "../schemas/validation.js";
import { calculateGst } from "../services/gstService.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const companyAdminRouter = Router();

companyAdminRouter.use(
  requireAuth,
  requireRole(["developer_super_admin", "company_owner", "ops_manager", "branch_lead", "accountant"])
);

companyAdminRouter.post("/gst/calculate", (req, res) => {
  const parsed = GstCalculateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      code: "VALIDATION_ERROR",
      message: "Invalid GST inputs",
      requestId: res.locals.requestId,
    });
  }

  const result = calculateGst(
    parsed.data.taxableAmountInr,
    parsed.data.gstRatePct,
    parsed.data.isInterState,
    parsed.data.isNilMonth
  );

  return res.json({ gst: result });
});
