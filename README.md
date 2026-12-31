# aicrm — Agentic Real Estate CRM

A multi-tenant, agentic CRM built for real estate professionals. Contacts, properties, leads, and tasks with a natural-language interface: instead of building node-graph automations, users type plain-English commands and the built-in HyperNexus orchestration layer (Model Context Protocol) translates intent into database operations and workflows. Built as part of the RealEstateCRM project family for Excel Legacy Realty Group.

## Status

**Active development.** Version **0.14.78** (per `VERSION.md`, `package.json`, and `CHANGELOG.md` — the three agree). Last commit 2026-12-31 (on `main`).

Recent verified work (Dec 2026): the v0.14.64–0.14.78 parity and platform cycle — L1–L6 parity features (listings, calculators, offers, transactions, documents, reminders), W1–W3 white-label (custom domain, branded app shell, snapshots/provisioning), the W4 permissions system, real Resend/Twilio delivery transports with vault-backed credentials, One UI by Default (Robert's Dec 18 2026 ruling), the brand-swap follow-up, the S8 setup checklist (Launchpad card, five derived-view steps), a craft pass adding contextual tooltips and accessible labels across icon-only buttons and replacing the dead Contacts row action with a real profile link, live API wiring for `SegmentsPage` (`/api/segments` CRUD + `/api/contacts` evaluation) and `CoworkDashboard` (live approvals, nudges, tasks, pipeline, transactions, accountability, and HyperNexus commands), inline accessible error states replacing all raw browser `alert()` and `confirm()` dialogs across CRM management cards and pages, truthful Help Center walkthroughs with working in-app tab navigation (replacing the unconfigured `"Video coming soon"` placeholder and fixing Help Chat -> Help Center navigation), backward-compatible `/api/contacts` pagination, lead-status filtering, `isLead` creation, tenant-scoped `/api/contacts/[id]` hardening, and inline-error `ContactList` / `/contacts/[id]` reconciliation, hardened leads/pipelines/tasks/contacts CSV import/export routes (closing cross-tenant `stageId`/`pipelineId`/`contactId` IDOR gaps, CSV formula injection, Windows CRLF/BOM and pipe-separated tag round-tripping, and non-default pipeline board fallback) with inline-error `PipelineBoard` (accessible stage menu + inline pipeline creation) and `TaskManager` (role-aware controls + inline error banners), strict CRM API validation & tenant/brokerage ownership enforcement across contacts, leads, pipelines, tasks, properties, teams/invites, vault secrets, trigger links, transactions/milestones, campaigns, offers, and workflows (`src/lib/crm/validate.ts` + unit tests, closing cross-tenant IDOR gaps, `Transaction.agentId` FK resolution, `PATCH /api/campaigns/[id]` schema mismatch, and `/api/hypernexus/workflows` response contract alignment), hardened auth lifecycle (`src/lib/auth/validate.ts` + unit tests, validated & rate-limited `/api/auth/*` routes with anti-enumeration and honest mailer failure reporting, safe `?redirect=` support on `/login`, fixed `!res.ok` error reporting on `/forgot-password`, missing-token guidance on `/reset-password`, and signed-in user + working Sign Out control in `BrandChrome`), hardened `BrandingSettingsCard` / `/api/settings/branding`, and fixed `DocumentsCard` authenticated blob file download (eliminating raw `/api/...` anchor basePath bypass) plus status-update error reporting, and hardened all remaining secondary API routes (funnels, social OAuth token redaction + HMAC-signed state, mail, reminders, saved reports + `admin.reports` grants, setup templates, approvals, audit, domain settings, AI engines, help, brokerage-scoped custom reports, HyperNexus proxy routes, MCP JSON-RPC/constant-time auth, vault, webhooks) and all 14 remaining unhardened secondary UI surfaces (inbox, properties, listing sync, saved views, Assistant/Model/Help/Onboarding/Engine/HyperNexus/Swarm/Guide panels — zero unhardened UI fetch handlers across `src/`). See `CHANGELOG.md` for the full record.

## What it does

### Orchestration (HyperNexus)

- **Natural-language commands** — in the HyperNexus tab, type plain English: `summarize my brokerage`, `create a task to call John about the offer`, `update lead [name] to hot`, `list contacts`, `list properties`, `list tasks`
- **Workflows (if/then automation)** — e.g. when a lead replies "yes", mark them Hot and notify the broker. Triggers: communication received, lead created/updated, contact created, task completed. Actions: update stage, create task, log activity, send communication, notify.
- **MCP server** — the CRM exposes tools over the Model Context Protocol (`POST /api/mcp`), so any MCP client (Claude Desktop, Cursor, custom agents) can use it: `list_contacts`, `get_contact`, `create_contact`, `update_lead_stage`, `list_properties`, `create_task`, `list_tasks`, `summarize_brokerage`, `search_contacts`, `log_activity`

### Multi-model router & API vault

- Users plug in their own API keys (OpenAI, Google Gemini, Anthropic, DeepSeek, Qwen) or connect local tools (Hermes Agent, OpenClaw). Keys are kept server-side and excluded from version control.
- Tiered routing assigns fast, low-cost models to basic tasks and escalates complex reasoning to frontier models.

### Core CRM

- **Contacts** — lead profiles, CSV import/export, dynamic "Smart Filter" segments; contacts list page with search, quick-create, and detail navigation
- **Properties & tasks** — property records, task management, lead pipeline stages
- **Enrichment** — background web-scrubbing agent for missing contact details
- **Compliance** — database schemas mapped to local MLS standards, with Agent, Team, and Brokerage hierarchy profiles
- **Funnel & page builder** — custom landing pages and Single Property Sites with analytics

### Social studio & marketing

- Omnichannel drip campaigns (SMS via Twilio, email via Resend), custom text codes for property signs
- Agentic content creator: connect Facebook, Instagram, LinkedIn, YouTube, and Google Business via OAuth; the AI researches a topic, writes copy, attaches media, and schedules posts

### Voice (leadG)

The database schema includes call logging, disposition tracking, and transcription storage, and the backend has WebSocket endpoints for bi-directional audio — designed for the leadG voice dialing agent. leadG now exists as a separate repo in this org ([RealEstateCRMLLC/leadG](https://github.com/RealEstateCRMLLC/leadG)); integration between the two is the open piece, not a future project.

## Stack

Next.js 15 (App Router) + React 19 + TypeScript + Tailwind v4; Prisma 7 (libSQL + PostgreSQL adapters); Inngest; Twilio; Resend; jose; Zod; Vitest tests. Runs on port 3007 in dev.

## What's working / what's not

Verified in this repo (checked against tests, build, or live traffic — not just changelog claims):

- **CRM core** (contacts, properties, tasks, leads), the **HyperNexus command/workflow/MCP layer**, the **theme system** (light/dark + 6 accent palettes), and the **social studio** are implemented.
- **Parity + platform cycle v0.14.64–0.14.78** shipped: L1–L6 parity features (listings, calculators, offers, transactions, documents, reminders), W1–W3 white-label (custom domain, branded app shell, snapshots/provisioning), the **W4 permissions system**, and the **S8 setup checklist** (Help → Setup Checklist tab; five derived-view steps with tab jumps). Full test suite **277/277 green**; `tsc --noEmit` and `eslint` clean after the last commit.
- **Delivery transports are real, not stubs:** Resend/Twilio HTTP clients with vault-backed credential resolution (`src/lib/delivery/`), committed `3b96dac`. See 'Blocked' below.
- **Vault credential entry UI (live-verified 2026-12-22):** ModelManager exposes the Resend/Twilio delivery rows alongside the AI model keys, grouped under a Delivery heading. Verified via Playwright against the standalone build: masked API-key fields vs. a visible phone-number field for the Twilio from-number, and a full save → connected → delete roundtrip against `/api/vault` whose POST body carried the exact storage key `provider` = `resend`.
- **One UI by Default** (Robert's Dec 18 2026 ruling): single visible surface; source complies (no Simple/Advanced mode switch in `src/`); doctrine docs updated `d797688`.
- **Brand-swap** of hardcoded 'AiCRM' strings (tenant `appName`) live-verified via Playwright 2026-12-20: page title + BrandChrome header, 0 console errors on login and dashboard.
- **Route sweeps:** both unauth + auth CDP sweeps run via `scripts/qa-audit.mjs` and classified; the two auth findings are known-expected (team 403 role boundary, nonexistent-id 404).

Blocked:

- **Live Resend/Twilio sends** — wiring shipped `3b96dac`, but the roundtrip is unproven until live credentials are supplied. Vault/credential setup is Robert's call. Until then the transport degrades to a loud console-mock and never fakes a 'sent' result.
- **No production deployment is documented in this repo** — `DEPLOY.md` exists, but there is no live URL, uptime, or user evidence here.
- **Live-service behavior** (real AI calls, real SMS/email, real social posting) depends on API keys configured via `.env` / the vault — the full chain is not verified end-to-end against live services.

Housekeeping:

- `dev.db` (a ~430 KB SQLite database) is deliberately tracked in the repo (per the v0.13.1 changelog) — unusual, and worth revisiting if it ever holds real data. The demo-login password has been removed from this README and is not repeated here.

## Relationship to RealEstateCRM

This is a satellite service of [RealEstateCRM](https://github.com/RealEstateCRMLLC/RealEstateCRM) — the agentic CRM (natural-language workflows + MCP) that complements the main CRM. It is a separate service, not part of the main CRM codebase. The HyperNexus orchestration here is this CRM's built-in MCP engine, not the standalone [TormentNexus/HyperNexus](https://github.com/MDMAtk/TormentNexus) platform — see `HYPERNEXUS.md` and `INTEGRATION.md` for how they relate.

## Running it

```bash
npm install
npm run dev        # starts on port 3007
```

Copy `.env.example` to `.env` and fill in API keys and database URL. A demo login exists for local development (see `.env.example` / `prisma/seed.ts` for the seeded account). See `HYPERNEXUS.md` for commands, workflows, and MCP/Claude Desktop setup; `INTEGRATION.md` for the control-plane wiring.

## Documentation

| File | Purpose |
|---|---|
| `HYPERNEXUS.md` | HyperNexus commands, workflows, MCP setup |
| `INTEGRATION.md` | Control-plane integration |
| `STRUCTURE.md` | Codebase structure |
| `VISION.md` | Product vision |
| `ROADMAP.md` | Development phases |
| `CHANGELOG.md` | Version history |
| `DEPLOY.md` | Deployment |
| `RETS_REQUEST_TEMPLATE.md` | RETS (MLS data) request template |

## Links

- Main CRM: https://github.com/RealEstateCRMLLC/RealEstateCRM
- Org: https://github.com/RealEstateCRMLLC

---

## New direction (WIP) — "Muse Runs The Office"

A parallel concept is being explored for **any business** (not just real
estate): 24/7 role-clone agents (owner → ops → sales → support → finance →
growth/lead-gen → social media), plug-in lead-gen & social workflows, a
coordination task queue, and human approval gates for anything that spends
money or talks price. See [BUSINESS_PLAN.md](BUSINESS_PLAN.md) (pricing,
ecosystem partners, 2-minute demo).

A standalone browser prototype is retained alongside the main Next.js app:

```powershell
cd aicrm
npm run start:proto   # or: node server.js
```

Open http://localhost:4173. The main app (`npm run dev` / `npm start`) is
unchanged and remains the established feature set.
