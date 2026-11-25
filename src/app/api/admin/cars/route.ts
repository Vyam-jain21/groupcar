import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createCarSchema = z.object({
  brandId: z.string().min(1, "Brand ID is required"),
  model: z.string().min(1, "Model is required"),
  variant: z.string().min(1, "Variant is required"),
  fuelType: z.string().min(1, "Fuel type is required"),
  transmission: z.string().min(1, "Transmission is required"),
  basePrice: z.number().int().positive("Base price must be a positive integer"),
  imageUrl: z.string().min(1, "Image URL is required"),
  specifications: z.union([z.string(), z.record(z.any())]).optional(),
  seatingCapacity: z.number().int().positive().optional().default(5),
  engine: z.string().optional(),
  colors: z.string().optional(),
});

export async function GET() {
  try {
    const brands = await prisma.carBrand.findMany({
      include: {
        cars: {
          include: {
            deals: { select: { id: true, status: true } },
          },
        },
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ success: true, brands });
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
    const parsed = createCarSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const {
      brandId,
      model,
      variant,
      fuelType,
      transmission,
      basePrice,
      imageUrl,
      specifications,
      seatingCapacity,
      engine,
      colors,
    } = parsed.data;

    const car = await prisma.car.create({
      data: {
        brandId,
        model,
        variant,
        fuelType,
        transmission,
        basePrice,
        imageUrl,
        specifications: typeof specifications === "string" ? specifications : JSON.stringify(specifications || {}),
        seatingCapacity,
        engine,
        colors,
      },
    });

    return NextResponse.json({ success: true, car });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
