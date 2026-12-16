import {
  calculateMeteredPrice,
  type PricingInput,
} from "../apps/api/src/services/pricingService.js";
export default function handler(
  req: { method: string; body: PricingInput },
  res: { status: (code: number) => { json: (data: unknown) => void } },
) {
  if (req.method !== "POST")
    return res.status(405).json({ message: "POST required" });
  const t = req.body;
  if (
    !t ||
    !Number.isInteger(t.maxStaff) ||
    t.maxStaff < 1 ||
    t.maxStaff > 500 ||
    !Number.isInteger(t.maxBranches) ||
    t.maxBranches < 1 ||
    t.maxBranches > 100 ||
    !["weekly", "monthly", "yearly"].includes(t.billingCycle) ||
    !t.features ||
    typeof t.features !== "object" ||
    Object.values(t.features).some((v) => typeof v !== "boolean")
  )
    return res.status(400).json({ message: "Check workspace limits" });
  return res.status(200).json(calculateMeteredPrice(t));
}
