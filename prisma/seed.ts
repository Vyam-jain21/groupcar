import { PrismaClient } from "@prisma/client";
import { hashOtp } from "../src/lib/auth";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Starting GroupCar database seed...");

  // Clear existing records to ensure clean state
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

  // 1. Seed Cities
  const rohtak = await prisma.city.create({
    data: {
      name: "Rohtak",
      state: "Haryana",
      slug: "rohtak",
    },
  });

  const delhi = await prisma.city.create({
    data: {
      name: "Delhi",
      state: "Delhi NCR",
      slug: "delhi",
    },
  });

  const gurugram = await prisma.city.create({
    data: {
      name: "Gurugram",
      state: "Haryana",
      slug: "gurugram",
    },
  });

  console.log("✅ Cities seeded: Rohtak, Delhi, Gurugram");

  // 2. Seed Admin & Dealer Users
  const adminUser = await prisma.user.create({
    data: {
      name: "GroupCar Administrator",
      phone: "9999999999",
      email: "admin@groupcar.in",
      role: "ADMIN",
      cityId: delhi.id,
    },
  });

  const dealerTataUser = await prisma.user.create({
    data: {
      name: "Rajesh Sharma",
      phone: "9888888888",
      email: "sharma.tata@groupcar.in",
      role: "DEALER",
      cityId: rohtak.id,
    },
  });

  const dealerHyundaiUser = await prisma.user.create({
    data: {
      name: "Vikram Malhotra",
      phone: "9777777777",
      email: "malhotra.hyundai@groupcar.in",
      role: "DEALER",
      cityId: delhi.id,
    },
  });

  const dealerMarutiUser = await prisma.user.create({
    data: {
      name: "Amit Verma",
      phone: "9666666666",
      email: "verma.maruti@groupcar.in",
      role: "DEALER",
      cityId: delhi.id,
    },
  });

  // Seed Dealerships
  const tataDealer = await prisma.dealer.create({
    data: {
      userId: dealerTataUser.id,
      name: "Rajesh Sharma",
      showroomName: "Shree Ram Tata Motors (Rohtak)",
      cityId: rohtak.id,
      address: "Plot 12-14, Rohtak Bypass Road, Near Sheela Bypass, Rohtak, Haryana 124001",
      phone: "+91 98888 88888",
      approvalStatus: "APPROVED",
    },
  });

  const hyundaiDealer = await prisma.dealer.create({
    data: {
      userId: dealerHyundaiUser.id,
      name: "Vikram Malhotra",
      showroomName: "Apex Hyundai Plaza (South Delhi)",
      cityId: delhi.id,
      address: "B-42, Ring Road, Lajpat Nagar-IV, New Delhi, Delhi 110024",
      phone: "+91 97777 77777",
      approvalStatus: "APPROVED",
    },
  });

  const marutiDealer = await prisma.dealer.create({
    data: {
      userId: dealerMarutiUser.id,
      name: "Amit Verma",
      showroomName: "DD Motors Maruti Arena (Okhla)",
      cityId: delhi.id,
      address: "Phase-1, Okhla Industrial Area, New Delhi, Delhi 110020",
      phone: "+91 96666 66666",
      approvalStatus: "APPROVED",
    },
  });

  console.log("✅ Dealerships seeded: Tata Rohtak, Hyundai Delhi, Maruti Delhi");

  // 3. Seed Car Brands
  const tataBrand = await prisma.carBrand.create({
    data: {
      name: "Tata",
      logoUrl: "https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=100&q=80",
    },
  });

  const hyundaiBrand = await prisma.carBrand.create({
    data: {
      name: "Hyundai",
      logoUrl: "https://images.unsplash.com/photo-1617814076367-b759c7d7e738?w=100&q=80",
    },
  });

  const marutiBrand = await prisma.carBrand.create({
    data: {
      name: "Maruti Suzuki",
      logoUrl: "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=100&q=80",
    },
  });

  const mahindraBrand = await prisma.carBrand.create({
    data: {
      name: "Mahindra",
      logoUrl: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=100&q=80",
    },
  });

  const kiaBrand = await prisma.carBrand.create({
    data: {
      name: "Kia",
      logoUrl: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=100&q=80",
    },
  });

  console.log("✅ 5 Car Brands created");

  // 4. Seed 5 Sample Cars with realistic specs & high quality imagery
  const nexon = await prisma.car.create({
    data: {
      brandId: tataBrand.id,
      model: "Tata Nexon",
      variant: "Creative+ 1.2 Revotron Petrol MT",
      fuelType: "PETROL",
      transmission: "MANUAL",
      imageUrl: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=1200&q=80",
      galleryUrls: JSON.stringify([
        "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=1200&q=80",
        "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1200&q=80",
        "https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=1200&q=80",
      ]),
      engine: "1.2L Turbocharged Revotron (1199 cc)",
      seatingCapacity: 5,
      colors: "Fearless Purple, Daytona Grey, Creative Ocean, Calgary White",
      basePrice: 1000000,
      specifications: JSON.stringify({
        engine: "1.2L Turbo Revotron Petrol",
        power: "120 PS @ 5500 RPM",
        torque: "170 Nm @ 1750-4000 RPM",
        mileage: "17.44 kmpl (ARAI)",
        groundClearance: "208 mm",
        bootSpace: "382 Litres",
        airbags: 6,
        safetyRating: "5-Star Global NCAP",
        infotainment: "10.25-inch Touchscreen with Wireless Android Auto & Apple CarPlay",
      }),
    },
  });

  const creta = await prisma.car.create({
    data: {
      brandId: hyundaiBrand.id,
      model: "Hyundai Creta",
      variant: "SX (O) 1.5 MPi Petrol IVT",
      fuelType: "PETROL",
      transmission: "AUTOMATIC",
      imageUrl: "https://images.unsplash.com/photo-1617814076367-b759c7d7e738?w=1200&q=80",
      galleryUrls: JSON.stringify([
        "https://images.unsplash.com/photo-1617814076367-b759c7d7e738?w=1200&q=80",
        "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1200&q=80",
      ]),
      engine: "1.5L Smartstream MPi (1497 cc)",
      seatingCapacity: 5,
      colors: "Ranger Khaki, Abyss Black, Atlas White, Titan Grey",
      basePrice: 1650000,
      specifications: JSON.stringify({
        engine: "1.5L Smartstream Petrol",
        power: "115 PS @ 6300 RPM",
        torque: "143.8 Nm @ 4500 RPM",
        mileage: "17.7 kmpl (ARAI)",
        groundClearance: "190 mm",
        bootSpace: "433 Litres",
        airbags: 6,
        safetyRating: "Hyundai SmartSense Level 2 ADAS (19 Features)",
        infotainment: "Dual 10.25-inch Connected Infotainment & Digital Cluster with Bose 8-Speaker Audio",
      }),
    },
  });

  const brezza = await prisma.car.create({
    data: {
      brandId: marutiBrand.id,
      model: "Maruti Suzuki Brezza",
      variant: "ZXi 1.5 Smart Hybrid AT",
      fuelType: "PETROL",
      transmission: "AUTOMATIC",
      imageUrl: "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1200&q=80",
      galleryUrls: JSON.stringify([
        "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1200&q=80",
      ]),
      engine: "1.5L K15C DualJet Smart Hybrid (1462 cc)",
      seatingCapacity: 5,
      colors: "Magma Grey, Brave Khaki, Pearl Arctic White, Exuberant Blue",
      basePrice: 1120000,
      specifications: JSON.stringify({
        engine: "1.5L K15C Dual VVT Hybrid",
        power: "103 PS @ 6000 RPM",
        torque: "136.8 Nm @ 4400 RPM",
        mileage: "19.80 kmpl (ARAI)",
        groundClearance: "198 mm",
        bootSpace: "328 Litres",
        airbags: 6,
        safetyRating: "Electronic Stability Program (ESP) & Hill Hold Assist",
        infotainment: "SmartPlay Pro+ 9-inch Display with Arkamys Surround Sound",
      }),
    },
  });

  const xuv3xo = await prisma.car.create({
    data: {
      brandId: mahindraBrand.id,
      model: "Mahindra XUV 3XO",
      variant: "AX5 L 1.2 mStallion TGDi MT",
      fuelType: "PETROL",
      transmission: "MANUAL",
      imageUrl: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1200&q=80",
      galleryUrls: JSON.stringify([
        "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1200&q=80",
      ]),
      engine: "1.2L mStallion Turbo GDi (1197 cc)",
      seatingCapacity: 5,
      colors: "Citrine Yellow, Nebula Blue, Stealth Black, Everest White",
      basePrice: 1200000,
      specifications: JSON.stringify({
        engine: "1.2L mStallion TGDi Direct Injection",
        power: "130 PS @ 5000 RPM",
        torque: "230 Nm @ 1500-3750 RPM",
        mileage: "20.1 kmpl (ARAI)",
        groundClearance: "201 mm",
        bootSpace: "364 Litres",
        airbags: 6,
        safetyRating: "Level 2 ADAS with 360-degree Camera & Blind View Monitor",
        infotainment: "Skyroof Panoramic Sunroof & Dual 10.25-inch Screens",
      }),
    },
  });

  const seltos = await prisma.car.create({
    data: {
      brandId: kiaBrand.id,
      model: "Kia Seltos",
      variant: "HTX 1.5 CRDi VGT Diesel 6AT",
      fuelType: "DIESEL",
      transmission: "AUTOMATIC",
      imageUrl: "https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=1200&q=80",
      galleryUrls: JSON.stringify([
        "https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=1200&q=80",
      ]),
      engine: "1.5L CRDi VGT (1493 cc)",
      seatingCapacity: 5,
      colors: "Pewter Olive, Aurora Black Pearl, Imperial Blue, Glacier White Pearl",
      basePrice: 1800000,
      specifications: JSON.stringify({
        engine: "1.5L VGT Diesel",
        power: "116 PS @ 4000 RPM",
        torque: "250 Nm @ 1500-2750 RPM",
        mileage: "19.1 kmpl (ARAI)",
        groundClearance: "190 mm",
        bootSpace: "433 Litres",
        airbags: 6,
        safetyRating: "All-Wheel Disc Brakes & High Strength Steel Frame",
        infotainment: "Dual Panoramic 10.25-inch Display with Kia Connect (66+ Smart features)",
      }),
    },
  });

  console.log("✅ 5 Sample Cars seeded with complete specifications");

  // 5. Seed Test Buyer User
  const demoBuyer = await prisma.user.create({
    data: {
      name: "Rahul Verma",
      phone: "9123456789",
      email: "buyer@groupcar.in",
      role: "BUYER",
      cityId: rohtak.id,
    },
  });

  // Helper to create synthetic buyers for group counts
  let syntheticIdx = 1;
  async function createSyntheticBuyers(count: number, prefix: string) {
    const buyers = [];
    for (let i = 1; i <= count; i++) {
      const suffix = String(10000 + syntheticIdx++).slice(-5);
      const b = await prisma.user.create({
        data: {
          name: `${prefix} Buyer ${i}`,
          phone: `91000${suffix}`,
          role: "BUYER",
        },
      });
      buyers.push(b);
    }
    return buyers;
  }

  // 6. Seed 6 Group Deals across Rohtak and Delhi
  const future12Days = new Date();
  future12Days.setDate(future12Days.getDate() + 12);

  const future7Days = new Date();
  future7Days.setDate(future7Days.getDate() + 7);

  const future15Days = new Date();
  future15Days.setDate(future15Days.getDate() + 15);

  const future5Days = new Date();
  future5Days.setDate(future5Days.getDate() + 5);

  const pastYesterday = new Date();
  pastYesterday.setDate(pastYesterday.getDate() - 1);

  const future20Days = new Date();
  future20Days.setDate(future20Days.getDate() + 20);

  // DEAL 1: Tata Nexon in Rohtak (OPEN, 14/20 joined, ₹55,000 savings)
  const deal1 = await prisma.deal.create({
    data: {
      carId: nexon.id,
      dealerId: tataDealer.id,
      cityId: rohtak.id,
      normalPrice: 1000000,
      groupPrice: 945000,
      targetBuyers: 20,
      bookingAmount: 5000,
      deadline: future12Days,
      status: "OPEN",
      isFeatured: true,
      dealConditions: "Indicative group offer. Subject to dealer confirmation. 100% refundable booking fee if target not reached.",
    },
  });

  // Seed 14 buyers for Deal 1 (including demoBuyer)
  const synthBuyers1 = await createSyntheticBuyers(13, "Rohtak");
  await prisma.booking.create({
    data: {
      userId: demoBuyer.id,
      dealId: deal1.id,
      amountPaid: 5000,
      paymentStatus: "PAID",
      consentAt: new Date(),
      razorpayOrderId: "order_demo_nexon_1",
      razorpayPaymentId: "pay_demo_nexon_1",
      paidAt: new Date(),
    },
  });
  for (const b of synthBuyers1) {
    await prisma.booking.create({
      data: {
        userId: b.id,
        dealId: deal1.id,
        amountPaid: 5000,
        paymentStatus: "PAID",
        consentAt: new Date(),
        razorpayOrderId: `order_synth_${b.id}`,
        razorpayPaymentId: `pay_synth_${b.id}`,
        paidAt: new Date(),
      },
    });
  }

  // DEAL 2: Hyundai Creta in Delhi (UNLOCKED! 15/15 target reached, ₹75,000 savings)
  const deal2 = await prisma.deal.create({
    data: {
      carId: creta.id,
      dealerId: hyundaiDealer.id,
      cityId: delhi.id,
      normalPrice: 1650000,
      groupPrice: 1575000,
      adminApprovedPrice: 1575000,
      dealerProposedPrice: 1575000,
      targetBuyers: 15,
      bookingAmount: 10000,
      deadline: future7Days,
      status: "UNLOCKED",
      unlockedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      isFeatured: true,
      dealConditions: "DEAL UNLOCKED! Dealer offer approved by Apex Hyundai Plaza. Verified buyers receive showroom allocation priority.",
    },
  });

  // Commission record on unlocked deal
  await prisma.commission.create({
    data: {
      dealId: deal2.id,
      dealerId: hyundaiDealer.id,
      amount: deal2.targetBuyers * 2000,
      status: "PENDING",
    },
  });

  // Add approved quotation for Deal 2
  await prisma.dealerQuotation.create({
    data: {
      dealerId: hyundaiDealer.id,
      dealId: deal2.id,
      proposedPrice: 1575000,
      vehiclesCovered: 15,
      offerValidity: future7Days,
      includedBenefits: "Free 3-Year 24x7 Roadside Assistance, Teflon Polish Coating, All-Weather 7D Floor Mats",
      excludedCharges: "RTO Fastag (₹500), Optional Extended Warranty 4th/5th year",
      terms: "Delivery within 21 days from physical allotment. Full invoice generated directly by Apex Hyundai.",
      status: "APPROVED",
    },
  });

  // Seed 15 buyers for Creta
  const synthBuyers2 = await createSyntheticBuyers(14, "Delhi");
  await prisma.booking.create({
    data: {
      userId: demoBuyer.id,
      dealId: deal2.id,
      amountPaid: 10000,
      paymentStatus: "PAID",
      consentAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      razorpayOrderId: "order_demo_creta_2",
      razorpayPaymentId: "pay_demo_creta_2",
      paidAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    },
  });
  for (const b of synthBuyers2) {
    await prisma.booking.create({
      data: {
        userId: b.id,
        dealId: deal2.id,
        amountPaid: 10000,
        paymentStatus: "PAID",
        consentAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        razorpayOrderId: `order_synth_${b.id}`,
        razorpayPaymentId: `pay_synth_${b.id}`,
        paidAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      },
    });
  }

  // DEAL 3: Maruti Suzuki Brezza in Rohtak (OPEN, 8/18 joined, ₹55,000 savings)
  const deal3 = await prisma.deal.create({
    data: {
      carId: brezza.id,
      dealerId: tataDealer.id,
      cityId: rohtak.id,
      normalPrice: 1120000,
      groupPrice: 1065000,
      targetBuyers: 18,
      bookingAmount: 5000,
      deadline: future15Days,
      status: "OPEN",
      isFeatured: false,
      dealConditions: "Indicative group deal in Rohtak. Minimum 18 buyers needed to unlock special dealer tariff.",
    },
  });
  const synthBuyers3 = await createSyntheticBuyers(8, "Brezza");
  for (const b of synthBuyers3) {
    await prisma.booking.create({
      data: {
        userId: b.id,
        dealId: deal3.id,
        amountPaid: 5000,
        paymentStatus: "PAID",
        consentAt: new Date(),
        razorpayOrderId: `order_synth_${b.id}`,
        razorpayPaymentId: `pay_synth_${b.id}`,
        paidAt: new Date(),
      },
    });
  }

  // DEAL 4: Mahindra XUV 3XO in Delhi (OPEN, 19/20 joined — 1 more to unlock!)
  const deal4 = await prisma.deal.create({
    data: {
      carId: xuv3xo.id,
      dealerId: marutiDealer.id,
      cityId: delhi.id,
      normalPrice: 1200000,
      groupPrice: 1135000,
      targetBuyers: 20,
      bookingAmount: 5000,
      deadline: future5Days,
      status: "OPEN",
      isFeatured: true,
      dealConditions: "Almost Unlocked! Only 1 more buyer needed to trigger the bulk negotiation discount.",
    },
  });
  const synthBuyers4 = await createSyntheticBuyers(19, "XUV");
  for (const b of synthBuyers4) {
    await prisma.booking.create({
      data: {
        userId: b.id,
        dealId: deal4.id,
        amountPaid: 5000,
        paymentStatus: "PAID",
        consentAt: new Date(),
        razorpayOrderId: `order_synth_${b.id}`,
        razorpayPaymentId: `pay_synth_${b.id}`,
        paidAt: new Date(),
      },
    });
  }

  // DEAL 5: Kia Seltos in Delhi (EXPIRED! Demonstrates refund eligibility and claims)
  const deal5 = await prisma.deal.create({
    data: {
      carId: seltos.id,
      dealerId: hyundaiDealer.id,
      cityId: delhi.id,
      normalPrice: 1800000,
      groupPrice: 1710000,
      targetBuyers: 12,
      bookingAmount: 10000,
      deadline: pastYesterday,
      status: "EXPIRED",
      isFeatured: false,
      dealConditions: "Campaign closed. Target was not reached before deadline. All deposits 100% refundable.",
    },
  });
  const synthBuyers5 = await createSyntheticBuyers(4, "Seltos");
  for (const b of synthBuyers5) {
    const bk = await prisma.booking.create({
      data: {
        userId: b.id,
        dealId: deal5.id,
        amountPaid: 10000,
        paymentStatus: "REFUND_ELIGIBLE",
        consentAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        razorpayOrderId: `order_synth_${b.id}`,
        razorpayPaymentId: `pay_synth_${b.id}`,
        paidAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      },
    });
    await prisma.refund.create({
      data: {
        bookingId: bk.id,
        amount: 10000,
        reason: "Deal expired without reaching target buyers.",
        status: "REFUND_ELIGIBLE",
      },
    });
  }

  // DEAL 6: Tata Nexon in Delhi (OPEN, 6/15 joined)
  const deal6 = await prisma.deal.create({
    data: {
      carId: nexon.id,
      dealerId: hyundaiDealer.id,
      cityId: delhi.id,
      normalPrice: 1000000,
      groupPrice: 940000,
      targetBuyers: 15,
      bookingAmount: 5000,
      deadline: future20Days,
      status: "OPEN",
      isFeatured: false,
      dealConditions: "Indicative Delhi group buy. Save ₹60,000 on ex-showroom.",
    },
  });
  const synthBuyers6 = await createSyntheticBuyers(6, "DelhiNexon");
  for (const b of synthBuyers6) {
    await prisma.booking.create({
      data: {
        userId: b.id,
        dealId: deal6.id,
        amountPaid: 5000,
        paymentStatus: "PAID",
        consentAt: new Date(),
        razorpayOrderId: `order_synth_${b.id}`,
        razorpayPaymentId: `pay_synth_${b.id}`,
        paidAt: new Date(),
      },
    });
  }

  // Seed sample active OTP record for demo buyer with hashed OTP
  await prisma.otpVerification.create({
    data: {
      phone: "9123456789",
      otpHash: hashOtp("123456", "9123456789"),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      attempts: 0,
    },
  });

  // Ensure every seeded booking with a razorpayOrderId has a corresponding BookingOrder row
  const allSeededBookings = await prisma.booking.findMany({
    where: { razorpayOrderId: { not: null } },
  });
  for (const bk of allSeededBookings) {
    if (bk.razorpayOrderId) {
      await prisma.bookingOrder.create({
        data: {
          bookingId: bk.id,
          razorpayOrderId: bk.razorpayOrderId,
          amount: bk.amountPaid,
        },
      });
    }
  }

  // Seed sample notifications for demo buyer
  await prisma.notification.create({
    data: {
      userId: demoBuyer.id,
      title: "🎉 Welcome to GroupCar!",
      message: "Discover automotive group-buying in your city. Select your desired car and join fellow verified buyers to unlock exclusive dealership savings.",
    },
  });

  await prisma.notification.create({
    data: {
      userId: demoBuyer.id,
      title: "Group Deal Update: Tata Nexon Rohtak",
      message: "14 of 20 buyers have joined! Only 6 more buyers needed to unlock your ₹55,000 group discount.",
    },
  });

  console.log("\n=======================================================");
  console.log("🌟 SEEDING COMPLETE! DEMO ACCOUNTS CONFIGURED:");
  console.log("-------------------------------------------------------");
  console.log("BUYER (Rahul Verma):       Phone: 9123456789  (OTP: 123456)");
  console.log("DEALER (Rajesh Sharma):    Phone: 9888888888  (OTP: 123456)");
  console.log("DEALER (Vikram Malhotra):  Phone: 9777777777  (OTP: 123456)");
  console.log("ADMIN (GroupCar Ops):      Phone: 9999999999  (OTP: 123456)");
  console.log("=======================================================\n");
}

main()
  .catch((e) => {
    console.error("❌ Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
