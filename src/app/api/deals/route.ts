import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { refreshAllOpenDeals } from "@/server/services/dealService";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const city = searchParams.get("city");
    const brand = searchParams.get("brand");
    const fuelType = searchParams.get("fuelType");
    const transmission = searchParams.get("transmission");
    const status = searchParams.get("status");
    const minPrice = searchParams.get("minPrice") ? Number(searchParams.get("minPrice")) : undefined;
    const maxPrice = searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : undefined;
    const sortBy = searchParams.get("sortBy") || "savings_desc";
    const featured = searchParams.get("featured") === "true";

    // Periodically sync deal states
    await refreshAllOpenDeals().catch(() => {});

    const where: any = {};

    if (city && city !== "all") {
      where.OR = [{ cityId: city }, { city: { slug: city } }];
    }

    if (brand && brand !== "all") {
      where.car = { ...where.car, brandId: brand };
    }

    if (fuelType && fuelType !== "all") {
      where.car = { ...where.car, fuelType };
    }

    if (transmission && transmission !== "all") {
      where.car = { ...where.car, transmission };
    }

    if (status && status !== "all") {
      where.status = status;
    }

    if (minPrice || maxPrice) {
      where.groupPrice = {};
      if (minPrice) where.groupPrice.gte = minPrice;
      if (maxPrice) where.groupPrice.lte = maxPrice;
    }

    if (featured) {
      where.isFeatured = true;
    }

    const deals = await prisma.deal.findMany({
      where,
      include: {
        car: {
          include: { brand: true },
        },
        city: true,
        dealer: {
          select: {
            id: true,
            showroomName: true,
            approvalStatus: true,
          },
        },
        bookings: {
          where: { paymentStatus: "PAID" },
          select: { id: true },
        },
      },
    });

    // Map and calculate savings, percent, joined count
    let mapped = deals.map((d) => {
      const joinedCount = d.bookings.length;
      const savings = d.normalPrice - d.groupPrice;
      const savingsPercent = Math.round((savings / d.normalPrice) * 100);
      const progressPercent = Math.min(100, Math.round((joinedCount / d.targetBuyers) * 100));

      // Fix 6: Never include bookings array in public response
      const { bookings, ...cleanDeal } = d;

      return {
        ...cleanDeal,
        joinedCount,
        savings,
        savingsPercent,
        progressPercent,
      };
    });

    // Sorting
    switch (sortBy) {
      case "savings_desc":
        mapped.sort((a, b) => b.savings - a.savings);
        break;
      case "price_asc":
        mapped.sort((a, b) => a.groupPrice - b.groupPrice);
        break;
      case "popular":
        mapped.sort((a, b) => b.progressPercent - a.progressPercent);
        break;
      case "ending_soon":
        mapped.sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
        break;
      case "newest":
      default:
        mapped.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
    }

    return NextResponse.json({ success: true, count: mapped.length, deals: mapped });
  } catch (error: any) {
    console.error("Fetch deals error:", error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
