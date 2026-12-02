import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { confirmBookingPayment } from "@/server/services/bookingService";

const simulateSchema = z.object({
  bookingId: z.string().min(1, "Booking ID is required"),
  orderId: z.string().min(1, "Order ID is required"),
});

export async function POST(req: Request) {
  // Fix 1: Return 403 whenever NODE_ENV === 'production', regardless of any env flag
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, message: "Payment simulator is disabled in production environment." },
      { status: 403 }
    );
  }

  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ success: false, message: "Unauthorized. Please log in." }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = simulateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || "Invalid request body." },
        { status: 400 }
      );
    }

    const { bookingId, orderId } = parsed.data;

    const simulatedPaymentId = `pay_sim_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    const simulatedSignature = `sig_sim_${Date.now()}_valid`;

    const result = await confirmBookingPayment({
      bookingId,
      orderId,
      paymentId: simulatedPaymentId,
      signature: simulatedSignature,
      expectedUserId: session.id,
    });

    if (!result.success) {
      return NextResponse.json(result);
    }

    return NextResponse.json({
      ...result,
      isSimulated: true,
      notice: "DEV MODE PAYMENT SIMULATOR: Verified and processed successfully.",
    });
  } catch (error: any) {
    console.error("Payment simulation error:", error);
    return NextResponse.json({ success: false, message: error.message || "Simulation failed." }, { status: 400 });
  }
}
