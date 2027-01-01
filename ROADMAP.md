# Long-Term Structural Roadmap

> Last reconciled with the code: 2027-01-01 (v0.14.78). Items marked ✅ were verified
> against a live build or a green test run, not carried forward from an older note.

## Phase 0: Hardening & Trust (v0.14.x) — 🔄 IN PROGRESS

Added after the 2026-12-06 audit found the service down, `npm install` failing,
`npm run lint` broken, and the dashboard root publicly reachable.

- [x] **Service restoration & reproducible bootstrap** — `.env` provisioning, deps,
      `prisma generate`, verified build + live server on `:3010/aicrm`
- [x] **Toolchain repair** — TLS 1.2 workaround for installs; ESLint 9 flat-config
      migration (`FlatCompat` bridge)
- [x] **Auth gate correctness** — closed unauthenticated access to the `/aicrm` root
- [x] **Automated security/QA sweep** — `scripts/qa-audit.mjs` (routes + console +
      network + auth guard), currently PASS
- [x] **Authenticated end-to-end sweep** — done in v0.14.13–0.14.14 (browser UI sweep
      of all 5 sections / 27 sub-tabs, plus 54/54 API routes and a CRUD cycle).
      See `QA.md`. The remaining gap is browser-driven CRUD across every sub-tab.
      ~~The audit proves the gate holds but not that~~
      the 33 components / 51 API routes work with a real session and real data
- [x] **Tenant isolation from the session** — the hardcoded `tenant-123` in
      `src/app/page.tsx` is gone; the tenant resolves server-side from the verified JWT
      claim via `src/lib/auth/tenant.ts` (fixed in v0.14.1)
- [x] **Build validation is enabled** — stale item. `typescript.ignoreBuildErrors` and
      `eslint.ignoreDuringBuilds` are already commented out in `next.config.ts`, so
      `next build` type-checks and lints. Keep it that way; if `prisma/seed.ts` drifts
      again, fix or exclude that file rather than silencing the whole build.
- [x] **CI pipeline** — `.github/workflows/ci.yml` runs lint + `tsc --noEmit` +
      `vitest` + build on every PR and push to main, plus two repo invariants a build
      gate cannot see: no tracked file silently ignored, and version strings agreeing
      across `VERSION.md` / `package.json` / `CHANGELOG.md` (v0.14.19). `qa-audit.mjs`
      is not yet wired in — it needs a live server, so it belongs in a follow-on job.
- [x] **One blessed server entrypoint** — decided and documented: **`npm start`** runs
      `scripts/start-standalone.mjs`, which stages `.next/static` + `public/` and then
      serves `.next/standalone/server.js`. That staging is not optional — `next build`
      copies neither tree into the standalone output, so the raw `server.js` serves an
      unstyled skeleton while its logs look healthy. `npm run start:next` (`next start`)
      is retained only for parity and prints a warning that it does not support
      `output: 'standalone'`. See `DEPLOY.md`. (The *port* question this item used to
      mention is also resolved: the 3007/3010 split is deliberate — 3007 is the dev
      port, moved off 3001 to avoid LeadG; 3010 is production. Both are labelled in
      `DEPLOY.md`.)

## Phase 1: Foundation (v0.1.x → v0.3.x) — ✅ COMPLETE
- [x] Scaffold Next.js 15 app with TypeScript and Tailwind CSS
  *(was "Next.js 16" — incorrect; verified at **15.5.27**. Same error existed in
  `MEMORY.md` and was corrected earlier this session.)*
- [x] Set up Prisma ORM
- [x] ESLint 9 + TypeScript strict mode
- [x] Multi-tenant schema (Agent, Team, Brokerage hierarchy)
- [x] Smart Contact Management with CSV import/export
- [x] Smart Filter segments (search + status filters)
- [x] MLS-compliant database schemas (Property model)
- [x] Authentication (JWT sessions + bcrypt)
- [x] Unit tests (encryption, passwords, JWT)

## Phase 2: AI Core (v0.4.x → v0.6.x)
- [x] Secure API Vault with AES encryption
- [x] `/api/vault` — API key CRUD endpoints
- [x] `/api/router` — HyperNexus tiered routing logic
- [x] Model Manager UI with provider toggles
- [x] Multi-Model Router: tiered routing integrated with vault (decrypts keys, falls back across tiers)
- [x] **Actual LLM execution** — router calls OpenAI/Anthropic/Gemini/DeepSeek/Qwen APIs
- [x] **HyperNexus workflow engine** — natural-language commands → CRM actions (rule-based + LLM fallback)
- [x] **Rate limiting** — auth, router, and HyperNexus endpoints
- [x] **Email verification + password reset** — token-based flows
- [x] **Social OAuth** — Facebook/Instagram/LinkedIn/YouTube/Google Business connect + callback APIs
- [x] **MCP server** — HyperNexus exposes 10 CRM tools as MCP (Model Context Protocol) for external AI agents
- [x] **Workflow engine** — conditional if/then automation (the "lead replies yes → Hot" example works)
- [x] **Local model support: Hermes Agent, OpenClaw connectors** — done v0.14.25.
      `src/lib/llm/local-bridge.ts` is an OpenAI-compatible HTTP adapter with a liveness
      probe. Explicit selection works; auto-routing deliberately still avoids them
      (they are agents, not interchangeable completion endpoints).

## Phase 3: Marketing Engine (v0.7.x → v0.9.x)
- [x] Campaign CRUD + drip step sequencing (schema + API + UI)
- [x] Campaign **execution scheduler** — done v0.14.26. Hourly dispatcher with atomic
      claim (`updateMany` on `status:"queued"`), honest per-step outcomes written to
      `CampaignExecutionLog`. Execution logs and diagnosis reasons are surfaced in
      `CampaignManager` (Phase 3.1), and trigger-workflow execution history is surfaced in
      `WorkflowManager` and `WorkflowBuilder` (v0.14.78).
- [x] Social OAuth integration framework (connect/disconnect/token storage)
- [ ] Agentic Content Creator: AI research → copy → media → schedule (needs LLM + social execution wiring)
- [x] SMS/Email delivery providers (Twilio, Resend) — HTTP transports + Vault/Model Manager
      credential resolution shipped in v0.14.77 (`3b96dac`); live sends await Robert supplying keys.
- [ ] Custom text-code generation for physical property signs

### Phase 3.1 — Competitor-synthesis gaps (from the 2026-12-09 7-product walkthrough)

Source: Follow Up Boss, kvCORE, GoHighLevel, HubSpot, BoomTown, Wise Agent, LionDesk.
Canonical matrix lives in `docs/parity/PARITY.md` (do not duplicate the catalog here).
Gaps cluster in **craft** (HubSpot-quality empty states, tooltips, onboarding) and
**operational reporting** (BoomTown-style accountability).

Priority order:

1. **[x] GoHighLevel-style execution logs (A4) — "why did nothing happen?"**
   Done v0.14.46: `/api/campaigns/:id/executions` with diagnosis reasons,
   enroll API that writes `CampaignExecutionLog`, `CampaignManager` activity
   panel, real enqueue in `startCampaign`. Trigger-workflow execution history UI
   also completed in v0.14.78 across `WorkflowManager` and `WorkflowBuilder`
   (`GET /api/workflows/[id]/executions` + diagnosis reasons).
2. **[x] kvCORE "how much of your business is automated" dashboard card**
   Done v0.14.47: `src/lib/campaigns/automation-share.ts` (unit-tested) +
   `/api/insights/automation` + Automation Share tab in Growth.
3. **[x] BoomTown operational reporting (R4/R5)** — done v0.14.48 (agent
   accountability / follow-up compliance).
4. **[x] Lead scoring (C10)** — done v0.14.49 — and **[x] saved segments (C1)** —
   done v0.14.50.
5. **[P2] Unified Inbox density verification vs FUB** — confirm information density
   parity; adjust layout only where a measured gap exists.
6. **[x] HubSpot-style craft pass** — empty-state next-action hints, contextual
   icon-button labels/tooltips, first-run onboarding (`OnboardingTour`, `SetupChecklistCard`),
   inline two-step delete confirmations, and accessible error banners completed in v0.14.78.

**One UI by Default (Robert's Dec 18 FINAL ruling, 22:41 — supersedes the old
Advanced-toggle doctrine):** default is ONE user interface. The coreconsole-only
leads — AI Avatar Video, Investment Calculators + Document Vault, AgentCore Console /
Agent Studio, Lead Map / Foreclosures / Objection Handling — live on that single
surface like everything else. Organize with tabs, sections, anchors, and ordering;
organizing is not hiding. A Simple/Advanced split is the exception, not the pattern:
case-by-case, ruled per surface by Robert, never a blanket mode system or a
feature-flag/tier gate. Parity-first still means matching competitors' layout and
mental model; differentiators are additional tabs/sections, not a second mode.

## Phase 4: Real Estate Deep-Dive (v1.0.x)
- [x] Property management (MLS-compliant CRUD + UI)
- [x] Pipeline kanban view with drag-and-drop
- [x] Contact detail page (activities, communications, quick actions)
- [x] Task management with priorities & follow-ups
- [x] Team management (invites, roles, commission splits)
- [x] Funnel & Page Builder with analytics *(shipped in v0.14.79: authenticated funnel & landing-page CRUD, real DB lead counters, public branded `/p/[funnelId]/[slug]` pages, and rate-limited lead capture feeding CRM contacts & leads)*
- [x] Single Property Site generator *(shipped in v0.14.79: `single-property` and `open-house` starter templates inside `Growth -> Funnels` with property address/price highlights, publish toggle, and live public link preview)*
- [ ] Automated lead enrichment (background web-scrubbing agent)
- [ ] Full competitor feature parity across the **seven-product set**
  *(was "Full Lofty feature parity" — **Lofty is not in the owner's competitor set**.
  The set is Follow Up Boss, kvCORE, GoHighLevel, HubSpot, BoomTown, Wise Agent,
  LionDesk; canonical in `docs/parity/PARITY.md`. The live matrix with per-element
  status lives there, ~20 rows still `DRAFT-UNVERIFIED` pending competitor account
  access. Do not rebuild the catalog here.)*

## Phase 5: Voice AI (v1.1.x+)
- [ ] LEADG AI voice dialing agent integration
- [ ] WebRTC bi-directional audio streaming
- [ ] Call logging, disposition tracking, transcription storage
- [ ] Telephony state machine

## Future Horizons
- [ ] Mobile companion app
- [ ] Marketplace for MCP workflow templates
- [ ] White-label reseller mode
- [ ] Enterprise SSO / SAML
- [ ] PostgreSQL production deployment (adapter ready, needs hosted DB + `prisma migrate deploy`)
- [ ] Redis-based rate limiting for multi-instance deployments

### Structural refactors (reconciled 2027-01-01, v0.14.79)
- [x] **Dashboard consolidation.** Completed in v0.14.10–0.14.79: `DashboardShell` mounts
  all 5 sections and all 58 `src/components/*.tsx` panels are reachable (`0` unmounted components).
- [x] **Consolidate HyperNexus surface.** Consolidated under the `hn-console` tab and unified
  `/api/hypernexus/*` routes in `DashboardShell`.
- [x] **Clarify `listing-status.ts` and `delivery.ts` boundary (verified 2027-01-01, v0.14.79).**
  `src/lib/listing-status.ts` is intentionally client-safe (4 `'use client'` callers) and must not be merged
  into server-side `src/lib/listing-sync.ts`. `src/lib/delivery.ts` is the unified delivery orchestrator used by
  workflows and the campaign scheduler (now tenant-scoped via `resolveDestination(contactId, channel, tenantId)`).
  Only `src/lib/listing-providers.ts` remains an optional re-export cleanup.
- [x] **Typed input-validation & navigation-parity guards.** Centralized pure validators added in `src/lib/crm/validate.ts`
  (v0.14.78, 22 unit tests), `src/lib/auth/validate.ts` (v0.14.78), and `src/lib/workflows/parse-prompt.ts`
  (v0.14.78), adopted across CRM, auth, and workflow routes alongside `src/lib/help.test.ts`, which
  verifies every `HELP_TOPICS`, `VIDEO_GUIDES`, and `SetupChecklist` target tab against live `DashboardShell.tsx`
  routes and prevents stale navigation copy.

## Phase 6: Telephony & WebRTC Hooks
- [ ] Implement database tables for telephony states, call logs, and transcriptions.
- [ ] Open WebRTC websocket endpoints for bi-directional audio streams.
- [ ] Connect the upcoming LEADG AI voice dialer.
