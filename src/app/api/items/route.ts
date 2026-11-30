import { asc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { invalidateShopContextCache } from "@/db/repo/bills";
import { items, priceHistory } from "@/db/schema";
import { DEMO_SHOP_ID } from "@/db/seed";
import { normalizeItemName } from "@/engine/normalize";
import { rupeesToPaise } from "@/lib/money";
import { Unit } from "@/router/intent.schema";

const UpdateItemSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).optional(),
  defaultUnit: Unit.optional(),
  priceRupees: z.number().nonnegative().nullable().optional(),
  aliases: z.array(z.string()).optional(),
});

const CreateItemSchema = z.object({
  name: z.string().min(1),
  defaultUnit: Unit.default("unit"),
  priceRupees: z.number().nonnegative().nullable().optional(),
  aliases: z.array(z.string()).default([]),
});

const DeleteItemSchema = z.object({
  id: z.string().uuid(),
});

export async function GET() {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(items)
      .where(eq(items.shopId, DEMO_SHOP_ID))
      .orderBy(asc(items.name));
    return NextResponse.json({ items: rows });
  } catch (err) {
    console.error("GET /api/items error:", err);
    return NextResponse.json({ error: "Failed to load items" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = CreateItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid item creation", details: parsed.error }, { status: 400 });
    }

    const db = getDb();
    const { name, defaultUnit, priceRupees, aliases } = parsed.data;
    const pricePerUnit =
      priceRupees === undefined || priceRupees === null
        ? null
        : rupeesToPaise(priceRupees);

    const [created] = await db
      .insert(items)
      .values({
        shopId: DEMO_SHOP_ID,
        name,
        nameNorm: normalizeItemName(name),
        defaultUnit,
        pricePerUnit,
        priceSource: pricePerUnit !== null ? "owner_edited" : null,
        aliases,
      })
      .returning();

    if (pricePerUnit !== null) {
      await db.insert(priceHistory).values({
        itemId: created.id,
        pricePerUnit,
        unit: created.defaultUnit,
        source: "owner_edited",
        billId: null,
      });
    }

    invalidateShopContextCache(DEMO_SHOP_ID);
    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/items error:", err);
    return NextResponse.json({ error: "Failed to create item" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const parsed = UpdateItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid item update" }, { status: 400 });
    }

    const db = getDb();
    const { id, name, defaultUnit, priceRupees, aliases } = parsed.data;
    const pricePerUnit =
      priceRupees === undefined
        ? undefined
        : priceRupees === null
          ? null
          : rupeesToPaise(priceRupees);

    const [updated] = await db
      .update(items)
      .set({
        ...(name ? { name, nameNorm: normalizeItemName(name) } : {}),
        ...(defaultUnit ? { defaultUnit } : {}),
        ...(pricePerUnit !== undefined
          ? { pricePerUnit, priceSource: "owner_edited", lastUpdated: new Date() }
          : {}),
        ...(aliases ? { aliases } : {}),
      })
      .where(eq(items.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    if (pricePerUnit !== undefined && pricePerUnit !== null) {
      await db.insert(priceHistory).values({
        itemId: updated.id,
        pricePerUnit,
        unit: updated.defaultUnit,
        source: "owner_edited",
        billId: null,
      });
    }

    invalidateShopContextCache(DEMO_SHOP_ID);
    return NextResponse.json({ item: updated });
  } catch (err) {
    console.error("PUT /api/items error:", err);
    return NextResponse.json({ error: "Failed to update item" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const body = await req.json();
    const parsed = DeleteItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid item deletion" }, { status: 400 });
    }

    const db = getDb();
    const { id } = parsed.data;
    // Delete associated price history first if any
    await db.delete(priceHistory).where(eq(priceHistory.itemId, id));

    let deleted: typeof items.$inferSelect | undefined;
    try {
      [deleted] = await db.delete(items).where(eq(items.id, id)).returning();
    } catch (delErr: unknown) {
      const msg = delErr instanceof Error ? delErr.message : String(delErr);
      const code = (delErr as { code?: string })?.code;
      if (code === "23503" || msg.includes("bill_lines_item_id_items_id_fk")) {
        // Detach historical FK if unmigrated DB still enforces RESTRICT, preserving existing bill lines
        await db.execute(
          sql`ALTER TABLE "bill_lines" DROP CONSTRAINT IF EXISTS "bill_lines_item_id_items_id_fk"`
        );
        [deleted] = await db.delete(items).where(eq(items.id, id)).returning();
      } else {
        throw delErr;
      }
    }

    if (!deleted) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    invalidateShopContextCache(DEMO_SHOP_ID);
    return NextResponse.json({ success: true, item: deleted });
  } catch (err) {
    console.error("DELETE /api/items error:", err);
    return NextResponse.json({ error: "Failed to delete item" }, { status: 500 });
  }
}
