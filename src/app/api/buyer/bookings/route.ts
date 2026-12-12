import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { refreshAllOpenDeals } from "@/server/services/dealService";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    // Refresh deals so statuses reflect deadlines & counts
    await refreshAllOpenDeals().catch(() => {});

    const bookings = await prisma.booking.findMany({
      where: { userId: session.id },
      include: {
        deal: {
          include: {
            car: { include: { brand: true } },
            city: true,
            dealer: true,
            bookings: {
              where: { paymentStatus: "PAID" },
              select: { id: true },
            },
          },
        },
        payments: {
          orderBy: { createdAt: "desc" },
        },
        refund: true,
        excessPayments: {
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const mapped = bookings.map((b) => {
      const deal = b.deal;
      const joinedCount = deal.bookings.length;
      const savings = deal.normalPrice - deal.groupPrice;
      const progressPercent = Math.min(100, Math.round((joinedCount / deal.targetBuyers) * 100));

      return {
        id: b.id,
        amountPaid: b.amountPaid,
        paymentStatus: b.paymentStatus,
        razorpayPaymentId: b.razorpayPaymentId,
        paidAt: b.paidAt,
        priceChangeRefundUntil: b.priceChangeRefundUntil,
        createdAt: b.createdAt,
        deal: {
          id: deal.id,
          normalPrice: deal.normalPrice,
          groupPrice: deal.groupPrice,
          savings,
          targetBuyers: deal.targetBuyers,
          joinedCount,
          progressPercent,
          deadline: deal.deadline,
          status: deal.status,
          unlockedAt: deal.unlockedAt,
          car: deal.car,
          city: deal.city,
          dealer: {
            showroomName: deal.dealer.showroomName,
            address: deal.dealer.address,
            phone: deal.dealer.phone,
          },
        },
        payments: b.payments,
        refund: b.refund,
        excessPayments: b.excessPayments,
      };
    });

    return NextResponse.json({ success: true, bookings: mapped });
  } catch (error: any) {
    console.error("Fetch buyer bookings error:", error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
