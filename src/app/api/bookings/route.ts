import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { initiateBooking } from "@/server/services/bookingService";

const bookingSchema = z.object({
  dealId: z.string().min(1, "Deal ID is required"),
  consent: z.boolean().refine((val) => val === true, {
    message: "Consent to share details with the dealership upon deal unlock is mandatory.",
  }),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ success: false, message: "Please log in to join this deal." }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = bookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || "Invalid booking request." },
        { status: 400 }
      );
    }

    const bookingResult = await initiateBooking({
      userId: session.id,
      dealId: parsed.data.dealId,
      consent: parsed.data.consent,
    });

    return NextResponse.json({
      success: true,
      ...bookingResult,
    });
  } catch (error: any) {
    console.error("Booking initiation error:", error);
    return NextResponse.json({ success: false, message: error.message || "Failed to initiate booking." }, { status: 400 });
  }
}
