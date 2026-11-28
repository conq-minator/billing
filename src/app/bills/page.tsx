"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, CheckCircle2, Clock, Edit3, X } from "lucide-react";
import { MobileNav } from "@/components/MobileNav";
import { TopBar } from "@/components/TopBar";
import { formatInr, paiseToRupees } from "@/lib/money";

type BillRow = {
  id: string;
  billNo: number;
  publicId: string;
  status: string;
  total: number;
  paidCash: number;
  paidUpi: number;
  balanceDue: number;
  createdAt: string;
};

export default function BillsPage() {
  const [bills, setBills] = useState<BillRow[]>([]);
  const [adjustingBill, setAdjustingBill] = useState<BillRow | null>(null);
  const [customDue, setCustomDue] = useState("");
  const router = useRouter();

  const load = () => {
    fetch("/api/bills")
      .then((r) => r.json())
      .then((d) => setBills(d.bills ?? []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const reopen = async (id: string) => {
    await fetch(`/api/bills/${id}/commands`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "reopen" }),
    });
    router.push(`/?billId=${encodeURIComponent(id)}`);
  };

  const markFullyPaid = async (id: string) => {
    await fetch(`/api/bills/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "mark_paid" }),
    });
    setAdjustingBill(null);
    load();
  };

  const setDueAmount = async (id: string, dueRupees: number) => {
    await fetch(`/api/bills/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "set_due", dueAmountRupees: dueRupees }),
    });
    setAdjustingBill(null);
    setCustomDue("");
    load();
  };

  return (
    <div className="flex min-h-dvh flex-col bg-stone-50">
      <TopBar />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-3 p-4 pb-24">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-stone-900">Bills History ({bills.length})</h1>
        </div>

        <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white shadow-2xs">
          {bills.map((b) => {
            const isDue = (b.balanceDue ?? 0) > 0;
            return (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 hover:bg-stone-50/50"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-stone-900">
                      Bill #{String(b.billNo).padStart(4, "0")}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] uppercase font-semibold ${
                        b.status === "final"
                          ? "bg-stone-100 text-stone-700"
                          : b.status === "edited"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-orange-50 text-orange-700"
                      }`}
                    >
                      {b.status}
                    </span>

                    {/* Payment status badge */}
                    {isDue ? (
                      <span className="rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[10px] font-bold text-red-700">
                        Due: {formatInr(b.balanceDue)}
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        Fully Paid
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-stone-500 mt-0.5">
                    {new Date(b.createdAt).toLocaleString()}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-stone-900 tabular-nums mr-1 text-sm">
                    {formatInr(b.total)}
                  </span>

                  {/* Payment toggle buttons */}
                  {isDue ? (
                    <button
                      type="button"
                      onClick={() => markFullyPaid(b.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 shadow-2xs"
                    >
                      <Check className="h-3 w-3" />
                      Mark Paid
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustingBill(b);
                        setCustomDue(String(paiseToRupees(b.balanceDue || 0)));
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50"
                    >
                      <Clock className="h-3 w-3" />
                      Adjust Due
                    </button>
                  )}

                  <Link
                    href={`/b/${b.publicId}`}
                    className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    View
                  </Link>
                  <a
                    href={`/print/${b.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    Print
                  </a>
                  <a
                    href={`/api/bills/${b.id}/pdf`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    PDF
                  </a>
                  <button
                    type="button"
                    onClick={() => reopen(b.id)}
                    className="rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700 shadow-xs"
                  >
                    {b.status === "open" ? "Open" : "Reopen & Edit"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Adjust Due Modal */}
        {adjustingBill && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <h3 className="text-sm font-bold text-stone-900">
                  Update Payment for Bill #{adjustingBill.billNo}
                </h3>
                <button
                  type="button"
                  onClick={() => setAdjustingBill(null)}
                  className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 space-y-3">
                <p className="text-xs text-stone-600">
                  Total Bill Amount: <strong className="text-stone-900">{formatInr(adjustingBill.total)}</strong>
                </p>

                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    Remaining Due Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max={paiseToRupees(adjustingBill.total)}
                    value={customDue}
                    onChange={(e) => setCustomDue(e.target.value)}
                    placeholder="Enter due amount in rupees"
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold focus:border-orange-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setDueAmount(adjustingBill.id, Number(customDue || 0))}
                    className="w-full rounded-xl bg-orange-600 py-2 text-xs font-bold text-white hover:bg-orange-700"
                  >
                    Set Due Amount (₹{customDue || 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => markFullyPaid(adjustingBill.id)}
                    className="w-full rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    Mark Fully Paid (₹0 Due)
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
      <MobileNav />
    </div>
  );
}
