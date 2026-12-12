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
  execSync("npx prisma db push --schema=prisma/schema.prisma --accept-data-loss", {
    env: { ...process.env, DATABASE_URL: "file:./test.db" },
    stdio: "pipe",
  });

  // Dynamically import modules AFTER process.env.DATABASE_URL is bound to test.db
  const { PrismaClient } = await import("@prisma/client");
  const { verifyRazorpaySignature, isRazorpayTestMode, setDevRazorpayAdapter } = await import("../src/lib/razorpay");
  const { formatINR, formatCompactINR, calculatePriceBreakdown, toPaise } = await import("../src/lib/currency");
  const { mapPublicDeal } = await import("../src/lib/publicDeal");
  const { checkIpRateLimit, generateAndSendOTP } = await import("../src/lib/auth");
  const {
    initiateBooking,
    markBookingPaid,
    requestBuyerRefund,
    processAdminRefund,
    processAdminExcessRefund,
  } = await import("../src/server/services/bookingService");
  const { refreshDealStatus, reviewDealerQuotation } = await import("../src/server/services/dealService");
  const { POST: razorpayWebhookPost } = await import("../src/app/api/webhooks/razorpay/route");
  const { POST: otpSendPost } = await import("../src/app/api/auth/otp/send/route");
  const { GET: dealsGet } = await import("../src/app/api/deals/route");

  const prisma = new PrismaClient();

  try {
    // Clean all tables in test.db
    await prisma.rateLimit.deleteMany();
    await prisma.bookingOrder.deleteMany();
    await prisma.commission.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.excessPayment.deleteMany();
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

    // TEST 13 (P1-1): Duplicate/Excess Payment Recording, Simultaneous Race & Unpaid Order Reuse
    console.log("\n📦 Test 13 (P1-1): Duplicate Payment Excess Refunds & Order Reuse");
    const dealExcess = await prisma.deal.create({
      data: {
        carId: car.id,
        dealerId: dealer.id,
        cityId: city.id,
        normalPrice: 1500000,
        groupPrice: 1400000,
        targetBuyers: 3,
        bookingAmount: 5000,
        deadline: deadlineFuture,
        status: "OPEN",
      },
    });

    const buyer9 = await prisma.user.create({
      data: { name: "Buyer Nine", phone: "9800000010", role: "BUYER", cityId: city.id },
    });

    const b9Order1 = await initiateBooking({ userId: buyer9.id, dealId: dealExcess.id, consent: true });
    const b9Order2 = await initiateBooking({ userId: buyer9.id, dealId: dealExcess.id, consent: true });

    // Buyer pays Order 1
    await markBookingPaid({
      bookingId: b9Order1.bookingId,
      orderId: b9Order1.orderId,
      paymentId: "pay_excess_primary_1",
      expectedUserId: buyer9.id,
    });

    // Buyer also pays Order 2 (different payment ID!)
    const excessRes: any = await markBookingPaid({
      bookingId: b9Order1.bookingId,
      orderId: b9Order2.orderId,
      paymentId: "pay_excess_duplicate_2",
      expectedUserId: buyer9.id,
    });
    assert(excessRes.success === true, "Second capture on already-PAID booking returns success cleanly");

    const b9PaymentsCount = await prisma.payment.count({ where: { bookingId: b9Order1.bookingId } });
    const b9ExcessList = await prisma.excessPayment.findMany({ where: { bookingId: b9Order1.bookingId } });
    assert(b9PaymentsCount === 2, "Both distinct captures are saved in Payment table");
    assert(b9ExcessList.length === 1, "ExcessPayment row is created for second capture");
    assert(b9ExcessList[0]?.status === "REFUND_ELIGIBLE", "ExcessPayment starts as REFUND_ELIGIBLE");

    // Repeated call with same duplicate payment ID is deduplicated
    await markBookingPaid({
      bookingId: b9Order1.bookingId,
      orderId: b9Order2.orderId,
      paymentId: "pay_excess_duplicate_2",
      expectedUserId: buyer9.id,
    });
    const b9ExcessAfterRepeat = await prisma.excessPayment.count({ where: { bookingId: b9Order1.bookingId } });
    assert(b9ExcessAfterRepeat === 1, "Duplicate call with same excess payment ID does not create another row");

    // Buyer still counts only once toward target
    const paidBookingsOnExcessDeal = await prisma.booking.count({
      where: { dealId: dealExcess.id, paymentStatus: "PAID" },
    });
    assert(paidBookingsOnExcessDeal === 1, "Buyer with duplicate payment counts only once toward deal target");

    // Simultaneous verify + webhook with 2 distinct payment IDs on a fresh booking
    const buyer10 = await prisma.user.create({
      data: { name: "Buyer Ten", phone: "9800000011", role: "BUYER", cityId: city.id },
    });
    const b10Order1 = await initiateBooking({ userId: buyer10.id, dealId: dealExcess.id, consent: true });
    const b10Order2 = await initiateBooking({ userId: buyer10.id, dealId: dealExcess.id, consent: true });

    const raceWhBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_race_wh_2",
            order_id: b10Order2.orderId,
            amount: toPaise(5000),
            notes: { bookingId: b10Order1.bookingId },
          },
        },
      },
    });
    await Promise.all([
      markBookingPaid({
        bookingId: b10Order1.bookingId,
        orderId: b10Order1.orderId,
        paymentId: "pay_race_client_1",
        expectedUserId: buyer10.id,
      }),
      razorpayWebhookPost(
        new Request("http://localhost:3000/api/webhooks/razorpay", {
          method: "POST",
          headers: { "x-razorpay-signature": signWebhookBody(raceWhBody) },
          body: raceWhBody,
        })
      ),
    ]);
    const b10Payments = await prisma.payment.count({ where: { bookingId: b10Order1.bookingId } });
    const b10Excess = await prisma.excessPayment.count({ where: { bookingId: b10Order1.bookingId } });
    assert(b10Payments === 2 && b10Excess === 1, "Simultaneous client verify + webhook records 2 Payments and 1 ExcessPayment");

    // Admin processes excess payment refund
    const excessRefundRes = await processAdminExcessRefund({
      adminUserId: adminUser.id,
      excessPaymentId: b9ExcessList[0].id,
    });
    assert(excessRefundRes.success === true, "Admin successfully processes ExcessPayment refund");
    const b9BookingStillPaid = await prisma.booking.findUnique({ where: { id: b9Order1.bookingId } });
    const b9ExcessUpdated = await prisma.excessPayment.findUnique({ where: { id: b9ExcessList[0].id } });
    assert(
      b9BookingStillPaid?.paymentStatus === "PAID" && b9ExcessUpdated?.status === "REFUNDED",
      "ExcessPayment becomes REFUNDED while primary Booking remains PAID"
    );

    // Order reuse when Razorpay reports existing order as "created"
    const buyer11 = await prisma.user.create({
      data: { name: "Buyer Eleven", phone: "9800000012", role: "BUYER", cityId: city.id },
    });
    const b11First = await initiateBooking({ userId: buyer11.id, dealId: dealExcess.id, consent: true });
    setDevRazorpayAdapter({
      fetchOrder: async (orderId) => ({
        id: orderId,
        status: "created",
        amount: toPaise(5000),
        currency: "INR",
      }),
    });
    try {
      const b11Reused = await initiateBooking({ userId: buyer11.id, dealId: dealExcess.id, consent: true });
      const b11OrderCount = await prisma.bookingOrder.count({ where: { bookingId: b11First.bookingId } });
      assert(
        b11Reused.orderId === b11First.orderId && b11OrderCount === 1,
        "initiateBooking reuses existing unpaid Razorpay order when status is 'created'"
      );
    } finally {
      setDevRazorpayAdapter(null);
    }

    // TEST 14 (P1-2): Production SMS OTP Delivery & Failure Cleanup
    console.log("\n📦 Test 14 (P1-2): SMS OTP Delivery (MSG91 & Production Fail-Fast)");
    const origEnv = {
      NODE_ENV: process.env.NODE_ENV,
      SMS_PROVIDER: process.env.SMS_PROVIDER,
      MSG91_AUTH_KEY: process.env.MSG91_AUTH_KEY,
      MSG91_TEMPLATE_ID: process.env.MSG91_TEMPLATE_ID,
      fetch: globalThis.fetch,
    };
    try {
      (process.env as any).NODE_ENV = "production";
      delete process.env.SMS_PROVIDER;
      delete process.env.MSG91_AUTH_KEY;
      delete process.env.MSG91_TEMPLATE_ID;

      await assertRejects(
        () => generateAndSendOTP("9822222201"),
        "Production fails fast when SMS_PROVIDER is not configured",
        "SMS_PROVIDER"
      );

      process.env.SMS_PROVIDER = "msg91";
      process.env.MSG91_AUTH_KEY = "test_msg91_auth_key_real";
      process.env.MSG91_TEMPLATE_ID = "test_tmpl_12345";

      // Mock fetch failure -> OTP row must be deleted
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ type: "error", message: "Invalid template" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        })) as any;

      const failOtpRes = await generateAndSendOTP("9822222202");
      const failOtpCount = await prisma.otpVerification.count({ where: { phone: "9822222202" } });
      assert(failOtpRes.success === false, "OTP send returns generic failure when MSG91 rejects request");
      assert(failOtpCount === 0, "Stored OtpVerification row is deleted when SMS delivery fails");

      // Mock fetch success -> OTP row kept, devOtp omitted in production, MSG91 v5 endpoint called
      let calledUrl = "";
      let calledAuthKey = "";
      globalThis.fetch = (async (input: any, init?: any) => {
        calledUrl = String(input);
        calledAuthKey = init?.headers?.authkey || "";
        return new Response(JSON.stringify({ type: "success", request_id: "req_msg91_ok" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      const okOtpRes = await generateAndSendOTP("9822222203");
      const okOtpCount = await prisma.otpVerification.count({ where: { phone: "9822222203" } });
      assert(okOtpRes.success === true && okOtpRes.devOtp === undefined, "Production OTP succeeds without exposing devOtp");
      assert(okOtpCount === 1, "OtpVerification row is saved when MSG91 accepts request");
      assert(
        calledUrl.startsWith("https://control.msg91.com/api/v5/otp") &&
          calledUrl.includes("mobile=919822222203") &&
          calledUrl.includes("template_id=test_tmpl_12345") &&
          calledAuthKey === "test_msg91_auth_key_real",
        "MSG91 v5 OTP API called with expected endpoint, query params, and authkey header"
      );
    } finally {
      (process.env as any).NODE_ENV = origEnv.NODE_ENV;
      if (origEnv.SMS_PROVIDER === undefined) delete process.env.SMS_PROVIDER;
      else process.env.SMS_PROVIDER = origEnv.SMS_PROVIDER;
      if (origEnv.MSG91_AUTH_KEY === undefined) delete process.env.MSG91_AUTH_KEY;
      else process.env.MSG91_AUTH_KEY = origEnv.MSG91_AUTH_KEY;
      if (origEnv.MSG91_TEMPLATE_ID === undefined) delete process.env.MSG91_TEMPLATE_ID;
      else process.env.MSG91_TEMPLATE_ID = origEnv.MSG91_TEMPLATE_ID;
      globalThis.fetch = origEnv.fetch;
    }

    // TEST 15 (P1-3): Failed & Stale Refund Reconciliation + Retry
    console.log("\n📦 Test 15 (P1-3): Refund Reconciliation & Retry");
    const buyer12 = await prisma.user.create({
      data: { name: "Buyer Twelve", phone: "9800000013", role: "BUYER", cityId: city.id },
    });
    const bookingRetryRefund = await prisma.booking.create({
      data: {
        userId: buyer12.id,
        dealId: dealCancelled.id,
        amountPaid: 5000,
        paymentStatus: "REFUND_REQUESTED",
        consentAt: new Date(),
        razorpayOrderId: "order_retry_rfnd_1",
        razorpayPaymentId: "pay_retry_rfnd_1",
        paidAt: new Date(),
      },
    });
    const failedRefundRow = await prisma.refund.create({
      data: {
        bookingId: bookingRetryRefund.id,
        amount: 5000,
        reason: "Testing failed refund retry",
        status: "REFUND_REQUESTED",
      },
    });

    try {
      // Simulate gateway failure -> leaves REFUND_FAILED
      setDevRazorpayAdapter({
        fetchPaymentRefunds: async () => [],
        executeRefund: async () => ({ success: false, refundId: "", message: "Gateway timeout" }),
      });
      await assertRejects(
        () => processAdminRefund({ adminUserId: adminUser.id, refundId: failedRefundRow.id }),
        "Gateway failure rejects and marks refund REFUND_FAILED",
        "Gateway timeout"
      );
      const afterFail = await prisma.refund.findUnique({ where: { id: failedRefundRow.id } });
      assert(afterFail?.status === "REFUND_FAILED", "Refund status set to REFUND_FAILED on failure");

      // Reconcile when Razorpay already has the refund -> updates local status WITHOUT creating another refund
      let executeCalled = false;
      setDevRazorpayAdapter({
        fetchPaymentRefunds: async () => [
          {
            id: "rfnd_reconciled_existing_1",
            status: "processed",
            notes: { refundId: failedRefundRow.id },
          },
        ],
        executeRefund: async () => {
          executeCalled = true;
          return { success: true, refundId: "rfnd_should_not_create" };
        },
      });
      const reconciledRes: any = await processAdminRefund({
        adminUserId: adminUser.id,
        refundId: failedRefundRow.id,
      });
      assert(
        reconciledRes.success === true && reconciledRes.reconciled === true && !executeCalled,
        "Retry reconciles existing Razorpay refund without creating a duplicate"
      );
      const afterReconcile = await prisma.refund.findUnique({ where: { id: failedRefundRow.id } });
      assert(
        afterReconcile?.status === "REFUNDED" && afterReconcile?.providerRefundId === "rfnd_reconciled_existing_1",
        "Reconciled refund updates local status and providerRefundId"
      );

      // Stale REFUND_PROCESSING (> 10 minutes old) can be retried; fresh REFUND_PROCESSING cannot
      const buyer13 = await prisma.user.create({
        data: { name: "Buyer Thirteen", phone: "9800000014", role: "BUYER", cityId: city.id },
      });
      const bookingStale = await prisma.booking.create({
        data: {
          userId: buyer13.id,
          dealId: dealCancelled.id,
          amountPaid: 5000,
          paymentStatus: "REFUND_REQUESTED",
          consentAt: new Date(),
          razorpayOrderId: "order_stale_rfnd_1",
          razorpayPaymentId: "pay_stale_rfnd_1",
          paidAt: new Date(),
        },
      });
      const staleRefund = await prisma.refund.create({
        data: {
          bookingId: bookingStale.id,
          amount: 5000,
          reason: "Stale processing test",
          status: "REFUND_PROCESSING",
        },
      });
      // Fresh REFUND_PROCESSING must be rejected
      await assertRejects(
        () => processAdminRefund({ adminUserId: adminUser.id, refundId: staleRefund.id }),
        "Fresh REFUND_PROCESSING (< 10 min) is rejected",
        "not eligible"
      );
      // Age updatedAt to 15 minutes ago via parameterized raw query so Prisma @updatedAt doesn't overwrite it
      const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000);
      await prisma.$executeRaw`UPDATE Refund SET updatedAt = ${fifteenMinAgo} WHERE id = ${staleRefund.id}`;
      setDevRazorpayAdapter({
        fetchPaymentRefunds: async () => [],
        executeRefund: async () => ({ success: true, refundId: "rfnd_stale_retried_ok" }),
      });
      const staleRetryRes = await processAdminRefund({ adminUserId: adminUser.id, refundId: staleRefund.id });
      assert(staleRetryRes.success === true, "Stale REFUND_PROCESSING (> 10 min) can be retried by admin");
    } finally {
      setDevRazorpayAdapter(null);
    }

    // TEST 16 (P2-4): Brand Filter Accepts ID or Exact Name
    console.log("\n📦 Test 16 (P2-4): Brand Filter by ID or Name");
    const byIdRes = await dealsGet(new Request(`http://localhost:3000/api/deals?brand=${encodeURIComponent(brand.id)}`));
    const byIdJson = await byIdRes.json();
    const byNameRes = await dealsGet(
      new Request(`http://localhost:3000/api/deals?brand=${encodeURIComponent(brand.name)}`)
    );
    const byNameJson = await byNameRes.json();
    const unknownBrandRes = await dealsGet(new Request("http://localhost:3000/api/deals?brand=NonExistentBrand"));
    const unknownBrandJson = await unknownBrandRes.json();
    assert(byIdJson.success && byIdJson.count > 0, "/api/deals filters deals by brand ID");
    assert(byNameJson.success && byNameJson.count === byIdJson.count, "/api/deals filters deals by exact brand name");
    assert(unknownBrandJson.success && unknownBrandJson.count === 0, "/api/deals returns 0 deals for unknown brand");

    // TEST 17 (P2-5): Price-Change Refund Window (Increase vs Decrease on UNLOCKED Deal)
    console.log("\n📦 Test 17 (P2-5): Price-Change Refund Window");
    const buyer14 = await prisma.user.create({
      data: { name: "Buyer Fourteen", phone: "9800000015", role: "BUYER", cityId: city.id },
    });
    const buyer15 = await prisma.user.create({
      data: { name: "Buyer Fifteen", phone: "9800000016", role: "BUYER", cityId: city.id },
    });
    const dealPriceChange = await prisma.deal.create({
      data: {
        carId: car.id,
        dealerId: dealer.id,
        cityId: city.id,
        normalPrice: 1500000,
        groupPrice: 1400000,
        targetBuyers: 2,
        bookingAmount: 5000,
        deadline: deadlineFuture,
        status: "UNLOCKED",
        unlockedAt: new Date(),
      },
    });
    const b14 = await prisma.booking.create({
      data: {
        userId: buyer14.id,
        dealId: dealPriceChange.id,
        amountPaid: 5000,
        paymentStatus: "PAID",
        consentAt: new Date(),
        razorpayOrderId: "order_pc_14",
        razorpayPaymentId: "pay_pc_14",
        paidAt: new Date(),
      },
    });
    const b15 = await prisma.booking.create({
      data: {
        userId: buyer15.id,
        dealId: dealPriceChange.id,
        amountPaid: 5000,
        paymentStatus: "PAID",
        consentAt: new Date(),
        razorpayOrderId: "order_pc_15",
        razorpayPaymentId: "pay_pc_15",
        paidAt: new Date(),
      },
    });

    // Price DECREASE creates NO refund window
    const lowerQuote = await prisma.dealerQuotation.create({
      data: {
        dealerId: dealer.id,
        dealId: dealPriceChange.id,
        proposedPrice: 1380000,
        vehiclesCovered: 2,
        offerValidity: deadlineFuture,
        status: "PENDING",
      },
    });
    await reviewDealerQuotation({ adminUserId: adminUser.id, quotationId: lowerQuote.id, action: "APPROVE" });
    const b14AfterDecrease = await prisma.booking.findUnique({ where: { id: b14.id } });
    assert(b14AfterDecrease?.priceChangeRefundUntil === null, "Price decrease creates no priceChangeRefundUntil window");
    await assertRejects(
      () => requestBuyerRefund({ userId: buyer14.id, bookingId: b14.id }),
      "Booking on UNLOCKED deal after price decrease cannot request refund",
      "not currently eligible"
    );

    // Price INCREASE sets 7-day refund window, keeps deal UNLOCKED, and notifies admin
    const higherQuote = await prisma.dealerQuotation.create({
      data: {
        dealerId: dealer.id,
        dealId: dealPriceChange.id,
        proposedPrice: 1440000,
        vehiclesCovered: 2,
        offerValidity: deadlineFuture,
        status: "PENDING",
      },
    });
    await reviewDealerQuotation({ adminUserId: adminUser.id, quotationId: higherQuote.id, action: "APPROVE" });
    const dealAfterIncrease = await prisma.deal.findUnique({ where: { id: dealPriceChange.id } });
    const b14AfterIncrease = await prisma.booking.findUnique({ where: { id: b14.id } });
    const adminNotif = await prisma.notification.findFirst({
      where: { userId: adminUser.id, title: { contains: "Price Increased on Unlocked Deal" } },
    });
    assert(dealAfterIncrease?.status === "UNLOCKED", "UNLOCKED deal stays UNLOCKED after price increase");
    assert(
      b14AfterIncrease?.priceChangeRefundUntil !== null &&
        b14AfterIncrease!.priceChangeRefundUntil! > new Date(Date.now() + 6 * 24 * 60 * 60 * 1000),
      "Price increase sets ~7-day priceChangeRefundUntil window on PAID bookings"
    );
    assert(adminNotif !== null, "Admin is notified when price increases on an UNLOCKED deal");

    const priceChangeRefund = await requestBuyerRefund({
      userId: buyer14.id,
      bookingId: b14.id,
      reason: "Price increased beyond budget",
    });
    assert(
      priceChangeRefund.status === "REFUND_REQUESTED",
      "Buyer inside 7-day price-change window can request refund even on UNLOCKED deal"
    );

    // Expired price-change window must be rejected
    await prisma.booking.update({
      where: { id: b15.id },
      data: { priceChangeRefundUntil: new Date(Date.now() - 60 * 1000) },
    });
    await assertRejects(
      () => requestBuyerRefund({ userId: buyer15.id, bookingId: b15.id }),
      "Expired price-change refund window is rejected",
      "not currently eligible"
    );

    // TEST 18 (P2-6): isTestMode Flag
    console.log("\n📦 Test 18 (P2-6): Checkout isTestMode Detection");
    const bTestMode = await initiateBooking({ userId: buyer11.id, dealId: dealExcess.id, consent: true });
    assert(bTestMode.isTestMode === true, "initiateBooking returns isTestMode: true in simulator/test mode");
    const origRzpKey = process.env.RAZORPAY_KEY_ID;
    const origRzpSecret = process.env.RAZORPAY_KEY_SECRET;
    try {
      process.env.RAZORPAY_KEY_ID = "rzp_live_testcheck123";
      process.env.RAZORPAY_KEY_SECRET = "live_secret_testcheck123";
      assert(isRazorpayTestMode() === false, "isRazorpayTestMode returns false for rzp_live_ keys");
      process.env.RAZORPAY_KEY_ID = "rzp_test_testcheck123";
      assert(isRazorpayTestMode() === true, "isRazorpayTestMode returns true for rzp_test_ keys");
    } finally {
      if (origRzpKey === undefined) delete process.env.RAZORPAY_KEY_ID;
      else process.env.RAZORPAY_KEY_ID = origRzpKey;
      if (origRzpSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
      else process.env.RAZORPAY_KEY_SECRET = origRzpSecret;
    }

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
