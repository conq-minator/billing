import Link from "next/link";
import {
  Mic,
  ArrowRight,
  Sparkles,
  Zap,
  Volume2,
  FileSpreadsheet,
  QrCode,
  ShieldCheck,
  CheckCircle,
  Github,
  Presentation,
  Video,
  FileText,
  BarChart3,
  Package,
  Users,
  Settings,
} from "lucide-react";

export default function LandingHomePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-50 text-stone-900">
      {/* Navigation Header */}
      <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/95 backdrop-blur-md shadow-2xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {/* Logo with Symbolic Quotations */}
          <Link
            href="/app"
            className="flex items-center gap-2.5 transition hover:opacity-90"
            title="Quote — Voice-First Billing for Kirana"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white shadow-md shadow-orange-600/25">
              <Mic className="h-5 w-5" />
            </div>
            <div className="flex items-center">
              <span className="font-serif text-2xl sm:text-3xl font-black text-orange-600 select-none leading-none">
                &ldquo;
              </span>
              <span className="text-xl sm:text-2xl font-black tracking-tight text-stone-900 px-0.5">
                Quote
              </span>
              <span className="font-serif text-2xl sm:text-3xl font-black text-orange-600 select-none leading-none">
                &rdquo;
              </span>
            </div>
            <span className="hidden md:inline-flex rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-orange-700 border border-orange-200">
              Voice Billing
            </span>
          </Link>

          {/* Action Navigation Buttons */}
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/bills"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 sm:px-3.5 py-2 text-xs font-semibold text-stone-700 shadow-2xs hover:bg-stone-100 hover:text-stone-900 transition"
            >
              <FileText className="h-3.5 w-3.5 text-stone-500" />
              <span>All Bills</span>
            </Link>

            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 sm:px-4 py-2 text-xs font-bold text-white shadow-sm shadow-orange-600/20 hover:bg-orange-500 active:scale-[0.98] transition"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>Billing Counter</span>
              <ArrowRight className="h-3.5 w-3.5 hidden sm:inline" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden px-4 pt-14 pb-16 sm:px-6 lg:pt-20 lg:pb-24">
        {/* Subtle Warm Ambient Glow */}
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(234,88,12,0.12),rgba(255,255,255,0))]"></div>

        <div className="mx-auto max-w-4xl text-center">
          {/* Hackathon Badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3.5 py-1 text-xs font-semibold text-orange-800 shadow-2xs mb-6">
            <Sparkles className="h-3.5 w-3.5 text-orange-600" />
            <span>Scaler &times; Wispr Flow Hackathon &middot; India Runs on Voice</span>
          </div>

          {/* Symbolic Brand Headline */}
          <div className="flex items-center justify-center gap-1 mb-3">
            <span className="font-serif text-5xl sm:text-7xl font-black text-orange-600 select-none leading-none">
              &ldquo;
            </span>
            <span className="text-4xl sm:text-6xl font-black tracking-tight text-stone-900 px-1">
              Quote
            </span>
            <span className="font-serif text-5xl sm:text-7xl font-black text-orange-600 select-none leading-none">
              &rdquo;
            </span>
          </div>

          {/* Main Title */}
          <h1 className="text-3xl font-black tracking-tight text-stone-900 sm:text-5xl sm:leading-tight">
            On a busy store counter, the keyboard is the bottleneck. <br className="hidden sm:inline" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-600 to-amber-600">
              We eliminated it.
            </span>
          </h1>

          {/* Subtitle */}
          <p className="mx-auto mt-5 max-w-2xl text-base text-stone-600 sm:text-lg leading-relaxed">
            Speak customer bills naturally in Hindi, Bengali, or English while packing items.
            Instant AI intent parsing, memory auto-pricing, spoken readbacks, and 1-tap checkout.
          </p>

          {/* Primary Action Buttons */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <Link
              href="/app"
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-6 sm:px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-600/25 hover:bg-orange-500 hover:scale-[1.02] active:scale-[0.98] transition"
            >
              <Mic className="h-4 w-4" />
              <span>Start Voice Billing Counter</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/bills"
              className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-5 sm:px-6 py-3.5 text-sm font-bold text-stone-800 shadow-sm hover:bg-stone-50 hover:border-stone-400 active:scale-[0.98] transition"
            >
              <FileText className="h-4 w-4 text-orange-600" />
              <span>View Bills &amp; History</span>
            </Link>
          </div>

          {/* Quick Hub Navigation Pills */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs">
            <Link
              href="/hisaab"
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 font-medium text-stone-700 shadow-2xs hover:border-orange-300 hover:text-orange-600 transition"
            >
              <BarChart3 className="h-3.5 w-3.5 text-stone-500" />
              <span>Today&apos;s Hisaab</span>
            </Link>

            <Link
              href="/items"
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 font-medium text-stone-700 shadow-2xs hover:border-orange-300 hover:text-orange-600 transition"
            >
              <Package className="h-3.5 w-3.5 text-stone-500" />
              <span>Items &amp; Prices</span>
            </Link>

            <Link
              href="/customers"
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 font-medium text-stone-700 shadow-2xs hover:border-orange-300 hover:text-orange-600 transition"
            >
              <Users className="h-3.5 w-3.5 text-stone-500" />
              <span>Customers &amp; Udhaar</span>
            </Link>

            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 font-medium text-stone-700 shadow-2xs hover:border-orange-300 hover:text-orange-600 transition"
            >
              <Settings className="h-3.5 w-3.5 text-stone-500" />
              <span>Settings</span>
            </Link>
          </div>

          {/* Submission Resources Links */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs text-stone-500">
            <a
              href="https://github.com/conq-minator/billing"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 font-medium text-stone-600 hover:text-stone-900 hover:border-stone-300 transition"
            >
              <Github className="h-3.5 w-3.5" />
              <span>GitHub Repository</span>
            </a>

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-100/70 px-3 py-1.5 font-medium text-stone-500">
              <Presentation className="h-3.5 w-3.5 text-stone-400" />
              <span>Pitch Deck</span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-100/70 px-3 py-1.5 font-medium text-stone-500">
              <Video className="h-3.5 w-3.5 text-stone-400" />
              <span>Demo Video</span>
            </div>
          </div>
        </div>

        {/* Live Audio Experience Preview Box */}
        <div className="mx-auto mt-12 max-w-3xl rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-md shadow-stone-200/60">
          <div className="flex items-center justify-center gap-2 border-b border-stone-100 pb-3 text-xs font-bold text-stone-700">
            <Volume2 className="h-4 w-4 text-orange-600" />
            <span>Real Shop Counter Voice Billing Flow</span>
          </div>

          <div className="mt-4 space-y-3 text-xs sm:text-sm text-center">
            <div className="rounded-xl bg-orange-50/70 border border-orange-200/70 p-3.5 text-stone-800">
              <span className="font-bold text-orange-800 mr-2">Shopkeeper speaks:</span>
              &ldquo;Aashirvaad atta 5 kilo, toor dal 1 kilo, Maggi 4 packet, Amul doodh 2, Surf ek &hellip; bas&rdquo;
            </div>
            <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 p-3.5 text-stone-800">
              <span className="font-bold text-emerald-800 mr-2">“Quote” Engine responds:</span>
              Auto-prices 5 items from memory &middot; Spoken Readback: &ldquo;Total &#8377;672. 5 item. UPI ya cash?&rdquo;
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="border-t border-stone-200 bg-white py-14 sm:py-18 px-4 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <div className="text-center">
            <h2 className="text-2xl font-black text-stone-900 sm:text-3xl">
              How &ldquo;Quote&rdquo; Works
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-stone-600 leading-relaxed">
              Tailored for bustling Indian kiranas with ambient background noise, mixed Hinglish/Hindi/Bengali phrases, and zero keyboard typing.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-6 text-center shadow-2xs hover:border-orange-300 transition">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-orange-100 text-orange-600 mb-4">
                <Mic className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-stone-900 text-base">1. Speak Naturally</h3>
              <p className="mt-2 text-xs leading-relaxed text-stone-600">
                Use <strong>Voice Call mode</strong> for continuous conversational billing, or tap the mic. Understands Hinglish, Hindi, Bengali, and Indian units (<em>aadha kilo, pao, packet</em>).
              </p>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-6 text-center shadow-2xs hover:border-emerald-300 transition">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 mb-4">
                <Zap className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-stone-900 text-base">2. Memory Auto-Pricing</h3>
              <p className="mt-2 text-xs leading-relaxed text-stone-600">
                Items match instantly via fast fuzzy alias matching. Catalog prices populate automatically. Say &ldquo;chawal hata do&rdquo; or &ldquo;sirf 2 packet&rdquo; to modify live.
              </p>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-6 text-center shadow-2xs hover:border-blue-300 transition">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-700 mb-4">
                <CheckCircle className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-stone-900 text-base">3. Instant Checkout &amp; Udhaar</h3>
              <p className="mt-2 text-xs leading-relaxed text-stone-600">
                Say &ldquo;bas&rdquo; or tap Finish. The bill defaults to fully paid unless credit is stated (&ldquo;baaki udhaar&rdquo;), updates customer hisaab, and generates clean thermal receipts.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights Grid */}
      <section className="border-t border-stone-200 bg-stone-50 py-14 sm:py-18 px-4 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <div className="text-center mb-10">
            <h2 className="text-2xl font-black text-stone-900 sm:text-3xl">
              Engineered for Real-World Kiranas
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-stone-600">
              Everything essential to handle high-frequency counter billing, inventory memory, and customer credit books.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            <div className="rounded-xl border border-stone-200 bg-white p-5 text-center shadow-2xs hover:shadow-xs transition">
              <FileSpreadsheet className="mx-auto h-5 w-5 text-orange-600 mb-2.5" />
              <h4 className="font-bold text-stone-900 text-sm">Editable Inventory Memory</h4>
              <p className="mt-1.5 text-stone-600 leading-relaxed">
                Add, edit, or adjust items, prices, and spoken aliases at any time from the Items catalog.
              </p>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-5 text-center shadow-2xs hover:shadow-xs transition">
              <ShieldCheck className="mx-auto h-5 w-5 text-emerald-600 mb-2.5" />
              <h4 className="font-bold text-stone-900 text-sm">Postgres &amp; Local PGlite</h4>
              <p className="mt-1.5 text-stone-600 leading-relaxed">
                Seamless cloud Neon Postgres synchronization with embedded PGlite for offline resilience.
              </p>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-5 text-center shadow-2xs hover:shadow-xs transition">
              <Volume2 className="mx-auto h-5 w-5 text-amber-600 mb-2.5" />
              <h4 className="font-bold text-stone-900 text-sm">Natural Voice Readback</h4>
              <p className="mt-1.5 text-stone-600 leading-relaxed">
                Expressive Gemini Kore voice audio readback with zero-config browser speech fallback.
              </p>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-5 text-center shadow-2xs hover:shadow-xs transition">
              <QrCode className="mx-auto h-5 w-5 text-blue-600 mb-2.5" />
              <h4 className="font-bold text-stone-900 text-sm">On-Demand UPI QR</h4>
              <p className="mt-1.5 text-stone-600 leading-relaxed">
                Tap UPI QR to generate instant dynamic QR codes matching the exact payable balance.
              </p>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-5 text-center shadow-2xs hover:shadow-xs transition">
              <CheckCircle className="mx-auto h-5 w-5 text-purple-600 mb-2.5" />
              <h4 className="font-bold text-stone-900 text-sm">Default Paid &amp; Udhaar Ledger</h4>
              <p className="mt-1.5 text-stone-600 leading-relaxed">
                Bills default to fully paid. Mark partial balances by voice or toggle directly in Bills History.
              </p>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-5 text-center shadow-2xs hover:shadow-xs transition">
              <Zap className="mx-auto h-5 w-5 text-orange-600 mb-2.5" />
              <h4 className="font-bold text-stone-900 text-sm">Sub-2s Realtime Response</h4>
              <p className="mt-1.5 text-stone-600 leading-relaxed">
                Fast turn parsing maps raw audio directly into line items without laggy multistep hops.
              </p>
            </div>
          </div>

          {/* Bottom Dual Action Callout */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-4 text-center">
            <Link
              href="/app"
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-600/25 hover:bg-orange-500 active:scale-[0.98] transition"
            >
              <Mic className="h-4 w-4" />
              <span>Open Voice Billing Counter</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/bills"
              className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-7 py-3.5 text-sm font-bold text-stone-800 shadow-sm hover:bg-stone-50 active:scale-[0.98] transition"
            >
              <FileText className="h-4 w-4 text-orange-600" />
              <span>Browse Past Bills</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-stone-200 bg-white py-8 text-center text-xs text-stone-500">
        <div className="mx-auto max-w-4xl px-4 space-y-2">
          <div className="flex items-center justify-center gap-1 font-bold text-stone-800 text-sm">
            <span className="font-serif text-lg text-orange-600 select-none leading-none">&ldquo;</span>
            <span>Quote</span>
            <span className="font-serif text-lg text-orange-600 select-none leading-none">&rdquo;</span>
            <span className="font-normal text-stone-400">&mdash;</span>
            <span className="font-normal text-stone-600">Voice-First Billing for India&apos;s Shop Counters</span>
          </div>
          <p className="text-stone-400">
            Built for Scaler &times; Wispr Flow Hackathon &middot; 100% Free &amp; Open Source
          </p>
        </div>
      </footer>
    </div>
  );
}
