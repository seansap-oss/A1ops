export interface GstCalculationResult {
  isNilFiling: boolean;
  taxableAmountInr: number;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  totalGstInr: number;
  totalPayableInr: number;
}

/**
 * Deterministic GST arithmetic engine (zero LLM math).
 * Supports standard CGST+SGST, IGST, and Monthly Zero/Nil Filing.
 */
export function calculateGst(
  taxableAmountInr: number,
  gstRatePct: number,
  isInterState: boolean,
  isNilMonth: boolean,
): GstCalculationResult {
  if (isNilMonth && taxableAmountInr !== 0)
    throw new RangeError("Nonzero sales");
  if (isNilMonth || taxableAmountInr === 0) {
    return {
      isNilFiling: true,
      taxableAmountInr: 0,
      cgstInr: 0,
      sgstInr: 0,
      igstInr: 0,
      totalGstInr: 0,
      totalPayableInr: 0,
    };
  }

  const paise = Math.round(taxableAmountInr * 100);
  const tax = Number(
    (BigInt(paise) * BigInt(Math.round(gstRatePct * 100)) + 5000n) / 10000n,
  );
  const totalGstInr = tax / 100;
  const cgstInr = isInterState ? 0 : Math.floor(tax / 2) / 100;
  const sgstInr = isInterState ? 0 : Math.ceil(tax / 2) / 100;
  const igstInr = isInterState ? totalGstInr : 0;

  return {
    isNilFiling: false,
    taxableAmountInr: Number(taxableAmountInr.toFixed(2)),
    cgstInr,
    sgstInr,
    igstInr,
    totalGstInr,
    totalPayableInr: Number((taxableAmountInr + totalGstInr).toFixed(2)),
  };
}
