export type Role = 'BUYER' | 'DEALER' | 'ADMIN';

export type DealStatus = 'DRAFT' | 'OPEN' | 'UNLOCKED' | 'EXPIRED' | 'CANCELLED';

export type PaymentStatus =
  | 'PENDING'
  | 'PAID'
  | 'FAILED'
  | 'REFUND_ELIGIBLE'
  | 'REFUND_REQUESTED'
  | 'REFUND_PROCESSING'
  | 'REFUNDED';

export type RefundStatus =
  | 'REFUND_ELIGIBLE'
  | 'REFUND_REQUESTED'
  | 'REFUND_PROCESSING'
  | 'REFUNDED'
  | 'REFUND_FAILED';

export interface UserSession {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  role: Role;
  cityId?: string | null;
  cityName?: string | null;
  dealerId?: string | null;
}

export interface CitySummary {
  id: string;
  name: string;
  state: string;
  slug: string;
  activeDealsCount?: number;
}

export interface CarSpecs {
  engine?: string;
  power?: string;
  torque?: string;
  mileage?: string;
  groundClearance?: string;
  bootSpace?: string;
  airbags?: number;
  safetyRating?: string;
  infotainment?: string;
}

export interface PriceBreakdown {
  exShowroom: number;
  rtoCharges: number;
  insuranceEstimate: number;
  fastagAccessories: number;
  indicativeOnRoad: number;
  groupDiscount: number;
  discountedOnRoad: number;
  bookingAmount: number;
  payableToDealer: number;
}
