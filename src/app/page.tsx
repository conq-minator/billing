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
} from "lucide-react";

export default function LandingHomePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-900 text-stone-100">
      {/* Navigation Header */}
      <header className="sticky top-0 z-40 border-b border-stone-800 bg-stone-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600 text-white shadow-md shadow-orange-600/30">
              <Mic className="h-5 w-5" />
            </div>
            <span className="text-xl font-black tracking-tight text-white">Quote</span>
            <span className="rounded-full bg-orange-500/10 px-2 py-0.5 text-[11px] font-bold text-orange-400 border border-orange-500/20">
              v1.0 Voice Billing
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-orange-600/20 hover:bg-orange-500 transition"
            >
              <span>Start Using Quote</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden px-4 pt-16 pb-20 sm:px-6 lg:pt-24 lg:pb-28">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(234,88,12,0.18),rgba(255,255,255,0))]"></div>
        <div className="mx-auto max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-3.5 py-1 text-xs font-semibold text-orange-400 mb-6">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Scaler × Wispr Flow Hackathon · India Runs on Voice</span>
          </div>

          <h1 className="text-4xl font-black tracking-tight text-white sm:text-6xl sm:leading-tight">
            On a busy store counter, the keyboard is the bottleneck. <br className="hidden sm:inline" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-amber-300">
              We eliminated it.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base text-stone-300 sm:text-lg">
            <strong>Quote</strong> lets Indian kirana store owners speak customer bills naturally while packing grocery bags. Real-time multilingual voice understanding, shop memory pricing, natural spoken readbacks, and instant checkout.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/app"
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-600/30 hover:bg-orange-500 hover:scale-[1.02] active:scale-[0.98] transition"
            >
              <span>Start Using</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 rounded-xl border border-stone-700 bg-stone-800/80 px-6 py-3.5 text-sm font-bold text-stone-200 hover:bg-stone-700 transition"
            >
              <span>See How It Works</span>
            </a>
          </div>

          {/* Submission Resources Links */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-xs">
            <a
              href="https://github.com/conq-minator/billing"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950 px-3 py-1.5 font-medium text-stone-400 hover:text-white transition"
            >
              <Github className="h-3.5 w-3.5" />
              <span>GitHub Repo</span>
            </a>

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950/60 px-3 py-1.5 font-medium text-stone-400">
              <Presentation className="h-3.5 w-3.5 text-stone-500" />
              <span>Presentation (PPT): Coming Soon</span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950/60 px-3 py-1.5 font-medium text-stone-400">
              <Video className="h-3.5 w-3.5 text-stone-500" />
              <span>Demo Video: Coming Soon</span>
            </div>
          </div>
        </div>

        {/* Live Audio Experience Preview Box */}
        <div className="mx-auto mt-14 max-w-3xl rounded-2xl border border-stone-800 bg-stone-950 p-6 shadow-2xl">
          <div className="flex items-center gap-2 border-b border-stone-800 pb-3 text-xs font-semibold text-stone-400">
            <Volume2 className="h-4 w-4 text-orange-500" />
            <span>Spoken Counter Interaction Example</span>
          </div>

          <div className="mt-4 space-y-3 font-mono text-xs sm:text-sm">
            <div className="rounded-xl bg-stone-900 p-3.5 text-orange-300">
              <span className="text-stone-500 mr-2">Shopkeeper:</span>
              &ldquo;Aashirvaad atta 5 kilo, toor dal 1 kilo, Maggi 4 packet, Amul doodh 2, Surf ek … bas&rdquo;
            </div>
            <div className="rounded-xl bg-stone-900/60 p-3.5 text-emerald-400 border border-emerald-900/40">
              <span className="text-stone-500 mr-2">Quote Engine:</span>
              Auto-prices 5 items from memory · Spoken Readback: &ldquo;Total ₹672. 5 item. UPI ya cash?&rdquo;
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="border-t border-stone-800 bg-stone-950 py-16 px-4 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-white sm:text-3xl">How Quote Works</h2>
            <p className="mt-2 text-sm text-stone-400">
              Built specifically for Indian shop counters with noisy environments, mixed Hindi/Bengali/English speech, and zero keyboard typing.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-3">
            <div className="rounded-2xl border border-stone-800 bg-stone-900/60 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600/20 text-orange-400 mb-4">
                <Mic className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-white text-base">1. Speak Naturally</h3>
              <p className="mt-2 text-xs leading-relaxed text-stone-400">
                Turn on <strong>Voice Call mode</strong> for hands-free live conversational billing, or use <strong>Tap to Speak</strong>. Understands Hinglish, Hindi, Bengali, and number words (aadha kilo, pao, do packet).
              </p>
            </div>

            <div className="rounded-2xl border border-stone-800 bg-stone-900/60 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600/20 text-emerald-400 mb-4">
                <Zap className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-white text-base">2. Memory Auto-Pricing</h3>
              <p className="mt-2 text-xs leading-relaxed text-stone-400">
                Items match instantly using fuzzy alias matching. Catalog prices fill in automatically. Say &ldquo;chawal hata do&rdquo; or &ldquo;sirf do packet&rdquo; to modify items live.
              </p>
            </div>

            <div className="rounded-2xl border border-stone-800 bg-stone-900/60 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400 mb-4">
                <CheckCircle className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-white text-base">3. Instant Checkout & Udhaar</h3>
              <p className="mt-2 text-xs leading-relaxed text-stone-400">
                Say &ldquo;bas&rdquo; or click Finish. The bill defaults to fully paid unless you specify pending credit (&ldquo;baaki udhaar&rdquo;), updates the customer hisaab, and prints thermal receipts.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights Grid */}
      <section className="border-t border-stone-800 py-16 px-4 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <div className="text-center mb-12">
            <h2 className="text-2xl font-bold text-white sm:text-3xl">Engineered for Real-World Kiranas</h2>
            <p className="mt-2 text-sm text-stone-400">
              Everything needed to run daily billing, inventory prices, and customer ledgers.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            <div className="rounded-xl border border-stone-800 bg-stone-950 p-4">
              <FileSpreadsheet className="h-4 w-4 text-orange-400 mb-2" />
              <h4 className="font-bold text-white text-sm">Editable Inventory</h4>
              <p className="mt-1 text-stone-400">Add, edit, or delete items, prices, and spoken aliases at any time from the Items tab.</p>
            </div>

            <div className="rounded-xl border border-stone-800 bg-stone-950 p-4">
              <ShieldCheck className="h-4 w-4 text-emerald-400 mb-2" />
              <h4 className="font-bold text-white text-sm">Embedded Database (PGlite)</h4>
              <p className="mt-1 text-stone-400">Zero database setup required. Runs in-process with WebAssembly and persists data locally.</p>
            </div>

            <div className="rounded-xl border border-stone-800 bg-stone-950 p-4">
              <Volume2 className="h-4 w-4 text-amber-400 mb-2" />
              <h4 className="font-bold text-white text-sm">Natural Voice Readback</h4>
              <p className="mt-1 text-stone-400">Natural Gemini Kore voice audio readback with seamless browser speech fallback.</p>
            </div>

            <div className="rounded-xl border border-stone-800 bg-stone-950 p-4">
              <QrCode className="h-4 w-4 text-blue-400 mb-2" />
              <h4 className="font-bold text-white text-sm">On-Demand UPI QR</h4>
              <p className="mt-1 text-stone-400">Click UPI to pop up the customer QR code. Bills remain clean without cluttered QR images.</p>
            </div>

            <div className="rounded-xl border border-stone-800 bg-stone-950 p-4">
              <CheckCircle className="h-4 w-4 text-purple-400 mb-2" />
              <h4 className="font-bold text-white text-sm">Default Paid & Udhaar Ledger</h4>
              <p className="mt-1 text-stone-400">Bills automatically register as paid. Specify due amounts by voice or one-click toggle in Bills History.</p>
            </div>

            <div className="rounded-xl border border-stone-800 bg-stone-950 p-4">
              <Zap className="h-4 w-4 text-orange-400 mb-2" />
              <h4 className="font-bold text-white text-sm">Sub-2s Response Latency</h4>
              <p className="mt-1 text-stone-400">Single-shot audio turn parsing streams speech directly to items without laggy roundtrips.</p>
            </div>
          </div>

          <div className="mt-12 text-center">
            <Link
              href="/app"
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-600/30 hover:bg-orange-500 transition"
            >
              <span>Start Using Quote Now</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-stone-800 bg-stone-950 py-6 text-center text-xs text-stone-500">
        <p>Quote — Voice-First Billing for India&apos;s Shop Counters</p>
        <p className="mt-1">Built for Scaler × Wispr Flow Hackathon · 100% Free & Open Source</p>
      </footer>
    </div>
  );
}
