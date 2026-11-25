import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyOTP, createSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAuditEvent } from "@/lib/audit";

const verifyOtpSchema = z.object({
  phone: z
    .string()
    .min(10, "Phone number must be at least 10 digits")
    .max(15, "Phone number is too long"),
  otp: z.string().length(6, "OTP must be exactly 6 digits"),
  name: z.string().optional(),
  cityId: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || "Invalid input." },
        { status: 400 }
      );
    }

    const { phone, otp, name, cityId } = parsed.data;
    const cleanPhone = phone.replace(/\D/g, "");
    const verification = await verifyOTP(cleanPhone, otp);

    if (!verification.success) {
      return NextResponse.json({ success: false, message: verification.message }, { status: 400 });
    }

    // Find or create user
    let user = await prisma.user.findUnique({
      where: { phone: cleanPhone },
      include: { dealer: true, city: true },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          phone: cleanPhone,
          name: name?.trim() || `Buyer ${cleanPhone.slice(-4)}`,
          role: "BUYER",
          cityId: cityId || null,
        },
        include: { dealer: true, city: true },
      });
    } else if (cityId && !user.cityId) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { cityId },
        include: { dealer: true, city: true },
      });
    }

    await createSession({
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      role: user.role,
      cityId: user.cityId,
      dealerId: user.dealer?.id || null,
    });

    await logAuditEvent({
      actorId: user.id,
      action: "USER_LOGIN",
      entityType: "User",
      entityId: user.id,
      metadata: { phone: user.phone, role: user.role },
    });

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
        cityId: user.cityId,
        cityName: user.city?.name || null,
        dealerId: user.dealer?.id || null,
      },
    });
  } catch (error: any) {
    console.error("OTP verification error:", error);
    return NextResponse.json({ success: false, message: error.message || "Failed to verify OTP." }, { status: 500 });
  }
}
