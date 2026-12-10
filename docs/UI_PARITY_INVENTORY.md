# UI Parity Inventory — living element map

> Per `docs/UI_PARITY.md` rule 5 ("Inventory before interface"): no surface is declared parity
> until its inventory section exists and every row has exactly one status.
> **Our side is measured** (from source as of v0.67.158 — `src/components/dashboard/SidebarNav.tsx`,
> 46 nav labels / 5 groups). **Competitor side is market-pattern level** (the established
> real-estate CRM conventions of Follow Up Boss, kvCORE, Sierra Interactive, Wise Agent,
> LionDesk, Real Geeks, CINC, BoomTown) — rows needing live-competitor confirmation carry
> `VERIFY:` notes. Nothing here is presented as verified against a competitor account.
>
> **Companion artifact:** `docs/PARITY.md` (the parallel lane's surface-level matrix — Leads,
> Deals/pipeline, Campaigns rows). Rule: element-level rows live HERE; surface-level summaries
> live THERE; the two must not contradict (cross-referenced, never duplicated blindly).

Status legend (one per element):
- `PARITY` — the competitor-standard slot exists and renders by default.
- `FLAGGED` — capability is unique-to-us or superior; kept built and tested, hidden by default
  behind the UI switch (`src/lib/ui-mode.ts`) per the standing directive.
- `MISSING` — a competitor-standard slot we lack; must be built (never silently absent).
- `NOT-ADOPTED` — deliberately not matched, with the reason recorded.

---

## Wave 1 — Global navigation (sidebar, measured 2026-12-09)

Condensed view of the 7-field taxonomy (meaning/purpose merged; appearance/description are the
sidebar standard: icon + label rows under group headings, left rail, 256px, persistent).

### Core CRM (top of rail — highest-frequency actions first, matching competitor ordering)

| Our item | Competitor slot (pattern) | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Command Center | Dashboard / Home (all 8) | The landing overview: what to do now | Live metrics, queue, shortcuts | `PARITY` slot; our variant is superior → register as FLAGGED variant at parity wave |
| Leads & Contacts | Leads / Contacts (all 8) | The core record list + detail | Search, filter, detail, actions | `PARITY` |
| Tasks | Tasks / Action plans (FUB, kvCORE, Wise) | Follow-up accountability | List, complete, schedule | `PARITY` |
| Deals Pipeline | Deals / Pipeline (FUB, kvCORE, BoomTown) | Transaction progression | Kanban/stages, value tracking | `PARITY` |
| Contracts | Transactions (kvCORE, Sierra) | Contract lifecycle | eSign docs, status | `PARITY` |
| Unified Inbox | Inbox / Conversations (FUB, LionDesk) | One place for all comms | SMS/email/voicemail threads | `PARITY` (ours aggregates more channels → superior variant FLAGGED) |

### Outreach & Marketing

| Our item | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Marketing Hub | Marketing section (all) | Marketing landing | Overview + entry points | `PARITY` |
| TSF Master Bundle | *(none — courses/LMS)* | Training content | Course delivery | `FLAGGED` (unique-to-us — hidden by default) |
| Trust Funding Course | *(none — LMS)* | Training content | Course delivery | `FLAGGED` (unique-to-us) |
| Drip Campaigns | Campaigns / Drip (FUB, LionDesk, Wise) | Automated nurture | Sequences, triggers | `PARITY` |
| Marketing Studio | *(none — creative suite)* | Asset creation workspace | Templates, export | `FLAGGED` (unique) |
| Publishing Calendar | Social/calendar posting (kvCORE) | Scheduled content | Calendar of posts | `PARITY` |
| Social Connections | Social accounts (kvCORE, LionDesk) | Account linking | OAuth connect, publish | `PARITY` |
| AI Content Gen | AI assistant copy (kvCORE, FUB) | Generate copy | Prompts → copy variants | `PARITY` (ours superior → FLAGGED variant) |
| Media Studio | Media library (Sierra) | Manage media | Upload, organize, reuse | `PARITY` |
| SMS Text Codes | *(none — keyword marketing (LionDesk))* | SMS keyword capture | Code → auto-reply flows | `FLAGGED` (superior; competitor-adjacent exists) |
| Canva Designs | *(none — design integration)* | Canva-created assets | Import/manage designs | `FLAGGED` (unique) |
| Objection Handling | *(none — AI coaching)* | Script/practice coaching | Scenarios, best responses | `FLAGGED` (unique) |

### Properties & Data

| Our item | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Listings | Listings (all) | Active property inventory | List/map, manage | `PARITY` |
| Lead Map | Lead map view (Real Geeks, Sierra) | Geographic lead view | Map of leads/pins | `PARITY` |
| Foreclosures | *(data feed — BoomTown/CINC have distressed data via partners)* | Distressed-property feed | Search, track, alert | `FLAGGED` (our depth is superior; competitor slot is partner-fed) |
| Data Quality | *(none — data hygiene tools are ops-facing)* | Record hygiene | Dedup, validate | `FLAGGED` (unique) |
| Property Data | Property records (kvCORE, Real Geeks) | AVM/record enrichment | Comps, history, values | `PARITY` |
| Investment Calculators | Calculators (Real Geeks, CINC buyer tools) | Investment math | ROI/mortgage/cashflow | `PARITY` (ours superior → FLAGGED variant) |
| Data Imports | Import tools (Wise, FUB) | Bulk bring-in | CSV/Excel import | `PARITY` |

### Intelligence

| Our item | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Reporting & Analytics | Reports (all) | Performance insight | Dashboards, exports | `PARITY` |
| Leaderboard | Leaderboards (BoomTown, kvCORE teams) | Team motivation | Rankings, contests | `PARITY` |
| Audit Trail | *(none — compliance/liability log)* | Chain of custody | Who-did-what log | `FLAGGED` (unique — our liability-protection differentiator per IDEAS.md) |

### Automation & AI

| Our item | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Workflows | Action plans / workflows (FUB, kvCORE) | Guided automation | Multi-step flows | `PARITY` (ours = guided wizards → superior variant FLAGGED) |
| Listing Entry | Listing onboarding (Sierra transactions) | Guided listing setup | Wizard intake | `PARITY` |
| Offer Draft | Offer tools (kvCORE transactions) | Draft offers | Wizard → documents | `PARITY` |
| Agent Studio | *(none — AI agent builder)* | Build AI agents | Config, deploy | `FLAGGED` (unique) |
| AgentCore Console | *(none — agent orchestration)* | Agent ops console | MCP/agent control | `FLAGGED` (unique) |
| AI Avatar Video | Video messages (LionDesk video, kvCORE AI video) | Avatar-led video | Generate, send | `PARITY` (ours superior → FLAGGED variant) |
| Approvals | *(none — governance gates)* | Human-in-loop gates | Review, approve | `FLAGGED` (unique) |
| Segments | Smart Lists (FUB) | Saved dynamic lists | Filter → segments | `PARITY` |

### Platform

| Our item | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Agent Websites | Agent sites/IDX (Real Geeks, Sierra) | Public agent sites | Build, publish | `PARITY` |
| Client Portal | Client portal (kvCORE, Sierra, FUB) | Client-facing space | Search, collaborate | `PARITY` |
| Live Portal View | *(none — preview-as-client)* | See what clients see | Impersonated preview | `FLAGGED` (unique) |
| Website Builder | Site builder (kvCORE, Real Geeks) | Edit site content | Sections, themes | `PARITY` |
| Partners | Partner portals (kvCORE teams) | Partner access | Roles, shared records | `PARITY` (enforcement is P2-open — honest disclosure applies) |
| Integrations | Integrations (all) | Third-party connections | Connect, configure | `PARITY` |
| Settings | Settings (all) | Account + workspace config | Tabs, preferences | `PARITY` |
| Sync Queue | *(none — ops/sync monitoring)* | Watch data syncs | Queue health | `FLAGGED` (unique) |
| Document Vault | Document storage (kvCORE, FUB) | File storage | Upload, organize | `PARITY` |
| Help Center | Help/support (all) | Self-serve help | Docs, contact | `PARITY` |

**Wave 1 totals (46 items):** PARITY 29 · FLAGGED 17 · MISSING 0 · NOT-ADOPTED 0.
No competitor-standard nav slot is missing — the gaps run the other way (our unique layer,
correctly hidden by default per the directive).

## Wave 1b — Dashboard shell (CommandCenter) — MEASURED 2026-12-09

Source: `src/components/dashboard/CommandCenter.tsx` (1,364 lines). The shell is a **unified
command center** — one page consolidating every tool behind section cards (the directive's
"consolidate all dashboard functions onto one unified page"). Structure: h1 + filter
("Filter Command Center tools") + console layout-mode toggle + "More information" tooltips per
section header.

### Shell chrome elements

| Element | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Unified tool directory (one page) | *(none — competitors use sidebar nav + separate pages)* | Every capability reachable from one surface | Section cards → tool entries (78) | `FLAGGED` (superior information architecture — hidden by default per directive; parity layer renders the standard sidebar+pages layout) |
| Section grouping (4 + 8 sub-projects) | Dashboard widget grouping (FUB/kvCORE cards) | Clustered concepts | Collapsible sections | `PARITY` (grouping concept standard; ours is denser → superior variant FLAGGED) |
| "Money Now" priority section | *(none — no competitor leads with a revenue-urgency section)* | Highest-value actions first | Revenue-urgent tools surfaced first | `FLAGGED` (unique — our value-first ordering) |
| Filter tools | Global search (FUB command bar) | Find any tool fast | Type-to-filter | `PARITY` |
| Console layout mode | View toggles (list/grid — kvCORE) | Density control | Switch layout | `PARITY` |
| "More information" tooltips | Info icons (all) | Context on demand | Hover/focus help | `PARITY` (directive Section 5 tooltips mandate — matches) |

### Section inventory (78 tool entries; representative mapping)

| Section | Representative entries (ours) | Competitor slot | Status |
|---|---|---|---|
| Money Now | Lead Intake & Routing, Deal Pipeline, TSF Master Bundle, Unified Inbox, AI Co-Pilot & Console, Investment & Net-Sheet Calculators | *(none — unique urgency-ranked section)* | `FLAGGED` |
| Outreach & Marketing | Smart Plans & Drip Campaigns, SMS Sign Riders & Text Codes, Voice Calling & Accent Morphing, Objection Handling Playbooks, Mass Segment Outreach, Team Chat | Campaigns/drip (FUB/LionDesk), dialer (kvCORE/BoomTown) | Mixed: drip/dialer/mass-outreach `PARITY` (ours superior → FLAGGED variants); SMS riders, accent morphing, objection playbooks `FLAGGED` (unique) |
| Marketing & Content Studio | Marketing Studio, Unified Marketing & Funnels Hub, INSTA GEN AI Package Creator, Publishing Calendar, Media Studio (Photo → Video), AI Avatar Presenter Videos, SEO & Blog Creator, Social Studio & Fair-Housing Check, Canva Design Studio, Social Account Connections | Social/content marketing (kvCORE, LionDesk) | Calendar/social-connections `PARITY`; AI package creator, fair-housing check, Canva studio, photo→video `FLAGGED` (unique/superior) |
| Pipeline, Contacts & Contracts | Leads & Contacts Directory, Dynamic Segments, Contracts & E-Signature, Document Vault, Referral Partners Network | Leads/segments/transactions (all) | `PARITY` (referral network superior → FLAGGED variant) |
| Properties, MLS & Distressed Data | Listings Inventory, Foreclosure Intake Pipeline, Property Data & RESO Lookup, Data Quality & Hygiene, Bulk CSV / Excel Imports | Listings/property data (all); distressed data (partner-fed) | Listings/property/imports `PARITY`; foreclosure pipeline, data hygiene `FLAGGED` (superior depth) |
| Workflows, AI Agents & Approvals | Guided Workflows Hub, MLS Listing Entry Wizard, Offer Draft Wizard, Agent Studio, Human-in-the-Loop Approvals | Action plans/transactions (FUB, kvCORE, Sierra) | Wizards `PARITY` (guided form superior → FLAGGED variants); Agent Studio + HITL approvals `FLAGGED` (unique) |
| Analytics, Gamification & Audit | Reporting & Market Trends, Team Leaderboard & Badges, Immutable Audit Trail | Reports (all), leaderboards (BoomTown) | Reports/leaderboard `PARITY`; audit trail `FLAGGED` (unique) |
| Websites, Portals & Unified Settings | Outbound Sync Queue, Unified Settings Console (All 11 Tabs), Universal CRM Sector & Language Provisioning, Universal CRM Public Showcase & Configurator | Settings (all), sites/portals (kvCORE/Real Geeks) | Settings `PARITY`; sync queue, sector/language provisioning, public configurator `FLAGGED` (unique) |
| 8 Integrated Sub-Projects | contentplanner, foreclosure, legacyleads, leadg, aicrm, prototype, angelagent, media-workflow | *(none — white-label sub-apps)* | `FLAGGED` (unique architecture — surfaced per-tenant by design) |

**Wave 1b totals:** shell chrome — PARITY 4 · FLAGGED 2 · MISSING 0. Tool-entry level: the
competitor-standard capabilities (leads, pipeline, inbox, campaigns, dialer, listings,
reports, sites, settings) are all present → `PARITY` slots with superior variants flagged;
the unique layer (Money Now ranking, AI suite depth, fair-housing check, audit trail,
provisioning, sub-projects) is `FLAGGED` per the standing directive. **MISSING: 0.**

## Wave 2 — Leads (list + detail) — MEASURED 2026-12-09

Sources: `src/components/LeadTableClient.tsx` (2,693 lines) + `src/components/LeadDetailLayoutClient.tsx` (3,404 lines).

### Lead list

| Element | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Columns: Name, Contact Info, Pipeline, Tags, Owner, Agent, Actions | Lead list columns (all 8 — name/stage/owner/last-activity standard) | The record scan-line | Sortable table rows | `PARITY` (owner+agent dual-column is team-aware — superior variant FLAGGED) |
| Saved views ("AI Intake Leads", "Expired, Buyer", "June Zillow Leads"…) | Smart Lists (FUB) / saved filters (kvCORE) | Reusable segment views | Save named filter sets | `PARITY` |
| Score filter ("Min Score") | Lead scoring filters (kvCORE, BoomTown) | Prioritize hot leads | Numeric threshold | `PARITY` |
| Location search (city/zip/street) | Location filters (all) | Geographic narrowing | Text search | `PARITY` |
| Tag filter + #hashtag search ("#hot, #investor, #june-2025") | Tags (FUB, Wise) | Ad-hoc segmentation | Comma/tag search | `PARITY` (hashtag syntax superior → FLAGGED variant) |
| Paste-import (Zillow/Realtor contact details) | *(none — manual paste-import parsers)* | Fast lead capture from portals | Paste → parsed records | `FLAGGED` (unique capture speed) |
| Bulk actions (the honest-UI set) | Bulk actions (FUB, kvCORE) | Multi-record operations | Real server actions only | `PARITY` (honest-UI policy: fake successes removed v0.67.134) |

### Lead detail

| Element | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Tabs: Overview, Properties, Searches, Transactions & Deals, Documents, Automations & Plans, Communications Dialer | Lead detail tabs (FUB: contact/tasks/notes; kvCORE: activity/properties/transactions) | The full relationship record | Tabbed panels | `PARITY` (Searches + Automations & Plans + integrated Dialer tabs superior → FLAGGED variants) |
| Activity stream filters: All, Notes, Calls, Emails, SMS, System, Docs, 📌 Pinned | Activity feeds (all) | Auditable history | Filterable timeline | `PARITY` (Pinned + System/Docs filter depth superior → FLAGGED variant) |
| Contact fields (Home, Cell Phone 1, Personal Email, Work Email, + additionalPhones) | Contact info blocks (all) | Reach the person | Multi-phone/email persistence | `PARITY` (additionalPhones P1-persistence fix v0.67.133 — matches FUB's multi-phone) |
| Communications Dialer (in-detail) | Dialer (kvCORE, BoomTown, LionDesk) | Call from the record | Click-to-call, logging | `PARITY` |

**Wave 2 totals:** PARITY 12 · FLAGGED 5 (variants/unique) · **MISSING 0**.
`VERIFY:` competitor saved-view and scoring semantics against live accounts before the leads
parity layout wave.

## Wave 3 — Deals/pipeline, Tasks, Calendar — MEASURED 2026-12-09

Sources: `src/app/dashboard/deals/page.tsx` (204 ln), `tasks/page.tsx` (205 ln),
`calendar/page.tsx` (222 ln), `DealDetailLayoutClient.tsx` (845 ln), `AddDealModal`/`AddTaskModal`.
Cross-referenced against the lane's surface rows (`docs/PARITY.md` "Deals/pipeline" — its
DONE rows cover deal-requirements/stakeholders; see the Artifact Map in UI_PARITY.md).

| Element | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Deal pipeline stages (offer → closing) | Deal stages (FUB, kvCORE, BoomTown) | Track transactions through stage gates | Stage-board + stage.label columns | `PARITY` |
| Deal requirements & stakeholders | Transaction checklists (kvCORE, Sierra) | Keep deals compliant & staffed | Requirement lists, party roles | `PARITY` (lane-verified rows in PARITY.md) |
| Deal timelines | Transaction timelines (kvCORE) | Deadline discipline | Milestone dates | `PARITY` |
| "About this section" tooltips (all 3 surfaces) | Info icons (all) | Context on demand | aria-described help | `PARITY` (Section 5 mandate satisfied) |
| Tasks: create/assign/track, due dates, priorities | Tasks (FUB, Wise, kvCORE) | Team accountability | CRUD + assignment | `PARITY` |
| Task linking (leads, deals, contacts) | Task relations (FUB) | Context on every task | Record links | `PARITY` |
| Task search + filters | Task filters (FUB) | Find fast | Search box | `PARITY` |
| Publishing Calendar (drag-drop, optimal posting times) | Social/calendar (kvCORE, LionDesk) | Content scheduling | Calendar view, platform posting | `PARITY` (optimal-time hints superior → FLAGGED variant) |

**Wave 3 totals:** PARITY 7 · FLAGGED 1 · **MISSING 0**. **Fourth consecutive zero-gap wave.**
Note: `/dashboard/calendar` is the *Publishing* (content) calendar — measured from its own
tooltip — not an appointment calendar; the task/appointment duty lives in Tasks + the lead
detail activity stream. `VERIFY:` competitor transaction-timeline semantics live.

## Wave 4 — Marketing (campaigns, funnels, social) — MEASURED 2026-12-09

Sources: `campaigns/page.tsx` (64 ln), `marketing/page.tsx` (246 ln), `social/page.tsx`
(391 ln), `marketing/text-codes/`, `marketing-studio/`. Cross-ref: PARITY.md v3 Campaigns rows.

| Element | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Campaigns list/manager | Campaigns (FUB, LionDesk, Wise) | Run nurture at scale | CRUD, enrollment | `PARITY` (SIMULATION sends honesty guard noted in PARITY.md rows) |
| Public Lead Funnels | Landing/funnel pages (kvCORE, Real Geeks, BoomTown) | Capture leads from marketing | Funnel pages + forms | `PARITY` |
| Marketing and Growth Hub | Marketing home (kvCORE) | One place for growth tools | Section of tools | `PARITY` |
| Connected Accounts (social OAuth) | Social connections (kvCORE, LionDesk) | Publish under real identities | Link/unlink platforms | `PARITY` |
| Add Connection flow | Social connect flows (all) | Guided linking | Platform picker + OAuth | `PARITY` |
| SMS Text Codes (marketing/text-codes) | Keyword marketing (LionDesk adjacent) | Sign-rider capture | Code → auto-reply flows | `FLAGGED` (unique depth) |
| Marketing Studio / INSTA GEN / Media Studio (photo→video) / AI Avatar / SEO & Blog / Fair-Housing Check / Canva Studio | *(partially — AI copy exists in kvCORE/FUB; the rest unique)* | The creative suite | Generate/transform content | `FLAGGED` (unique/superior — per wave-1 nav rows) |
| Drip Campaigns | Drip sequences (FUB, LionDesk, Wise) | Automated nurture | Sequences + triggers | `PARITY` |

**Wave 4 totals:** PARITY 7 · FLAGGED 1+ (creative suite as one cluster) · **MISSING 0**.
**Fifth consecutive zero-gap wave.** `VERIFY:` competitor funnel-builder depth (kvCORE landing
pages vs ours) live. NOTE: the live FeatureModeToggle (v0.67.159+, lane-shipped) is the
runtime switch for these FLAGGED clusters — parity presentation ↔ enhanced tier, per doctrine.

## Wave 5 — Reporting & Analytics — MEASURED 2026-12-09

Sources: `reporting/page.tsx` (475 ln), `leaderboard/page.tsx` (80 ln), `audit/` (Audit Trail —
wave 1 FLAGGED as unique).

| Element | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Reports & Analytics home | Reports (all 8) | Performance at a glance | Dashboard of report widgets | `PARITY` |
| Market Trends | Market reports (kvCORE, Sierra) | Local market intelligence | Trend charts | `PARITY` |
| Leads by Status / Deals by Stage | Pipeline reports (FUB, kvCORE) | Funnel health | Distribution charts | `PARITY` |
| Recent Activity feeds | Activity reports (all) | What just happened | Live activity roll-ups | `PARITY` |
| Agent Leaderboard (leads converted, deals closed, revenue) | Leaderboards (BoomTown, kvCORE teams) | Team motivation + ranking | Per-agent metrics | `PARITY` |
| Immutable Audit Trail (`/dashboard/audit`) | *(none — compliance/liability log)* | Chain of custody | Who-did-what log | `FLAGGED` (unique — wave-1 row, cross-ref) |

**Wave 5 totals:** PARITY 5 · FLAGGED 1 · **MISSING 0**. **Sixth consecutive zero-gap wave.**
`VERIFY:` competitor report custom-builder depth (kvCORE custom reports vs ours) live.

## Wave 6 — Settings / White-label branding — MEASURED 2026-12-10

Sources: `src/components/dashboard/SettingsTabs.tsx` (11 tabs measured: integrations,
ai-models, voice, email, branding, sector-pack, team, routing, ai-memory, mcp, folders),
`src/components/settings/BrandingSettings.tsx` (8 fields + live preview),
`src/components/settings/TeamSettings.tsx` (ROLE_RANK 100→20),
`src/lib/branding.ts` (`WorkspaceBranding`, `sanitizeColor`, fail-closed defaults),
standalone deep routes under `src/app/dashboard/settings/`.
NOTE: prose in `SettingsTabs.tsx`, `settings/page.tsx`, and `help-center/page.tsx` said "10
domains" — source reality is **11**. Count fixed in this wave (honesty/measure-from-source rule).

| Element | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Settings Hub (single-page, 11 domains) | Account/Team Settings (all 8) | One place to configure the workspace | Inline tabs + `?tab=` + `#hash` sync; standalone deep routes preserved | `PARITY` |
| Lead & MLS Integrations | Integrations / MLS (kvCORE, Sierra, CINC) | Wire external feeds | MyPlusLeads hourly sync, RESO MLS, partner connectors, relist alerts | `PARITY` |
| AI Model Keys | *(none — vendor AI settings vary)* | Provider credentials for AI | Gemini / OpenAI / DeepSeek / custom endpoint keys | `FLAGGED` (unique multi-provider depth) |
| Voice & Speech | Dialer settings (LionDesk, FUB) | Outbound voice stack | TTS/STT provider, accent morphing, call recording, transcript→timeline | `FLAGGED` (accent morphing unique) |
| Email & SMTP | Email settings (all 8) | Send identity + auth mail | AWS SES / SMTP / Resend, test dispatch, magic-link auth | `PARITY` |
| Branding / White-label | White-label / brand (kvCORE, BoomTown teams) | Brokerage identity on client-facing surfaces | name, logo URL, primary+accent color pickers, portal slug (`/portal/<slug>`), email footer, phone, address; role-gated OWNER/BROKER/ADMIN; `PUT /api/branding`; fail-closed `sanitizeColor` | `PARITY` |
| White-label render surfaces | Branded pages (kvCORE, BoomTown) | Clients see the brokerage, not us | Client portal `/portal`, e-sign `/sign/*`, campaign email footers inherit workspace branding | `PARITY` |
| Universal Sector & Language | *(none — multi-vertical rare in RE CRM)* | Tenant vertical + locale provisioning | 8 sector packs, 16 languages incl. RTL, generation UX, United Beats add-ons | `FLAGGED` (unique/superior) |
| Team & Roles | Team management (all 8) | Hierarchy + access | Invite, roles (OWNER 100 > ADMIN 90 > BROKER 80 > ASSOCIATE_BROKER 60 > REALTOR_AGENT/AGENT 40 > OFFICE_MANAGER 20), temp password reveal, reset, remove; last Owner protected | `PARITY` |
| Lead Routing | Lead routing / assignment (FUB, kvCORE, BoomTown) | Auto-assign inbound leads | Round-robin + source-based rules via `RoutingRulesWidget` | `PARITY` |
| AI Memory | *(none)* | Control co-pilot retention | Retention windows, personalization toggle, brokerage instructions, export/clear | `FLAGGED` (unique) |
| MCP Server | *(none — IDE/agent tool exposure)* | External AI agent access | Scoped CRM tools (leads, tasks, search, workflows) with permission controls | `FLAGGED` (unique) |
| Folder Monitoring | *(none — MLS photo auto-import)* | Watched folders → records | Network share / MLS download dir watch + auto-classify photos/PDFs | `FLAGGED` (unique) |

**Wave 6 totals:** PARITY 7 · FLAGGED 6 · **MISSING 0**. **Seventh consecutive zero-gap wave.**
All eleven settings domains inventoried; unique clusters (AI Memory, MCP, Folder Monitoring,
Sector pack, AI Model Keys, Voice accent) stay behind the FeatureModeToggle per doctrine.
`VERIFY:` competitor white-label depth (kvCORE/BoomTown white-label packages vs our 8 branding
fields) live with owner's competitor logins.

## Wave 7 — Mobile shell — MEASURED 2026-12-10

Sources: `src/components/dashboard/MobileNav.tsx` (48 ln), `src/app/dashboard/layout.tsx`
(`hidden md:flex` sidebar + `md:hidden` MobileNav mount), responsive classes across
dashboard surfaces (`md:`/`sm:`/`lg:` grid + flex reflows). No separate native app /
WebView shell in `src/` — mobile is a responsive web wrapper over the same client.

| Element | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Hamburger + drawer nav | Mobile nav (FUB app, kvCORE, Sierra mobile web) | Access the full CRM on small screens | Full-height drawer reusing exact `SidebarNav` (desktop `>= md` never renders button) | `PARITY` (superior: drawer shows full nav, not a stripped mobile menu) |
| Nav close-on-navigate + Escape | Mobile nav dismissal (all) | Leave the drawer cleanly | `pathname` change closes; `Escape` closes; `aria-expanded` / `aria-label` present | `PARITY` |
| Responsive dashboard shell | Mobile web layout (all 8) | Same tools, smaller viewport | `hidden md:flex` sidebar, `md:hidden` mobile chrome, `md:`/`lg:` grid reflows across leads, campaigns, workflows, settings, calculators | `PARITY` |
| Command palette on mobile | Search on mobile (FUB) | Fast tool jump | `⌘K` hint hidden on small screens (`md:hidden` "Search" label); palette itself reachable | `PARITY` |
| Native mobile app (iOS/Android) | Native apps (FUB, kvCORE, LionDesk, BoomTown) | Push + offline-first phone CRM | **Not built** — responsive web only. NOT-ADOPTED for now (web wrapper is the mobile surface); re-evaluate after first paying pilot | `NOT-ADOPTED` |

**Wave 7 totals:** PARITY 4 · FLAGGED 0 · **MISSING 0** (native app is `NOT-ADOPTED`, not missing
by silent absence). **Eighth consecutive zero-gap wave.** SidebarNav reuse means mobile and
desktop can never drift apart — that is the wave-7 structural win.

Remaining inventories: **none** — all surfaces inventoried (nav, dashboard shell, leads,
deals/tasks/calendar, marketing, reporting, settings/white-label, mobile). Next phase: parity
LAYOUT waves per surface, then innovation-flag registration polish.
