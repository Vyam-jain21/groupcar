import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getSession();
    if (!session || (session.role !== "DEALER" && session.role !== "ADMIN")) {
      return NextResponse.json({ success: false, message: "Unauthorized. Dealer access required." }, { status: 403 });
    }

    let dealerId = session.dealerId;
    if (session.role === "DEALER") {
      let dealer = null;
      if (dealerId) {
        dealer = await prisma.dealer.findUnique({ where: { id: dealerId } });
      } else {
        dealer = await prisma.dealer.findUnique({ where: { userId: session.id } });
        dealerId = dealer?.id || null;
      }

      if (!dealer || dealer.approvalStatus !== "APPROVED") {
        return NextResponse.json(
          { success: false, message: "Dealership account is not approved or is suspended." },
          { status: 403 }
        );
      }
    } else if (!dealerId) {
      const dealer = await prisma.dealer.findUnique({
        where: { userId: session.id },
      });
      dealerId = dealer?.id || null;
    }

    if (!dealerId && session.role !== "ADMIN") {
      return NextResponse.json({ success: false, message: "No dealer profile linked." }, { status: 404 });
    }

    const deals = await prisma.deal.findMany({
      where: session.role === "ADMIN" ? {} : { dealerId: dealerId! },
      include: {
        car: { include: { brand: true } },
        city: true,
        dealer: true,
        bookings: {
          where: { paymentStatus: "PAID" },
          select: { id: true },
        },
        quotations: {
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const mapped = deals.map((d) => ({
      ...d,
      joinedCount: d.bookings.length,
      progressPercent: Math.min(100, Math.round((d.bookings.length / d.targetBuyers) * 100)),
    }));

    return NextResponse.json({ success: true, deals: mapped });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
