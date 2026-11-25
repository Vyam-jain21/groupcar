import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAuditEvent } from "@/lib/audit";

const quotationSchema = z.object({
  dealId: z.string().min(1, "Deal ID is required"),
  proposedPrice: z.number().int().positive("Proposed price must be a positive integer"),
  offerValidityDays: z.number().int().positive().optional().default(14),
  vehiclesCovered: z.number().int().positive().optional().default(20),
  includedBenefits: z.string().optional(),
  excludedCharges: z.string().optional(),
  terms: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || (session.role !== "DEALER" && session.role !== "ADMIN")) {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = quotationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const {
      dealId,
      proposedPrice,
      offerValidityDays,
      vehiclesCovered,
      includedBenefits,
      excludedCharges,
      terms,
    } = parsed.data;

    // Determine dealer and verify APPROVED status
    let dealer = null;
    if (session.dealerId) {
      dealer = await prisma.dealer.findUnique({ where: { id: session.dealerId } });
    } else {
      dealer = await prisma.dealer.findUnique({ where: { userId: session.id } });
    }

    if (!dealer && session.role !== "ADMIN") {
      return NextResponse.json({ success: false, message: "Dealer record not linked." }, { status: 400 });
    }

    if (dealer && dealer.approvalStatus !== "APPROVED") {
      return NextResponse.json(
        { success: false, message: "Dealership account is not approved or is suspended." },
        { status: 403 }
      );
    }

    const dealerId = dealer ? dealer.id : session.dealerId!;

    // Fetch the deal to verify ownership, OPEN status, and price constraints
    const deal = await prisma.deal.findUnique({
      where: { id: dealId },
    });

    if (!deal) {
      return NextResponse.json({ success: false, message: "Deal not found." }, { status: 404 });
    }

    // Require that the deal belongs to the logged-in dealer (unless ADMIN)
    if (session.role === "DEALER" && deal.dealerId !== dealerId) {
      return NextResponse.json(
        { success: false, message: "Deal does not belong to your dealership." },
        { status: 403 }
      );
    }

    // Only allow quotations on OPEN deals
    if (deal.status !== "OPEN") {
      return NextResponse.json(
        { success: false, message: `Quotations can only be submitted for OPEN deals. Current status: ${deal.status}.` },
        { status: 400 }
      );
    }

    // Validate proposedPrice (not above normalPrice)
    if (proposedPrice >= deal.normalPrice) {
      return NextResponse.json(
        {
          success: false,
          message: `Proposed group price (₹${proposedPrice}) must be lower than the normal ex-showroom price (₹${deal.normalPrice}).`,
        },
        { status: 400 }
      );
    }

    const validityDate = new Date();
    validityDate.setDate(validityDate.getDate() + offerValidityDays);

    const quotation = await prisma.dealerQuotation.create({
      data: {
        dealerId,
        dealId,
        proposedPrice,
        vehiclesCovered,
        offerValidity: validityDate,
        includedBenefits: includedBenefits || "Standard Dealership Warranty + Basic Accessories Kit",
        excludedCharges: excludedCharges || "Fastag, Extended Warranty",
        terms: terms || "Prices valid for vehicle delivery within 30 days of allocation.",
        status: "PENDING",
      },
    });

    // Also update Deal proposed price
    await prisma.deal.update({
      where: { id: dealId },
      data: { dealerProposedPrice: proposedPrice },
    });

    await logAuditEvent({
      actorId: session.id,
      action: "QUOTATION_SUBMITTED",
      entityType: "DealerQuotation",
      entityId: quotation.id,
      metadata: { proposedPrice, dealId },
    });

    return NextResponse.json({ success: true, quotation });
  } catch (error: any) {
    console.error("Dealer quotation error:", error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
