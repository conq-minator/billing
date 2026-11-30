# MEMORY.md — Project memory & change log

**Purpose:** the single place where any agent or human picks up the project. Read it first at the start of every session; update it at the end of every session and with every commit (rules in [AGENTS.md](AGENTS.md) §4).

---

## Current state

| | |
|---|---|
| **Phase** | M0–M3 & M4.1–M4.4 complete — ready for live API/device QA (M4.5–M4.6) |
| **Current milestone** | M4 — Polish & demo safety |
| **Next task** | M4.5 Performance pass & M4.6 Final QA (live Anthropic/Sarvam keys + real phone UPI scan) |
| **Acceptance tests green** | 15 / 16 automated (AT-01..AT-10, AT-12..AT-16; AT-11 requires manual GPay/PhonePe/Paytm scan) |
| **Demo-ready** | Yes (in fixture/replay mode; live STT/LLM needs `.env.local` keys) |
| **Last updated** | 2026-11-27 |

### Milestone checklist
- [x] M0 Scaffold
- [x] M1 Core loop
- [x] M2 Money
- [x] M3 Hisaab
- [ ] M4 Polish & demo safety (M4.1–M4.4 done; M4.5–M4.6 manual/live QA remaining)

---

## Decisions (append-only; newest at top)

| # | Date | Decision | Why | Where |
|---|------|----------|-----|-------|
| D-010 | 2026-11-30 | Drop `bill_lines_item_id_items_id_fk` (`bill_lines.item_id` remains non-null snapshot UUID without FK restrict) | Allow deleting items from inventory without failing on historical bills or modifying bill lines | `src/db/schema.ts`, `drizzle/0001_cold_lockjaw.sql`, `src/app/api/items/route.ts` |
| D-009 | 2026-11-27 | Support Gemini (`gemini-2.5-flash`) + Groq (`llama-3.3-70b-versatile`) for LLM and Groq Whisper (`whisper-large-v3-turbo`) for STT alongside Anthropic/Sarvam/fixture | User requested Groq + Gemini API keys | `src/config/env.ts`, `src/router/llm.ts`, `src/app/api/stt/session/route.ts` |
| D-008 | 2026-11-27 | Round-off to nearest rupee by default (`ROUND_OFF_TO_PAISE = 100`); target-total discounts have round-off 0 | Spec shows a round-off line but no rule | PRD FR-9.2 |
| D-007 | 2026-11-27 | Corrected PRD §9 sample: 5% of ₹656 = ₹32.80, round-off −0.20, total ₹623.00 | Original sketch arithmetic was off | PRD FR-9.1 |
| D-006 | 2026-11-27 | Intent schema extended with `changes.remove_discount`, `discount.is_correction`, `answer` | Make corrections & pending answers explicit, not inferred | ARCHITECTURE §5.3 |
| D-005 | 2026-11-27 | Deterministic fast-path for finish/payment/pending answers before LLM; also used as LLM-timeout fallback | Latency + stage reliability; no behaviour change | ARCHITECTURE §5.1 |
| D-004 | 2026-11-27 | LLM = Claude API, `claude-opus-5-5`, effort low, structured outputs + Zod; model configurable via `LLM_MODEL` | Reliable strict JSON on code-mixed speech | TECH_STACK §3 |
| D-003 | 2026-11-27 | Postgres everywhere: Supabase (prod, Mumbai) + PGlite (dev/CI) via Drizzle | One SQL dialect, zero-setup local | TECH_STACK §1 |
| D-002 | 2026-11-27 | Money stored as integer paise; qty as numeric(12,3) | No float errors on bills | ARCHITECTURE §1 |
| D-001 | 2026-11-27 | Default secondary language = Bengali | Spec default | PRD §12 |

---

## Open issues / questions

| # | Opened | Question / issue | Owner | Status |
|---|--------|------------------|-------|--------|
| Q-001 | 2026-11-27 | Real UPI VPA + shop name for the demo QR scan test | Team | Open |
| Q-002 | 2026-11-27 | Confirm Sarvam STT/TTS API access + current endpoint/model names before M1.12 | Team | Open |
| Q-003 | 2026-11-27 | If live p95 > 1.5 s at M4.5, decide whether to change `LLM_MODEL` | Team | Open |

---

## Session log (newest at top)

<!--
Template — copy for every session / commit:

### S-NNN · YYYY-MM-DD · <short title>
- **Milestone/task:** M1.4
- **Changed:** what was built/fixed, in 1–4 bullets
- **Files:** key files touched
- **Tests:** typecheck/lint/unit/e2e status; ATs now green (e.g. AT-03, AT-05)
- **Commit:** <hash or "uncommitted">
- **Decisions / issues:** links to D-xxx / Q-xxx added
- **Next:** the next task
-->

### S-008 · 2026-11-29 · Latency & Voice Engine Optimization + White Theme & Direct Navigation
- **Milestone/task:** M4.5 Performance & Voice Reliability Pass
- **Changed:**
  - Resolved `sessionState.lastLineId` crash when parsing prompt context in `src/router/prompt.ts`.
  - Removed unsupported `thinkingConfig` which triggered HTTP 400 errors with Gemini Flash models.
  - Aligned Google Gemini models to `gemini-3.5-flash-lite`, `gemini-3.5-transcribe`, and `gemini-3.8-flash-lite-tts`.
  - Added in-memory catalog and preference caching in `src/db/repo/bills.ts` to eliminate 3 redundant cross-globe DB queries per utterance.
  - Implemented client audio pre-roll buffer (~600ms) and turn queue in `src/components/MicButton.tsx` to prevent clipping start words and racing turns.
  - Removed synchronous `getTodaySalesTotal` from mid-bill item voice turns in `src/app/api/voice-turn/route.ts`.
  - Added cross-platform cache cleanup in `package.json` for Windows compatibility.
  - Redesigned landing page (`src/app/page.tsx`) to matching white light theme (`bg-stone-50`), right-centered text blocks, larger symbolic `“Quote”` logo with stylized quotation marks at both sides.
  - Fixed "Counter" navigation links in `src/components/TopBar.tsx` and `src/components/MobileNav.tsx` to navigate directly to `/app` (Voice Billing Counter) instead of the home page.
  - Added direct buttons for "Billing Counter" (`/app`) and "All Bills" (`/bills`) in header, hero, and bottom actions.
  - Added `price_basis` support to `changes` in `src/router/intent.schema.ts`, `src/router/prompt.ts`, and `src/engine/apply.ts` so phrases like `"95 rupees per kg"` update unit rate rather than line total.
  - Skipped blocking `getTodaySalesTotal` in `/api/utterance` mid-bill.
  - Switched database driver in `src/db/client.ts` to support standard `pg` (`node-postgres`) for Supabase alongside Neon.
  - Restored Gemini Kore TTS (`gemini-3.8-flash-tts`) as primary in `src/app/api/tts/route.ts`.
  - Removed "Quote/Code" wake word standby mode and `~2s` timing labels from `src/components/MicButton.tsx`.
  - Fixed inventory item deletion (`src/db/schema.ts`, `drizzle/0001_cold_lockjaw.sql`, `src/app/api/items/route.ts`, `src/app/items/page.tsx`) so items referenced on past/open bills can be deleted from inventory without deleting/modifying bill lines; invalidated catalog cache on item mutations.
  - Added individual product discount display (`discountLabel`, `discountText`, `itemDiscountTotalText`) across `src/bill/viewModel.ts`, PDF (`src/bill/pdf.tsx`), PNG (`src/app/api/bills/[id]/png/route.tsx`), thermal print (`src/app/print/[id]/page.tsx`), and public share page (`src/app/b/[publicId]/page.tsx`).
  - Fixed `Dockerfile` and `docker-compose.yml` (Node 22, missing `public/` guard, kept `tsx` for entrypoint migrations, normalized entrypoint CRLF, updated `GEMINI_TTS_MODEL=gemini-3.8-flash-tts`, updated healthcheck to `/api/health`).
- **Tests:** `pnpm typecheck` (clean), `pnpm test` (79/79 passed), `pnpm build` (clean exit 0). Verified live on `http://localhost:3000` (health, `/api/tts` WAV, `/api/items` delete, and `/api/bills/:id/pdf`).
- **Next:** User verification on localhost. Do NOT deploy until user explicitly approves.

### S-005 · 2026-11-27 · M3 Hisaab & M4.1–M4.4 complete
- **Milestone/task:** M3.1–M3.3, M4.1–M4.4
- **Changed:** Added ledger repo + `/api/ledger/*`, customer payments/reminder APIs, `/api/items`, `/api/settings`, `/api/debug/events`; wired voice ledger/price/reminder/due-payment intents; built `/hisaab`, `/items`, `/customers`, `/bills`, `/settings` screens + `MobileNav`; added IndexedDB offline utterance queue and Bengali AT-15 acceptance tests.
- **Files:** `src/db/repo/ledger.ts`, `src/db/repo/utteranceService.ts`, `src/app/api/{ledger,customers,items,settings,debug}/*`, `src/app/{hisaab,items,customers,bills,settings}/page.tsx`, `src/components/{MobileNav,QueryResultCard}.tsx`, `src/lib/offlineQueue.ts`, `tests/acceptance/{m3.hisaab,m4.bengali}.spec.ts`
- **Tests:** `typecheck`, `lint`, `test` (77/77), `build`, `test:e2e` (26/26 across mobile + tablet) all green.
- **Commit:** local commit on `master` (no remote/push)
- **Decisions / issues:** None
- **Next:** M4.5 Performance pass & M4.6 Final QA with live keys & physical phone

### S-004 · 2026-11-27 · M2 Money complete
- **Milestone/task:** M2.1–M2.7
- **Changed:** Implemented discount engine (percent/flat/target_total, whole/items/unspecified), discount scope learning + correction handling, payments (cash/UPI/udhaar/split) + customer fuzzy attach, UPI URI + QR sheet, shared `toBillViewModel`, PDF (`@react-pdf/renderer`), PNG (`next/og`), 58 mm print route, public `/b/:publicId` page, WhatsApp share link builder, and bill reopen/versioning.
- **Files:** `src/engine/discount.ts`, `src/engine/discountLearning.ts`, `src/engine/payment.ts`, `src/engine/apply.ts`, `src/bill/*`, `src/lib/whatsapp.ts`, `src/components/UpiQrSheet.tsx`, `src/app/b/[publicId]/page.tsx`, `src/app/print/[id]/page.tsx`, `src/app/api/bills/[id]/{pdf,png}/*`, `tests/unit/m2-*.test.ts`, `tests/acceptance/m2.money.spec.ts`
- **Tests:** `typecheck`, `lint`, `test` (77/77), `m2.money.spec.ts` (AT-07, AT-08, AT-09, AT-12, AT-16) green.
- **Commit:** local commit on `master` (no remote/push)
- **Decisions / issues:** None
- **Next:** M3.1 Ledger queries + `/api/ledger/*`

### S-003 · 2026-11-27 · M1 Core loop complete
- **Milestone/task:** M1.1–M1.13
- **Changed:** Implemented pure engine (lexicons hi/bn, transliteration/normalizer, number words, units/conversion, Fuse.js `resolveItem`, `fillPrice`/`learnPrice`, line edits, `computeTotals`, `pendingQuestions`, `readback`, `apply`), fast-path + Claude structured-output router with fixture replay, repository + `/api/bills` + `/api/utterance` + `/api/bills/:id/commands` + `/api/demo/reset`, Counter UI + `LineEditSheet` + `PendingChip` + `MicButton` + STT/TTS adapters (`sarvam`, `webspeech`, `replay`).
- **Files:** `src/engine/*`, `src/router/*`, `src/i18n/*`, `src/db/repo/*`, `src/app/api/*`, `src/components/*`, `src/store/bill.ts`, `src/voice/*`, `tests/unit/*`, `tests/integration/*`, `tests/acceptance/m1.core.spec.ts`
- **Tests:** `typecheck`, `lint`, `test` (71/71), `test:e2e` (AT-01..AT-06, AT-10 on mobile + tablet) green.
- **Commit:** local commit on `master` (no remote/push)
- **Decisions / issues:** None
- **Next:** M2.1 Discount engine

### S-002 · 2026-11-27 · M0 Scaffold complete
- **Milestone/task:** M0.1–M0.5
- **Changed:** Initialised Next.js 15 + TS strict + Tailwind v4 + Vitest + Playwright + Drizzle + PGlite; added Zod env/constants with demo fallback banner; created full 10-table Postgres schema & initial migration; added idempotent seed (`40` kirana items without Kurkure, `5` customers, `fresh`/`trained` profiles) and `demo:reset`; added `money.ts`, `qty.ts`, `time.ts` helpers with unit tests.
- **Files:** `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `drizzle.config.ts`, `src/config/*`, `src/db/*`, `src/lib/*`, `src/app/*`, `src/components/DemoBanner.tsx`, `tests/unit/helpers.test.ts`, `tests/acceptance/smoke.spec.ts`
- **Tests:** `typecheck`, `lint`, `test` (7/7), `build`, `test:e2e` (2/2), `db:migrate`, `db:seed`, `demo:reset` all green.
- **Commit:** local commit on `main` (no remote/push)
- **Decisions / issues:** None
- **Next:** M1.1 Lexicon + normaliser + number words

### S-001 · 2026-11-27 · Project documentation created
- **Milestone/task:** Pre-M0 (planning)
- **Changed:** Wrote the full doc set from the master build prompt: README, AGENTS (agent rules), CLAUDE (imports AGENTS), PRD, TECH_STACK, ARCHITECTURE, BUILD_PLAN, DEMO, MEMORY, BUILT_WITH_FLOW.
- **Files:** `README.md`, `AGENTS.md`, `CLAUDE.md`, `MEMORY.md`, `BUILT_WITH_FLOW.md`, `docs/PRD.md`, `docs/TECH_STACK.md`, `docs/ARCHITECTURE.md`, `docs/BUILD_PLAN.md`, `docs/DEMO.md`
- **Tests:** n/a (no code)
- **Commit:** uncommitted (folder is not a git repo yet)
- **Decisions / issues:** D-001…D-008, Q-001…Q-003
- **Next:** M0.1 Project init (`git init` first)
