# report.md â€” builder loop cycle log

## [2026-12-18] PROMPT ADOPTION v3 transition (One UI by Default)

### 1. GET CAUGHT UP â€” done (verified)

- Read `MEMORY.md`, `HANDOFF.md` (Session 10, v0.14.46â†’v0.14.47), `TODO.md`, `ROADMAP.md`, `VERSION.md`.
- Project: `workspace/coreconsole` = package `aicrm` (real-estate CRM). Version **0.14.76**.
- Git: `main` was 1 behind `origin/main` (remote had `4e817fd` â€” "Append canonical builder prompt v3 section to BUILDER-PROMPT.md").
- Prior cycle state: execution-log surface + prisma standalone root fix shipped in v0.14.46/47. Remaining known gap: SMS/Email delivery providers (Resend/Twilio) blocked on credentials.

### 2. SYNC MERGE â€” done (verified)

- `git fetch` + `git pull origin main` â†’ **fast-forward** `1094555..4e817fd`. No conflicts.
- Nothing uncommitted of ours at pull time. Working tree has only untracked `.hypernexus/`, `.playwright-mcp/`, `.pi/` (session runtime artifacts â€” not project work).
- No feature branches under `github.com/robertpelloni` needing merge in this repo. Remote tracking: `origin/main`, `origin/jules-3434254056450392757-d9850c0f` (left alone; not ours to merge without direction).
- **Conflicts: none.**

### 3. BUILDER LOOP â€” v3 installed (verified)

- Owner ruling: `prompt-cycle.txt` is canonical builder prompt **v3** (One UI by Default â€” Robert's Dec 18 FINAL ruling 22:41), SHA-256 `33c2adec2c05d3bdb87b05061deee4af519aa06ceed6b3f7d92422ca3f9f2340`.
- Extracted v3 body from `BUILDER-PROMPT.md` section `## Canonical Builder Prompt (prompts.txt, updated to v3 2026-12-18)` (LF line endings).
- **Read-back verified:** `prompt-cycle.txt` = 13446 bytes, SHA-256 `33c2adec2c05d3bdb87b05061deee4af519aa06ceed6b3f7d92422ca3f9f2340`. Contains "One UI by Default" and "22:41".
- Supersedes v2 (`eadb1ac0â€¦`, 13170 bytes).

### Transition status

| Step | Status |
|---|---|
| Caught up | done (verified) |
| Merged | done (fast-forward, no conflicts) |
| Conflicts | none |
| v3 installed | done (hash read-back verified) |

### Next cycle

Continue the builder loop on `prompt-cycle.txt` v3. Tier-1 focus remains delivery-provider wiring (blocked on Resend/Twilio credentials â†’ Robert) and parity/One-UI audit of existing surfaces. Do not re-do this transition.

---

## [2026-12-18] Builder loop cycle — One UI doctrine sync + JWT test flake

### Verified deltas

| Item | Status | Evidence |
|---|---|---|
| One UI audit of source | verified | No Simple/Advanced mode switch in src/ (only comments). DashboardShell already exposes all 27 tabs on one surface — organizing, not hiding. |
| TODO.md Advanced-toggle doctrine replaced | verified | Now cites Robert's Dec 18 FINAL 22:41 One UI by Default. |
| ROADMAP.md same doctrine replaced | verified | Same ruling; differentiators are tabs/sections, not a second mode. |
| JWT tamper test flake root-caused | verified | Base64url last char of a 32-byte HMAC carries 2 significant bits; A?B can decode to identical signature bytes, so the "tampered" token sometimes verifies. Test bug, not a security hole (jwt.ts verify path is sound). |
| JWT test fixed | verified | Tamper now flips a mid-signature character. |
| Full unit suite | verified | **258/258 passed** (24 files). |

### Blocked (on Robert)

- SMS/Email delivery providers (src/lib/delivery/{resend,twilio}.ts) — need Resend/Twilio credentials. This remains the only gap between the campaign scheduler and real sends.

### Not done this cycle (honest)

- No CDP/Muse.ai browser sweep this tick — doc/test hygiene only, no UI surface change to audit live. Next cycle that ships UI must run the dual-agent QA.
- Prototype SPA in public/ still awaiting owner disposition (TODO).

---

## [2026-12-18] Builder loop cycle — delivery providers wired (Resend/Twilio)

### Verified deltas

| Item | Status | Evidence |
|---|---|---|
| Delivery credential resolution (env ? Vault) | verified | src/lib/delivery/credentials.ts; unit tests cover env-prefer, vault-fallback, decrypt-fail ? null. |
| Real Resend/Twilio transports | verified | Replaced dead stubs (zero importers) with HTTP send + console-mock. providers.test.ts covers mock path, live POST, and provider-error (no false success). |
| mailer.ts shares Resend path | verified | Verify/reset/invite email now sends live when a key exists; SendGrid/SMTP still fail honestly. |
| Campaign diagnosis honors Vault keys | verified | /api/campaigns/[id]/executions uses hasLiveDelivery() so a Vault-stored key does not raise false DELIVERY_MOCK. Remedy text updated. |
| .env.example documents credential names | verified | RESEND_API_KEY, EMAIL_FROM, TWILIO_* — names only, no values. |
| Full suite | verified | **271/271** tests, 	sc --noEmit clean, eslint 0 errors on touched files. |

### Blocked (on Robert)

- Actual provider keys (Resend + Twilio). Code path is ready; values go in Vault or server env — never in the repo.

### Claims discipline note

Live send to Resend/Twilio was **not** exercised against the real APIs this pass (no keys). Those legs are **proposed-until-keyed**: unit-tested request shape + mock fallback verified. A first real send should be treated as the roundtrip proof.

---

## [2026-12-19] Builder loop cycle — build unblocked + dual-agent QA sweep

### Verified deltas

| Item | Status | Evidence |
|---|---|---|
| `next build` blocker root-caused | verified | 2x `react/no-unescaped-entities` errors (raw apostrophes in JSX text) failed the Lint step. Warnings do not fail; errors do. |
| JSX apostrophe escapes applied | verified | `BrandingSettingsCard.tsx:75` + `PermissionMatrix.tsx:310` now use `'`. Diff is 2 lines. |
| Production build | verified | `npm run build` green; `.next/standalone/server.js` present (build-qacycle2.log). |
| Standalone server on `:3010` | verified | `/aicrm/api/health` 200. |
| Unauthenticated CDP route sweep | verified | `scripts/qa-audit.mjs` (Edge CDP :9222): 0 console errors, 0 uncaught exceptions, 0 auth-guard leaks. Auth gate intact. |
| Authenticated CDP route sweep | verified | Login `demo@aicrm.com` ? 200/me 200. 7 pages + 27 API routes probed. 0 console errors, 0 uncaught exceptions, 0 API 5xx. |
| `/api/team` 403 for admin | verified (expected) | Documented permission boundary (MEMORY-live-verify-recipes): team management is brokerage_admin-only. NOT a defect. |
| `/contacts/<fake-uuid>` 404 | verified (expected) | Nonexistent record. NOT a defect. |
| Lint fixes shipped | verified | Commit `efab451` pushed `d279f41..efab451`. |

### Coverage / defect triage

| Severity | Finding | Classification |
|---|---|---|
| P0 | none | — |
| P1 | none | — |
| P2 | `/api/team` 403 as admin | Known boundary, not a bug. Record only. |
| P2 | `/contacts/<fake-uuid>` 404 | Expected for missing record. |
| P2 | unused-var eslint warnings (5) | Optional cleanup; do not block. |

### Blocked (on Robert)

- Live Resend/Twilio sends (credentials). Wiring + vault resolver shipped in `3b96dac`; roundtrip unproven until keys.

### Next

- Optional: clean the 5 unused-var warnings.
- Next cycle primary item: smallest remaining follow-up or review-pass verify (brand-swap hardcoded "AiCRM" in OnboardingTour/CoworkDashboard/layout.tsx title is the known open follow-up).

---

## [2026-12-19] Builder loop cycle — brand-swap hardcoded AiCRM strings

### Verified deltas

| Item | Status | Evidence |
|---|---|---|
| `layout.tsx` `<title>` brand-swapped | verified | `generateMetadata` resolves tenant appName via `sessionTenantId()` + `prisma.tenant`, falls back to "AiCRM". |
| `OnboardingTour.tsx` welcome title brand-swapped | verified | SWR fetches `/api/settings/branding`, substitutes `appName` at render (hooks before early return). |
| `CoworkDashboard.tsx` placeholder brand-swapped | verified | SWR fetches branding, interpolates `appName` in the input placeholder. |
| tsc clean | verified | `npx tsc --noEmit --pretty false` — 0 errors. |
| eslint clean | verified | 0 errors 0 warnings on all three files (fixed a rules-of-hooks violation: `useSWR` was after an early return). |
| Shipped | verified | Commit `da3f119` pushed `093fb37..da3f119`. |

### Note

This closes the W2 follow-up ("brand-swap hardcoded AiCRM in OnboardingTour/CoworkDashboard/layout.tsx title"). The W2 branding system (`Tenant.appName` + `/api/settings/branding` + `BrandChrome`) now covers every surface that names the product.

### Blocked (on Robert)

- Live Resend/Twilio sends (credentials). Wiring shipped `3b96dac`; roundtrip unproven until keys.


## Cycle 2026-12-22 (loop tick + Dec 22 owner directives)

- **VERIFIED** cache-cheap standing directive (Robert Dec 22 + amendment) recorded in project MEMORY.md Rules. aicrm = ESSENTIAL lane (running unchanged); 3 less-critical lanes carry the stand-down rule.
- **VERIFIED** prompt-cycle.txt still v3: 13,446 B, SHA-256 33c2adec2c05d3bdb87b05061deee4af519aa06ceed6b3f7d92422ca3f9f2340 MATCH.
- **VERIFIED** prompts.txt unchanged at post-v2-merge state (13,270 B, 72d66f0d...). Open question (should it move to v3?) still needs Robert's call â€” canonical name is prompt-cycle.txt.
- **CONFIRMED** .pi/v3-extract.tmp (27,089 B, Dec 19) is a mojibake chat-copy scratch extract of the MASTER DIRECTIVE loop prompt. Authoritative clean text lives in prompt-cycle.txt + BUILDER-PROMPT.md. Safe to delete; left in place â€” deletion is Robert's call per the boundaries.
- Git: in sync with origin/main (0/0). HEAD 72ca644. No new upstream work.
- Next: idle unless a new directive/arrival. Live sends remain BLOCKED-ON-ROBERT (Resend/Twilio credentials).


## Cycle 2026-12-22 (cut-list update 2 + KEEP COPY CURRENT)

- **RECORDED** final cut-list classification + PROMOTE-AND-COPY-CURRENT standing directive in project MEMORY.md Rules. Final: all 12 running tabs ESSENTIAL (incl. aicrm); LESS-CRITICAL none; pause half of the cache rule has no live targets; 8 tabs stay paused.
- **VERIFIED** git in sync with origin/main (0/0), HEAD 72ca644.
- **SHIPPED (this cycle)** README.md copy brought current with verified state (KEEP COPY CURRENT directive): Status section now says v0.14.77 / last commit 2026-12-19 / 72ca644 (was v0.13.1 / 2026-11-12); What-is-working section split into Verified / Blocked / Housekeeping with claim labels. Read back after write.
- Demo-login password stays out of README (not repeated).
- Next: idle unless new work. Live sends BLOCKED-ON-ROBERT (Resend/Twilio credentials).


## Cycle 2026-12-22 (vault UI gap-closure follow-up to 3b96dac)

- **SHIPPED** `src/components/ModelManager.tsx` now exposes the four delivery credential rows that `src/lib/delivery/credentials.ts` already reads: `resend`, `twilio_sid`, `twilio_auth`, `twilio_from`. Previously the vault UI was LLM-only, so an operator literally could not write delivery keys through the UI â€” env vars were the only path, despite the shipped vault fallback.
- Storage keys match `VAULT_PROVIDER_BY_ENV` **verified** (both sides grepped, exact match). Display labels are separate (`Resend (email)`, `Twilio Account SID`, `Twilio Auth Token`, `Twilio From Number`). `twilio_from` renders as a visible text field (it is a phone number, not a secret).
- One UI by Default: same surface, grouped under `AI models` / `Delivery` section headings â€” nothing hidden behind a mode.
- Consumer safety **verified** statically: `src/lib/ai/engine.ts` skips unknown providers (`NATIVE_MODEL_MAP` lookup + `continue`); `src/app/api/router/route.ts` matches only known LLM names. Delivery rows cannot pollute LLM resolution.
- **Verified** `npx eslint src/components/ModelManager.tsx` clean + `npx tsc --noEmit` clean (exit 0 both).
- **UNVERIFIED this pass:** live render of the new rows. The standalone server (PID 70496) still serves the prior build; rebuild needed for a live check. No version bump â€” wiring follow-up to v0.14.77.
- Next: rebuild standalone + live-verify the vault rows when cheap. Live sends remain BLOCKED-ON-ROBERT (credentials).
