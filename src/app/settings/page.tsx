"use client";

import { useEffect, useState } from "react";
import { MobileNav } from "@/components/MobileNav";
import { TopBar } from "@/components/TopBar";
import { useBillStore } from "@/store/bill";

type DebugStats = {
  p50: number;
  p95: number;
  fastHitRate: number;
  count: number;
};

export default function SettingsPage() {
  const [name, setName] = useState("");
  const [gstin, setGstin] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [upiVpa, setUpiVpa] = useState("");
  const [learnedScope, setLearnedScope] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [stats, setStats] = useState<DebugStats | null>(null);

  const load = () => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.shop) {
          setName(d.shop.name ?? "");
          setGstin(d.shop.gstin ?? "");
          setPhone(d.shop.phone ?? "");
          setAddress(d.shop.address ?? "");
          setUpiVpa(d.shop.upiVpa ?? "");
          useBillStore.setState({ shop: d.shop });
        }
        setLearnedScope(d.preferences?.discountScopeLearned ?? null);
      })
      .catch(() => {});

    fetch("/api/debug/events")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.stats) setStats(d.stats);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const saveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim() || undefined,
        gstin: gstin.trim() || null,
        phone: phone.trim(),
        address: address.trim(),
        upiVpa: upiVpa.trim(),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.shop) {
        useBillStore.setState({ shop: data.shop });
      }
      setMsg("Shop settings saved.");
    } else {
      setMsg("Could not save settings.");
    }
  };

  const resetDiscountPref = async () => {
    await fetch("/api/settings/discount-pref/reset", { method: "POST" });
    setMsg("Discount preference reset.");
    load();
  };

  const resetDemo = async (profile: "fresh" | "trained") => {
    await fetch("/api/demo/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile }),
    });
    setMsg(`Demo data reset (${profile} profile).`);
    load();
  };

  return (
    <div className="flex min-h-dvh flex-col bg-stone-50">
      <TopBar />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 p-4">
        <h1 className="text-xl font-bold text-stone-900">Settings</h1>

        {msg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-900">
            {msg}
          </div>
        )}

        <form
          onSubmit={saveShop}
          className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs"
        >
          <div className="flex items-center justify-between border-b border-stone-100 pb-2">
            <h2 className="font-bold text-stone-900">Shop & Bill Details</h2>
            <span className="text-xs text-stone-400">
              Fields marked optional can be left blank
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-stone-700">
                Shop Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sharma General Store"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 px-3 text-sm focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700">
                GST Number / GSTIN{" "}
                <span className="font-normal text-stone-400">(Optional)</span>
              </label>
              <input
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="e.g. 27AABCU9603R1ZM (or leave blank)"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 px-3 text-sm uppercase focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700">
                Phone Number{" "}
                <span className="font-normal text-stone-400">(Optional)</span>
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +91 98765 43210"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 px-3 text-sm focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700">
                UPI VPA{" "}
                <span className="font-normal text-stone-400">(Optional, for QR sheet)</span>
              </label>
              <input
                type="text"
                value={upiVpa}
                onChange={(e) => setUpiVpa(e.target.value)}
                placeholder="e.g. sharmastore@okaxis"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 px-3 text-sm focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Shop Address{" "}
              <span className="font-normal text-stone-400">(Optional)</span>
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. 14 Main Market, Sector 5"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 px-3 text-sm focus:border-orange-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-orange-600 px-5 text-sm font-semibold text-white shadow-xs hover:bg-orange-700 transition"
          >
            Save Shop Settings
          </button>
        </form>

        <section className="rounded-2xl border border-stone-200 bg-white p-4 space-y-2">
          <h2 className="font-bold text-stone-900">Discount Preference</h2>
          <p className="text-sm text-stone-600">
            Current:{" "}
            <strong>
              {learnedScope ? `${learnedScope} (learned)` : "Not learned yet"}
            </strong>
          </p>
          <button
            type="button"
            onClick={resetDiscountPref}
            className="min-h-[40px] rounded-xl border border-stone-300 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            Reset Discount Preference
          </button>
        </section>

        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-3">
          <h2 className="font-bold text-amber-950">Demo Controls</h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => resetDemo("fresh")}
              className="min-h-[44px] rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700"
            >
              Reset Demo (Fresh)
            </button>
            <button
              type="button"
              onClick={() => resetDemo("trained")}
              className="min-h-[44px] rounded-xl border border-amber-400 bg-white px-4 text-sm font-semibold text-amber-950 hover:bg-amber-100/50"
            >
              Reset Demo (Trained)
            </button>
          </div>
          {stats && (
            <div className="text-xs text-amber-900 pt-1">
              Voice events: {stats.count} · p50: {stats.p50} ms · p95:{" "}
              {stats.p95} ms · Fast-path: {stats.fastHitRate}%
            </div>
          )}
        </section>
      </main>
      <MobileNav />
    </div>
  );
}
