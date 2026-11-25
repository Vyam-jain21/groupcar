import { PriceBreakdown } from "@/types";

/**
 * Format a number into standard Indian Rupee string (e.g. ₹10,00,000 or ₹9,50,000)
 */
export function formatINR(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return "₹0";
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Human friendly representation with Lakhs or Crores (e.g. 9.5 Lakh, 1.5 Cr)
 */
export function formatCompactINR(amount: number): string {
  if (amount >= 10000000) {
    const cr = parseFloat((amount / 10000000).toFixed(2));
    return `₹${cr} Cr`;
  }
  if (amount >= 100000) {
    const lk = parseFloat((amount / 100000).toFixed(2));
    return `₹${lk} Lakh`;
  }
  return formatINR(amount);
}

/**
 * Convert INR Rupees to Paise for Razorpay API (e.g. ₹5,000 -> 500000 paise)
 */
export function toPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

/**
 * Calculate realistic Indian automotive price breakdown
 * Ex-showroom + RTO (~8%) + Insurance (~3.5%) + Fastag/basic kit (~₹6,500)
 */
export function calculatePriceBreakdown(
  normalPrice: number,
  groupPrice: number,
  bookingAmount: number = 5000
): PriceBreakdown {
  const rtoCharges = Math.round(normalPrice * 0.08);
  const insuranceEstimate = Math.round(normalPrice * 0.035);
  const fastagAccessories = 6500;

  const indicativeOnRoad = normalPrice + rtoCharges + insuranceEstimate + fastagAccessories;
  const groupDiscount = normalPrice - groupPrice;
  const discountedOnRoad = indicativeOnRoad - groupDiscount;
  const payableToDealer = discountedOnRoad - bookingAmount;

  return {
    exShowroom: normalPrice,
    rtoCharges,
    insuranceEstimate,
    fastagAccessories,
    indicativeOnRoad,
    groupDiscount,
    discountedOnRoad,
    bookingAmount,
    payableToDealer,
  };
}
