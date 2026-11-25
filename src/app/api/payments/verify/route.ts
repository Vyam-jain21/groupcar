import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { confirmBookingPayment } from "@/server/services/bookingService";

const verifySchema = z.object({
  bookingId: z.string().min(1, "Booking ID is required"),
  orderId: z.string().min(1, "Order ID is required"),
  paymentId: z.string().min(1, "Payment ID is required"),
  signature: z.string().min(1, "Payment signature is required"),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ success: false, message: "Unauthorized. Please log in." }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || "Invalid payment payload." },
        { status: 400 }
      );
    }

    const { bookingId, orderId, paymentId, signature } = parsed.data;

    const result = await confirmBookingPayment({
      bookingId,
      orderId,
      paymentId,
      signature,
      expectedUserId: session.id, // Require booking belongs to current session user
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Payment verification route error:", error);
    return NextResponse.json(
      { success: false, message: error.message || "Payment verification failed." },
      { status: 400 }
    );
  }
}
