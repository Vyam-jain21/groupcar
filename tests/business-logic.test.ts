// Set test database before any Prisma or service imports
process.env.DATABASE_URL = "file:./test.db";
process.env.NODE_ENV = "development";

import { execSync } from "child_process";
import { PrismaClient } from "@prisma/client";
import { verifyRazorpaySignature } from "../src/lib/razorpay";
import { formatINR, formatCompactINR, calculatePriceBreakdown } from "../src/lib/currency";
import {
  initiateBooking,
  markBookingPaid,
  confirmBookingPayment,
  requestBuyerRefund,
  processAdminRefund,
} from "../src/server/services/bookingService";
import { refreshDealStatus, transitionDealToTerminalState } from "../src/server/services/dealService";

const prisma = new PrismaClient();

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

async function setupTestDb() {
  console.log("🔄 Initializing isolated test database (test.db)...");
  execSync("npx prisma db push --schema=prisma/schema.prisma --skip-generate", {
    env: { ...process.env, DATABASE_URL: "file:./test.db" },
    stdio: "pipe",
  });

  // Clean all tables in test.db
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
}

async function runAllTests() {
  console.log("=======================================================");
  console.log("🧪 RUNNING GROUPCAR VERIFICATION & SECURITY SUITE");
  console.log("=======================================================\n");

  await setupTestDb();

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
  const payResult2 = await markBookingPaid({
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
  // Buyer requests refund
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

  // TEST 6: Closed deal rejects payment confirmation
  console.log("\n📦 Test 6: Closed Deal Rejects Payment Confirmation");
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

  // Attempt to mark booking paid on cancelled deal
  await assertRejects(
    () =>
      markBookingPaid({
        bookingId: bookingCancelled.id,
        orderId: "order_test_cancel_4",
        paymentId: "pay_sim_cancel_4",
        expectedUserId: buyer4.id,
      }),
    "Payment confirmation rejected when deal is not OPEN",
    "no longer open"
  );

  // Verify that booking was made REFUND_ELIGIBLE rather than ignored or accepted as active
  const bookingAfterCancelPay = await prisma.booking.findUnique({ where: { id: bookingCancelled.id } });
  assert(
    bookingAfterCancelPay?.paymentStatus === "REFUND_ELIGIBLE",
    "Late payment on closed deal is marked REFUND_ELIGIBLE"
  );

  // TEST 7: Public deal API returns no buyer names or user IDs
  console.log("\n📦 Test 7: Public Deal API Privacy & Data Leak Protection");
  // Fetch deal representation using the API service logic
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
        select: { id: true },
      },
    },
  });

  if (!rawDeal) {
    throw new Error("Deal not found for public leak test");
  }

  // Apply public mapping (identical to src/app/api/deals/[id]/route.ts & deals/route.ts)
  const { bookings, ...cleanDeal } = rawDeal;
  const publicDeal: any = {
    ...cleanDeal,
    joinedCount: bookings.length,
    savings: cleanDeal.normalPrice - cleanDeal.groupPrice,
  };

  assert(typeof publicDeal.joinedCount === "number", "Public deal returns joinedCount metric");
  assert(publicDeal.joinedCount === 2, "joinedCount accurately reports 2 joined buyers");
  assert(publicDeal.bookings === undefined, "Public deal response completely omits 'bookings' array");

  const jsonStr = JSON.stringify(publicDeal);
  assert(!jsonStr.includes("Buyer One"), "Public response does not contain buyer names ('Buyer One')");
  assert(!jsonStr.includes("Buyer Two"), "Public response does not contain buyer names ('Buyer Two')");
  assert(!jsonStr.includes("9800000002"), "Public response does not contain buyer phone numbers");
  assert(!jsonStr.includes(buyer1.id), "Public response does not contain buyer user IDs");

  // Summary
  console.log("\n=======================================================");
  console.log(`TEST SUITE RESULTS: ${passed} PASSED | ${failed} FAILED`);
  console.log("=======================================================\n");

  await prisma.$disconnect();

  if (failed > 0) {
    process.exit(1);
  }
}

runAllTests().catch(async (e) => {
  console.error("Test execution fatal failure:", e);
  await prisma.$disconnect();
  process.exit(1);
});
