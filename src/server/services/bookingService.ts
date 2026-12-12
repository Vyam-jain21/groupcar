import { prisma } from "@/lib/prisma";
import {
  createRazorpayOrder,
  verifyRazorpaySignature,
  executeRazorpayRefund,
  fetchRazorpayOrder,
  fetchPaymentRefunds,
  isRazorpayTestMode,
} from "@/lib/razorpay";
import { refreshDealStatus } from "./dealService";
import { logAuditEvent } from "@/lib/audit";
import { createInAppNotification } from "@/lib/notifications";
import { formatINR } from "@/lib/currency";
import { toPaise } from "@/lib/currency";

export async function initiateBooking({
  userId,
  dealId,
  consent,
}: {
  userId: string;
  dealId: string;
  consent: boolean;
}) {
  if (!consent) {
    throw new Error("Consent to share contact details with the dealership upon deal unlock is required.");
  }

  const deal = await prisma.deal.findUnique({
    where: { id: dealId },
    include: { car: true, city: true },
  });

  if (!deal) {
    throw new Error("Deal not found.");
  }

  if (deal.status !== "OPEN") {
    throw new Error(`This deal is currently ${deal.status.toLowerCase()} and cannot accept new bookings.`);
  }

  if (new Date() > deal.deadline) {
    // Automatically transition to expired
    await refreshDealStatus(dealId);
    throw new Error("This deal's registration deadline has passed.");
  }

  // Rule 1: One booking per buyer per deal
  const existingBooking = await prisma.booking.findUnique({
    where: {
      userId_dealId: {
        userId,
        dealId,
      },
    },
  });

  if (existingBooking) {
    if (existingBooking.paymentStatus === "PAID") {
      throw new Error("You have already joined this group deal!");
    }
  }

  // Create or reuse pending booking with consent timestamp
  const booking = existingBooking
    ? await prisma.booking.update({
        where: { id: existingBooking.id },
        data: { consentAt: new Date() },
      })
    : await prisma.booking.create({
        data: {
          userId,
          dealId,
          amountPaid: deal.bookingAmount,
          paymentStatus: "PENDING",
          consentAt: new Date(),
        },
      });

  // Reuse an existing unpaid Razorpay order if Razorpay still reports it as "created"
  if (existingBooking?.razorpayOrderId) {
    const existingOrder = await fetchRazorpayOrder(existingBooking.razorpayOrderId);
    if (
      existingOrder &&
      existingOrder.status === "created" &&
      existingOrder.amount === toPaise(deal.bookingAmount)
    ) {
      return {
        bookingId: booking.id,
        orderId: existingOrder.id,
        amount: existingOrder.amount,
        currency: existingOrder.currency || "INR",
        keyId: process.env.RAZORPAY_KEY_ID || "",
        isSimulated: false,
        isTestMode: isRazorpayTestMode(),
        reusedOrder: true,
        deal: {
          carModel: deal.car.model,
          variant: deal.car.variant,
          cityName: deal.city.name,
          bookingAmount: deal.bookingAmount,
        },
      };
    }
  }

  // Create Razorpay Order
  const order = await createRazorpayOrder({
    amountInINR: deal.bookingAmount,
    receipt: `rcpt_${booking.id.substring(0, 10)}`,
    notes: {
      bookingId: booking.id,
      dealId: deal.id,
      car: deal.car.model,
      city: deal.city.name,
    },
  });

  // Save every created order as a BookingOrder row, keeping booking.razorpayOrderId as the latest order for display
  await prisma.$transaction([
    prisma.bookingOrder.create({
      data: {
        bookingId: booking.id,
        razorpayOrderId: order.orderId,
        amount: deal.bookingAmount,
      },
    }),
    prisma.booking.update({
      where: { id: booking.id },
      data: {
        razorpayOrderId: order.orderId,
      },
    }),
  ]);

  return {
    bookingId: booking.id,
    orderId: order.orderId,
    amount: order.amount,
    currency: order.currency,
    keyId: order.keyId,
    isSimulated: order.isSimulated || false,
    isTestMode: Boolean(order.isSimulated) || isRazorpayTestMode(),
    deal: {
      carModel: deal.car.model,
      variant: deal.car.variant,
      cityName: deal.city.name,
      bookingAmount: deal.bookingAmount,
    },
  };
}

/**
 * Split payment processing logic: marks booking paid and creates payment/refund rows idempotently.
 * Used by /verify route (after signature verification) and webhook (after webhook verification).
 */
export async function markBookingPaid({
  bookingId,
  orderId,
  paymentId,
  signature,
  expectedUserId,
  amount,
  isWebhook = false,
}: {
  bookingId: string;
  orderId: string;
  paymentId: string;
  signature?: string;
  expectedUserId?: string;
  amount?: number;
  isWebhook?: boolean;
}) {
  const CLOSED_DEAL_MESSAGE =
    "This deal is no longer open for bookings. Your payment was captured and your deposit has been marked 100% eligible for refund in your dashboard.";
  const REFUND_STATUSES = ["REFUND_ELIGIBLE", "REFUND_REQUESTED", "REFUND_PROCESSING", "REFUNDED"];

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      deal: {
        include: { car: true, city: true },
      },
      user: true,
      orders: true,
      payments: true,
    },
  });

  if (!booking) {
    throw new Error("Booking record not found.");
  }

  // For client verification, require logged-in user matches booking owner
  if (expectedUserId && booking.userId !== expectedUserId) {
    throw new Error("Unauthorized booking ownership: Logged in user does not own this booking.");
  }

  // Accept payment if orderId matches ANY BookingOrder of this booking (or booking.razorpayOrderId for legacy records)
  const validOrderIds = new Set<string>(booking.orders.map((o) => o.razorpayOrderId));
  if (booking.razorpayOrderId) {
    validOrderIds.add(booking.razorpayOrderId);
  }
  if (!validOrderIds.has(orderId)) {
    throw new Error("Order ID mismatch. Untrusted payment reference.");
  }

  // Validate amount if provided
  if (amount && amount !== booking.amountPaid) {
    throw new Error("Payment amount mismatch.");
  }

  // Helper: record an excess/duplicate capture if this providerPaymentId has not been saved yet
  const recordExcessPaymentIfNew = async (currentDealStatus: string) => {
    const existingByProviderId = await prisma.payment.findUnique({
      where: { providerPaymentId: paymentId },
    });
    if (existingByProviderId || booking.razorpayPaymentId === paymentId) {
      return {
        success: true,
        bookingId: booking.id,
        paymentId,
        dealStatus: currentDealStatus,
        isUnlocked: currentDealStatus === "UNLOCKED",
      };
    }

    const nowCapture = new Date();
    let recorded = false;
    try {
      recorded = await prisma.$transaction(async (tx) => {
        const alreadyInTx = await tx.payment.findUnique({
          where: { providerPaymentId: paymentId },
        });
        if (alreadyInTx) {
          return false;
        }

        await tx.payment.create({
          data: {
            bookingId: booking.id,
            provider: "RAZORPAY",
            providerOrderId: orderId,
            providerPaymentId: paymentId,
            providerSignature: signature || null,
            amount: booking.amountPaid,
            status: "CAPTURED",
            verifiedAt: nowCapture,
          },
        });

        const excess = await tx.excessPayment.create({
          data: {
            bookingId: booking.id,
            providerOrderId: orderId,
            providerPaymentId: paymentId,
            amount: booking.amountPaid,
            reason: "Duplicate payment captured on an already-paid booking.",
            status: "REFUND_ELIGIBLE",
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: booking.userId,
            action: "EXCESS_PAYMENT_RECORDED",
            entityType: "ExcessPayment",
            entityId: excess.id,
            metadata: JSON.stringify({
              bookingId: booking.id,
              orderId,
              paymentId,
              amount: booking.amountPaid,
              isWebhook,
            }),
          },
        });

        await tx.notification.create({
          data: {
            userId: booking.userId,
            title: "Duplicate Payment Detected — Refund Queued",
            message: `We received an extra deposit payment of ${formatINR(
              booking.amountPaid
            )} for ${booking.deal.car.model} in ${booking.deal.city.name} (Ref: ${paymentId}). Your booking spot is already confirmed, and this extra charge has been queued for a full refund.`,
          },
        });

        return true;
      });
    } catch (err: any) {
      // Unique constraint race on providerPaymentId means another simultaneous event just recorded it
      if (err?.code === "P2002") {
        recorded = false;
      } else {
        throw err;
      }
    }

    return {
      success: true,
      bookingId: booking.id,
      paymentId,
      dealStatus: currentDealStatus,
      isUnlocked: currentDealStatus === "UNLOCKED",
      excessPaymentRecorded: recorded,
      ...(recorded
        ? {
            message:
              "Your booking is already confirmed. This duplicate payment has been recorded and queued for a full refund.",
          }
        : {}),
    };
  };

  // Idempotency: If already in any refund state
  if (REFUND_STATUSES.includes(booking.paymentStatus)) {
    const alreadyRecorded =
      booking.razorpayPaymentId === paymentId ||
      booking.payments.some((p) => p.providerPaymentId === paymentId);
    if (!alreadyRecorded) {
      // A second distinct payment arrived after booking already entered a refund state
      const excessRes = await recordExcessPaymentIfNew(booking.deal.status);
      if (isWebhook) {
        return excessRes;
      }
      return {
        ...excessRes,
        success: false,
        message: CLOSED_DEAL_MESSAGE,
      };
    }

    if (isWebhook) {
      return {
        success: true,
        bookingId: booking.id,
        paymentId,
        dealStatus: booking.deal.status,
        isUnlocked: false,
      };
    }
    return {
      success: false,
      bookingId: booking.id,
      paymentId,
      dealStatus: booking.deal.status,
      isUnlocked: false,
      message: CLOSED_DEAL_MESSAGE,
    };
  }

  // Idempotency / Duplicate-payment handling: If already PAID
  if (booking.paymentStatus === "PAID") {
    const samePayment =
      booking.razorpayPaymentId === paymentId ||
      booking.payments.some((p) => p.providerPaymentId === paymentId);
    if (samePayment) {
      return {
        success: true,
        bookingId: booking.id,
        paymentId,
        dealStatus: booking.deal.status,
        isUnlocked: booking.deal.status === "UNLOCKED",
      };
    }
    return await recordExcessPaymentIfNew(booking.deal.status);
  }

  const now = new Date();
  const isDealClosed = booking.deal.status !== "OPEN" || now > booking.deal.deadline;

  // Handle payments received for closed/expired deals
  if (isDealClosed) {
    let closedTransitionCount = 0;
    await prisma.$transaction(async (tx) => {
      const transitioned = await tx.booking.updateMany({
        where: {
          id: booking.id,
          paymentStatus: booking.paymentStatus,
        },
        data: {
          paymentStatus: "REFUND_ELIGIBLE",
          razorpayPaymentId: paymentId,
          paidAt: now,
        },
      });
      closedTransitionCount = transitioned.count;

      if (transitioned.count !== 1) {
        return;
      }

      // Create Payment row if not already created (idempotent)
      const existingPayment = await tx.payment.findUnique({
        where: { providerPaymentId: paymentId },
      });

      if (!existingPayment) {
        await tx.payment.create({
          data: {
            bookingId: booking.id,
            provider: "RAZORPAY",
            providerOrderId: orderId,
            providerPaymentId: paymentId,
            providerSignature: signature || null,
            amount: booking.amountPaid,
            status: "CAPTURED",
            verifiedAt: now,
          },
        });
      }

      // Never downgrade a Refund's status (e.g., REFUND_REQUESTED, REFUND_PROCESSING, REFUNDED)
      await tx.refund.upsert({
        where: { bookingId: booking.id },
        update: {},
        create: {
          bookingId: booking.id,
          amount: booking.amountPaid,
          reason: "Payment received after deal closed or reached deadline.",
          status: "REFUND_ELIGIBLE",
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: booking.userId,
          action: "PAYMENT_CLOSED_DEAL_REFUND_ELIGIBLE",
          entityType: "Booking",
          entityId: booking.id,
          metadata: JSON.stringify({ orderId, paymentId, isWebhook }),
        },
      });
    });

    if (closedTransitionCount !== 1) {
      const existingPayment = await prisma.payment.findUnique({
        where: { providerPaymentId: paymentId },
      });
      if (!existingPayment) {
        const excessRes = await recordExcessPaymentIfNew(booking.deal.status);
        if (isWebhook) {
          return excessRes;
        }
        return {
          ...excessRes,
          success: false,
          message: CLOSED_DEAL_MESSAGE,
        };
      }
    }

    if (isWebhook) {
      return {
        success: true,
        bookingId: booking.id,
        paymentId,
        dealStatus: booking.deal.status,
        isUnlocked: false,
      };
    }

    return {
      success: false,
      bookingId: booking.id,
      paymentId,
      dealStatus: booking.deal.status,
      isUnlocked: false,
      message: CLOSED_DEAL_MESSAGE,
    };
  }

  // Process standard payment capture in transaction with atomic paymentStatus transition
  const result = await prisma.$transaction(async (tx) => {
    const transitioned = await tx.booking.updateMany({
      where: {
        id: booking.id,
        paymentStatus: booking.paymentStatus,
      },
      data: {
        paymentStatus: "PAID",
        razorpayPaymentId: paymentId,
        paidAt: now,
      },
    });

    if (transitioned.count !== 1) {
      return null;
    }

    // Idempotent Payment creation
    const existingPayment = await tx.payment.findUnique({
      where: { providerPaymentId: paymentId },
    });

    if (!existingPayment) {
      await tx.payment.create({
        data: {
          bookingId: booking.id,
          provider: "RAZORPAY",
          providerOrderId: orderId,
          providerPaymentId: paymentId,
          providerSignature: signature || null,
          amount: booking.amountPaid,
          status: "CAPTURED",
          verifiedAt: now,
        },
      });
    }

    // Audit log
    await tx.auditLog.create({
      data: {
        actorId: booking.userId,
        action: "PAYMENT_VERIFIED",
        entityType: "Booking",
        entityId: booking.id,
        metadata: JSON.stringify({
          orderId,
          paymentId,
          amount: booking.amountPaid,
          isWebhook,
        }),
      },
    });

    // Notify user
    await tx.notification.create({
      data: {
        userId: booking.userId,
        title: "Booking Confirmed! 🚗",
        message: `Your booking deposit of ${formatINR(booking.amountPaid)} for ${booking.deal.car.model} in ${booking.deal.city.name} was successfully received. Transaction ID: ${paymentId}`,
      },
    });

    return {
      bookingId: booking.id,
      dealId: booking.dealId,
      dealStatus: booking.deal.status,
    };
  });

  if (!result) {
    // Another concurrent event transitioned this booking first
    const latestBooking = await prisma.booking.findUnique({
      where: { id: booking.id },
      include: { deal: true },
    });
    const latestStatus = latestBooking?.paymentStatus || booking.paymentStatus;
    const latestDealStatus = latestBooking?.deal.status || booking.deal.status;

    const existingPayment = await prisma.payment.findUnique({
      where: { providerPaymentId: paymentId },
    });

    if (!existingPayment && latestBooking?.razorpayPaymentId !== paymentId) {
      const excessRes = await recordExcessPaymentIfNew(latestDealStatus);
      if (REFUND_STATUSES.includes(latestStatus) && !isWebhook) {
        return { ...excessRes, success: false, message: CLOSED_DEAL_MESSAGE };
      }
      return excessRes;
    }

    if (REFUND_STATUSES.includes(latestStatus)) {
      return {
        success: isWebhook ? true : false,
        bookingId: booking.id,
        paymentId,
        dealStatus: latestDealStatus,
        isUnlocked: false,
        ...(isWebhook ? {} : { message: CLOSED_DEAL_MESSAGE }),
      };
    }
    return {
      success: true,
      bookingId: booking.id,
      paymentId,
      dealStatus: latestDealStatus,
      isUnlocked: latestDealStatus === "UNLOCKED",
    };
  }

  // Check if deal should unlock
  const refreshedDeal = await refreshDealStatus(result.dealId);

  return {
    success: true,
    bookingId: result.bookingId,
    paymentId,
    dealStatus: refreshedDeal?.status || result.dealStatus,
    isUnlocked: refreshedDeal?.status === "UNLOCKED",
  };
}

/**
 * Verify payment signature and mark booking paid
 */
export async function confirmBookingPayment({
  bookingId,
  orderId,
  paymentId,
  signature,
  expectedUserId,
}: {
  bookingId: string;
  orderId: string;
  paymentId: string;
  signature: string;
  expectedUserId?: string;
}) {
  // Step 1: Server-side signature verification
  const isValid = verifyRazorpaySignature({
    orderId,
    paymentId,
    signature,
  });

  if (!isValid) {
    throw new Error("Payment signature verification failed. Untrusted payment payload.");
  }

  // Step 2: Mark booking paid
  return await markBookingPaid({
    bookingId,
    orderId,
    paymentId,
    signature,
    expectedUserId,
  });
}

export async function requestBuyerRefund({
  userId,
  bookingId,
  reason,
}: {
  userId: string;
  bookingId: string;
  reason?: string;
}) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { deal: true, refund: true },
  });

  if (!booking || booking.userId !== userId) {
    throw new Error("Booking not found or access denied.");
  }

  const now = new Date();
  const inPriceChangeRefundWindow =
    booking.paymentStatus === "PAID" &&
    booking.priceChangeRefundUntil !== null &&
    booking.priceChangeRefundUntil >= now;

  // Strict check: Only allowed if paymentStatus is REFUND_ELIGIBLE, booking is PAID on EXPIRED/CANCELLED deal,
  // or booking is within the 7-day price-increase refund window
  const isEligible =
    booking.paymentStatus === "REFUND_ELIGIBLE" ||
    (booking.paymentStatus === "PAID" && (booking.deal.status === "EXPIRED" || booking.deal.status === "CANCELLED")) ||
    inPriceChangeRefundWindow;

  if (!isEligible) {
    throw new Error("This booking is not currently eligible for refund.");
  }

  // Disallow requested, processing, refunded, or failed bookings
  if (["REFUND_REQUESTED", "REFUND_PROCESSING", "REFUNDED"].includes(booking.paymentStatus)) {
    throw new Error(`Refund has already been ${booking.paymentStatus.toLowerCase().replace("_", " ")}.`);
  }

  // Guard against resetting already completed/processing refund
  if (booking.refund && ["REFUND_PROCESSING", "REFUNDED"].includes(booking.refund.status)) {
    throw new Error("This refund is already being processed or has been completed.");
  }

  const updatedRefund = await prisma.$transaction(async (tx) => {
    await tx.booking.update({
      where: { id: bookingId },
      data: { paymentStatus: "REFUND_REQUESTED" },
    });

    const refund = await tx.refund.upsert({
      where: { bookingId },
      update: {
        status: "REFUND_REQUESTED",
        reason: reason || "Buyer requested refund on eligible deal.",
      },
      create: {
        bookingId,
        amount: booking.amountPaid,
        reason: reason || "Buyer requested refund on eligible deal.",
        status: "REFUND_REQUESTED",
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: "REFUND_REQUESTED",
        entityType: "Refund",
        entityId: refund.id,
        metadata: JSON.stringify({ amount: booking.amountPaid, reason }),
      },
    });

    return refund;
  });

  return updatedRefund;
}

async function reconcileOrExecuteRazorpayRefund({
  paymentId,
  amountInINR,
  idempotencyKey,
  notes,
  matchKey,
  matchValue,
}: {
  paymentId: string;
  amountInINR: number;
  idempotencyKey: string;
  notes: Record<string, string>;
  matchKey: string;
  matchValue: string;
}): Promise<{ success: boolean; refundId: string; message?: string; reconciled: boolean }> {
  // First reconcile with Razorpay: list refunds already created for this payment
  const existingRefunds = await fetchPaymentRefunds(paymentId);
  const matched = existingRefunds.find(
    (r) =>
      r.status !== "failed" &&
      (r.notes?.[matchKey] === matchValue || r.receipt === idempotencyKey)
  );

  if (matched) {
    return {
      success: true,
      refundId: matched.id,
      reconciled: true,
      message: "Reconciled with existing Razorpay refund.",
    };
  }

  const execRes = await executeRazorpayRefund({
    paymentId,
    amountInINR,
    notes,
    idempotencyKey,
  });

  return {
    ...execRes,
    reconciled: false,
  };
}

export async function processAdminRefund({
  adminUserId,
  refundId,
}: {
  adminUserId: string;
  refundId: string;
}) {
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

  // Atomic status transition: allow REFUND_ELIGIBLE, REFUND_REQUESTED, REFUND_FAILED,
  // or stale REFUND_PROCESSING older than 10 minutes.
  // Guarantees two concurrent requests cannot both enter the payment gateway.
  const atomicUpdate = await prisma.refund.updateMany({
    where: {
      id: refundId,
      OR: [
        { status: { in: ["REFUND_ELIGIBLE", "REFUND_REQUESTED", "REFUND_FAILED"] } },
        { status: "REFUND_PROCESSING", updatedAt: { lt: tenMinutesAgo } },
      ],
    },
    data: {
      status: "REFUND_PROCESSING",
      updatedAt: new Date(),
    },
  });

  if (atomicUpdate.count === 0) {
    throw new Error("Refund is not eligible or is already being processed/completed.");
  }

  const refund = await prisma.refund.findUnique({
    where: { id: refundId },
    include: {
      booking: {
        include: {
          payments: {
            where: { status: "CAPTURED" },
            orderBy: { createdAt: "desc" },
          },
          user: true,
          deal: { include: { car: true } },
        },
      },
    },
  });

  if (!refund) {
    throw new Error("Refund request not found.");
  }

  const payment = refund.booking.payments[0];
  const paymentId = payment?.providerPaymentId || refund.booking.razorpayPaymentId;
  if (!paymentId) {
    // Revert status to REFUND_FAILED
    await prisma.refund.update({
      where: { id: refundId },
      data: { status: "REFUND_FAILED" },
    });
    throw new Error("No verified captured payment found for this booking.");
  }

  // Reconcile with Razorpay first; only execute a new refund if none exists
  const idempotencyKey = `rfnd_${refund.id}`;
  const refundResponse = await reconcileOrExecuteRazorpayRefund({
    paymentId,
    amountInINR: refund.amount,
    idempotencyKey,
    notes: {
      refundId: refund.id,
      bookingId: refund.bookingId,
    },
    matchKey: "refundId",
    matchValue: refund.id,
  });

  if (!refundResponse.success) {
    await prisma.refund.update({
      where: { id: refundId },
      data: { status: "REFUND_FAILED" },
    });
    throw new Error(refundResponse.message || "Gateway refund processing failed.");
  }

  // Update records in transaction
  await prisma.$transaction(async (tx) => {
    await tx.refund.update({
      where: { id: refundId },
      data: {
        status: "REFUNDED",
        providerRefundId: refundResponse.refundId,
        processedAt: new Date(),
      },
    });

    await tx.booking.update({
      where: { id: refund.bookingId },
      data: { paymentStatus: "REFUNDED" },
    });

    await tx.auditLog.create({
      data: {
        actorId: adminUserId,
        action: refundResponse.reconciled ? "REFUND_RECONCILED" : "REFUND_PROCESSED",
        entityType: "Refund",
        entityId: refund.id,
        metadata: JSON.stringify({
          refundId: refundResponse.refundId,
          amount: refund.amount,
          paymentId,
          idempotencyKey,
          reconciled: refundResponse.reconciled,
        }),
      },
    });

    await tx.notification.create({
      data: {
        userId: refund.booking.userId,
        title: "Refund Processed 💸",
        message: `Your refund of ${formatINR(refund.amount)} for ${refund.booking.deal.car.model} has been successfully processed to your original payment method. Ref: ${refundResponse.refundId}`,
      },
    });
  });

  return {
    success: true,
    refundId: refundResponse.refundId,
    reconciled: refundResponse.reconciled,
  };
}

export async function processAdminExcessRefund({
  adminUserId,
  excessPaymentId,
}: {
  adminUserId: string;
  excessPaymentId: string;
}) {
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

  const atomicUpdate = await prisma.excessPayment.updateMany({
    where: {
      id: excessPaymentId,
      OR: [
        { status: { in: ["REFUND_ELIGIBLE", "REFUND_FAILED"] } },
        { status: "REFUND_PROCESSING", updatedAt: { lt: tenMinutesAgo } },
      ],
    },
    data: {
      status: "REFUND_PROCESSING",
      updatedAt: new Date(),
    },
  });

  if (atomicUpdate.count === 0) {
    throw new Error("Excess payment refund is not eligible or is already being processed/completed.");
  }

  const excess = await prisma.excessPayment.findUnique({
    where: { id: excessPaymentId },
    include: {
      booking: {
        include: {
          deal: { include: { car: true } },
        },
      },
    },
  });

  if (!excess) {
    throw new Error("Excess payment record not found.");
  }

  const idempotencyKey = `excess_rfnd_${excess.id}`;
  const refundResponse = await reconcileOrExecuteRazorpayRefund({
    paymentId: excess.providerPaymentId,
    amountInINR: excess.amount,
    idempotencyKey,
    notes: {
      excessPaymentId: excess.id,
      bookingId: excess.bookingId,
    },
    matchKey: "excessPaymentId",
    matchValue: excess.id,
  });

  if (!refundResponse.success) {
    await prisma.excessPayment.update({
      where: { id: excessPaymentId },
      data: { status: "REFUND_FAILED" },
    });
    throw new Error(refundResponse.message || "Gateway excess refund processing failed.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.excessPayment.update({
      where: { id: excessPaymentId },
      data: {
        status: "REFUNDED",
        providerRefundId: refundResponse.refundId,
        processedAt: new Date(),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: adminUserId,
        action: refundResponse.reconciled ? "EXCESS_REFUND_RECONCILED" : "EXCESS_REFUND_PROCESSED",
        entityType: "ExcessPayment",
        entityId: excess.id,
        metadata: JSON.stringify({
          refundId: refundResponse.refundId,
          amount: excess.amount,
          paymentId: excess.providerPaymentId,
          idempotencyKey,
          reconciled: refundResponse.reconciled,
        }),
      },
    });

    await tx.notification.create({
      data: {
        userId: excess.booking.userId,
        title: "Duplicate Payment Refunded 💸",
        message: `Your duplicate payment of ${formatINR(excess.amount)} for ${excess.booking.deal.car.model} has been refunded to your original payment method. Ref: ${refundResponse.refundId}`,
      },
    });
  });

  return {
    success: true,
    refundId: refundResponse.refundId,
    reconciled: refundResponse.reconciled,
  };
}
