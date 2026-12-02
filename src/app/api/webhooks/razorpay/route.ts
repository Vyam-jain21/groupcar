import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { markBookingPaid } from "@/server/services/bookingService";
import { prisma } from "@/lib/prisma";
import { toPaise } from "@/lib/currency";

const webhookPayloadSchema = z
  .object({
    event: z.string().min(1, "Webhook event is required"),
    payload: z
      .object({
        payment: z
          .object({
            entity: z
              .object({
                id: z.string().optional(),
                order_id: z.string().optional(),
                amount: z.union([z.number(), z.string()]).optional(),
                notes: z.record(z.any()).optional(),
              })
              .passthrough()
              .optional(),
          })
          .optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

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

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ success: false, message: "Invalid JSON payload." }, { status: 400 });
    }

    const parsed = webhookPayloadSchema.safeParse(rawJson);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || "Invalid webhook payload." },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    const event = payload.event;

    // Handle payment.captured or order.paid events
    if (event === "payment.captured" || event === "order.paid") {
      const paymentEntity = payload.payload?.payment?.entity;
      const orderId = paymentEntity?.order_id;
      const paymentId = paymentEntity?.id;
      const webhookAmountInPaise = paymentEntity?.amount !== undefined ? Number(paymentEntity.amount) : undefined;
      const notes = paymentEntity?.notes || {};
      const bookingId = typeof notes.bookingId === "string" ? notes.bookingId : undefined;

      if (!bookingId || !orderId || !paymentId) {
        return NextResponse.json({ status: "ignored", message: "Missing required booking identifiers in webhook notes." });
      }

      // Verify booking exists along with all issued BookingOrders
      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: { orders: true },
      });

      if (!booking) {
        return NextResponse.json({ status: "ignored", message: "Booking not found." });
      }

      // Verify webhook order_id matches ANY BookingOrder of this booking (or booking.razorpayOrderId)
      const validOrderIds = new Set<string>(booking.orders.map((o) => o.razorpayOrderId));
      if (booking.razorpayOrderId) {
        validOrderIds.add(booking.razorpayOrderId);
      }
      if (!validOrderIds.has(orderId)) {
        console.error(`Webhook order mismatch for booking ${bookingId}: received ${orderId}`);
        return NextResponse.json({ success: false, message: "Order ID mismatch." }, { status: 400 });
      }

      // Verify webhook amount matches booking.amountPaid (in paise)
      const expectedAmountInPaise = toPaise(booking.amountPaid);
      if (webhookAmountInPaise !== undefined && webhookAmountInPaise !== expectedAmountInPaise) {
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
