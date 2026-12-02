// Set isolated test database and secrets BEFORE dynamically importing Prisma or app modules
process.env.DATABASE_URL = "file:./test.db";
process.env.NODE_ENV = "development";
process.env.RAZORPAY_WEBHOOK_SECRET = "test_groupcar_webhook_secret_12345";

import crypto from "crypto";
import { execSync } from "child_process";

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${testName}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${testName}`);
    failed++;
  }
}

async function assertRejects(fn: () => Promise<any>, testName: string, expectedErrMsgSubstr?: string) {
  try {
    await fn();
    console.error(`  ❌ FAIL: ${testName} (Expected function to throw, but it resolved)`);
    failed++;
  } catch (err: any) {
    if (expectedErrMsgSubstr && !err.message?.toLowerCase().includes(expectedErrMsgSubstr.toLowerCase())) {
      console.error(
        `  ❌ FAIL: ${testName} (Error message '${err.message}' did not contain '${expectedErrMsgSubstr}')`
      );
      failed++;
    } else {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    }
  }
}

function signWebhookBody(rawBody: string): string {
  return crypto
    .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET!)
    .update(rawBody)
    .digest("hex");
}

async function runAllTests() {
  console.log("=======================================================");
  console.log("🧪 RUNNING GROUPCAR VERIFICATION & SECURITY SUITE");
  console.log("=======================================================\n");

  console.log("🔄 Initializing isolated test database (test.db)...");
  execSync("npx prisma db push --schema=prisma/schema.prisma --skip-generate", {
    env: { ...process.env, DATABASE_URL: "file:./test.db" },
    stdio: "pipe",
  });

  // Dynamically import modules AFTER process.env.DATABASE_URL is bound to test.db
  const { PrismaClient } = await import("@prisma/client");
  const { verifyRazorpaySignature } = await import("../src/lib/razorpay");
  const { formatINR, formatCompactINR, calculatePriceBreakdown, toPaise } = await import("../src/lib/currency");
  const { mapPublicDeal } = await import("../src/lib/publicDeal");
  const { checkIpRateLimit } = await import("../src/lib/auth");
  const {
    initiateBooking,
    markBookingPaid,
    requestBuyerRefund,
    processAdminRefund,
  } = await import("../src/server/services/bookingService");
  const { refreshDealStatus } = await import("../src/server/services/dealService");
  const { POST: razorpayWebhookPost } = await import("../src/app/api/webhooks/razorpay/route");
  const { POST: otpSendPost } = await import("../src/app/api/auth/otp/send/route");

  const prisma = new PrismaClient();

  try {
    // Clean all tables in test.db
    await prisma.rateLimit.deleteMany();
    await prisma.bookingOrder.deleteMany();
    await prisma.commission.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.refund.deleteMany();
    await prisma.payment.deleteMany();
    await prisma.booking.deleteMany();
    await prisma.dealerQuotation.deleteMany();
    await prisma.deal.deleteMany();
    await prisma.car.deleteMany();
    await prisma.carBrand.deleteMany();
    await prisma.dealer.deleteMany();
    await prisma.otpVerification.deleteMany();
    await prisma.user.deleteMany();
    await prisma.city.deleteMany();
    console.log("✅ Isolated test database ready.\n");

    // Baseline: Currency Helpers
    console.log("📦 Baseline Calculations & Currency Tests");
    assert(formatINR(1000000).includes("10,00,000"), "formatINR formats 10 Lakh correctly");
    assert(formatCompactINR(15000000).includes("1.5 Cr"), "formatCompactINR formats 1.5 Cr correctly");
    const priceCalc = calculatePriceBreakdown(1000000, 940000, 5000);
    assert(priceCalc.groupDiscount === 60000, "Group discount computed accurately");

    // TEST 1: verifyRazorpaySignature rejects a forged order id or signature
    console.log("\n📦 Test 1: Razorpay Signature Forgery Protection");
    const forgedSig = verifyRazorpaySignature({
      orderId: "order_real_live_12345",
      paymentId: "pay_live_99999",
      signature: "forged_malicious_signature_hex",
    });
    assert(forgedSig === false, "verifyRazorpaySignature rejects forged live signature");

    const invalidOrderId = verifyRazorpaySignature({
      orderId: "order_fake_hacked",
      paymentId: "pay_fake_hacked",
      signature: "sig_fake_hacked",
    });
    assert(invalidOrderId === false, "verifyRazorpaySignature rejects arbitrary fake order IDs");

    // TEST 2: One booking per user per deal (duplicate rejected)
    console.log("\n📦 Test 2: Single Booking Enforcement Per User Per Deal");
    const city = await prisma.city.create({
      data: { name: "Test City", state: "Haryana", slug: "test-city" },
    });

    const brand = await prisma.carBrand.create({
      data: { name: "Tata Motors" },
    });

    const car = await prisma.car.create({
      data: {
        brandId: brand.id,
        model: "Nexon EV",
        variant: "Empowered+",
        fuelType: "Electric",
        transmission: "Automatic",
        basePrice: 1500000,
        imageUrl: "https://example.com/nexon.png",
        specifications: JSON.stringify({ range: "465 km" }),
      },
    });

    const dealerUser = await prisma.user.create({
      data: { name: "Dealer User", phone: "9800000001", role: "DEALER", cityId: city.id },
    });

    const dealer = await prisma.dealer.create({
      data: {
        userId: dealerUser.id,
        name: "Dealer User",
        showroomName: "Tata Test Motors",
        cityId: city.id,
        address: "123 Ring Road",
        phone: "+91 9800000001",
        approvalStatus: "APPROVED",
      },
    });

    const buyer1 = await prisma.user.create({
      data: { name: "Buyer One", phone: "9800000002", role: "BUYER", cityId: city.id },
    });

    const deadlineFuture = new Date();
    deadlineFuture.setDate(deadlineFuture.getDate() + 10);

    const dealOne = await prisma.deal.create({
      data: {
        carId: car.id,
        dealerId: dealer.id,
        cityId: city.id,
        normalPrice: 1500000,
        groupPrice: 1420000,
        targetBuyers: 2,
        bookingAmount: 5000,
        deadline: deadlineFuture,
        status: "OPEN",
      },
    });

    // First booking by Buyer 1
    const booking1 = await initiateBooking({
      userId: buyer1.id,
      dealId: dealOne.id,
      consent: true,
    });
    assert(Boolean(booking1.bookingId), "Buyer 1 successfully initiated booking");

    // Mark first booking as PAID
    await markBookingPaid({
      bookingId: booking1.bookingId,
      orderId: booking1.orderId,
      paymentId: "pay_sim_buyer1_001",
      expectedUserId: buyer1.id,
    });

    // Attempt duplicate booking on the same deal
    await assertRejects(
      () => initiateBooking({ userId: buyer1.id, dealId: dealOne.id, consent: true }),
      "Duplicate booking by same buyer on same deal is rejected",
      "already joined"
    );

    // TEST 3: Deal automatically unlocks when target is reached & creates Commission
    console.log("\n📦 Test 3: Transactional Deal Unlocking on Target Reached");
    const buyer2 = await prisma.user.create({
      data: { name: "Buyer Two", phone: "9800000003", role: "BUYER", cityId: city.id },
    });

    const booking2 = await initiateBooking({
      userId: buyer2.id,
      dealId: dealOne.id,
      consent: true,
    });

    // Check deal before target reached (1/2 paid)
    const dealBeforeSecond = await prisma.deal.findUnique({ where: { id: dealOne.id } });
    assert(dealBeforeSecond?.status === "OPEN", "Deal remains OPEN before target is reached");

    // Buyer 2 pays, hitting target (2/2)
    await markBookingPaid({
      bookingId: booking2.bookingId,
      orderId: booking2.orderId,
      paymentId: "pay_sim_buyer2_002",
      expectedUserId: buyer2.id,
    });

    const dealAfterSecond = await prisma.deal.findUnique({ where: { id: dealOne.id } });
    assert(dealAfterSecond?.status === "UNLOCKED", "Deal automatically transitioned to UNLOCKED");
    assert(dealAfterSecond?.unlockedAt !== null, "Deal unlockedAt timestamp is recorded");

    // Verify Commission model row was automatically created on unlock
    const commission = await prisma.commission.findFirst({ where: { dealId: dealOne.id } });
    assert(commission !== null, "Commission record automatically created on deal unlock");
    assert(commission?.amount === 2 * 2500, "Commission fee calculated accurately (₹5,000 for 2 buyers)");

    // TEST 4: Deal expiry marks paid bookings refund-eligible
    console.log("\n📦 Test 4: Deal Expiry & Refund Eligibility");
    const pastDeadline = new Date(Date.now() - 24 * 60 * 60 * 1000); // 1 day ago
    const dealExpired = await prisma.deal.create({
      data: {
        carId: car.id,
        dealerId: dealer.id,
        cityId: city.id,
        normalPrice: 1500000,
        groupPrice: 1400000,
        targetBuyers: 10,
        bookingAmount: 5000,
        deadline: pastDeadline,
        status: "OPEN", // will be refreshed to EXPIRED
      },
    });

    const buyer3 = await prisma.user.create({
      data: { name: "Buyer Three", phone: "9800000004", role: "BUYER", cityId: city.id },
    });

    // Create a paid booking on this deal
    const booking3 = await prisma.booking.create({
      data: {
        userId: buyer3.id,
        dealId: dealExpired.id,
        amountPaid: 5000,
        paymentStatus: "PAID",
        consentAt: new Date(),
        razorpayOrderId: "order_test_exp_3",
        razorpayPaymentId: "pay_test_exp_3",
        paidAt: new Date(),
      },
    });

    // Call deal status refresh
    await refreshDealStatus(dealExpired.id);

    const dealChecked = await prisma.deal.findUnique({ where: { id: dealExpired.id } });
    assert(dealChecked?.status === "EXPIRED", "Deal with past deadline transitions to EXPIRED");

    const bookingChecked = await prisma.booking.findUnique({ where: { id: booking3.id } });
    assert(bookingChecked?.paymentStatus === "REFUND_ELIGIBLE", "Booking on expired deal is marked REFUND_ELIGIBLE");

    const refundRecord = await prisma.refund.findUnique({ where: { bookingId: booking3.id } });
    assert(refundRecord !== null, "Refund record automatically created on deal expiry");
    assert(refundRecord?.status === "REFUND_ELIGIBLE", "Refund status initialized to REFUND_ELIGIBLE");

    // TEST 5: Refund double-request and double-payment prevention
    console.log("\n📦 Test 5: Refund Double-Request & Double-Payment Prevention");
    const refundReq = await requestBuyerRefund({
      userId: buyer3.id,
      bookingId: booking3.id,
      reason: "Deal expired, requesting my booking deposit back",
    });
    assert(refundReq.status === "REFUND_REQUESTED", "Buyer successfully submits refund request");

    // Attempt duplicate refund request by buyer
    await assertRejects(
      () =>
        requestBuyerRefund({
          userId: buyer3.id,
          bookingId: booking3.id,
          reason: "Second click duplicate request",
        }),
      "Duplicate buyer refund request is rejected",
      "eligible"
    );

    // Admin processes refund
    const adminUser = await prisma.user.create({
      data: { name: "Platform Admin", phone: "9900000001", role: "ADMIN", cityId: city.id },
    });

    const refundProcessed = await processAdminRefund({
      adminUserId: adminUser.id,
      refundId: refundReq.id,
    });
    assert(refundProcessed.success === true, "Admin successfully processes refund");

    const refundAfterProcess = await prisma.refund.findUnique({ where: { id: refundReq.id } });
    assert(refundAfterProcess?.status === "REFUNDED", "Refund record transitioned to REFUNDED");

    // Attempt duplicate admin refund processing (concurrent / double-click protection)
    await assertRejects(
      () =>
        processAdminRefund({
          adminUserId: adminUser.id,
          refundId: refundReq.id,
        }),
      "Duplicate admin refund execution is rejected (idempotency guard)",
      "not eligible"
    );

    // TEST 6: Closed deal rejects payment confirmation cleanly with success: false
    console.log("\n📦 Test 6: Closed Deal Payment Handling (Client Verify Path)");
    const dealCancelled = await prisma.deal.create({
      data: {
        carId: car.id,
        dealerId: dealer.id,
        cityId: city.id,
        normalPrice: 1500000,
        groupPrice: 1400000,
        targetBuyers: 5,
        bookingAmount: 5000,
        deadline: deadlineFuture,
        status: "CANCELLED",
      },
    });

    const buyer4 = await prisma.user.create({
      data: { name: "Buyer Four", phone: "9800000005", role: "BUYER", cityId: city.id },
    });

    const bookingCancelled = await prisma.booking.create({
      data: {
        userId: buyer4.id,
        dealId: dealCancelled.id,
        amountPaid: 5000,
        paymentStatus: "PENDING",
        razorpayOrderId: "order_test_cancel_4",
        consentAt: new Date(),
      },
    });

    // Client verification path (isWebhook = false) returns { success: false, message } without throwing
    const closedClientResult: any = await markBookingPaid({
      bookingId: bookingCancelled.id,
      orderId: "order_test_cancel_4",
      paymentId: "pay_sim_cancel_4",
      expectedUserId: buyer4.id,
      isWebhook: false,
    });
    assert(closedClientResult.success === false, "Client verify returns success: false when deal is closed");
    assert(
      typeof closedClientResult.message === "string" &&
        closedClientResult.message.toLowerCase().includes("no longer open"),
      "Client verify includes clear refundable message when deal is closed"
    );

    const bookingAfterCancelPay = await prisma.booking.findUnique({ where: { id: bookingCancelled.id } });
    assert(
      bookingAfterCancelPay?.paymentStatus === "REFUND_ELIGIBLE",
      "Late payment on closed deal is marked REFUND_ELIGIBLE"
    );

    // TEST 7: Public deal API privacy using shared mapPublicDeal function
    console.log("\n📦 Test 7: Public Deal API Privacy & Data Leak Protection (mapPublicDeal)");
    const rawDeal = await prisma.deal.findUnique({
      where: { id: dealOne.id },
      include: {
        car: { include: { brand: true } },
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
        bookings: {
          where: { paymentStatus: "PAID" },
          select: {
            id: true,
            user: { select: { id: true, name: true, phone: true } },
          },
        },
      },
    });

    if (!rawDeal) {
      throw new Error("Deal not found for public leak test");
    }

    const publicDeal: any = mapPublicDeal(rawDeal);

    assert(typeof publicDeal.joinedCount === "number", "Public deal returns joinedCount metric");
    assert(publicDeal.joinedCount === 2, "joinedCount accurately reports 2 joined buyers");
    assert(publicDeal.bookings === undefined, "mapPublicDeal completely strips 'bookings' array");

    const jsonStr = JSON.stringify(publicDeal);
    assert(!jsonStr.includes("Buyer One"), "Public response does not contain buyer names ('Buyer One')");
    assert(!jsonStr.includes("Buyer Two"), "Public response does not contain buyer names ('Buyer Two')");
    assert(!jsonStr.includes("9800000002"), "Public response does not contain buyer phone numbers");
    assert(!jsonStr.includes(buyer1.id), "Public response does not contain buyer user IDs");

    // NEW TEST 8: Closed-deal payment webhook delivered twice creates 1 Payment & 1 Refund row
    console.log("\n📦 Test 8: Repeated Closed-Deal Webhook Idempotency");
    const dealClosing = await prisma.deal.create({
      data: {
        carId: car.id,
        dealerId: dealer.id,
        cityId: city.id,
        normalPrice: 1500000,
        groupPrice: 1400000,
        targetBuyers: 5,
        bookingAmount: 5000,
        deadline: deadlineFuture,
        status: "OPEN",
      },
    });

    const buyer5 = await prisma.user.create({
      data: { name: "Buyer Five", phone: "9800000006", role: "BUYER", cityId: city.id },
    });

    const initiatedClosed = await initiateBooking({
      userId: buyer5.id,
      dealId: dealClosing.id,
      consent: true,
    });

    // Cancel deal after buyer initiated checkout
    await prisma.deal.update({
      where: { id: dealClosing.id },
      data: { status: "CANCELLED" },
    });

    const webhookPayloadObj = {
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_wh_closed_repeat_1",
            order_id: initiatedClosed.orderId,
            amount: toPaise(5000),
            notes: { bookingId: initiatedClosed.bookingId },
          },
        },
      },
    };
    const webhookRawBody = JSON.stringify(webhookPayloadObj);
    const webhookSig = signWebhookBody(webhookRawBody);

    const whResp1 = await razorpayWebhookPost(
      new Request("http://localhost:3000/api/webhooks/razorpay", {
        method: "POST",
        headers: { "x-razorpay-signature": webhookSig },
        body: webhookRawBody,
      })
    );
    const whResp2 = await razorpayWebhookPost(
      new Request("http://localhost:3000/api/webhooks/razorpay", {
        method: "POST",
        headers: { "x-razorpay-signature": webhookSig },
        body: webhookRawBody,
      })
    );

    assert(whResp1.status === 200, "First closed-deal webhook returns HTTP 200");
    assert(whResp2.status === 200, "Duplicate closed-deal webhook returns HTTP 200");

    const whPaymentsCount = await prisma.payment.count({ where: { bookingId: initiatedClosed.bookingId } });
    const whRefundsCount = await prisma.refund.count({ where: { bookingId: initiatedClosed.bookingId } });
    assert(whPaymentsCount === 1, "Duplicate closed-deal webhook creates exactly 1 Payment row");
    assert(whRefundsCount === 1, "Duplicate closed-deal webhook creates exactly 1 Refund row");

    // NEW TEST 9: Repeated webhook after REFUNDED does not reset booking to REFUND_ELIGIBLE
    console.log("\n📦 Test 9: Repeated Webhook After REFUNDED Preserves REFUNDED Status");
    const buyer5RefundReq = await requestBuyerRefund({
      userId: buyer5.id,
      bookingId: initiatedClosed.bookingId,
      reason: "Requesting refund for closed deal",
    });
    await processAdminRefund({
      adminUserId: adminUser.id,
      refundId: buyer5RefundReq.id,
    });

    // Deliver the same webhook again after admin has refunded it
    const whRespAfterRefund = await razorpayWebhookPost(
      new Request("http://localhost:3000/api/webhooks/razorpay", {
        method: "POST",
        headers: { "x-razorpay-signature": webhookSig },
        body: webhookRawBody,
      })
    );
    assert(whRespAfterRefund.status === 200, "Webhook after REFUNDED returns HTTP 200");

    const bookingAfterWh = await prisma.booking.findUnique({ where: { id: initiatedClosed.bookingId } });
    const refundAfterWh = await prisma.refund.findUnique({ where: { bookingId: initiatedClosed.bookingId } });
    assert(
      bookingAfterWh?.paymentStatus === "REFUNDED",
      "Repeated webhook does not reset booking from REFUNDED back to REFUND_ELIGIBLE"
    );
    assert(
      refundAfterWh?.status === "REFUNDED",
      "Repeated webhook does not downgrade Refund record from REFUNDED"
    );

    // NEW TEST 10: Buyer retries "Join" creating a 2nd order, then pays on the FIRST order
    console.log("\n📦 Test 10: Payment on Earlier BookingOrder After Retry");
    const dealRetry = await prisma.deal.create({
      data: {
        carId: car.id,
        dealerId: dealer.id,
        cityId: city.id,
        normalPrice: 1500000,
        groupPrice: 1400000,
        targetBuyers: 5,
        bookingAmount: 5000,
        deadline: deadlineFuture,
        status: "OPEN",
      },
    });

    const buyer6 = await prisma.user.create({
      data: { name: "Buyer Six", phone: "9800000007", role: "BUYER", cityId: city.id },
    });

    const firstJoin = await initiateBooking({
      userId: buyer6.id,
      dealId: dealRetry.id,
      consent: true,
    });
    const secondJoin = await initiateBooking({
      userId: buyer6.id,
      dealId: dealRetry.id,
      consent: true,
    });

    assert(
      firstJoin.bookingId === secondJoin.bookingId && firstJoin.orderId !== secondJoin.orderId,
      "Retrying Join reuses booking and creates a distinct second Razorpay order"
    );

    const ordersCount = await prisma.bookingOrder.count({ where: { bookingId: firstJoin.bookingId } });
    assert(ordersCount === 2, "Both BookingOrder rows are stored in database");

    // Pay on the FIRST order
    const firstOrderPaid = await markBookingPaid({
      bookingId: firstJoin.bookingId,
      orderId: firstJoin.orderId,
      paymentId: "pay_first_order_retry_test",
      expectedUserId: buyer6.id,
    });
    assert(firstOrderPaid.success === true, "Paying on the FIRST order after retry succeeds");

    const bookingRetryAfterPay = await prisma.booking.findUnique({ where: { id: firstJoin.bookingId } });
    assert(bookingRetryAfterPay?.paymentStatus === "PAID", "Booking status becomes PAID when paying on FIRST order");

    // NEW TEST 11: Order belonging to a different booking is rejected
    console.log("\n📦 Test 11: Cross-Booking Order ID Rejection");
    const buyer7 = await prisma.user.create({
      data: { name: "Buyer Seven", phone: "9800000008", role: "BUYER", cityId: city.id },
    });
    const buyer8 = await prisma.user.create({
      data: { name: "Buyer Eight", phone: "9800000009", role: "BUYER", cityId: city.id },
    });

    const booking7 = await initiateBooking({ userId: buyer7.id, dealId: dealRetry.id, consent: true });
    const booking8 = await initiateBooking({ userId: buyer8.id, dealId: dealRetry.id, consent: true });

    await assertRejects(
      () =>
        markBookingPaid({
          bookingId: booking7.bookingId,
          orderId: booking8.orderId,
          paymentId: "pay_cross_booking_attack",
          expectedUserId: buyer7.id,
        }),
      "markBookingPaid rejects an orderId belonging to a different booking",
      "Order ID mismatch"
    );

    const mismatchWhBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_cross_wh_attack",
            order_id: booking8.orderId,
            amount: toPaise(5000),
            notes: { bookingId: booking7.bookingId },
          },
        },
      },
    });
    const mismatchWhRes = await razorpayWebhookPost(
      new Request("http://localhost:3000/api/webhooks/razorpay", {
        method: "POST",
        headers: { "x-razorpay-signature": signWebhookBody(mismatchWhBody) },
        body: mismatchWhBody,
      })
    );
    assert(mismatchWhRes.status === 400, "Webhook rejects orderId belonging to a different booking with HTTP 400");

    // NEW TEST 12: Database-backed IP rate limit (5 allowed, 6th rejected)
    console.log("\n📦 Test 12: Database-Backed OTP IP Rate Limit");
    // Insert an already-expired rate limit row to verify opportunistic cleanup
    await prisma.rateLimit.create({
      data: {
        key: "otp:ip:198.51.100.1",
        count: 5,
        resetAt: new Date(Date.now() - 10000),
      },
    });

    const testIp = "203.0.113.55";
    const results: boolean[] = [];
    for (let i = 0; i < 6; i++) {
      results.push(await checkIpRateLimit(testIp));
    }
    assert(
      results.slice(0, 5).every((r) => r === true),
      "Database rate limiter allows the first 5 OTP requests from one IP"
    );
    assert(results[5] === false, "Database rate limiter rejects the 6th OTP request from the same IP");

    const expiredCleaned = await prisma.rateLimit.findUnique({ where: { key: "otp:ip:198.51.100.1" } });
    assert(expiredCleaned === null, "Expired RateLimit rows are deleted opportunistically");

    // Also test the /api/auth/otp/send route directly with x-forwarded-for header
    const routeIpHeader = "192.0.2.77, 10.0.0.5";
    const routeStatuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await otpSendPost(
        new Request("http://localhost:3000/api/auth/otp/send", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": routeIpHeader,
          },
          body: JSON.stringify({ phone: `981111110${i}` }),
        })
      );
      routeStatuses.push(res.status);
    }
    assert(
      routeStatuses.slice(0, 5).every((s) => s === 200),
      "/api/auth/otp/send allows 5 requests per minute for a forwarded IP"
    );
    assert(routeStatuses[5] === 429, "/api/auth/otp/send returns HTTP 429 on the 6th request from the same IP");

    // Summary
    console.log("\n=======================================================");
    console.log(`TEST SUITE RESULTS: ${passed} PASSED | ${failed} FAILED`);
    console.log("=======================================================\n");
  } finally {
    await prisma.$disconnect();
  }

  if (failed > 0) {
    process.exit(1);
  }
}

runAllTests().catch((e) => {
  console.error("Test execution fatal failure:", e);
  process.exit(1);
});
