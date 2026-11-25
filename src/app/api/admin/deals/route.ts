import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAuditEvent } from "@/lib/audit";
import { transitionDealToTerminalState } from "@/server/services/dealService";

const createDealSchema = z.object({
  carId: z.string().min(1, "Car ID is required"),
  dealerId: z.string().min(1, "Dealer ID is required"),
  cityId: z.string().min(1, "City ID is required"),
  normalPrice: z.number().int().positive("Normal price must be a positive integer"),
  groupPrice: z.number().int().positive("Group price must be a positive integer"),
  targetBuyers: z.number().int().positive("Target buyers must be a positive integer"),
  bookingAmount: z.number().int().positive().optional().default(5000),
  deadlineDays: z.number().int().positive().optional().default(14),
  dealConditions: z.string().optional(),
  isFeatured: z.boolean().optional().default(false),
});

const patchDealSchema = z.object({
  dealId: z.string().min(1, "Deal ID is required"),
  status: z.enum(["DRAFT", "OPEN", "UNLOCKED", "EXPIRED", "CANCELLED"], {
    errorMap: () => ({ message: "Status must be DRAFT, OPEN, UNLOCKED, EXPIRED, or CANCELLED" }),
  }),
  reason: z.string().optional(),
});

export async function GET() {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    const deals = await prisma.deal.findMany({
      include: {
        car: { include: { brand: true } },
        city: true,
        dealer: true,
        bookings: {
          select: { id: true, paymentStatus: true, amountPaid: true },
        },
        quotations: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, deals });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = createDealSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const {
      carId,
      dealerId,
      cityId,
      normalPrice,
      groupPrice,
      targetBuyers,
      bookingAmount,
      deadlineDays,
      dealConditions,
      isFeatured,
    } = parsed.data;

    const deadline = new Date();
    deadline.setDate(deadline.getDate() + deadlineDays);

    const deal = await prisma.deal.create({
      data: {
        carId,
        dealerId,
        cityId,
        normalPrice,
        groupPrice,
        targetBuyers,
        bookingAmount,
        deadline,
        status: "OPEN",
        dealConditions: dealConditions || "Standard GroupCar Terms Apply. Refundable booking deposit.",
        isFeatured,
      },
      include: { car: true, city: true },
    });

    await logAuditEvent({
      actorId: session.id,
      action: "DEAL_CREATED",
      entityType: "Deal",
      entityId: deal.id,
      metadata: { car: deal.car.model, city: deal.city.name, targetBuyers },
    });

    return NextResponse.json({ success: true, deal });
  } catch (error: any) {
    console.error("Deal creation error:", error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = patchDealSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { dealId, status: newStatus, reason } = parsed.data;

    const existingDeal = await prisma.deal.findUnique({
      where: { id: dealId },
    });

    if (!existingDeal) {
      return NextResponse.json({ success: false, message: "Deal not found" }, { status: 404 });
    }

    const currentStatus = existingDeal.status;

    // Reject transitions on terminal states
    if (currentStatus === "EXPIRED" || currentStatus === "CANCELLED") {
      return NextResponse.json(
        {
          success: false,
          message: `Cannot change status of a terminal deal. Current status is ${currentStatus}.`,
        },
        { status: 400 }
      );
    }

    // Reject invalid transitions (e.g. UNLOCKED cannot go back to OPEN or DRAFT)
    if (currentStatus === "UNLOCKED" && (newStatus === "OPEN" || newStatus === "DRAFT")) {
      return NextResponse.json(
        {
          success: false,
          message: `Invalid transition: An UNLOCKED deal cannot be moved back to ${newStatus}.`,
        },
        { status: 400 }
      );
    }

    // If new status is terminal (EXPIRED or CANCELLED), call shared terminal-state function
    if (newStatus === "EXPIRED" || newStatus === "CANCELLED") {
      const updatedDeal = await transitionDealToTerminalState({
        dealId,
        targetStatus: newStatus,
        reason: reason || `Deal marked ${newStatus} by admin`,
        actorId: session.id,
      });

      return NextResponse.json({ success: true, deal: updatedDeal });
    }

    // For other valid transitions (e.g. DRAFT -> OPEN, OPEN -> UNLOCKED)
    const updated = await prisma.$transaction(async (tx) => {
      const deal = await tx.deal.update({
        where: { id: dealId },
        data: {
          status: newStatus,
          ...(newStatus === "UNLOCKED" && !existingDeal.unlockedAt ? { unlockedAt: new Date() } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: session.id,
          action: "DEAL_STATUS_OVERRIDE",
          entityType: "Deal",
          entityId: deal.id,
          metadata: JSON.stringify({ previousStatus: currentStatus, newStatus, reason }),
        },
      });

      return deal;
    });

    return NextResponse.json({ success: true, deal: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
