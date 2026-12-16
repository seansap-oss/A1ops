export interface FeatureFlags {
  gps_lock_fleet: boolean;
  walkie_talkie_audio: boolean;
  whatsapp_cloud_api: boolean;
  ai_voice_assistant: boolean;
  gst_nil_filing: boolean;
}

export type BillingCycle = "weekly" | "monthly" | "yearly";

export interface PricingInput {
  maxStaff: number;
  maxBranches: number;
  billingCycle: BillingCycle;
  features: FeatureFlags;
  branding?: { discount?: number } | null;
}

export interface PricingBreakdown {
  monthlySubtotalInr: number;
  cycleTotalInr: number;
  billingCycle: BillingCycle;
  lineItems: { label: string; amountInr: number }[];
}

const RATES_MONTHLY_INR = {
  basePlatform: 1499,
  perStaffSeat: 149,
  perExtraBranch: 499,
  features: {
    gps_lock_fleet: 799,
    walkie_talkie_audio: 499,
    whatsapp_cloud_api: 999,
    ai_voice_assistant: 1299,
    gst_nil_filing: 299,
  },
};

/**
 * Deterministic server-side pricing calculator.
 * Never trust client-submitted prices.
 */
export function calculateMeteredPrice(input: PricingInput): PricingBreakdown {
  const lineItems: { label: string; amountInr: number }[] = [
    {
      label: "Core ERP & PWA Platform",
      amountInr: RATES_MONTHLY_INR.basePlatform,
    },
    {
      label: `Staff Seats (${input.maxStaff} × ₹${RATES_MONTHLY_INR.perStaffSeat})`,
      amountInr: input.maxStaff * RATES_MONTHLY_INR.perStaffSeat,
    },
  ];

  const extraBranches = Math.max(0, input.maxBranches - 1);
  if (extraBranches > 0) {
    lineItems.push({
      label: `Additional Branches (${extraBranches} × ₹${RATES_MONTHLY_INR.perExtraBranch})`,
      amountInr: extraBranches * RATES_MONTHLY_INR.perExtraBranch,
    });
  }

  (Object.keys(RATES_MONTHLY_INR.features) as (keyof FeatureFlags)[]).forEach(
    (key) => {
      if (input.features[key]) {
        lineItems.push({
          label: `Module: ${key}`,
          amountInr: RATES_MONTHLY_INR.features[key],
        });
      }
    },
  );

  const discount = input.branding?.discount;
  if (discount && Number.isInteger(discount) && discount > 0 && discount <= 100)
    lineItems.push({
      label: "Workspace discount",
      amountInr: -Math.round(
        (lineItems.reduce((n, x) => n + x.amountInr, 0) * discount) / 100,
      ),
    });
  const monthlySubtotalInr = lineItems.reduce(
    (sum, item) => sum + item.amountInr,
    0,
  );

  let cycleTotalInr = monthlySubtotalInr;
  if (input.billingCycle === "weekly") {
    cycleTotalInr = Math.round(monthlySubtotalInr * 0.28);
  } else if (input.billingCycle === "yearly") {
    // 2 months free on yearly commitment
    cycleTotalInr = monthlySubtotalInr * 10;
  }

  return {
    monthlySubtotalInr,
    cycleTotalInr,
    billingCycle: input.billingCycle,
    lineItems,
  };
}
