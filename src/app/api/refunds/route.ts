import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { requestBuyerRefund } from "@/server/services/bookingService";

const buyerRefundSchema = z.object({
  bookingId: z.string().min(1, "Booking ID is required"),
  reason: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = buyerRefundSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { bookingId, reason } = parsed.data;

    const refund = await requestBuyerRefund({
      userId: session.id,
      bookingId,
      reason,
    });

    return NextResponse.json({ success: true, refund });
  } catch (error: any) {
    console.error("Refund request error:", error);
    return NextResponse.json({ success: false, message: error.message || "Failed to submit refund request." }, { status: 400 });
  }
}
