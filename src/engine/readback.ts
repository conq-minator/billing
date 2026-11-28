import { getDict, tFormat } from "@/i18n";
import { formatInrCompact } from "@/lib/money";
import { formatQty } from "@/lib/qty";
import type { Bill, BillLine, Lang } from "./types";

export function formatDiscountSummary(bill: Bill): string {
  if (bill.billDiscountType === "percent" && bill.billDiscountValue) {
    return `${bill.billDiscountValue}%`;
  }
  if (
    (bill.billDiscountType === "flat" ||
      bill.billDiscountType === "target_total") &&
    bill.billDiscountAmount > 0
  ) {
    return formatInrCompact(bill.billDiscountAmount);
  }
  if (bill.itemDiscountTotal > 0) {
    return formatInrCompact(bill.itemDiscountTotal);
  }
  return "";
}

export function readbackFinish(bill: Bill, lang: Lang): string {
  const dict = getDict(lang);
  const totalStr = formatInrCompact(bill.total).replace(/^₹/, "");
  const discDesc = formatDiscountSummary(bill);
  const discountPart = discDesc
    ? tFormat(dict.readback.discountPart, { desc: discDesc })
    : "";

  return tFormat(dict.readback.totalOnly, {
    total: totalStr,
    count: bill.lines.length,
    discount: discountPart,
  });
}

export function readbackItemsAdded(
  addedLines: BillLine[],
  bill: Bill,
  lang: Lang
): string | undefined {
  if (addedLines.length === 0) return undefined;
  const totalStr = formatInrCompact(bill.total).replace(/^₹/, "");
  const priceNeededLine = addedLines.find((l) =>
    l.flags.includes("price_needed")
  );

  if (addedLines.length === 1) {
    const l = addedLines[0];
    const qtyPart = `${formatQty(l.qty)} ${l.unit}`;
    if (priceNeededLine) {
      if (lang === "bn") return `${l.nameSnapshot} ${qtyPart} jog holo. Dam koto?`;
      if (lang === "hi") return `${l.nameSnapshot} ${qtyPart} add ho gaya. Rate kya hai?`;
      return `Added ${qtyPart} ${l.nameSnapshot}. What is the rate?`;
    }
    if (lang === "bn") {
      return `${l.nameSnapshot} ${qtyPart} jog holo. Total ₹${totalStr}.`;
    }
    if (lang === "hi") {
      return `${l.nameSnapshot} ${qtyPart} add ho gaya. Total ₹${totalStr}.`;
    }
    return `Added ${qtyPart} ${l.nameSnapshot}. Total ₹${totalStr}.`;
  }

  if (priceNeededLine) {
    if (lang === "bn") {
      return `${addedLines.length} items jog holo. ${priceNeededLine.nameSnapshot}-er dam koto?`;
    }
    if (lang === "hi") {
      return `${addedLines.length} item add ho gaye. ${priceNeededLine.nameSnapshot} ka rate kya hai?`;
    }
    return `Added ${addedLines.length} items. What is the rate for ${priceNeededLine.nameSnapshot}?`;
  }

  if (lang === "bn") {
    return `${addedLines.length} items jog holo. Total ₹${totalStr}.`;
  }
  if (lang === "hi") {
    return `${addedLines.length} item add ho gaye. Total ₹${totalStr}.`;
  }
  return `Added ${addedLines.length} items. Total ₹${totalStr}.`;
}

export function readbackLineEdited(
  line: BillLine,
  bill: Bill,
  lang: Lang
): string {
  const totalStr = formatInrCompact(bill.total).replace(/^₹/, "");
  const qtyPart = `${formatQty(line.qty)} ${line.unit}`;
  if (lang === "bn") {
    return `${line.nameSnapshot} ${qtyPart} update holo. Total ₹${totalStr}.`;
  }
  if (lang === "hi") {
    return `${line.nameSnapshot} ${qtyPart} update ho gaya. Total ₹${totalStr}.`;
  }
  return `Updated ${line.nameSnapshot} to ${qtyPart}. Total ₹${totalStr}.`;
}

export function readbackBillItems(bill: Bill, lang: Lang): string {
  const dict = getDict(lang);
  if (bill.lines.length === 0) return dict.readback.emptyBill;
  const prefix = tFormat(dict.readback.billReadPrefix, {
    count: bill.lines.length,
  });
  const itemsText = bill.lines
    .map(
      (l) =>
        `${l.nameSnapshot} ${l.qty} ${l.unit} ${formatInrCompact(l.amount)}`
    )
    .join(", ");
  return `${prefix}${itemsText}. ${tFormat(dict.readback.totalOnly, {
    total: formatInrCompact(bill.total).replace(/^₹/, ""),
    count: bill.lines.length,
    discount: "",
  })}`;
}
