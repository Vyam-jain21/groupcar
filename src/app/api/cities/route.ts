import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const cities = await prisma.city.findMany({
      include: {
        _count: {
          select: { deals: { where: { status: "OPEN" } } },
        },
      },
      orderBy: { name: "asc" },
    });

    const mapped = cities.map((c) => ({
      id: c.id,
      name: c.name,
      state: c.state,
      slug: c.slug,
      activeDealsCount: c._count.deals,
    }));

    return NextResponse.json({ success: true, cities: mapped });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
