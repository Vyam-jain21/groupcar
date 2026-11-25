import { NextResponse } from "next/server";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { markBookingPaid } from "@/server/services/bookingService";
import { prisma } from "@/lib/prisma";
import { toPaise } from "@/lib/currency";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature");

    if (!signature) {
      return NextResponse.json({ success: false, message: "Missing Razorpay webhook signature header." }, { status: 400 });
    }

    const isValid = verifyWebhookSignature({
      body: rawBody,
      signature,
    });

    if (!isValid) {
      return NextResponse.json({ success: false, message: "Invalid webhook signature." }, { status: 400 });
    }

    const payload = JSON.parse(rawBody);
    const event = payload.event;

    // Handle payment.captured or order.paid events
    if (event === "payment.captured" || event === "order.paid") {
      const paymentEntity = payload.payload?.payment?.entity;
      const orderId = paymentEntity?.order_id;
      const paymentId = paymentEntity?.id;
      const webhookAmountInPaise = Number(paymentEntity?.amount || 0);
      const notes = paymentEntity?.notes || {};
      const bookingId = notes.bookingId;

      if (!bookingId || !orderId || !paymentId) {
        return NextResponse.json({ status: "ignored", message: "Missing required booking identifiers in webhook notes." });
      }

      // Verify booking exists
      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
      });

      if (!booking) {
        return NextResponse.json({ status: "ignored", message: "Booking not found." });
      }

      // Verify webhook order_id matches booking's razorpayOrderId
      if (booking.razorpayOrderId && booking.razorpayOrderId !== orderId) {
        console.error(`Webhook order mismatch: expected ${booking.razorpayOrderId}, received ${orderId}`);
        return NextResponse.json({ success: false, message: "Order ID mismatch." }, { status: 400 });
      }

      // Verify webhook amount matches booking.amountPaid (in paise)
      const expectedAmountInPaise = toPaise(booking.amountPaid);
      if (webhookAmountInPaise > 0 && webhookAmountInPaise !== expectedAmountInPaise) {
        console.error(`Webhook amount mismatch: expected ${expectedAmountInPaise}, received ${webhookAmountInPaise}`);
        return NextResponse.json({ success: false, message: "Payment amount mismatch." }, { status: 400 });
      }

      // Call markBookingPaid directly with already-verified status
      await markBookingPaid({
        bookingId,
        orderId,
        paymentId,
        amount: booking.amountPaid,
        isWebhook: true,
      });
    }

    return NextResponse.json({ status: "ok" });
  } catch (error: any) {
    console.error("Razorpay webhook processing error:", error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
