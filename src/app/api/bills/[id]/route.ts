import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getShopRow, getTodaySalesTotal, loadBillById } from "@/db/repo/bills";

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
