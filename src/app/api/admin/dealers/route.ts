import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAuditEvent } from "@/lib/audit";

const patchDealerSchema = z.object({
  dealerId: z.string().min(1, "Dealer ID is required"),
  approvalStatus: z.enum(["PENDING", "APPROVED", "SUSPENDED"], {
    errorMap: () => ({ message: "Status must be PENDING, APPROVED, or SUSPENDED" }),
  }),
});

export async function GET() {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    const dealers = await prisma.dealer.findMany({
      include: {
        city: true,
        user: { select: { id: true, name: true, phone: true, email: true } },
        deals: { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, dealers });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = patchDealerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { dealerId, approvalStatus } = parsed.data;

    const updated = await prisma.dealer.update({
      where: { id: dealerId },
      data: { approvalStatus },
    });

    await logAuditEvent({
      actorId: session.id,
      action: `DEALER_STATUS_${approvalStatus}`,
      entityType: "Dealer",
      entityId: dealerId,
      metadata: { approvalStatus },
    });

    return NextResponse.json({ success: true, dealer: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
