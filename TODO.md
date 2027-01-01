# Short-Term TODOs

> Refreshed 2027-01-01 (Cycle 12) against the running codebase (v0.14.79). Items marked ✅ were verified against tests, static scans, or a live check, not carried forward from memory.

## 🔴 P0 — Done This Session

### v0.14.1
- [x] **Cross-tenant IDOR closed** — `/api/workflows`, `/api/funnels`,
      `/api/social/oauth`, `/api/social/posts` took `tenantId` from query/body, so any
      authenticated caller could read/write another brokerage's data. Now derived
      from the verified session; a mismatched client tenant is `403`. Live-proven.
- [x] **Wrong-id-space tenant lookups fixed** — `/api/campaigns` and
      `/api/hypernexus/workflows` used `tenantId: session.brokerageId` (Tenant.id vs
      Brokerage.id), so those lists were silently always empty and the write paths
      created orphans. Both now use the shared resolver.
- [x] **`src/lib/auth/tenant.ts`** — one canonical tenant-resolution path for every
      route, plus 9 regression tests that assert *which* tenant gets selected.
- [x] **Hardcoded `tenant-123` removed from `src/app/page.tsx`** (was P1) — resolved
      server-side from the JWT now.

### v0.14.0
- [x] **Restore the service** — `:3010` was dead (no `node_modules`, no `.next`, no `.env`).
- [x] **Fix `npm install`** — `ERR_SSL_TLSV1_ALERT_PROTOCOL_VERSION`; TLS 1.2 workaround.
- [x] **Fix `npm run lint`** — `TypeError: nextVitals is not iterable`; FlatCompat bridge.
- [x] **Close unauthenticated access to `/aicrm`** — middleware matcher skipped the bare
      basePath root. Fixed with an explicit `'/'` matcher.

## 🟠 P1 — Next Up

- [x] **Verify the authenticated happy path end-to-end** — done in v0.14.13–0.14.14.
      Logged in as `demo@aicrm.com` and drove the real browser: all 5 sections and 27
      sub-tabs render, lazy panels resolve (Vault, Audit Log, Help Center bodies
      verified), console clean. API sweep covers **54/54** routes including dynamic
      segments, and a safety-gated CRUD cycle (create→read→update→persist→delete→gone)
      ran against contacts/tasks/campaigns with zero test records left behind. Evidence
      in `QA.md`.
- [x] **Consolidate the remaining per-route session plumbing.** Done in
      v0.14.21–0.14.22. Migrated every route that filters on `brokerageId` to
      `requireBrokerageSession()`, whose narrowed type makes the undefined-filter
      hazard unrepresentable. This turned up a **live cross-tenant IDOR** on
      `/api/secrets/[id]` and `/api/properties/[id]` (see CHANGELOG). The two routes
      still using the raw session (`/api/campaigns`, `/api/contacts`) scope through
      `sessionTenantId()` and do not filter on `brokerageId`, so that hazard does not
      apply to them.
- [x] **Campaign scheduler** — done in v0.14.26. The fetch step was a stub returning
      `[]` and its dispatched event had **no handler**; both are now real. Atomic
      claim prevents double-sends, status is written honestly. Still needs real
      delivery providers before it can actually send (next item).
- [x] **Local model bridge** — done in v0.14.25. `src/lib/llm/local-bridge.ts`, an
      OpenAI-compatible HTTP adapter for Hermes Agent / OpenClaw, with a liveness
      probe. Explicit selection now works; auto-routing deliberately still avoids
      them (they are agents, not interchangeable completion endpoints).
- [x] **Campaign / workflow execution-log visibility (GHL A4)** — done in v0.14.46.
      API `/api/campaigns/:id/executions` (log + summary + human-readable
      diagnosis reasons), enroll API that actually creates `CampaignExecutionLog`
      rows, `CampaignManager` Activity panel rewritten to the real schema
      contract, `startCampaign` really enqueues. Diagnosis surfaces paused
      campaign / no enrollments / mock delivery / waiting-on-scheduler.
- [x] **SMS/Email delivery providers** — `src/lib/delivery/{resend,twilio}.ts` are now
      real transports (HTTP Resend/Twilio) with console-mock fallback. Credentials
      resolve from env **or** the encrypted Vault (`resend`, `twilio_sid`,
      `twilio_auth`, `twilio_from`); `mailer.ts` (verify/reset/invite) uses the same
      Resend path. **Remaining: provide keys** (Robert). Until then sends stay
      console-mock and diagnosis reports `DELIVERY_MOCK` honestly.

## 🟡 P2 — Quality & Polish

### Competitor-synthesis follow-ons (after execution logs)

- [x] **kvCORE "automated vs manual actions" dashboard card** — done in v0.14.47.
      `computeAutomationShare` (unit-tested) + `/api/insights/automation` +
      Automation Share tab in Growth. Buckets stay honest: completed
      `CampaignExecutionLog` vs completed `Task` only.
- [x] **BoomTown-style operational reporting (R4/R5)** — done in v0.14.48.
      `src/lib/reporting/operational.ts` + `GET /api/insights/accountability` +
      `AccountabilityCard` on the Growth → Accountability tab. Task-only metrics
      (Task is the only model with `agentId`).
- [x] **Lead scoring (C10)** — done in v0.14.49. `src/lib/scoring/lead-score.ts`,
      `LeadScoreBadge` on contacts list + detail Lead panel.
- [x] **Saved segments (C1)** — done in v0.14.50. `src/lib/segments/criteria.ts`,
      `GET|POST /api/segments`, `SavedViewTabs` on the contacts list.
- [ ] **Unified Inbox density verification vs Follow Up Boss** — measure first, then
      adjust only where a real information-density gap exists.
- [x] **HubSpot-style craft pass** — empty states, contextual tooltips on icon
      buttons, first-run onboarding (`OnboardingTour`, `SetupChecklistCard`, and
      Zero-Ambiguity Affordances across CRM panels completed in v0.14.78).
- [x] **Trigger workflow execution history in UI** — completed 2027-01-01 (v0.14.78).
      `WorkflowManager` (`Growth → Workflows`) and `WorkflowBuilder` (`Growth → Workflow Builder`)
      both surface per-workflow execution logs and diagnosis reasons from
      `GET /api/workflows/[id]/executions`. Added `PATCH`/`DELETE /api/workflows/[id]`
      (role-gated via `workflows.update`/`delete`), replaced dead mock prompt parsing in
      `POST /api/workflows` with runtime-aligned `parseWorkflowPrompt`, and guarded
      role-gated management controls in the UI.
- [x] **Funnel & Single-Property Site Builder + Public Lead Capture** — completed 2027-01-01 (v0.14.79).
      Closed `ROADMAP.md:134-135` with zero Prisma schema migrations: pure validation/templates/stats
      (`src/lib/funnels/landing-page.ts`, 8 Vitest tests), authenticated CRUD (`/api/funnels`,
      `/api/funnels/[id]`, `/api/funnels/[id]/pages`, `/api/funnels/[id]/pages/[pageId]`), public branded
      landing pages (`/p/[funnelId]/[slug]`), and rate-limited lead capture (`POST /api/public/funnels/[id]/pages/[slug]/lead`)
      feeding tenant-scoped CRM contacts, leads, and activity notes, exposed in `FunnelBuilder.tsx`.
- [x] **Dynamic `[id]` route ID guards, workflow/delivery tenant isolation, & Social Planner hardening** — completed 2027-01-01 (v0.14.79).
      Centralized `isValidRouteId()` across 21 dynamic `[id]`/`[milestoneId]` routes, enforced fail-closed tenant scoping
      in `resolveDestination()` / `executeAction()`, aligned `PATCH`/`DELETE /api/social/posts/[id]` and `DELETE /api/social`,
      and added `can()` role gating plus inline two-step disconnect/delete in `SocialStudio.tsx` and `WorkflowBuilder.tsx`.

> **One UI by Default (Robert's Dec 18 FINAL ruling, 22:41 — supersedes the old
> Advanced-toggle doctrine):** default is ONE user interface. Nothing is hidden under
> Advanced. AI Avatar Video, Investment Calculators + Document Vault, AgentCore
> Console / Agent Studio, and Lead Map / Foreclosures / Objection Handling live on
> the single surface like everything else. Organize with tabs, sections, anchors, and
> ordering — organizing is not hiding. A Simple/Advanced split is the exception, not
> the pattern: case-by-case, ruled per surface by Robert, never a blanket mode system
> or a feature-flag/tier gate. Never delete or narrow a feature to make a surface pass.

- [ ] **Decide what to do with the prototype SPA in `public/`.** Verified 2026-12-08:
      `public/` contains a complete second CRM interface — `index.html` (116 lines),
      `app.js` (20 KB, includes its own agent roster and business logic), `styles.css`
      (4.6 KB) — plus `server.js`, a 19-line static server that serves them on port 4173
      and prints `AICRM running at http://localhost:4173` as though it were the product.

      **Confirmed reachable through the real app:** `GET /aicrm/app.js`,
      `/aicrm/styles.css`, `/aicrm/index.html` all return **200** from the running Next
      server. `public/` is Next's static asset directory, so a leftover prototype UI is
      publicly reachable in any deployment of the real thing.

      **Not** present in `.next/standalone/public/`, so it does not ship via
      `scripts/start-standalone.mjs` — only via `next dev` / `next start`.

      Deliberately NOT archived: commit `5e27002` says "Retain WIP", so keeping it was
      an explicit decision and is not mine to reverse silently. The open question is
      whether a second, competing CRM UI should be publicly reachable at all. Options:
      move to `archive/prototype-spa/` (and drop `start:proto`), or relocate outside
      `public/` so it stops being served while staying in-tree.

- [ ] **Do NOT delete `KernelHealth` / `MemoryEntry` in `src/lib/hypernexus/client.ts`**
      despite tooling flagging them as unused exports. Investigated 2026-12-08 and
      they are **load-bearing**: `KernelHealth` is the return type of
      `hypernexusHealth()` and the target of its `isKernelHealth` type guard;
      `MemoryEntry` is the parameter type of `hypernexusMemoryAdd()`. Both must be
      exported so callers can name them — removing them forces `any` or inline types,
      a regression. If a cleanup pass ever touches this file, verify against the
      signatures first.

      **Why this signal keeps recurring (root cause, found 2026-12-08):** Knip is not
      a dependency of this project at all — not in `dependencies`, not in
      `devDependencies`, not in `node_modules`, and there is no `knip.json` or `knip`
      key in `package.json`. The `knip:export` advisories come from the editor's
      bundled analysis tooling running with **default** config, which does not model
      Next.js file-based routing. Anything exported from a module and referenced only
      through a Next convention (an Inngest function registered in `route.ts`, an API
      route handler) reads as "unused" to it. `campaignStepExecutor` is correctly
      registered at `src/app/api/inngest/route.ts` and has been flagged repeatedly.

      Do **not** add a `knip.json` to "fix" this — the project does not run Knip, so
      that would be unused config. The correct response to this signal is to verify
      against the signatures and the registration site, then move on.

- [x] **Build validation is ON** — this item was stale. `next.config.ts` has those
      lines **commented out**, so `next build` does type-check and lint (every build in
      0.14.14–0.14.19 logged "Linting and checking validity of types ..."). The
      original disable was justified by `prisma/seed.ts` drift; that no longer holds.
      Keep it on — if `seed.ts` drifts again, fix or exclude THAT file.
- [x] **Silence the `jose` Edge-Runtime build warnings.** Resolved. Verified
      2026-12-08 against a full `next build`: **zero** `jose` / Edge-Runtime warnings
      in the output (`grep -icE "jose" buildR.log` → 0). Not re-fixed here — the
      underlying issue was already addressed and only this line lagged behind.
- [x] **`next start` vs `output: standalone`** — decided. **`npm start`** runs
      `scripts/start-standalone.mjs`, which stages `.next/static` + `public/` and serves
      `.next/standalone/server.js`. That staging is load-bearing: `next build` copies
      neither tree into the standalone output, so raw `server.js` serves an unstyled
      skeleton while its logs look healthy. `npm run start:next` is kept only for parity.
- [x] **4 unused-var lint warnings** — `prisma/seed.ts` (`tags`, `city`, `state`) and
      `src/app/api/contacts/[id]/route.ts` (`tags`). Resolved. Verified 2026-12-08:
      `npx eslint src prisma` exits **0 with zero output** across the whole project,
      not just these files.
- [x] **Dashboard consolidation** — done in v0.14.10. `src/app/page.tsx` is now a
      66-line shell delegating to `DashboardShell`, which unites all 23 previously
      unreachable components across 5 value-ranked sections (27 sub-tabs), code-split
      per tab. Verified rendering in a real browser (v0.14.13).

## ✅ Completed (Session 2026-08-13, v0.5.0)

- [x] **MCP server** — `/api/mcp` exposes 10 CRM tools to external AI agents (JSON-RPC 2.0, MCP spec)
- [x] **Workflow engine** — conditional if/then automation (5 triggers, 5 actions)
- [x] **Workflow Builder UI** + **HyperNexus Guide UI**
- [x] Inbound communications endpoint (fires `communication_received` workflows)
- [x] Expanded NL intents (list_properties, list_tasks, get_contact)
- [x] MCP_TOKEN auth for external agents

## ✅ Completed (Session 2026-08-12, v0.4.0)

- [x] Expand Prisma schema + migration
- [x] Authentication (JWT + bcrypt, login/register/logout/me)
- [x] Contact management (CRUD + search + filters + pagination + detail page)
- [x] CSV import/export
- [x] Router vault integration + tiered fallbacks
- [x] **Actual LLM execution** (OpenAI/Anthropic/Gemini/DeepSeek/Qwen)
- [x] **HyperNexus workflow engine** (NL commands → CRM actions)
- [x] **Pipeline kanban** (drag-and-drop)
- [x] **Task management** (CRUD + priorities + completion)
- [x] **Property management** (MLS CRUD + UI)
- [x] **Team management** (invites + commission + roles)
- [x] **Campaign management** (drip steps + activate/pause)
- [x] **Email verification** (token-based)
- [x] **Password reset** (forgot/reset flows)
- [x] **Social OAuth** (connect/callback for 5 platforms)
- [x] **Rate limiting** (auth, router, HyperNexus)
- [x] **PostgreSQL support** (adapter auto-select)

## Verification Baseline (2026-12-06, v0.14.1)

| Check | Result |
|-------|--------|
| `npx vitest run` | ✅ 59/59 tests, 8 files |
| `npx eslint` | ✅ 0 errors, 4 warnings |
| `npx tsc --noEmit` | ✅ 0 errors |
| `npm run build` | ✅ 51 routes, middleware manifest populated |
| `scripts/qa-audit.mjs` | ✅ PASS — 7 pages + 27 API routes |
| Cross-tenant IDOR probe | ✅ spoofed-tenant → 403 on all 4 previously-vulnerable routes |

## Telephony & Verification Backlog

- [ ] Implement database tables for telephony states, call logs, and transcriptions.
- [ ] Open WebRTC websocket endpoints for bi-directional audio streams.
- [ ] Connect the upcoming LEADG AI voice dialer architecture.
- [ ] Complete frontend visual verification using Playwright.

## ✅ Dashboard Consolidation (reconciled 2027-01-01, v0.14.78)

Previously quantified on 2026-12-08 via editor-bundled `knip` when 24 of 33
`src/components/*.tsx` files appeared unmounted. Consolidated in v0.14.10–0.14.78:
`DashboardShell` now exposes all 5 sections and mounts every panel on disk.

- [x] **Zero unmounted UI components** — verified 2027-01-01 across all 57
      `src/components/*.tsx` files (0 unreachable/orphan components).
- [x] **Action buttons wired truthfully** — 0 dead `onClick` stubs, 0 raw
      `alert()`/`confirm()` calls, 0 raw `/api/` hrefs, 0 icon buttons missing
      accessible labels.
- [ ] **Optional CI `knip` check** — deferred deliberately; `knip` is not a
      dependency of this repo and does not model Next.js App Router conventions
      without custom ignore rules (see note above).

## Dependency hygiene (2026-12-08)

Two phantom dependencies found — imported but never declared, working only via hoisting
from another package's transitive tree. Both fixed (`@eslint/eslintrc`, `dotenv`).

- [x] Wire `resend` / `twilio` for real delivery — real HTTP transports shipped
      (`3b96dac`, v0.14.77) with env + encrypted Vault credential lookup; live
      sends await Robert supplying Resend/Twilio keys (see P1 above).
- [ ] Keep `knip` exemptions in `knip.jsonc` commented. A bare `ignoreDependencies`
      list is what a future maintainer will "clean up" into a broken build.
