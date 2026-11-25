import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatINR } from "@/lib/currency";

const adminQuotationSchema = z.object({
  quotationId: z.string().min(1, "Quotation ID is required"),
  action: z.enum(["APPROVE", "REJECT"], {
    errorMap: () => ({ message: "Action must be either APPROVE or REJECT" }),
  }),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = adminQuotationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { quotationId, action } = parsed.data;

    const quotation = await prisma.dealerQuotation.findUnique({
      where: { id: quotationId },
      include: {
        deal: {
          include: {
            car: true,
            bookings: {
              where: { paymentStatus: "PAID" },
            },
          },
        },
        dealer: true,
      },
    });

    if (!quotation) {
      return NextResponse.json({ success: false, message: "Quotation not found" }, { status: 404 });
    }

    // Only allow action on PENDING quotations
    if (quotation.status !== "PENDING") {
      return NextResponse.json(
        {
          success: false,
          message: `Cannot modify a quotation with status '${quotation.status}'. Only PENDING quotations can be approved or rejected.`,
        },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const q = await tx.dealerQuotation.update({
        where: { id: quotationId },
        data: {
          status: action === "APPROVE" ? "APPROVED" : "REJECTED",
        },
      });

      if (action === "APPROVE") {
        const oldGroupPrice = quotation.deal.groupPrice;
        const newGroupPrice = quotation.proposedPrice;
        const priceChanged = oldGroupPrice !== newGroupPrice;
        const paidBookings = quotation.deal.bookings;

        // Update deal adminApprovedPrice and official groupPrice
        await tx.deal.update({
          where: { id: quotation.dealId },
          data: {
            adminApprovedPrice: quotation.proposedPrice,
            groupPrice: quotation.proposedPrice,
          },
        });

        // If approval changes the deal's groupPrice while paid bookings exist,
        // notify paid buyers of the price change and note refund eligibility.
        if (priceChanged && paidBookings.length > 0) {
          for (const booking of paidBookings) {
            await tx.notification.create({
              data: {
                userId: booking.userId,
                title: `Group Price Updated: ${quotation.deal.car.model}`,
                message: `The group price for ${quotation.deal.car.model} has been revised from ${formatINR(
                  oldGroupPrice
                )} to ${formatINR(
                  newGroupPrice
                )}. If you do not agree with this revised dealer offer, your booking deposit is 100% refundable upon request.`,
              },
            });
          }
        }
      }

      await tx.auditLog.create({
        data: {
          actorId: session.id,
          action: action === "APPROVE" ? "QUOTATION_APPROVED" : "QUOTATION_REJECTED",
          entityType: "DealerQuotation",
          entityId: quotation.id,
          metadata: JSON.stringify({
            dealId: quotation.dealId,
            proposedPrice: quotation.proposedPrice,
            dealer: quotation.dealer.showroomName,
          }),
        },
      });

      return q;
    });

    return NextResponse.json({ success: true, quotation: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
