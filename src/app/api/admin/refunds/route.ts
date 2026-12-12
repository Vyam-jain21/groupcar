import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { processAdminRefund, processAdminExcessRefund } from "@/server/services/bookingService";

const adminRefundSchema = z
  .object({
    refundId: z.string().min(1).optional(),
    excessPaymentId: z.string().min(1).optional(),
  })
  .refine((data) => Boolean(data.refundId || data.excessPaymentId), {
    message: "Refund ID or Excess Payment ID is required",
  });

export async function GET() {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, message: "Forbidden: Admin access required." }, { status: 403 });
    }

    const [refunds, excessPayments] = await Promise.all([
      prisma.refund.findMany({
        include: {
          booking: {
            include: {
              user: { select: { id: true, name: true, phone: true } },
              deal: {
                include: {
                  car: true,
                  city: true,
                },
              },
              payments: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.excessPayment.findMany({
        include: {
          booking: {
            include: {
              user: { select: { id: true, name: true, phone: true } },
              deal: {
                include: {
                  car: true,
                  city: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({ success: true, refunds, excessPayments });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, message: "Forbidden: Admin access required." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = adminRefundSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { refundId, excessPaymentId } = parsed.data;

    const result = excessPaymentId
      ? await processAdminExcessRefund({
          adminUserId: session.id,
          excessPaymentId,
        })
      : await processAdminRefund({
          adminUserId: session.id,
          refundId: refundId!,
        });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Admin refund processing error:", error);
    return NextResponse.json({ success: false, message: error.message || "Failed to process refund." }, { status: 400 });
  }
}
