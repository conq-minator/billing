"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getDict } from "@/i18n";
import { formatInrCompact } from "@/lib/money";
import { useBillStore } from "@/store/bill";

export function TopBar() {
  const { shop, todayTotal, lang, setLang } = useBillStore();
  const dict = getDict(lang);
  const pathname = usePathname();

  const navLinks = [
    { href: "/app", label: dict.nav.counter },
    { href: "/bills", label: dict.nav.bills },
    { href: "/hisaab", label: dict.nav.hisaab },
    { href: "/items", label: dict.nav.items },
    { href: "/customers", label: dict.nav.customers },
    { href: "/settings", label: dict.nav.settings },
  ];

  return (
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/95 backdrop-blur-xs shadow-2xs">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-4">
          <div className="min-w-0">
            <Link
              href="/app"
              className="inline-flex items-center gap-0.5 text-lg font-black tracking-tight text-stone-900 hover:text-orange-600 transition"
              title="Quote — Voice-First Billing"
            >
              <span className="text-orange-600 font-serif text-2xl font-black select-none leading-none">“</span>
              <span className="text-lg font-black tracking-tight text-stone-900">Quote</span>
              <span className="text-orange-600 font-serif text-2xl font-black select-none leading-none">”</span>
            </Link>
            <div className="text-xs text-stone-500">
              {shop?.name && (
                <span className="font-semibold text-stone-700 mr-1.5 truncate">
                  {shop.name} ·
                </span>
              )}
              {dict.counter.todayTotal}:{" "}
              <strong className="text-stone-900 tabular-nums">
                {formatInrCompact(todayTotal)}
              </strong>
              {shop?.gstin && (
                <span className="hidden md:inline text-stone-400">
                  {" "}
                  · GSTIN: {shop.gstin}
                </span>
              )}
            </div>
          </div>

          <nav
            aria-label="Primary Navigation"
            className="hidden sm:flex items-center gap-1 rounded-xl bg-stone-100/80 p-1"
          >
            {navLinks.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-white text-orange-600 shadow-2xs"
                      : "text-stone-600 hover:bg-white/60 hover:text-stone-900"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="Language"
            data-testid="lang-select"
            value={lang}
            onChange={(e) => setLang(e.target.value as "en" | "hi" | "bn")}
            className="min-h-[38px] rounded-lg border border-stone-200 bg-stone-100 px-2.5 text-xs font-semibold text-stone-800 focus:border-orange-500 focus:outline-none"
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
            <option value="bn">বাংলা</option>
          </select>
        </div>
      </div>
    </header>
  );
}
