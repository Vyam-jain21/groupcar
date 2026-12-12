import { NextResponse } from "next/server";
import { z } from "zod";
import { generateAndSendOTP } from "@/lib/auth";

const sendOtpSchema = z.object({
  phone: z
    .string()
    .min(10, "Phone number must be at least 10 digits")
    .max(15, "Phone number is too long")
    .regex(/^[0-9+\s-]+$/, "Invalid phone number format"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = sendOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || "Invalid phone number." },
        { status: 400 }
      );
    }

    // Extract client IP from x-forwarded-for (first value), with safe fallback
    const forwarded = req.headers.get("x-forwarded-for");
    const firstForwarded = forwarded ? forwarded.split(",")[0]?.trim() : "";
    const clientIp = firstForwarded || req.headers.get("x-real-ip")?.trim() || "127.0.0.1";

    const result = await generateAndSendOTP(parsed.data.phone, clientIp);
    if (!result.success) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.statusCode || 429 }
      );
    }

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("OTP send error:", error);
    return NextResponse.json({ success: false, message: error.message || "Internal server error" }, { status: 500 });
  }
}
