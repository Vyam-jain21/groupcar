import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { reviewDealerQuotation } from "@/server/services/dealService";

const adminQuotationSchema = z.object({
  quotationId: z.string().min(1, "Quotation ID is required"),
  action: z.enum(["APPROVE", "REJECT"], {
    errorMap: () => ({ message: "Action must be either APPROVE or REJECT" }),
  }),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = adminQuotationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { quotationId, action } = parsed.data;

    const updated = await reviewDealerQuotation({
      adminUserId: session.id,
      quotationId,
      action,
    });

    return NextResponse.json({ success: true, quotation: updated });
  } catch (error: any) {
    const status = error.message === "Quotation not found" ? 404 : error.message?.includes("Cannot modify") ? 400 : 500;
    return NextResponse.json({ success: false, message: error.message }, { status });
  }
}
