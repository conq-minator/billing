import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { getShopRow, getTodaySalesTotal, loadBillById } from "@/db/repo/bills";
import { bills, payments } from "@/db/schema";
import { rupeesToPaise } from "@/lib/money";

const UpdatePaymentSchema = z.object({
  status: z.enum(["mark_paid", "set_due"]),
  paidAmountRupees: z.number().nonnegative().optional(),
  dueAmountRupees: z.number().nonnegative().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const bill = await loadBillById(db, id);
    if (!bill) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }
    const [shopRow, todayTotal] = await Promise.all([
      getShopRow(db, bill.shopId),
      getTodaySalesTotal(db, bill.shopId),
    ]);
    return NextResponse.json({ bill, shop: shopRow, todayTotal });
  } catch (err) {
    console.error("GET /api/bills/:id error:", err);
    return NextResponse.json({ error: "Failed to fetch bill" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = UpdatePaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payment update payload" }, { status: 400 });
    }

    const db = getDb();
    const bill = await loadBillById(db, id);
    if (!bill) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    const { status, paidAmountRupees, dueAmountRupees } = parsed.data;

    let newPaidCash = bill.paidCash;
    let newPaidUpi = bill.paidUpi;
    let newBalanceDue = bill.balanceDue;

    if (status === "mark_paid") {
      newPaidCash = bill.total;
      newPaidUpi = 0;
      newBalanceDue = 0;

      await db.insert(payments).values({
        shopId: bill.shopId,
        customerId: bill.customerId,
        billId: bill.id,
        amount: bill.total,
        mode: "cash",
      });
    } else if (status === "set_due") {
      if (dueAmountRupees !== undefined) {
        newBalanceDue = rupeesToPaise(dueAmountRupees);
        newPaidCash = Math.max(0, bill.total - newBalanceDue);
      } else if (paidAmountRupees !== undefined) {
        newPaidCash = rupeesToPaise(paidAmountRupees);
        newBalanceDue = Math.max(0, bill.total - newPaidCash);
      }
    }

    await db
      .update(bills)
      .set({
        paidCash: newPaidCash,
        paidUpi: newPaidUpi,
        balanceDue: newBalanceDue,
        status: "final",
        finalizedAt: bill.finalizedAt ?? new Date(),
      })
      .where(eq(bills.id, id));

    const updated = await loadBillById(db, id);
    return NextResponse.json({ bill: updated });
  } catch (err) {
    console.error("PATCH /api/bills/:id error:", err);
    return NextResponse.json({ error: "Failed to update bill payment" }, { status: 500 });
  }
}
