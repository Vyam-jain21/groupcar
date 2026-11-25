import { prisma } from "@/lib/prisma";
import { logAuditEvent } from "@/lib/audit";
import { createInAppNotification } from "@/lib/notifications";
import { formatINR } from "@/lib/currency";

/**
 * Shared logic for transitioning a deal to EXPIRED or CANCELLED
 * Sets bookings to REFUND_ELIGIBLE, initializes refunds, and notifies buyers
 */
export async function transitionDealToTerminalState({
  dealId,
  targetStatus, // 'EXPIRED' | 'CANCELLED'
  reason,
  actorId,
}: {
  dealId: string;
  targetStatus: "EXPIRED" | "CANCELLED";
  reason: string;
  actorId?: string | null;
}) {
  return await prisma.$transaction(async (tx) => {
    const deal = await tx.deal.findUnique({
      where: { id: dealId },
      include: {
        car: true,
        city: true,
        dealer: { include: { user: true } },
        bookings: {
          where: {
            paymentStatus: { in: ["PAID", "REFUND_ELIGIBLE", "REFUND_REQUESTED"] },
          },
        },
      },
    });

    if (!deal) {
      throw new Error("Deal not found.");
    }

    const updatedDeal = await tx.deal.update({
      where: { id: dealId },
      data: { status: targetStatus },
    });

    for (const booking of deal.bookings) {
      // Transition paymentStatus to REFUND_ELIGIBLE if not already requested/processed
      if (booking.paymentStatus === "PAID") {
        await tx.booking.update({
          where: { id: booking.id },
          data: { paymentStatus: "REFUND_ELIGIBLE" },
        });
      }

      // Check existing refund record
      const existingRefund = await tx.refund.findUnique({
        where: { bookingId: booking.id },
      });

      if (!existingRefund) {
        await tx.refund.create({
          data: {
            bookingId: booking.id,
            amount: booking.amountPaid,
            reason,
            status: "REFUND_ELIGIBLE",
          },
        });
      }

      await tx.notification.create({
        data: {
          userId: booking.userId,
          title: `Deal ${targetStatus === "CANCELLED" ? "Cancelled" : "Expired"}: ${deal.car.model}`,
          message: `The group deal for ${deal.car.model} is now ${targetStatus.toLowerCase()}. Your booking deposit of ${formatINR(
            booking.amountPaid
          )} is 100% refundable. You can request your refund in your Dashboard.`,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: actorId || null,
        action: `DEAL_${targetStatus}`,
        entityType: "Deal",
        entityId: dealId,
        metadata: JSON.stringify({
          previousStatus: deal.status,
          targetStatus,
          reason,
          refundEligibleBookingsCount: deal.bookings.length,
        }),
      },
    });

    return updatedDeal;
  });
}

/**
 * Check and update deal status based on deadline or target count
 */
export async function refreshDealStatus(dealId: string) {
  const deal = await prisma.deal.findUnique({
    where: { id: dealId },
    include: {
      car: true,
      city: true,
      dealer: { include: { user: true } },
      bookings: {
        where: { paymentStatus: "PAID" },
      },
    },
  });

  if (!deal) return null;

  const now = new Date();
  const paidCount = deal.bookings.length;

  // Rule 3: Target reached while still OPEN -> UNLOCK
  if (deal.status === "OPEN" && paidCount >= deal.targetBuyers) {
    return await prisma.$transaction(async (tx) => {
      const updatedDeal = await tx.deal.update({
        where: { id: dealId },
        data: {
          status: "UNLOCKED",
          unlockedAt: now,
        },
      });

      // Record platform commission per unlocked car deal (Requirement 10)
      const commissionAmount = 2500; // Flat platform facilitation fee in INR per car
      const existingCommission = await tx.commission.findFirst({
        where: { dealId, dealerId: deal.dealerId },
      });
      if (!existingCommission) {
        await tx.commission.create({
          data: {
            dealId,
            dealerId: deal.dealerId,
            amount: commissionAmount * deal.targetBuyers,
            status: "PENDING",
          },
        });
      }

      // Audit log
      await tx.auditLog.create({
        data: {
          action: "DEAL_UNLOCKED",
          entityType: "Deal",
          entityId: dealId,
          metadata: JSON.stringify({
            targetBuyers: deal.targetBuyers,
            paidCount,
            unlockedAt: now.toISOString(),
          }),
        },
      });

      // Notify all paid buyers
      for (const booking of deal.bookings) {
        await tx.notification.create({
          data: {
            userId: booking.userId,
            title: `🎉 Group Deal Unlocked: ${deal.car.model}!`,
            message: `Congratulations! The target of ${deal.targetBuyers} buyers has been reached for the ${deal.car.model} in ${deal.city.name}. The dealership has been notified to prepare handover instructions.`,
          },
        });
      }

      // Notify dealership
      if (deal.dealer?.user?.id) {
        await tx.notification.create({
          data: {
            userId: deal.dealer.user.id,
            title: `🎯 Group Deal Unlocked: ${deal.car.model}`,
            message: `Group deal #${deal.id.substring(0, 8)} has reached its target of ${deal.targetBuyers} confirmed buyers. You can now view buyer details in your portal.`,
          },
        });
      }

      return updatedDeal;
    });
  }

  // Rule 4: Deadline passed while OPEN and target NOT reached -> EXPIRE
  if (deal.status === "OPEN" && deal.deadline < now && paidCount < deal.targetBuyers) {
    return await transitionDealToTerminalState({
      dealId,
      targetStatus: "EXPIRED",
      reason: "Deal deadline passed without reaching target buyer threshold.",
    });
  }

  return deal;
}

/**
 * Recalculate all active deals across the platform
 */
export async function refreshAllOpenDeals() {
  const openDeals = await prisma.deal.findMany({
    where: { status: "OPEN" },
    select: { id: true },
  });

  for (const deal of openDeals) {
    await refreshDealStatus(deal.id);
  }
}
