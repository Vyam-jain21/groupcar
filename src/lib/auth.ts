import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import crypto from "crypto";
import { prisma } from "./prisma";
import { UserSession } from "@/types";
import { getSmsProvider } from "./sms";

function getJwtSecret(): Uint8Array {
  const secret = process.env.NEXTAUTH_SECRET;
  if (process.env.NODE_ENV === "production") {
    if (!secret || secret === "dev-groupcar-supersecure-jwt-secret-key-32chars" || secret.length < 32) {
      throw new Error("FATAL: NEXTAUTH_SECRET must be configured with at least 32 characters in production.");
    }
  }
  return new TextEncoder().encode(secret || "dev-groupcar-supersecure-jwt-secret-key-32chars");
}

const SESSION_COOKIE = "groupcar_session";

export async function createSession(user: {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  role: string;
  cityId?: string | null;
  dealerId?: string | null;
}): Promise<string> {
  const jwtSecret = getJwtSecret();
  const token = await new SignJWT({
    id: user.id,
    name: user.name,
    phone: user.phone,
    email: user.email,
    role: user.role,
    cityId: user.cityId,
    dealerId: user.dealerId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(jwtSecret);

  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  });

  return token;
}

export async function getSession(): Promise<UserSession | null> {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    if (!token) return null;

    const jwtSecret = getJwtSecret();
    const { payload } = await jwtVerify(token, jwtSecret);

    // Fetch fresh user details to ensure role or city updates reflect immediately
    const user = await prisma.user.findUnique({
      where: { id: payload.id as string },
      include: {
        city: true,
        dealer: true,
      },
    });

    if (!user) return null;

    return {
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      role: user.role as any,
      cityId: user.cityId,
      cityName: user.city?.name || null,
      dealerId: user.dealer?.id || null,
    };
  } catch (error) {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  cookies().set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Hash OTP using HMAC-SHA256 with server secret
 */
export function hashOtp(phone: string, otp: string): string {
  const secret = process.env.NEXTAUTH_SECRET || "dev-otp-hmac-salt";
  return crypto
    .createHmac("sha256", secret)
    .update(`${phone}:${otp}`)
    .digest("hex");
}

// Database-backed IP rate limiter for OTP requests (5 per 60 seconds per IP)
export async function checkIpRateLimit(
  ip: string,
  limit = 5,
  windowMs = 60000
): Promise<boolean> {
  const key = `otp:ip:${ip}`;
  const now = new Date();
  const nextResetAt = new Date(now.getTime() + windowMs);

  return await prisma.$transaction(async (tx) => {
    // Opportunistically delete expired RateLimit rows (including this key if its window passed)
    await tx.rateLimit.deleteMany({
      where: {
        resetAt: { lte: now },
      },
    });

    const updated = await tx.rateLimit.upsert({
      where: { key },
      create: {
        key,
        count: 1,
        resetAt: nextResetAt,
      },
      update: {
        count: { increment: 1 },
      },
    });

    return updated.count <= limit;
  });
}

/**
 * Generate 6-digit OTP, hash, and store with 10-minute expiry
 */
export async function generateAndSendOTP(
  phone: string,
  clientIp?: string
): Promise<{ success: boolean; devOtp?: string; message: string; statusCode?: number }> {
  // Fail fast in production if SMS provider is not configured
  const smsProvider = getSmsProvider();

  // Normalize phone (strip spaces/dashes)
  const cleanPhone = phone.replace(/\D/g, "");
  if (cleanPhone.length !== 10) {
    return { success: false, statusCode: 400, message: "Please enter a valid 10-digit mobile number" };
  }

  // IP rate limiting
  if (clientIp && !(await checkIpRateLimit(clientIp))) {
    return {
      success: false,
      statusCode: 429,
      message: "Too many OTP requests from this network. Please wait a minute.",
    };
  }

  // Phone rate limit: 1 OTP every 45 seconds
  const recentOtp = await prisma.otpVerification.findFirst({
    where: {
      phone: cleanPhone,
      createdAt: { gte: new Date(Date.now() - 45 * 1000) },
    },
  });

  if (recentOtp) {
    return {
      success: false,
      statusCode: 429,
      message: "Please wait 45 seconds before requesting another OTP.",
    };
  }

  // Generate 6-digit code
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const otpHash = hashOtp(cleanPhone, otp);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  const otpRecord = await prisma.otpVerification.create({
    data: {
      phone: cleanPhone,
      otpHash,
      attempts: 0,
      expiresAt,
    },
  });

  const smsResult = await smsProvider.sendOtp({ phone: cleanPhone, otp });
  if (!smsResult.success) {
    await prisma.otpVerification.delete({ where: { id: otpRecord.id } }).catch(() => {});
    return {
      success: false,
      statusCode: 502,
      message: "Unable to deliver OTP right now. Please try again later.",
    };
  }

  if (process.env.NODE_ENV !== "production" && smsProvider.name !== "console") {
    console.log(`\n==================================================`);
    console.log(`[GROUPCAR DEV OTP] Mobile: +91 ${cleanPhone} | Code: ${otp}`);
    console.log(`==================================================\n`);
  }

  return {
    success: true,
    // Only return devOtp in non-production environments
    devOtp: process.env.NODE_ENV !== "production" ? otp : undefined,
    message: "OTP sent successfully to your phone number.",
  };
}

/**
 * Verify OTP code with 5-attempt limit and SHA-256 hash check
 */
export async function verifyOTP(phone: string, otp: string): Promise<{ success: boolean; message: string }> {
  const cleanPhone = phone.replace(/\D/g, "");

  // Universal demo bypass only allowed in non-production environments
  if (process.env.NODE_ENV !== "production" && otp === "123456") {
    return { success: true, message: "Verification successful." };
  }

  const record = await prisma.otpVerification.findFirst({
    where: {
      phone: cleanPhone,
      verified: false,
      expiresAt: { gte: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!record) {
    return { success: false, message: "Invalid or expired OTP. Please request a new code." };
  }

  // Check attempt limit
  if (record.attempts >= 5) {
    await prisma.otpVerification.update({
      where: { id: record.id },
      data: { verified: true }, // Invalidate
    });
    return { success: false, message: "Too many failed attempts. This OTP has been invalidated." };
  }

  const expectedHash = hashOtp(cleanPhone, otp);

  if (record.otpHash !== expectedHash) {
    const nextAttempts = record.attempts + 1;
    await prisma.otpVerification.update({
      where: { id: record.id },
      data: {
        attempts: nextAttempts,
        verified: nextAttempts >= 5, // Invalidate after 5 attempts
      },
    });

    if (nextAttempts >= 5) {
      return { success: false, message: "Maximum verification attempts exceeded. OTP invalidated." };
    }

    return {
      success: false,
      message: `Invalid OTP. ${5 - nextAttempts} attempts remaining.`,
    };
  }

  // Successful verification
  await prisma.otpVerification.update({
    where: { id: record.id },
    data: { verified: true },
  });

  return { success: true, message: "Verification successful." };
}
