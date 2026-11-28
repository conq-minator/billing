# Boli-Quote (बोली-Quote) — Voice Billing for India's Shop Counters

> **"On a busy counter, the keyboard is the bottleneck. We eliminated it."**

Boli-Quote enables local kirana store owners and small merchants to **speak the bill naturally while packing the customer's grocery bag**. By the time the bag is packed, the bill is ready: items recognized, prices matched from shop memory, discounts computed, total spoken back in a natural human voice, UPI QR generated on screen, and WhatsApp payment links ready to share.

```
"Aashirvaad atta 5 kilo, toor dal 1 kilo, Maggi 4 packet, Amul doodh 2, Surf ek … bas"
        ↓  (~1.5s live conversational turn)
5 lines added · Prices auto-filled · Spoken audio readback: "Total ₹672. 5 item. UPI ya cash?" · "UPI" → Dynamic QR on screen
```

- **Hackathon:** Scaler × Wispr Flow — *India Runs on Voice* (Track: Small Business)
- **Primary Languages:** Hindi, Hinglish, Indian English, and Bengali (বাংলা)
- **Zero Configuration:** Evaluators & judges can run the entire system locally with a single Docker command — **no API keys, manual setup, or database installation required.**

---

## ⚡ Quick Evaluation Guide for Judges

You can run Boli-Quote in two ways: via **Docker** (recommended for evaluation) or via **pnpm/Node.js**.

### Option A: Run with Docker (Fastest, Zero Config)

The repository includes a production multi-stage `Dockerfile` and `docker-compose.yml` pre-configured with embedded PGlite database and fallback API keys.

1. **Clone and enter the directory:**
   ```bash
   git clone https://github.com/conq-minator/billing.git
   cd billing
   ```

2. **Launch with Docker Compose:**
   ```bash
   docker compose up --build
   ```
   *Or with pure Docker:*
   ```bash
   docker build -t boli-quote .
   docker run -d -p 3000:3000 --name quote-app boli-quote
   ```

3. **Open the App:**
   Visit **[http://localhost:3000](http://localhost:3000)** in Chrome, Edge, or Safari.
   - The database initializes and seeds automatically on first boot.
   - Speak into the mic or test hands-free Voice Call mode immediately!

---

### Option B: Run Locally with Node.js & pnpm

**Prerequisites:** Node.js v20+ and pnpm v9+ (`npm i -g pnpm`)

```bash
# 1. Install dependencies
pnpm install

# 2. Database migration & seed sample items (~40 grocery items + 5 customers)
pnpm db:migrate
pnpm db:seed

# 3. Start development server
pnpm dev
```
Open **[http://localhost:3000](http://localhost:3000)**.

To run the automated verification test suites:
```bash
pnpm test          # 77 unit & integration tests across engine, math, numbers, and PGlite
pnpm typecheck     # Complete TypeScript check
```

---

## 🎙️ How to Use & Experience the Product

| Feature | How to test it | What happens |
|---|---|---|
| **Voice Call Mode (Live Auto)** | Click the **Start Voice Call** button | Continuous conversational VAD loop. Speak items at normal conversational speed with pauses; items populate in ~1.5 seconds without pressing any buttons. |
| **Wake Word Standby (Optional)** | Toggle `"Require 'Quote' / 'Code' wake word"` | The assistant stays in standby until you say *"Quote"*, *"Code"*, or *"Hey Code"*, and activates hands-free. |
| **Tap to Speak / Hold to Talk** | Switch dropdown to **Tap** or **Hold** | Traditional single-shot mic button for noisy counters or specific customer dictation. |
| **Price Memory & Auto-pricing** | Say: *"Basmati chawal 1 kg"* | Finds Basmati Chawal in shop memory and fills ₹90/kg automatically with an `auto` badge. |
| **Fuzzy Matching & Synonyms** | Say: *"Doodh 2 packet"* | Matches `Amul Gold Milk 500ml` from alias memory. |
| **Correction & Edits** | Say: *"Basmati chawal hata do, sirf 2 packet Maggi"* | Real-time bill mutation — removes rice and updates Maggi without resetting the bill. |
| **Voice Readback (Gemini Kore)** | Say: *"Bas"* or click **Finish Bill** | Assistant reads back the items & total in Hindi/English with Gemini's Kore voice. |
| **One-Click UPI & WhatsApp** | Click **UPI** | Generates dynamic UPI QR code with exact payable amount and customer deep link. |
| **Thermal Printing / PDF / PNG** | Click **Print** or **Export** | Generates clean 58mm / 80mm thermal receipt previews and downloadable invoices. |
| **Aaj Ka Hisaab (Daily Ledger)** | Go to `/hisaab` or click **Hisaab** | Live summary of today's total cash collected, UPI payments, and pending customer dues (*Udhaar*). |

---

## 🏗️ Architecture & Technology Stack

```
           [Counter Shopkeeper Speech]
                       │
         ┌─────────────▼──────────────┐
         │     MicButton (Client)     │
         │  VAD + Web Audio API (16k) │
         └─────────────┬──────────────┘
                       │ Audio Stream (PCM 16kHz)
         ┌─────────────▼──────────────┐
         │   /api/voice-turn Route    │
         │   Single-shot Multimodal   │
         └───────┬──────────────┬─────┘
                 │              │
    Primary STT & Intent    Rotating Fallback
                 │              │
         ┌───────▼──────┐ ┌─────▼───────┐
         │ Gemini 3.5   │ │ Groq Llama  │
         │ Flash-Lite   │ │ 3.3 70B +   │
         │ Multi-Key    │ │ Whisper v3  │
         └───────┬──────┘ └─────┬───────┘
                 └───────┬──────┘
                         │ Structured Line Intent
         ┌───────────────▼──────────────┐
         │  Boli Core Engine (In-Memory) │
         │  - Indic Number Normalizer   │
         │  - Fuse.js Alias Matcher     │
         │  - Deterministic Math Round  │
         └───────────────┬──────────────┘
                         │
         ┌───────────────▼──────────────┐
         │   PGlite Embedded Database   │
         │   Drizzle ORM (Zero latency) │
         └───────────────┬──────────────┘
                         │ Readback text
         ┌───────────────▼──────────────┐
         │      /api/tts Route          │
         │  Gemini Kore Prebuilt Voice  │
         └──────────────────────────────┘
```

- **Framework:** Next.js 15 (App Router, React 19, Tailwind CSS v4).
- **Embedded Database:** **PGlite** (`@electric-sql/pglite`) — Full PostgreSQL engine compiled to WebAssembly running in-process. Zero external database servers required; persists locally to `.pglite/`.
- **Multimodal AI & Speech:**
  - **Live Turn Parsing:** Gemini 3.5 Flash-Lite multimodal audio intent parsing with seamless 3-key rotation (`GEMINI_API_KEY_1/2/3`) on rate limits.
  - **Speech-to-Text Fallback:** Groq `whisper-large-v3-turbo` for rapid secondary cloud STT (~350ms).
  - **Natural Readback Voice:** Gemini Voice API with prebuilt `Kore` voice.
- **Edge & Cloud Deployment:** Configured with `wrangler.toml` for Cloudflare Workers/OpenNext runtime.

---

## 📁 Repository Structure

```
billing/
├── Dockerfile                 # Multi-stage lightweight production container
├── docker-compose.yml         # One-command execution with persistent volume
├── docker-entrypoint.sh       # Automated migration & seed runner
├── wrangler.toml              # Cloudflare Workers configuration
├── src/
│   ├── app/                   # Next.js App Router (Pages, Bills, APIs)
│   │   ├── api/voice-turn/    # Single-shot audio-to-intent engine
│   │   ├── api/stt/session/   # Multi-key streaming STT endpoint
│   │   ├── api/tts/           # Gemini Kore voice generation
│   │   └── api/bills/         # Bill state persistence & commands
│   ├── components/            # UI components (MicButton, BillView, QR, ThermalPrint)
│   ├── config/                # Environment configuration & multi-key rotation
│   ├── db/                    # Drizzle schema, PGlite client, and kirana seed data
│   ├── engine/                # Pure deterministic billing & inventory matching logic
│   ├── i18n/                  # Hindi, Bengali, and English shop vocabularies
│   ├── router/                # LLM intent parsing & Groq fallbacks
│   └── voice/                 # VAD, chime sounds, audio codecs, and readback logic
└── tests/                     # 77 unit & integration tests
```

---

## 🔒 Configuration & Environment Variables

For custom API keys or private deployments, create a `.env` file (copied from `.env.example`):

```bash
# Gemini API Key (STT, Intent Parsing, Kore Voice)
GEMINI_API_KEY=your_gemini_key_here
GEMINI_API_KEY_2=optional_second_key_for_rate_limits
GEMINI_API_KEY_3=optional_third_key_for_rate_limits

# Optional Cloud STT / LLM Fallback (Groq)
GROQ_API_KEY=optional_groq_key_here

# Provider Toggles (Defaults to gemini)
LLM_PROVIDER=gemini
STT_PROVIDER=gemini
TTS_PROVIDER=gemini

# Database (Leave blank to use embedded PGlite automatically)
DATABASE_URL=
```

---

## 📜 License

MIT License — Built for the **Scaler × Wispr Flow "India Runs on Voice" Hackathon**.
