import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session || (session.role !== "DEALER" && session.role !== "ADMIN")) {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    // Fix 7: Require dealer.approvalStatus === "APPROVED" for all dealer actions
    if (session.role === "DEALER") {
      let dealer = null;
      if (session.dealerId) {
        dealer = await prisma.dealer.findUnique({ where: { id: session.dealerId } });
      } else {
        dealer = await prisma.dealer.findUnique({ where: { userId: session.id } });
      }

      if (!dealer || dealer.approvalStatus !== "APPROVED") {
        return NextResponse.json(
          { success: false, message: "Dealership account is not approved or is suspended." },
          { status: 403 }
        );
      }
    }

    const { searchParams } = new URL(req.url);
    const dealId = searchParams.get("dealId");

    if (!dealId) {
      return NextResponse.json({ success: false, message: "Deal ID is required." }, { status: 400 });
    }

    const deal = await prisma.deal.findUnique({
      where: { id: dealId },
      include: {
        car: true,
        city: true,
        dealer: true,
      },
    });

    if (!deal) {
      return NextResponse.json({ success: false, message: "Deal not found" }, { status: 404 });
    }

    // Role check: Dealer can only view if assigned to this deal, and only if deal is UNLOCKED
    if (session.role === "DEALER") {
      let dealerId = session.dealerId;
      if (!dealerId) {
        const d = await prisma.dealer.findUnique({ where: { userId: session.id } });
        dealerId = d?.id;
      }
      if (deal.dealerId !== dealerId) {
        return NextResponse.json({ success: false, message: "Unauthorized access to unrelated dealership deal." }, { status: 403 });
      }

      if (deal.status !== "UNLOCKED") {
        return NextResponse.json({
          success: false,
          message: "Buyer contact details are strictly protected and only released once the deal reaches target and is UNLOCKED.",
        }, { status: 403 });
      }
    }

    // Fix 11: Dealer buyer lists must include only bookings with consent
    const bookings = await prisma.booking.findMany({
      where: {
        dealId,
        paymentStatus: "PAID",
        consentAt: { not: null },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          },
        },
      },
      orderBy: { paidAt: "asc" },
    });

    return NextResponse.json({
      success: true,
      deal: {
        id: deal.id,
        carModel: deal.car.model,
        variant: deal.car.variant,
        cityName: deal.city.name,
        groupPrice: deal.groupPrice,
        status: deal.status,
      },
      buyers: bookings.map((b, index) => ({
        bookingId: b.id,
        sequence: index + 1,
        customerName: b.user.name,
        phone: b.user.phone,
        email: b.user.email || "N/A",
        bookingAmount: b.amountPaid,
        paidAt: b.paidAt,
        consentAt: b.consentAt,
        purchaseReadiness: "Verified Deposit Paid & Dealership Consent Granted",
      })),
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
