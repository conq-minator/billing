import { notFound } from "next/navigation";
import { toBillViewModel } from "@/bill/viewModel";
import { PrintTrigger } from "@/components/PrintTrigger";
import { getDb } from "@/db/client";
import { getShopRow, loadBillById } from "@/db/repo/bills";

export const dynamic = "force-dynamic";

export default async function PrintBillPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const db = getDb();
  const bill = await loadBillById(db, id);
  if (!bill) notFound();

  const shopRow = await getShopRow(db, bill.shopId);
  if (!shopRow) notFound();

  const vm = toBillViewModel(bill, shopRow, "en");

  return (
    <div className="mx-auto w-[58mm] bg-white p-2 font-mono text-[11px] leading-tight text-black">
      <PrintTrigger />
      <div className="text-center">
        <div className="text-sm font-bold uppercase">{vm.shopName}</div>
        {vm.shopAddress && <div>{vm.shopAddress}</div>}
        {vm.shopPhone && <div>{vm.shopPhone}</div>}
        {vm.gstin && <div className="font-semibold">GSTIN: {vm.gstin}</div>}
      </div>

      <div className="my-2 border-y border-dashed border-black py-1 text-[10px]">
        <div>Bill No: {vm.billNoFormatted}</div>
        <div>{vm.timestamp}</div>
        <div>Customer: {vm.customerName}</div>
      </div>

      <table className="w-full text-[10px]">
        <thead>
          <tr className="border-b border-dashed border-black text-left">
            <th>Item</th>
            <th className="text-right">Qty</th>
            <th className="text-right">Amt</th>
          </tr>
        </thead>
        <tbody>
          {vm.lines.map((l) => (
            <tr key={l.lineNo}>
              <td className="pr-1">
                <div>{l.name}</div>
                {l.discountText && (
                  <div className="text-[9px] italic">
                    {l.discountLabel ?? "Disc"}: {l.discountText}
                  </div>
                )}
              </td>
              <td className="text-right whitespace-nowrap align-top">{l.qtyText}</td>
              <td className="text-right whitespace-nowrap align-top">{l.amountText}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-2 border-t border-dashed border-black pt-1 space-y-0.5 text-[10px]">
        {vm.itemDiscountTotalText && (
          <div className="flex justify-between">
            <span>Item discounts</span>
            <span>{vm.itemDiscountTotalText}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{vm.subtotalText}</span>
        </div>
        {vm.billDiscountText && (
          <div className="flex justify-between">
            <span>{vm.billDiscountLabel}</span>
            <span>{vm.billDiscountText}</span>
          </div>
        )}
        {vm.roundOffText && (
          <div className="flex justify-between">
            <span>Round off</span>
            <span>{vm.roundOffText}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-black pt-1 text-xs font-bold">
          <span>TOTAL</span>
          <span>{vm.totalText}</span>
        </div>
      </div>

      <div className="mt-3 border-t border-dashed border-black pt-2 text-center text-[10px]">
        <div>Thank you! Visit again</div>
      </div>
    </div>
  );
}
