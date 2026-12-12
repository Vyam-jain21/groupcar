import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { calculatePriceBreakdown } from "@/lib/currency";
import { refreshDealStatus } from "@/server/services/dealService";
import { mapPublicDeal } from "@/lib/publicDeal";
import { isRazorpayTestMode } from "@/lib/razorpay";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  try {
    const { id } = params;

    // Refresh deal status
    await refreshDealStatus(id).catch(() => {});

    const deal = await prisma.deal.findUnique({
      where: { id },
      include: {
        car: {
          include: { brand: true },
        },
        city: true,
        dealer: {
          select: {
            id: true,
            name: true,
            showroomName: true,
            address: true,
            phone: true,
            approvalStatus: true,
          },
        },
        quotations: {
          where: { status: "APPROVED" },
          take: 1,
        },
        bookings: {
          where: { paymentStatus: "PAID" },
          select: {
            id: true,
          },
        },
      },
    });

    if (!deal) {
      return NextResponse.json({ success: false, message: "Deal not found" }, { status: 404 });
    }

    const session = await getSession();
    let userBooking = null;

    if (session) {
      userBooking = await prisma.booking.findUnique({
        where: {
          userId_dealId: {
            userId: session.id,
            dealId: deal.id,
          },
        },
        include: {
          refund: true,
        },
      });
    }

    const publicDeal = mapPublicDeal(deal);

    // Parse specs JSON safely
    let parsedSpecs = {};
    try {
      parsedSpecs = JSON.parse(deal.car.specifications);
    } catch {
      parsedSpecs = { info: deal.car.specifications };
    }

    let parsedGallery: string[] = [];
    try {
      if (deal.car.galleryUrls) {
        parsedGallery = JSON.parse(deal.car.galleryUrls);
      }
    } catch {
      parsedGallery = [];
    }

    // Always include main image in gallery if not present
    if (!parsedGallery.includes(deal.car.imageUrl)) {
      parsedGallery.unshift(deal.car.imageUrl);
    }

    const priceBreakdown = calculatePriceBreakdown(deal.normalPrice, deal.groupPrice, deal.bookingAmount);
    const isTestMode = isRazorpayTestMode();

    return NextResponse.json({
      success: true,
      isTestMode,
      deal: {
        ...publicDeal,
        isTestMode,
        specifications: parsedSpecs,
        gallery: parsedGallery,
        priceBreakdown,
        userBooking: userBooking
          ? {
              id: userBooking.id,
              paymentStatus: userBooking.paymentStatus,
              amountPaid: userBooking.amountPaid,
              razorpayPaymentId: userBooking.razorpayPaymentId,
              paidAt: userBooking.paidAt,
              refund: userBooking.refund,
            }
          : null,
      },
    });
  } catch (error: any) {
    console.error("Deal fetch error:", error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
