import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, message: "Forbidden. Admin access required." }, { status: 403 });
    }

    const [
      totalBuyers,
      totalDealers,
      activeDeals,
      unlockedDeals,
      expiredDeals,
      paidBookings,
      pendingRefunds,
      completedRefunds,
      brands,
      recentAuditLogs,
    ] = await Promise.all([
      prisma.user.count({ where: { role: "BUYER" } }),
      prisma.dealer.count(),
      prisma.deal.count({ where: { status: "OPEN" } }),
      prisma.deal.count({ where: { status: "UNLOCKED" } }),
      prisma.deal.count({ where: { status: "EXPIRED" } }),
      prisma.booking.findMany({
        where: { paymentStatus: "PAID" },
        select: { amountPaid: true, createdAt: true, paidAt: true },
      }),
      prisma.refund.count({ where: { status: { in: ["REFUND_ELIGIBLE", "REFUND_REQUESTED"] } } }),
      prisma.refund.count({ where: { status: "REFUNDED" } }),
      prisma.carBrand.findMany({
        include: { cars: { include: { deals: true } } },
      }),
      prisma.auditLog.findMany({
        take: 10,
        orderBy: { createdAt: "desc" },
        include: { actor: { select: { name: true, role: true } } },
      }),
    ]);

    const totalCollections = paidBookings.reduce((sum, b) => sum + b.amountPaid, 0);

    // Fix 8: Real aggregation of the last 7 days of bookings from the database
    const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const chartData = [];
    const now = new Date();

    for (let i = 6; i >= 0; i--) {
      const targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const startOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0, 0);
      const endOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999);

      const dayBookings = paidBookings.filter((b) => {
        const bookingDate = new Date(b.paidAt || b.createdAt);
        return bookingDate >= startOfDay && bookingDate <= endOfDay;
      });

      const dayBookingsCount = dayBookings.length;
      const dayVolume = dayBookings.reduce((sum, b) => sum + b.amountPaid, 0);

      chartData.push({
        day: daysOfWeek[targetDate.getDay()],
        date: targetDate.toISOString().split("T")[0],
        bookings: dayBookingsCount,
        volume: dayVolume,
      });
    }

    const brandBreakdown = brands.map((b) => ({
      brand: b.name,
      models: b.cars.length,
      deals: b.cars.reduce((sum, c) => sum + c.deals.length, 0),
    }));

    return NextResponse.json({
      success: true,
      stats: {
        totalBuyers,
        totalDealers,
        activeDeals,
        unlockedDeals,
        expiredDeals,
        totalCollections,
        pendingRefunds,
        completedRefunds,
      },
      chartData,
      brandBreakdown,
      recentAuditLogs,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
