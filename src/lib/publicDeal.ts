/**
 * Shared public-deal mapper ensuring internal booking lists and buyer PII
 * are always stripped from public API responses.
 */
export function mapPublicDeal<
  T extends {
    normalPrice: number;
    groupPrice: number;
    targetBuyers: number;
    bookings?: Array<unknown>;
  }
>(deal: T) {
  const joinedCount = Array.isArray(deal.bookings) ? deal.bookings.length : 0;
  const savings = deal.normalPrice - deal.groupPrice;
  const savingsPercent = Math.round((savings / deal.normalPrice) * 100);
  const progressPercent = Math.min(100, Math.round((joinedCount / deal.targetBuyers) * 100));

  // Never include the bookings array or buyer user data in public responses
  const { bookings: _bookings, ...cleanDeal } = deal;

  return {
    ...cleanDeal,
    joinedCount,
    savings,
    savingsPercent,
    progressPercent,
  };
}
