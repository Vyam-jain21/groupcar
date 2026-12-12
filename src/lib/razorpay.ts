import Razorpay from "razorpay";
import crypto from "crypto";
import { toPaise } from "./currency";

const KEY_ID = process.env.RAZORPAY_KEY_ID || "";
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || "";
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || "";

// Validate secrets in production
export function assertProductionSecrets(): void {
  if (process.env.NODE_ENV === "production") {
    if (!KEY_ID || KEY_ID === "rzp_test_dummy_key_id" || KEY_ID.includes("placeholder")) {
      throw new Error("FATAL: Valid RAZORPAY_KEY_ID is required in production.");
    }
    if (!KEY_SECRET || KEY_SECRET === "rzp_test_dummy_key_secret" || KEY_SECRET.includes("placeholder")) {
      throw new Error("FATAL: Valid RAZORPAY_KEY_SECRET is required in production.");
    }
    if (!WEBHOOK_SECRET || WEBHOOK_SECRET === "dummy_webhook_secret" || WEBHOOK_SECRET.includes("placeholder")) {
      throw new Error("FATAL: Valid RAZORPAY_WEBHOOK_SECRET is required in production.");
    }
  }
}

// Check if credentials are real and configured
export const isRazorpayConfigured = (): boolean => {
  const keyId = process.env.RAZORPAY_KEY_ID || KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET || KEY_SECRET;
  return (
    Boolean(keyId) &&
    Boolean(keySecret) &&
    keyId !== "rzp_test_dummy_key_id" &&
    keySecret !== "rzp_test_dummy_key_secret" &&
    !keyId.includes("placeholder") &&
    keyId.startsWith("rzp_")
  );
};

// True when using dev simulator or Razorpay test keys (rzp_test_...)
export const isRazorpayTestMode = (): boolean => {
  const keyId = process.env.RAZORPAY_KEY_ID || KEY_ID;
  if (!isRazorpayConfigured()) {
    return true;
  }
  return keyId.startsWith("rzp_test_");
};

export interface RazorpayGatewayAdapter {
  fetchOrder?: (orderId: string) => Promise<{ id: string; status: string; amount: number; currency: string } | null>;
  fetchPaymentRefunds?: (
    paymentId: string
  ) => Promise<Array<{ id: string; status: string; notes?: Record<string, any>; receipt?: string | null; amount?: number }>>;
  executeRefund?: (params: {
    paymentId: string;
    amountInINR: number;
    notes?: Record<string, string>;
    idempotencyKey?: string;
  }) => Promise<{ success: boolean; refundId: string; message?: string }>;
}

let devGatewayAdapter: RazorpayGatewayAdapter | null = null;

/**
 * Allows automated tests (non-production only) to simulate Razorpay order status,
 * existing refunds for reconciliation, or gateway failures without live credentials.
 */
export function setDevRazorpayAdapter(adapter: RazorpayGatewayAdapter | null): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Razorpay test adapter cannot be set in production.");
  }
  devGatewayAdapter = adapter;
}

export const getRazorpayInstance = (): Razorpay => {
  assertProductionSecrets();
  if (!isRazorpayConfigured()) {
    throw new Error("Razorpay credentials are not configured.");
  }
  return new Razorpay({
    key_id: KEY_ID,
    key_secret: KEY_SECRET,
  });
};

/**
 * Create a Razorpay Order on server
 */
export async function createRazorpayOrder({
  amountInINR,
  receipt,
  notes,
}: {
  amountInINR: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  isSimulated?: boolean;
}> {
  const amountInPaise = toPaise(amountInINR);

  // In production, real keys are strictly mandatory
  if (process.env.NODE_ENV === "production" && !isRazorpayConfigured()) {
    throw new Error("Payment gateway is not configured for production transactions.");
  }

  // Development sandbox fallback ONLY when NOT in production AND Razorpay not configured
  if (process.env.NODE_ENV !== "production" && !isRazorpayConfigured()) {
    const simulatedOrderId = `order_sim_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    return {
      orderId: simulatedOrderId,
      amount: amountInPaise,
      currency: "INR",
      keyId: "rzp_test_simulator",
      isSimulated: true,
    };
  }

  const razorpay = getRazorpayInstance();
  const order = await razorpay.orders.create({
    amount: amountInPaise,
    currency: "INR",
    receipt,
    notes: notes || {},
  });

  return {
    orderId: order.id,
    amount: typeof order.amount === "number" ? order.amount : Number(order.amount),
    currency: order.currency,
    keyId: process.env.RAZORPAY_KEY_ID || KEY_ID,
    isSimulated: false,
  };
}

/**
 * Fetch an existing Razorpay order to check if it is still unpaid ("created").
 */
export async function fetchRazorpayOrder(orderId: string): Promise<{
  id: string;
  status: string;
  amount: number;
  currency: string;
} | null> {
  if (process.env.NODE_ENV !== "production" && devGatewayAdapter?.fetchOrder) {
    return await devGatewayAdapter.fetchOrder(orderId);
  }
  if (!isRazorpayConfigured() || orderId.startsWith("order_sim_")) {
    return null;
  }
  try {
    const razorpay = getRazorpayInstance();
    const order = await razorpay.orders.fetch(orderId);
    return {
      id: order.id,
      status: order.status,
      amount: typeof order.amount === "number" ? order.amount : Number(order.amount),
      currency: order.currency,
    };
  } catch (error) {
    console.error("Failed to fetch Razorpay order status:", error);
    return null;
  }
}

/**
 * List refunds already created on Razorpay for a payment (used for reconciliation before retry).
 */
export async function fetchPaymentRefunds(paymentId: string): Promise<
  Array<{
    id: string;
    status: string;
    notes?: Record<string, any>;
    receipt?: string | null;
    amount?: number;
  }>
> {
  if (process.env.NODE_ENV !== "production" && devGatewayAdapter?.fetchPaymentRefunds) {
    return await devGatewayAdapter.fetchPaymentRefunds(paymentId);
  }
  if (!isRazorpayConfigured() || paymentId.startsWith("pay_sim_")) {
    return [];
  }
  try {
    const razorpay = getRazorpayInstance();
    const result = await razorpay.payments.fetchMultipleRefund(paymentId);
    return (result?.items || []).map((item) => ({
      id: item.id,
      status: item.status,
      notes: item.notes as Record<string, any> | undefined,
      receipt: item.receipt ?? null,
      amount: item.amount,
    }));
  } catch (error) {
    console.error("Failed to fetch payment refunds from Razorpay:", error);
    return [];
  }
}

/**
 * Verify Razorpay payment signature
 * The simulator path works ONLY when NODE_ENV !== "production" AND Razorpay is not configured.
 */
export function verifyRazorpaySignature({
  orderId,
  paymentId,
  signature,
}: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  // Simulator bypass ONLY when NOT in production AND Razorpay is NOT configured
  if (process.env.NODE_ENV !== "production" && !isRazorpayConfigured()) {
    if (orderId.startsWith("order_sim_")) {
      return true;
    }
  }

  // Strict HMAC signature verification
  try {
    if (!KEY_SECRET) {
      return false;
    }
    const text = `${orderId}|${paymentId}`;
    const generated_signature = crypto
      .createHmac("sha256", KEY_SECRET)
      .update(text)
      .digest("hex");

    return generated_signature === signature;
  } catch (error) {
    console.error("Signature verification error:", error);
    return false;
  }
}

/**
 * Verify Razorpay webhook signature
 */
export function verifyWebhookSignature({
  body,
  signature,
}: {
  body: string;
  signature: string;
}): boolean {
  try {
    assertProductionSecrets();
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || WEBHOOK_SECRET;
    if (!secret) return false;

    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(body)
      .digest("hex");

    return expectedSignature === signature;
  } catch (error) {
    console.error("Webhook signature verification error:", error);
    return false;
  }
}

/**
 * Process a refund through Razorpay Test API or development fallback
 */
export async function executeRazorpayRefund({
  paymentId,
  amountInINR,
  notes,
  idempotencyKey,
}: {
  paymentId: string;
  amountInINR: number;
  notes?: Record<string, string>;
  idempotencyKey?: string;
}): Promise<{ success: boolean; refundId: string; message?: string }> {
  if (process.env.NODE_ENV !== "production" && devGatewayAdapter?.executeRefund) {
    return await devGatewayAdapter.executeRefund({ paymentId, amountInINR, notes, idempotencyKey });
  }

  const amountInPaise = toPaise(amountInINR);

  // Simulator path ONLY when NOT in production AND Razorpay is not configured
  if (process.env.NODE_ENV !== "production" && !isRazorpayConfigured()) {
    const simulatedRefundId = `rfnd_sim_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    return {
      success: true,
      refundId: simulatedRefundId,
      message: "Refund processed successfully via development test gateway.",
    };
  }

  try {
    const razorpay = getRazorpayInstance();
    const refundPayload: any = {
      amount: amountInPaise,
      notes: notes || {},
    };

    if (idempotencyKey) {
      refundPayload.receipt = idempotencyKey;
    }

    const refund = await razorpay.payments.refund(paymentId, refundPayload);

    return {
      success: true,
      refundId: refund.id,
      message: "Refund processed successfully via Razorpay.",
    };
  } catch (error: any) {
    console.error("Razorpay refund error:", error);
    return {
      success: false,
      refundId: "",
      message: error?.error?.description || error.message || "Failed to process refund with Razorpay.",
    };
  }
}
