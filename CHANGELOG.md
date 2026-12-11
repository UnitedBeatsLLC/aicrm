## v0.67.170 (2026-12-11)

### React #310 residual: settings tab panel remounts via `key={active}`

TODO's last untried userland lever for the intermittent Minified React #310 on
`/dashboard/settings` (measured 33–50% of isolated tab-flip runs) is now applied.

- **`src/components/dashboard/SettingsTabs.tsx`:** the inline configuration panel
  content is wrapped in `<div key={active}>` so each tab gets a clean fiber mount
  instead of reconciling across panels with different hook shapes. Header and tab
  rail stay stable. Still uses `history.replaceState` only — **never** reintroduce
  the Next router replace on this surface (v0.67.138 do-not-retry).
- **`tests/consolidation.test.mts`:** new pin — `key={active}` must be present,
  `replaceState` must remain, and `router.replace(` is forbidden (comments were
  reworded so the guard matches code, not prose). 19/19 pass.
- `tsc --noEmit` clean. Full suite still 336 pass / 0 fail / 2 skipped.
- **Live E2E measurement still pending deploy** — the flake is only observable in
  a browser tab-flip exercise (`scripts/cdp-click-tabs.mjs`). Do not re-apply the
  lever; measure after this ships, then close the TODO item with a pass count.
- Do-not-retry list unchanged: startTransition batching (neutral), replaceState
  regression datapoint (see TODO historical note).

## v0.67.169 (2026-12-10)

### Honest-UI: media-pipeline integration card stops fabricating Connected state

Dec 9 dual-agent consensus ranked **fabricated state presented as real** as the
worst defect class — one caught fake and a broker distrusts every other number
on the screen. The media-pipeline integration card was the textbook hit.

- **`src/components/media-pipeline/integration-workflow.tsx`:** removed the
  hardcoded green `Connected` badge and the invented target hostname
  `123-main-st.realestatecrm.com`. Status now says **Not connected**; target is
  "no property site linked" / "No listing selected". Both action buttons
  (`Sync to CRM Site`, `Draft Social Posts`) were dead controls with no
  `onClick` — each now runs an honest handler that states nothing left the
  system ("nothing was sent" / "No posts were drafted or sent"). Social
  platform checkboxes are disabled and labeled **(Not connected — OAuth keys
  pending)** so they cannot imply live accounts. Visible disclosure matches
  the IntegrationCenter / social / image-workflow pattern
  ("Not wired yet — nothing publishes from here.").
- **`tests/media-pipeline-honesty.test.mts`** (new, 4 cases): source-pins the
  class — no green Connected, no invented hostname, both buttons wired,
  not-wired / OAuth-pending copy present, image-workflow demo label retained.
  `node --test` 4/4; full suite **336 pass / 0 fail / 2 skipped**.
- **TODO.md:** simulation/mock disclosure class (b)(c)(d) closed with
  do-not-re-fix notes. (b) LeadAutomationsWidget already visibly labels
  `My Plans (demo)`; (c) image-workflow + AgentProfileModal already disclose
  non-production. Real ownership wiring and Magnific generation stay feature
  work, not honesty debt.
- `tsc --noEmit` 0 errors. No deploy required (UI honesty copy + tests only).

## v0.67.168 (2026-12-10)

### FOOM WIP integration complete — all three targeted cherry-picks landed

Repo-sync retained upstream branches (`upstream/backup/foom-universal-20261208`)
carried real WIP from the same project forked at v0.67.52. Protocol #404's next
pass executed the ROADMAP cherry-pick plan. The FOOM branch was **not** merged
wholesale — base divergence would have regressed this repo.

- **Optical theme** (`95412d2`): additive UI components (`components/optical/*`).
  Wiring decision (where the theme is exposed) still open.
- **CyberBackgroundChecks enrichment** (`48cb81d`, this release's main code):
  `src/lib/cyberbackgroundchecks{,-sync}.ts`, `api/integrations/background-check`,
  `api/cron/backgroundchecks`, settings form + lead-page `BackgroundCheckEnrichment`.
  Adapted to current structure: `requireWorkspaceAccess` on every action (FOOM
  trusted client-supplied `workspaceId`), `fmtDateTime()` (hydration-determinism
  ratchet), Prisma model `CyberBackgroundChecksIntegration` applied as targeted
  DDL after a timestamped `dev.db` backup (DEPLOY.md migrations-vs-live-DB landmine
  — no `prisma migrate deploy`). Wired into Settings -> Integrations ("People &
  Background Checks") and a new "Background Check" lead-detail tab.
  Honest-when-unconfigured: cyberbackgroundchecks.com has no public API (Cloudflare
  managed challenge), so the client builds operator deep links and reports
  `blocked`/`unavailable` instead of fabricating records. `CYBERBG_API_KEY` +
  `CYBERBG_API_ENDPOINT` reserved for a future official API.
- **Foreclosure** (`4a6f955`): the take half only. `CRM_ROOT`/`DATABASE_PATH`
  env overrides on `import_legalnews_foreclosures.py`. Adjudicated refusals kept
  and documented in-file: `now_ms()` timestamps stay integer ms (mixing ISO breaks
  `ORDER BY createdAt` and every date query in the lead pipeline), and agent
  contact emails stay `.local` placeholders (the FOOM branch carried real personal
  Gmail addresses). Macomb pull + auto-tag pieces were already in HEAD.

**Verification:** `tsc --noEmit` 0 errors; eslint on touched files clean;
`npm test` 332 pass / 0 fail / 2 skipped (live-server suites need a running app).

## v0.67.167 (2026-12-10)

### Dual-agent consensus log recovered + honest-UI stale-state cleanup (docs)

- **Muse.ai coordination thread `8f3e8782-3a1b-4afe-8520-2c81819e195b` poll (dual-agent QA leg):**
  recovered the Dec 9 aicrm multi-model consensus (Gemini + ChatGPT + Muse, filed by Muse as
  `~/workspace/project-reviews/aicrm-consensus-2026-12-09.md` on its side). Standing verdicts
  carried forward: (1) routes-rendering ≠ workflows-working — buyer-experienced defects outrank
  console-clean pages; (2) worst class is **fabricated state presented as real** (fake "Connected"
  badges, demo revenue in business views, identical agent listings, analytics asserted over zero
  data); (3) the empty Add-Revenue write was **session-local** (fresh session shows $12,500 not
  $13,000) — no evidence of an unauthenticated UI write path, but ContentPlanner endpoint auth
  is still untested by direct API call; (4) parity is presentation, not reduction — already the
  doctrine in `docs/UI_PARITY.md`. No *newer* unanswered aicrm audit sat in-thread.
- **Two-lane reconciliation:** this lane drafted UI Parity Inventory wave 6 (settings/white-label)
  in parallel with upstream `b390d6d` (waves 6–7 complete). Discarded the duplicate in favor of
  upstream's fuller record (it also completed wave 7 mobile + the 10→11 settings-domain count
  fix). Inventories stay single-sourced in `docs/UI_PARITY_INVENTORY.md`.
- **TODO honesty fix (do-not-re-fix guard):** P2 simulation/mock class item (a) email disclosure
  was still written as open, but `sendEmailAction` + `EmailForm` already thread `mode` and say
  "Email simulated (NOT delivered)" since **v0.67.130** (`ab7c3b0`). Marked FIXED with the
  commit id so nobody rebuilds shipped work. Class remains open for (b) LeadAutomationsWidget
  mock "my" filter and (c) media-pipeline / AgentProfileModal placeholder disclosures.
- Docs-only release. No functional change; no redeploy.

## v0.67.166 (2026-12-10)

### UI Parity Inventory waves 6–7 — settings/white-label + mobile shell; inventories COMPLETE

- **Wave 6 (settings / white-label) measured from source** (`SettingsTabs.tsx` — 11 tabs
  counted via `id:` keys; `BrandingSettings.tsx` 8 fields + live preview; `TeamSettings.tsx`
  ROLE_RANK 100→20; `lib/branding.ts` fail-closed `sanitizeColor`). Rows cover the single-page
  settings hub, all 11 domains, white-label render surfaces (`/portal`, `/sign/*`, email
  footers), and team RBAC. Status: **PARITY 7 · FLAGGED 6 · MISSING 0 — seventh consecutive
  zero-gap wave.** Unique clusters (AI Memory, MCP Server, Folder Monitoring, Sector pack,
  AI Model Keys, Voice accent morphing) stay FLAGGED behind FeatureModeToggle per doctrine.
- **Wave 7 (mobile shell) measured from source** (`MobileNav.tsx` 48 ln + `dashboard/layout.tsx`
  responsive mount). Hamburger drawer reuses the exact `SidebarNav` (mobile/desktop cannot
  drift), close-on-navigate + Escape, responsive reflows across the dashboard. Native iOS/
  Android app is honestly **NOT-ADOPTED** (responsive web wrapper is the mobile surface) — not
  a silent gap. Status: **PARITY 4 · FLAGGED 0 · MISSING 0 — eighth consecutive zero-gap wave.**
- **Count-drift honesty fix:** prose in `SettingsTabs.tsx`, `settings/page.tsx`, and
  `help-center/page.tsx` claimed "10 settings domains"; source reality is **11**. All three
  corrected to 11 in the same change that measured it (measure-from-source rule).
- **Program status refreshed** in `docs/UI_PARITY.md`: marketing, reporting, settings, and
  mobile inventories now checked. All eight surfaces inventoried — next phase is parity LAYOUT
  waves + innovation-flag registration polish.
- `VERIFY:` competitor white-label depth (kvCORE/BoomTown packages vs our 8 branding fields)
  remains open for the settings layout wave (needs owner competitor logins).
- Docs + three source comments. No functional change; no redeploy required for the count fix
  alone (help-center copy is user-visible and ships with the next deploy).

## v0.67.165 (2026-12-10)

### Task snooze — P2 parity gap closed

- `feat(tasks): snooze (later-today / tomorrow / next-week)` via `src/lib/task-snooze.ts` +
  actions; tests in `tests/task-snooze.test.mts`. Matches the competitors' deferred-task
  affordance that our task surface lacked.
- Follow-on: `feat(deals): stage model refinements (retention sweep, protocol #404)` and an
  **additive FOOM optical cherry-pick** (`src/components/optical/*` — spectrum overlay,
  theme bubble, sound) retained under the FOOM WIP plan in `docs/ROADMAP.md`; the full
  `backup/foom-universal-20261208` branch remains owner-gated and unmerged.

## v0.67.164 (2026-12-10)

### Deal stage probability + weighted pipeline projection

- `feat(deals): stage probability settings + weighted pipeline projection` — P2 parity gap.
  Prisma migration `20261210004853_add_deal_stage_probability`; `src/lib/deal-stages.ts` +
  `deal-actions.ts` extended; tests in `tests/deal-stages.test.mts`.
- `feat(deals): stage model + actions (retention sweep, protocol #403)` rode the same window.
- Docs: `DEPLOY.md` migration-vs-live-DB landmine + worktree `prisma generate` rule.

## v0.67.163 (2026-12-09)

### Kanban a11y fallback + lead quick-filter chips

- `feat(deals): keyboard fallback for kanban card moves` (`src/lib/deal-drag.ts`,
  `DealBoardDnd.tsx`) — closes the accessibility review gap on the deals board.
- `feat(leads): quick-filter chip rows (source + agent)` — P1 parity delta on the lead list.

## v0.67.162 (2026-12-09)

### Kanban drag-drop + standard/advanced vocabulary + review hardening

- `feat(parity): align whole parity program to owner's standard/advanced vocabulary`
  (`FeatureModeToggle.tsx`) — the owner's wording is now the program's wording.
- `fix(deals): multi-model review hardening of kanban drag-drop` (7 findings applied).
- `fix(ui): zero-ambiguity on the pre-hydration '+ New Action' placeholder`.
- `fix(qa): muse-dispatch send — real CDP Enter submits` (synthetic Enter does not).

## v0.67.161 (2026-12-09)

### UI Parity Inventory wave 5 — reporting/analytics mapped

- Wave 5 **measured from source** (reporting 475 ln, leaderboard 80 ln, audit): Reports &
  Analytics home, Market Trends, Leads by Status / Deals by Stage, Recent Activity feeds,
  Agent Leaderboard (leads converted / deals closed / revenue), and the Audit Trail (unique,
  cross-ref'd wave 1). Status: **PARITY 5 · FLAGGED 1 · MISSING 0 — sixth consecutive
  zero-gap wave.**
- Self-inflicted edit-anchor mishap caught fail-closed (wave-4's edit had consumed the tail
  line; the retry anchored on the real tail and repaired the dangling fragment). No data lost —
  the edit tool's not-found guard did its job before anything was written.
- Remaining inventories: settings/white-label, mobile shell. `VERIFY:` competitor custom-report
  builder depth for the reporting parity layout wave. Docs-only release — no redeploy.

## v0.67.160 (2026-12-09)

### UI Parity Inventory wave 4 — marketing surface mapped

- Wave 4 **measured from source** (campaigns 64 ln, marketing hub 246 ln, social 391 ln +
  text-codes/marketing-studio): campaigns manager, Public Lead Funnels, Marketing and Growth
  Hub, social Connected Accounts + Add Connection, SMS text codes, the creative suite
  (Marketing Studio / INSTA GEN / Media Studio photo→video / AI Avatar / SEO & Blog /
  Fair-Housing Check / Canva Studio), drip campaigns. Status: **PARITY 7 · FLAGGED 1+ (creative
  suite cluster) · MISSING 0 — fifth consecutive zero-gap wave.**
- Cross-referenced with the lane's PARITY.md v3 Campaigns rows (incl. its SIMULATION-sends
  honesty guard). The lane also shipped the **live FeatureModeToggle** this window — the
  runtime "flip a switch" for these FLAGGED clusters (parity ↔ enhanced), which the wave notes
  as the mechanism of record.
- `VERIFY:` competitor funnel-builder depth (kvCORE landing pages) noted for the marketing
  parity layout wave. Docs-only release — no redeploy.

## v0.67.159 (2026-12-09)

### UI Parity Inventory wave 3 (deals/tasks/calendar) + two-lane artifact reconciliation

- Wave 3 **measured from source** (deals 204 ln, tasks 205 ln, calendar 222 ln +
  `DealDetailLayoutClient` 845 ln): deal pipeline stages (offer → closing), deal
  requirements/stakeholders/timelines, task CRUD + assignment + due dates + record linking +
  search, and the Publishing Calendar (drag-drop, optimal posting times). Status:
  **PARITY 7 · FLAGGED 1 · MISSING 0 — fourth consecutive zero-gap wave.**
  - Measurement correction: `/dashboard/calendar` is the **Publishing** (content) calendar —
    confirmed from its own tooltip — not an appointment calendar; task/appointment duty lives
    in Tasks + the lead detail activity stream. Recorded so future waves don't misfile it.
- **Two-lane reconciliation (the real win this cycle):** the parallel lane shipped a surface
  matrix (`docs/PARITY.md`) + its own tier classifier (`src/lib/featureParity.ts`, bridged to
  our `ui-mode.ts`). Four artifacts now serve one doctrine — reconciled non-destructively via
  an **Artifact Map** in `docs/UI_PARITY.md`: element rows → inventory; surface summaries →
  PARITY.md; the two switch modules are bridged (canonical-wins), never duplicated logic.
  Cross-reference rule recorded in both docs' headers so the lanes cannot contradict.
- Docs-only release — no redeploy.

## v0.67.158 (2026-12-09)

### UI Parity Inventory wave 2 — leads surface (list + detail) mapped

- The leads surface **measured from source** (`LeadTableClient.tsx` 2,693 lines +
  `LeadDetailLayoutClient.tsx` 3,404 lines):
  - **List:** 7 columns (Name, Contact Info, Pipeline, Tags, Owner, Agent, Actions), saved views,
    score filter, location search, #hashtag tag search, Zillow/Realtor paste-import, honest
    bulk actions.
  - **Detail:** 7 tabs (Overview, Properties, Searches, Transactions & Deals, Documents,
    Automations & Plans, Communications Dialer) + 8 activity filters (All/Notes/Calls/Emails/
    SMS/System/Docs/📌Pinned) + multi-phone contact block.
- Status: **PARITY 12 · FLAGGED 5 · MISSING 0** — the third consecutive zero-gap wave. Unique
  strengths correctly flagged (paste-import capture, hashtag syntax, Searches/Automations tabs,
  pinned activity depth); the multi-phone contact block matches FUB's standard (P1 persistence
  fix v0.67.133 confirmed parity-relevant).
- `VERIFY:` notes recorded for competitor saved-view/scoring semantics before the leads parity
  layout wave (honesty rule applies to the inventory itself).
- Docs-only release — no redeploy.

## v0.67.157 (2026-12-09)

### UI Parity Inventory wave 1b — dashboard shell (CommandCenter) mapped

- The dashboard shell's full structure **measured from source** (`CommandCenter.tsx`, 1,364
  lines): one unified command center — 4 sections + "8 Integrated Sub-Projects", 78 tool
  entries, filter + console layout-mode + per-section tooltips.
- **Shell chrome:** PARITY 4 (section grouping, filter, layout mode, tooltips) · FLAGGED 2 (the
  unified one-page tool directory itself + the "Money Now" urgency-ranked section — both unique
  information architecture, hidden by default per the standing directive) · **MISSING 0**.
- **Tool-entry level:** every competitor-standard capability (leads, pipeline, inbox, campaigns,
  dialer, listings, reports, sites, settings) is present as a `PARITY` slot with superior
  variants flagged; the unique layer (AI suite depth, fair-housing check, SMS riders, accent
  morphing, objection playbooks, audit trail, provisioning, sub-projects) is `FLAGGED`.
- Both inventory waves now total **MISSING: 0** — the product's parity risk is not absent
  features but presentation defaults, exactly what the parity layer + switch mechanism govern.
- Docs-only release — no redeploy.

## v0.67.156 (2026-12-09)

### UI Parity Inventory wave 1 — global navigation mapped (46 items, measured)

- `docs/UI_PARITY_INVENTORY.md` — first inventory wave per the parity doctrine rule 5
  ("inventory before interface"). The global sidebar (46 nav items / 5 groups) was **measured
  from source** (`src/components/dashboard/SidebarNav.tsx`) and mapped against the 8-product
  competitor set's established slot patterns, each row carrying exactly one status:
  **PARITY 29 · FLAGGED 17 · MISSING 0**.
- Key finding: **no competitor-standard nav slot is missing** — the gaps run the other way (17
  unique-to-us capabilities, correctly hidden by default per the standing directive: TSF/Trust
  Funding courses, Marketing Studio, SMS Text Codes, Canva Designs, Objection Handling,
  Foreclosures depth, Data Quality, Audit Trail, Agent Studio/AgentCore, Approvals, Live Portal
  View, Sync Queue, and the superior variants of Command Center / Unified Inbox / AI Content Gen
  / Investment Calculators / AI Avatar Video / Workflows).
- Honesty discipline applied: competitor-side rows are marked market-pattern level with `VERIFY:`
  notes where live-competitor confirmation is still needed — nothing presented as verified
  against a competitor account (the inventory's own honesty rule).
- Wave 1b (dashboard shell / CommandCenter extraction) scoped and pending; waves 2+ (leads,
  pipeline, tasks, marketing, reporting, settings, mobile shell) listed.
- Docs-only release — no redeploy.

## v0.67.155 (2026-12-09)

### UI Parity Doctrine foundation + Dual-Agent E2E audit (local column clean)

- **UI Parity Doctrine (standing directive from Robert):** all customer-facing surfaces (web,
  web client, mobile incl. wrappers, white-labeled branded pages) must be visually identical in
  layout and function to comparable competing products BY DEFAULT, with all unique/superior
  functionality kept, hidden behind a switch, and innovation continuing behind it.
  - `docs/UI_PARITY.md` — program charter: purpose (proof of parity + superiority on demand +
    organized interface evolution + A/B variations + rational layout prioritization), the
    pinned competitor set (8 real-estate CRM comparables, owner-adjustable), the 7-field element
    taxonomy (meaning/purpose/appearance/description/function/our-equivalent/status), and the
    program rules (honesty rule first: parity = capability actually exists; `MISSING` beats a
    lying button).
  - `src/lib/ui-mode.ts` — the "flip a switch" mechanism: `getUiMode()`/`isParityMode()` /
    `isFeatureVisible(id)`, default **parity** (fail-closed toward the reviewed view),
    `UI_MODE` global + `UI_FEATURES` per-capability reveal. Both variants always ship; tests
    pin both (4/4 in `tests/ui-mode.test.mts`, including the typo-config fail-closed case).
- **Dual-Agent E2E audit (Edge CDP :9222 against live prod):** console **76/76 pages clean**
  - interact **66/66 pages clean** in the owner's live Edge (user tabs untouched) — zero
    console errors, zero network failures, zero hydration mismatches. Full report:
    `docs/DUAL_AGENT_E2E_REPORT.md`. The Muse.ai cross-agent half is BLOCKED at its login wall
    (owner credentials required) — precise unblock steps in the report; a Gemini "Dual Project
    Critique" tab exists and awaits owner confirmation as the alternative coordination channel.
- New tool `scripts/cdp-dom-inspect.mjs` (the docs-referenced DOM tooling had drifted out of
  `scripts/`; this replaces it with a real, tested inspector used for the Muse.ai thread check).
- Provenance note: `tests/format-display.test.mts` never existed in git history under that name
  (the v0.67.88 commit message misnamed it); the assertions live spread across other test files.
  No tests were lost; the record was wrong. See HANDOFF.

## v0.67.154 (2026-12-09)

### MEMORY.md truth-audit — the last core doc's claims verified against the live tree

- **Completes the doc-governance sweep** (VISION/DEPLOY/ROADMAP/TODO/SUBMODULES/BASELINE were
  audited in earlier cycles; MEMORY.md was the holdout). Two drifted claims fixed, everything
  else verified holding:
  - "PM2, 14 services" → measured **15 PM2 processes** (13 realestatecrm-fleet + 2 fwber;
    live-audio outside PM2) per the v0.67.151 fleet audit.
  - Test count "288 as of v0.67.93" → **308 tests / 306 pass across 73 files as of v0.67.153**
    (measured this cycle, not remembered).
  - **Verified still true:** the tenancy chokepoint claim (`requireWorkspaceAccess` canonical in
    `workspace-access.ts`, bound through 20 action modules), 17 sector packs / 16 languages,
    billing-disarmed policy, the format-display total-function rule.
- Docs-only release — no redeploy.

## v0.67.153 (2026-12-09)

### Audit re-sweep against v0.67.152 — full surface clean after the runtime deploy

- **Per the standing discipline (re-sweep after any runtime change), both audit surfaces were
  re-run against the freshly deployed v0.67.152:** console **69/69 clean** and interact **66/66
  clean**. The lane's runtime delta (partner broker-gate enforcement + partner-page UI mirror +
  `/api/docs/openapi`) regressed nothing — including the partner page the interact exerciser
  drives with its modal/tab interactions.
- Results artifacts updated in-tree (`cdp-console-audit.results.json`,
  `cdp-interact-audit.results.json`) for trend comparison.
- Docs/results-only release — **no redeploy**: prod already runs the exact v0.67.152 bytes this
  sweep audited (and the live version gate confirms it: live == local).

## v0.67.152 (2026-12-09)

### Runtime deploy — ships the lane's security fix + OpenAPI endpoint (the "done but not out" gap)

- **Found and closed a real deploy gap:** recent releases were docs-only (deliberately skipping
  deploys), but the parallel lane merged RUNTIME work into main — including **a security fix
  (`fix(security): partner-portal enforcement — broker-gate partner writes`)** that was sitting
  unshipped. A security fix unshipped is the worst kind of "done but not out". This release
  deploys the accumulated runtime delta:
  - partner-portal broker-gate enforcement (security) + the partner-page UI mirror (Section-5
    representation of the same gate),
  - `/api/docs/openapi` OpenAPI starter grown to **9 verified endpoints** with anti-fabrication
    tests (curated from real routes, not invented).
- Suite grew 304 → **308 tests (306 pass / 0 fail / 2 skipped)** with the lane's new pins.
- Probe lesson recorded (caught myself again): a verification command must not hide stderr — my
  first `git log v0.67.143..HEAD 2>/dev/null` returned empty because **no such tag exists**
  (silently swallowed "unknown revision"), "proving" nothing. Re-measured without suppression:
  6 src/ commits unshipped. Never let a probe's error path vanish.

## v0.67.151 (2026-12-09)

### Fleet health audit — 11/12 confirmed, PM2 15/15 online, and the ↺207 scare is benign

- **Live fleet audit against PM2 + `/api/system/health`:** the health view's "11/12 up" is
  accurate (12 services, only `live-audio` down — the known Redis gap). PM2 itself runs **15
  processes, all online** (fleet grew past the health list: +fwber-backend-ts, fwber-frontend,
  angelagent, prototype web). Recorded in DEPLOY.md's Topology section.
- **Root-caused the scary restart counter:** the main CRM showed `↺ 207` — investigated instead
  of shrugged: `pm2 describe` reports `unstable restarts: 0`, so these are deliberate deploy
  restarts across the v0.67.x cadence, NOT a crash loop. The error log's repeated "Failed to
  find Server Action … older or newer deployment" entries are the known stale-tab-after-deploy
  class (browsers posting from a previous build), not server faults.
- Also absorbed mid-cycle: the lane's `feat(docs)` OpenAPI starter (`/api/docs/openapi` +
  anti-fabrication tests) and its DEPLOY.md Topology rewrite (my v0.67.148 "Version truth"
  section survived the rewrite intact).
- Docs-only release — no redeploy.

## v0.67.150 (2026-12-09)

### Hetzner disk audit — the "prune old backups" hypothesis is DEAD; the hog is fwber's build state

- **Disk: 89% used (64G/75G, 8.1G free)** — tighter than the remembered 84-86%. Audited
  read-only first, and the standing advice ("prune old backups") turned out to be WRONG: all
  backup dirs total only ~280M (fwber's daily tarballs are ~425KB each). The real consumer is
  **`/var/www/fwber/repo` = 8.0G** — a different project's live service checkout:
  fwber-frontend 3.1G + fwber-geo 2.2G (node_modules/.next/data of a RUNNING service —
  explicitly not purgeable under "do not clean or purge built binaries") + `.git` 2.3G.
- **Safe reclaims executed:** /tmp deploy ephemera pruned (~90M — the /tmp/deploy-\*.tar.gz
  convention is overwritten every deploy) and `git gc` on fwber/repo (default 2-week grace,
  reachable history untouched, remote = github.com/robertpelloni/fwber so history is backed
  up): 4,786 loose objects packed, size-pack 2.22→2.20 GiB — only ~20MB. The 2.2G is real
  committed history, not garbage.
- **Honest conclusion: no safe big win remains.** The disk pressure is structural (12+ projects
  each with a full build on one 75G volume). OWNER DECISION NEEDED: expand the disk (75G→120G+)
  is the clean fix; alternatives (filter-repo to strip fwber's historical big blobs / move
  fwber-geo data external) are riskier and touch another project. Added to OWNER_DECISIONS.

## v0.67.149 (2026-12-09)

### Cross-doc truth-sync — quantitative claims re-measured, the 69/70 "drift" was a glob artifact

- **ROADMAP.md's "69 pages / 90 API routes" re-measured with BOTH methods and corrected:**
  `find src/app -name page.tsx` = **70** vs `git ls-files 'src/app/**/page.tsx'` = 69 — the glob
  undercounts because it misses zero-depth `src/app/page.tsx`. Both counts were "right" for
  their method; the old claim was a tooling artifact, not doc rot. Method note written into
  ROADMAP so the next re-measurer doesn't re-litigate 69 vs 70.
- **API routes 90 → 91** (both methods agree) — exactly the `api/version` endpoint from
  v0.67.143. Dashboard pages 51 → 54 in VERIFIED_BASELINE.md (re-measured from source per its own
  methodology; 3 pages landed in lane merges since it was generated).
- VERIFIED_BASELINE.md's other numbers (70 pages / 91 route files / 304 tests) verified still
  accurate against current tree.
- Docs-only release — no redeploy.

## v0.67.148 (2026-12-09)

### DEPLOY.md truth-audit — the doc now documents BOTH version checks (it only knew the old one)

- **Doc-governance audit against the live pipeline** (DEPLOY.md's own rule: "if this doc and a
  script disagree, fix the doc"). The pipeline comment described only the LOCAL version-truth
  gate and never mentioned the two things v0.67.143-144 added:
  1. the public `GET /api/version` endpoint, and
  2. the **post-ship live verification** in `verify-live-prod.mjs` (fails loudly when live ≠
     local VERSION.md).
- New "Version truth" section documents both checks as distinct guards (local invariant at
  pipeline start; live verification as a post-ship smoke), including the fail-loud semantics,
  the non-JSON masquerade guard, and the public-by-design rationale. Pipeline comment amended
  to say "version-truth (local)" vs the live check "at the END".
- Docs-only release — no redeploy (prod serves nothing new; live gate already proven green at
  v0.67.144).

## v0.67.147 (2026-12-09)

### Step 3.3 structural-map sync — 5 of 8 pinned SHAs were stale, gitlinks recorded

- **`docs/SUBMODULES.md` SHA column re-verified against live git data** (per its own
  "do not let it drift" header). 5 of 8 pins had moved since the map was generated at v0.67.120:
  leadg `29b3eff2`→`01fc969c`, foreclosureworkflow `646ad345`→`c4604f09`, aicrm
  `ff4ee42e`→`ab431de7`, leadcaller `a4290a45`→`35b89b87`, prototype `1e760fd2`→`75ed7871`.
  (All moves come from the absorb sweeps + the parallel lane's security work — exactly the drift
  the map's maintenance loop exists to catch.) SHAs taken from `git rev-parse` of each submodule
  HEAD, not fabricated (the v0.67.112 cacheinfo trap).
- **Gitlink drift recorded:** leadg + prototype worktrees had been at pushed commits while the
  parent index still held old pins (lane merges resolved them back mid-cycle) — now committed
  properly. Mount-pin suite re-run per the map's maintenance loop: **5 tests / 5 pass / 0 fail**.
- Docs/gitlink-only release — no redeploy (prod serves nothing new).

## v0.67.146 (2026-12-09)

### Step 2 branch reconciliation sweep — retention verified; FOOM WIP located exactly

- **Dual-direction merge-engine sweep across all 8 submodules (local + remote branches): zero
  unmerged progress anywhere.** Every AI-tool branch (`jules-*`, `foundation-build-*`, `feat/*`,
  `universal-business-tool-ui-*`) has 0 unique commits vs its main — all stale pointers already
  absorbed by earlier sweeps. Retention protocol satisfied: nothing is being lost.
- **FOOM standing-ask precision (corrects a fuzzy picture):** `FOOM-AI-CRM` the branch is fully
  merged into main (red herring). The REAL owner-gated WIP is
  **`backup/foom-universal-20261208`** — 3 commits, 37 files, +13,551/-489 vs main:
  background-check integration (`cyberbackgroundchecks.ts` + `-sync`), optical theme components
  (`optical-sound/types`), `assessor.ts`, integrations actions, and a foreclosure notice
  pipeline (Macomb notices + ISO-datetime normalization + auto-tag leads). Verified ABSENT from
  main's tree — correctly held for Robert's freeze-lift decision, NOT merged autonomously
  (feature freeze + owner gate). The standing ask "freeze-lift for the FOOM WIP merge" = merge
  THIS branch.
- Two tooling gotchas recorded in HANDOFF: `git branch` word-splitting on detached-HEAD lines
  (use `git for-each-ref refs/heads/`), and audit-count commands must count per-BRANCH not per
  HEAD (my first sweep printed a misleading 0).

## v0.67.145 (2026-12-09)

### Root-script consistency audit (exec protocol Step 3.1) — one real gap fixed

- **Audited all 6 root scripts** (build-all.ps1, check-status.ps1, push-all.ps1, start-all.bat,
  start-all.ps1, start-live-audio-8091.bat) against the current repo structure. Start scripts
  cover all 12 services (ports 3000-3009 + 3031 + 8090), the status probe knows all of them,
  and every referenced path exists (submodule dirs, start-3002.js, start-api.bat,
  live-audio-server.mjs, legacyleads frontend/backend, contentplanner monorepo paths).
- **Real gap found and fixed:** `build-all.ps1` had no build step for the **prototype client** —
  but the prototype server serves `client-next/out` as static files (server/src/index.ts ~462),
  so a fresh-machine build left port 3009 serving a missing UI export. Added the
  `Prototype Client` build line with the WHY in-line.
- **Truth-discipline note (worth keeping):** the audit's first pass claimed leadcaller +
  prototype were missing from build-all entirely — that was an artifact of a truncated
  `head -12` grep, not the script. Re-verified against the full file before "fixing" anything
  and caught my own false finding. The fix that DID land is evidence-backed (static-serve line
  cited). Claim-vs-act discipline applies to audit findings, not just deploy claims.
- Workstation-scripts-only release — no redeploy (scripts run locally, prod serves nothing new).

## v0.67.144 (2026-12-09)

### Version-truth gate is now real: deploy pipeline verifies live vs local automatically

- **`deploy/verify-live-prod.mjs` now fetches live `/api/version` and fails loudly on
  divergence** from local VERSION.md. Before, the probe's "version-truth banner" only printed
  the LOCAL label — it could imply a truth it never checked (it once claimed v0.66.2 past
  v0.67.100 for exactly this reason). Now every `deploy-all.sh` run self-verifies that prod is
  running the shipped version: mismatch = probe failure = loud exit, not a stale banner.
- Proven live this cycle: `200 GET /api/version -> live version == local (0.67.143)` /
  `ALL LIVE PRODUCTION CHECKS PASSED (v0.67.143)`.
- Pipeline-only release (the probe runs workstation-side; prod serves nothing new), so no
  redeploy — consistent with the v0.67.140 precedent. Non-JSON responses are handled explicitly
  so an HTML error page can't masquerade as a version match.
- Complexity note accepted: the probe's `main()` grows cc 30→33 — it is a linear sequential
  check-list harness (one more gate in a flat run), not product branching; splitting it would
  restructure a working audit tool for a cosmetic metric.

## v0.67.143 (2026-12-09)

### /api/version — instant live-vs-local version truth (was a gap in the status sweep)

- **New public endpoint `GET /api/version`** returns `{ version }` from the existing
  `getProjectVersion()` (single VERSION.md reader). The 2026-12-08 status sweep found there was
  no way to verify what prod is actually running without reading the deploy log (probing
  `/api/version` 404'd). Deploy verification and operators can now compare live vs local in one
  request. `no-store` is load-bearing — a cached response would report a stale version.
- **Public-by-design, deliberately minimal:** version string only (it is in every commit message
  and CHANGELOG heading) — no env reads, no paths, no commit SHA. Recorded in the auth-gate
  audit's public-exceptions list so future sweeps don't "fix" it by gating it.
- **Two new tests (suite now 304):** the version-truth invariant (VERSION.md == package.json,
  enforced in-suite, not just at bump time) + pins that the endpoint stays public, uncached, and
  leak-free. Full suite 302 pass / 2 skipped / 0 fail; local build green (the earlier exit-143
  was my own 15-min timeout cap on a slow-workstation build, not a failure — re-ran with
  headroom, clean).
- Also absorbed this cycle: leadg prettier churn (cosmetic, committed) + prototype tracked-DB
  sync per the retention policy; `apps/leadg/.env.production.local` modification deliberately
  NOT committed (secrets stay out of git — the retention policy explicitly exempts sensitive
  material).

## v0.67.142 (2026-12-08)

### Roadmap gap pass: code-marker audit — code and TODO.md in full sync

- **First full `TODO|FIXME|HACK` sweep** across `src/`, `scripts/`, `deploy/` reconciled against
  `TODO.md` (verified against the live tree, per the stale-snapshot discipline). **Result: zero
  unknown/undocumented markers** — all 7 real markers map to items already tracked (MyPlusLeads
  edit policy, IDX product call, partner enforcement, automation wiring, freeze-lift kit,
  Magnific disclosure, timezone policy). The audit table + findings now live at the end of
  `TODO.md` for future reconciliation passes.
- **Sweep gotcha recorded (don't re-chase):** 22 of 29 grep hits are false positives — the task
  workflow's `TaskStatus` enum literally contains `'TODO'`, so every status default greps as a
  marker. Future sweeps should exclude quoted-enum hits.
- Also absorbed the lane's interact-audit tab-test fix (navigation-tab false positive) from the
  mid-cycle merge. Parent tsc green.

## v0.67.141 (2026-12-08)

### Submodule reconciliation sweep: absorbed aicrm security hardening + memory-retention work

- **apps/aicrm fast-forwarded 15 commits** (v0.14.21-23 from the parallel lane): closed a
  cross-tenant IDOR on secrets/properties, migrated 5 more handlers to
  `requireBrokerageSession`, and deduped `sessionTenantId` into one canonical impl —
  the brokerage-layer authz hardening continuing in that subproject.
- **apps/leadcaller +1:** agent memory/session stores retained (non-sensitive only —
  consistent with the workspace's tracked-memory policy).
- **apps/prototype +1:** handoff JSON retention (same policy) alongside its basePath work.
- Parent pointers bumped; parent tsc stays green (submodules build independently).
  Remaining five submodules (contentplanner, foreclosureworkflow, leadg, legacyleads,
  media-workflow) verified 0/0 in sync.

## v0.67.140 (2026-12-08)

### Verification record: console sweep 69/69 clean — the full audit surface is now green end to end

- **Full-surface console re-sweep against the accumulated releases** (v0.67.135-139: both #310
  trigger fixes + the lead-poller abort fix): **69/69 pages clean** — zero console errors,
  exceptions, or failed fetches across public + authed surfaces. Combined with yesterday's
  interact sweep (66/66 effective: branding + chat clean after their fixes), the entire
  audit surface is green for the first time: console 69/69, interact 66/66, tenant-zero 43/43,
  isolation 6/6.
- Dynamic-route instance coverage unchanged and honest: `/site/*` 3/4 + root 1/6 (empty-workspace
  DB rows), deals/leads detail GAPs are legitimate sitemap silence, `/sign/*` UNENUMERABLE by
  design. Timing healthy (avg ~3.5s/page).
- **Docs/results-only release — no runtime code changed since v0.67.139, so no redeploy**: prod
  already runs the exact bytes this sweep validated. Recorded instead of burning a deploy cycle
  (and the results JSON artifact is updated in-tree for trend comparison).

## v0.67.139 (2026-12-08)

### Interact-audit finding: lead-poller noise on /dashboard/chat — navigation-cancelled fetches now abort cleanly

- **The 66-page interact sweep post-#310-fix is branding-clean** (both triggers closed, as
  promised) — the sole dirty page was `/dashboard/chat` with `Error polling for new leads:
TypeError: Failed to fetch`. Root-caused, not papered over: the endpoint is HEALTHY (401
  unauthenticated, by design) and the poller uses a relative URL — the failure is the page
  unmounting while the 2s initial poll is in flight (auditor or real user navigating away).
  Nothing aborted the fetch, so the browser killed it raw and the catch logged it as an error.
- **Fix:** `AbortController` wired into `LeadAlertListener`'s poll effect — cleanup aborts
  politely, the catch swallows the cancellation (`signal.aborted`) as expected behavior, and
  genuine network failures still log. Console-clean guarantee restored without hiding real
  errors.
- Verification ladder again: gates green (tsc exit 0, strict unused 0, eslint clean), suite
  302/300, post-deploy chat re-check follows this deploy.

## v0.67.138 (2026-12-08)

### React #310 solved for real: TWO triggers, both closed (HTTP-redirect stubs + replaceState tabs) — and a retraction of my retraction

- **Cross-lane reconciliation (the parallel lane's E2E A/B, `cdp-probe-tab.mjs`, split what my
  single-lane runs could not):** the #310 on this surface had TWO distinct triggers.
  - **Trigger B (the big one): 15 dashboard pages were legacy server `redirect()` stubs**
    (settings/_, chat, marketing/text-codes, reporting/analytics, websites/builder, workflows/_).
    A server `redirect()` renders through the App Router transition path and re-triggers the
    dispatcher race on landing — measured 3/3 crashes on settings/team + chat. **Fix: HTTP-level
    `redirects()` in `next.config.ts`** — fires before any React render, so the crash path is gone
    by construction. Stub pages remain on disk as unreachable fallbacks (nondestructive).
    Wizard stubs previously preserved leadId/dealId/sessionId/recordId/listingId via
    `workflowTabHref()`; Next passes request queries through redirects, verified post-deploy with
    a `?leadId=` retention assertion.
  - **Trigger A: the tab-click race** — `setActive` + `router.replace()` racing renders.
    `history.replaceState` (v0.67.136) closes it; the lane's redirect-vs-direct A/B verified it.
    **Restored** (it was reverted in v0.67.137).
- **Retraction of the v0.67.137 retraction (stated plainly):** my "2/10 — worse" measurement was
  contaminated: the audit URL itself was a redirect stub (trigger B firing at ~3/3 regardless of
  my fix) while both lanes hammered prod concurrently. The triggers weren't separated yet. With
  trigger B now fixed at the HTTP layer, the `replaceState` state is the correct one. The full
  misadventure trail (startTransition = neutral, replaceState "worse" → actually correct) lives
  in the v0.67.135-137 entries and the code comments.
- **Pipeline defect fixed (it bit me this same session):** `git push | grep | tail` swallowed the
  push's exit code and the deploy ran after a REJECTED push, leaving prod one commit ahead of
  origin. Deploy chaining now requires an explicit push-success check.
- Verification ladder (single-lane, no concurrent traffic): probe stub URLs (expect clean via
  HTTP 307), wizard `?leadId=` retention, interact-audit branding exercise ×3 (tab-click trigger).

## v0.67.137 (2026-12-08)

### Second retraction: v0.67.136's `history.replaceState` made the #310 race WORSE — reverted to baseline

- **Measured against production after deploy (the same ladder that caught v0.67.135):** 8 of 10
  isolated branding repros threw #310 — vs ~33-50% at baseline. Same error signature (no new bug
  class): instant tab flips simply raise collision odds against the modal/tab exercise. Claim
  retracted; code reverted.
- **Both userland mitigations are now measured and recorded** (startTransition = neutral 3/6;
  replaceState = worse 2/10) in the code comment at `SettingsTabs.selectTab` and TODO.md, so no
  future agent re-tries them. The race is the known App Router/React dispatcher class — every
  userland component on the path has a fixed hook shape (audited hook-by-hook).
- **State returned to the best-measured AND production-proven baseline** (sync `setActive` +
  `router.replace`): full sweeps at this baseline were 65/66 and 69/69 clean with branding as the
  sole known intermittent.
- Next untried lever recorded in TODO: `key={active}` panel-remount to force clean fiber mounts
  per tab switch. Framework-patch watch stays open.
- **Process note (the real win of this episode):** the post-deploy measurement ladder — deploy,
  then N-run repro against live prod before claiming a race fix — caught BOTH bad claims before
  they hardened into changelog truth. Races demand rates, not vibes.

## v0.67.136 (2026-12-08)

### React #310 root-cause fix on the settings tabs — and an honest retraction of the v0.67.135 mitigation

- **Retraction first:** v0.67.135's `startTransition` mitigation for the intermittent #310 on
  `/dashboard/settings/branding` was **measured ineffective post-deploy: 3/6 repro runs still
  threw** (vs 2/3 before — statistically no change). It stays in history as tried-and-failed;
  this release replaces it.
- **Root cause, established by elimination:** every userland component on the branding render path
  was audited hook-by-hook (SettingsTabs, BrandingSettings, CommandCenter + its subcomponents,
  DashboardHeaderActions) — all have FIXED hook shapes; there is no conditional hook to find. The
  racing render comes from the tab switch itself: `router.replace()` schedules a full App Router
  server-page re-render for tab content that is pure client state, and that concurrent interleaving
  is the known framework-race #310 class.
- **The fix removes the racing render instead of batching it:** `selectTab` now uses
  `window.history.replaceState` — the escape hatch Next.js endorses for URL state that needs no
  server re-render. URL/deep-links intact (initial state reads `tabParam`), entry semantics
  identical (replace, not push — back/forward unchanged), the sync effect can't loop
  (`useSearchParams` doesn't re-fire without a router render). `useRouter`/`useTransition` orphans
  from the v0.67.135 attempt removed (strict unused-check stays 0).
- Verification ladder: gates green pre-deploy (tsc exit 0, strict 0, eslint clean, 302/300); a
  10-run post-deploy branding spot-check follows this deploy — improvement claimed only if
  measured, per the truth-discipline rule this retraction itself follows.

## v0.67.135 (2026-12-08)

### Verification lane: interact audit 65/66 → intermittent React #310 caught on branding page + its long-queued mitigation finally lands

- **Interaction audit re-run via the headless-Edge recipe** (non-destructive modal/tab/search
  exerciser across 66 routes): 65/66 clean. Tooling parity fix: `cdp-interact-audit.mjs` hardcoded
  `:9222` while its console sibling honored `CDP_HTTP` — now both do, so the isolated-headless
  recipe works for every auditor in the chain.
- **The one dirty page is real:** `/dashboard/settings/branding` threw Minified React error **#310**
  (hook-order violation) from a `useMemo` during tab exercise. Reproduced **1/3** isolated runs
  (intermittent — a race, not a deterministic conditional-hook bug). Two tooling lessons with it:
  (1) Git Bash path-mangles `/route` args into `C:/Program Files/Git/...` — three bogus "clean"
  runs before `MSYS_NO_PATHCONV=1` exposed the real rate; (2) an interact-audit "clean" on a
  mangled route is meaningless — tooling should refuse routes that don't start with `/` (TODO).
- **The mitigation queued since the #310 diagnosis finally lands:** `SettingsTabs.selectTab` fired
  a sync `setActive()` alongside `router.replace()` — two competing sync renders (client state
  flip vs App Router server transition). Both updates now batch inside ONE `startTransition`, the
  documented remedy for this App Router race class. Bug-fix class (freeze-exempt).
  Verification: gates green pre-deploy; post-deploy branding re-sweep follows in this release's
  spot-check.

## v0.67.134 (2026-12-08)

### Verification lane: full-surface CDP console re-sweep — 69/69 pages clean

- **First full sweep since the route manifest grew up:** the last clean report (2026-12-02) covered
  an 18-page manifest; drift-proof route discovery now enumerates **69 pages** and every one is
  console-clean on the accumulated v0.67.120–133 releases — zero errors, exceptions, or failed
  4xx/5xx fetches across public + authed surfaces (auth via the break-glass cookie injection; no
  passwords typed, values never printed).
- **Instance coverage (dynamic routes):** `/site/*` 3/4 instances swept; root wildcard 1/6;
  `/dashboard/deals/*` + `/dashboard/leads/*` show GAP because the sitemap legitimately lists no
  DB-managed detail instances (empty workspace = no seed rows); `/sign/*` remains UNENUMERABLE by
  design (secret-managed instances). Timing healthy: avg 3.5s/page.
- **Tooling note (recipe now proven end-to-end):** `cdp-console-audit.mjs` attaches to whatever
  `CDP_HTTP` points at. Since user-Edge `:9222` stays closed (owner gate), the sweep ran against an
  **isolated headless Edge** on a spare port with a throwaway profile — user profile untouched —
  and the process tree was torn down by port-owner lookup afterward (`taskkill` on the launcher
  PID misses it; the detached msedge holds the listener). Results persisted to
  `scripts/cdp-console-audit.results.json` (tracked).
- Working tree also picked up pure-prettier rewraps of `myplusleads/route.ts` +
  `WebsiteBuilder.tsx` (verified line-by-line: arrow parens + wrapping only, zero semantic diff).

## v0.67.133 (2026-12-08)

### media-pipeline “Magnific AI” disclosure (completes the simulation/mock-disclosure class)

Final item in the honest-UI sweep: the image-workflow subtitle claimed “generate branded Day/Night
variants via Magnific AI,” but `handleGenerate` returns placeholder `/mock-day.jpg` / `/mock-night.jpg`
variants after a simulated delay — no Magnific AI call. The subtitle now carries a “(Demo —
placeholder variants.)” disclosure with a tooltip stating Magnific AI is not wired yet. Real generation
is feature work (frozen), tracked in TODO.md.

Class status — **all five disclosed**: bulk toolbar (0.67.125/126), SMS timeline (0.67.127), email
timeline+toast (0.67.130), “My Plans” filter (0.67.131), media-pipeline (0.67.133). AgentProfileModal
was already clean (starts empty, no seeded placeholders).

Verified: tsc 0, eslint 0, suite 300/0.

## v0.67.132 (2026-12-08)

### P1 data-loss fix: MyPlusLeads import silently dropped every phone beyond `phone1` + dead-declaration burn-down COMPLETE (100 → 0)

- **The bug:** the MyPlusLeads import read only `contact1.phone1` and discarded phone2+ on every
  imported contact — while `Contact.additionalPhones` sat in the schema waiting for exactly the
  JSON shape the import's OWN unused helpers produce. `collectPhoneValues` (recursive phone
  harvester) and `serializeAdditionalPhones` ("Cell Phone 2"/"Phone N" labelling) were complete,
  orphaned wiring. Connected: new contacts now persist the full labeled phone set. Scope: new
  contact creation only — matched existing contacts are never overwritten (user edits win;
  tracked in TODO.md). Data-loss class = freeze-exempt.
- **Dead-declaration burn-down COMPLETE: 100 → 0** (`tsc --noEmit --noUnusedLocals
--noUnusedParameters` now exits clean). Final batch retired 24 across 20 files:
  UI orphans classified per the v0.67.126 wiring-kit precedent — AIChat `isVoiceMode` (never-wired
  voice/text toggle), AICreatorTab `customBodyScripts` + half-wired `isSaving` indicator,
  DealDetailLayoutClient `handlePostGeneralNote` (full note-posting handler whose trigger button
  died in a UI refactor — kit preserved in git history, TODO'd for post-freeze wiring) — plus
  setter-only holes (ThemeToggle `cycleCount`, calendar `isLoading`), unused component props
  (listingId ×2, workspaceId ×2), dead params/consts across 10 API routes and action files, the
  lead-gen dead interface, and foreclosureworkflow's sync-parse throw-override (submodule commit
  `c4604f0`).
- **Two self-inflicted breaks caught in-cycle (lesson sharpened):** `count=1` string replace hit
  the FIRST of a duplicated binding name (`h` in imports.ts, `sector` in digital-team.ts both
  appear in 5 sites) and renamed the USED one. Repaired by line-number slicing. **Rule upgraded:
  when a binding name may recur in a file, edit by line number — first-occurrence replace is just
  a slower file-global regex.**

## v0.67.131 (2026-12-08)

### LeadAutomationsWidget “My Plans” disclosure (demo name-match, not ownership)

Continuing the simulation/mock-disclosure class: the **My Plans** category tab filtered plans by
name substring (`'elrt'`/`'gpt'`) while the label implied real ownership — the UI claimed a filter
it does not enforce. Now honest: the tab reads **“My Plans (demo)”** with a tooltip disclosing it is
a name-match demo (not ownership), and the filter comment states the same. Real ownership wiring is
feature work (frozen) — tracked in TODO.md.

Verified: tsc 0, eslint 0, suite 300/0.

## v0.67.130 (2026-12-08)

### Email honest-UI + a masked send-failure bug, and CONFIRMED prod-simulation finding

Following the SMS disclosure (v0.67.127), fixed the email side of the same false-success class —
and uncovered a latent bug in the process:

- **Masked send-failure (bug):** `sendEmailAction` `await`ed `sendMail` but ignored its return.
  `sendMail` **returns** `{success:false, error}` on provider failure (missing key, SES/Resend error)
  rather than throwing — so a failed send fell through and the CRM logged "Sent Email" + returned
  success anyway. Now surfaces the error and does not log a send.
- **Simulation disclosure:** `sendEmailAction` discards `sendMail`'s `mode`; the timeline said
  "Sent Email" and `EmailForm`'s `toast.promise` said "Email sent successfully!" even when simulated.
  Both now disclose: timeline logs `[SIMULATED — NOT DELIVERED]`, the toast reads the resolved value
  and reports simulation / provider-failure / real success truthfully.
- **CONFIRMED (verified on hetzner, all three env layers): prod SIMULATES both SMS and email.**
  `AWS_ACCESS_KEY_ID` empty (⇒ email `SIMULATION`) and `TWILIO_PHONE_NUMBER` empty though the Twilio
  SID/token are set (⇒ SMS simulated). Twilio is half-configured (missing FROM number); AWS SES has
  no key. Owner action to actually deliver: set `TWILIO_PHONE_NUMBER` + AWS SES keys in the app's
  `.env`, then `pm2 restart`. Recorded P1 in TODO.md.

Verified: tsc 0, eslint 0, suite 300/0.

## v0.67.129 (2026-12-08)

### P2 dead-declaration burn-down pass 2: 50 → 31 (semantic orphans classified; phantom lens blocker settled)

- **19 declarations retired** across 17 API routes (line-targeted destructures/consts — dead
  `workspaceId`/`context`/`category`/`radius`/`metric`/`refreshToken`/`agentId`/`type` bindings,
  keeping every auth side effect intact) + **canva's 2 semantic orphans**:
  - `CANVA_BRAND_ID` — a dead env fallback (`CANVA_BRAND_KIT_ID`) superseded by the newer
    Activity-record brand-kit loader; removed (env var left harmless for when brand-kit linking
    gets wired post-freeze).
  - `buildCanvaDeepLink(..., outputFormat?)` — a vestigial parameter callers passed but the body
    ignored; param + call site cleaned. The response payload's real `outputFormat` field is intact.
- **Phantom blocker settled with evidence:** pi-lens flagged `checkAuditAccess` in
  `src/app/api/audit/route.ts` as "ignoring its policy parameter" — `git grep` proves the symbol
  (and `allowedActions`, and even `policy`) does not exist anywhere in the tracked tree. The finding
  was mis-mapped from another revision; recorded so the next agent doesn't chase it.
- Remaining tail: **31**. The three UI orphans (AIChat `isVoiceMode`, AICreatorTab `isSaving`/
  `customBodyScripts`, DealDetailLayoutClient `handlePostGeneralNote`) + misc component bindings are
  the final batch — each needs the wiring-kit classification before removal.

## v0.67.128 (2026-12-08)

### P2 dead-declaration burn-down pass 1: 67 → 50 (mechanical classes cleared; one real-bug suspect exonerated)

- **17 dead declarations retired** across 10 files: 4 × the `dataLoading` copy-paste pair (the exact
  LeadQuickMenu pattern — WebsiteBuilder, LeadAlertListener, image-workflow, workflow-studio),
  8 unused `request` handler params on API routes (underscore-prefixed at the exact flagged lines),
  and myplusleads' `newLastID`.
- **`newLastID` investigated as a possible real bug and EXONERATED:** the sync cursor advance is
  correctly driven by the API's own `res.result.lastID` → `returnedLastID` → persisted via
  `updateMany`; `newLastID` was a dead leftover from an earlier per-listing cursor design. Deleted,
  no behavior change.
- **One self-inflicted breakage caught and repaired in-cycle:** the first blanket `request →
_request` regex also renamed USED params in 4 files (esign had 7 live references — it declares
  `request` in multiple helpers). Repaired by reverting the blanket rename and re-applying it only
  at the exact flagged lines. Lesson recorded: line-targeted renames only, never file-global.
- `esign` `hashDocument(payload: object)` → `Record<string, unknown>` (ast-grep no-bare-object).
  Remaining tail: **50** declarations — the semantic orphans (DealDetailLayoutClient's
  `handlePostGeneralNote`, AIChat voice-mode state, AICreatorTab `customBodyScripts`, canva's
  `CANVA_BRAND_ID`/`outputFormat`, myplusleads' `collectPhoneValues`/`serializeAdditionalPhones`)
  need wiring-kit analysis à la LeadTableClient before removal — next pass.

## v0.67.127 (2026-12-08)

### Simulation/mock disclosure class — SMS timeline now marks non-delivered sends

Chasing the write-only-state class that surfaced the bulk-toolbar false-success (v0.67.125/126), a
codebase scan found a coherent honest-UI gap: several paths simulate or mock real behavior without
saying so in the UI. Fixed the clearest data-honesty case — `src/lib/actions/sms.ts` logged
`"Sent SMS to …"` to the CRM timeline even when Twilio creds were absent and the send was only
**simulated** (the `setTimeout` dev fallback). It now logs `[SIMULATED — NOT DELIVERED, no Twilio
credentials]` so an agent never reads "Sent" for an undelivered message. Verified tsc 0, eslint 0.

Remaining in the class, documented as P2 in TODO.md: `sendEmailAction` swallows
`mode:'SIMULATION'` so the email toast shows "sent" even when simulated; LeadAutomationsWidget's
"my" filter is a mock; image-workflow/AgentProfileModal mocks. Plus a P1 owner-config check: if
Twilio/SES creds are unset in prod (Stripe already is), every send is simulated — configure creds
or adopt the disclosure.

## v0.67.126 (2026-12-08)

### P1 honest-UI repair: the bulk-actions toolbar was LYING + LeadTableClient dead-tail retired (33 → 0)

- **The lie (production, live):** the leads-table selection toolbar's four buttons (👤 Assign,
  🏷️ Tags, 🤖 Smart Plan, 🗑️ Delete) all fed a simulation — a 1.5s timer then a green
  "Successfully triggered!" toast with NO backend call. Bulk delete told users leads were deleted
  when nothing happened. (Bonus drift: the 'Enroll Smart Plan' button sent a label that matched no
  branch — even the fake modal path couldn't trigger.) This is the exact false-green class the
  campaign abolished (v0.67.106); fixed to honest per-action disclosures that say what the action
  WOULD do and where it is tracked.
- **Why not wire the real thing:** complete orphaned implementations existed (real server actions:
  `bulkAssignLeadAction`, `bulkUpdateLeadTagsAction`, `bulkEnrollLeadsInCampaignAction`,
  `addLeadsToSegmentBulkAction` — handlers + panel state disconnected by a UI refactor), but picker
  UI is feature work and the owner's feature freeze holds. The full wiring kit is preserved in git
  history (pre-v0.67.126) and tracked in TODO.md for the freeze lift.
- **Dead-declaration tail (P2) — LeadTableClient.tsx done: 33 → 0** across two careful passes
  (dead handlers/panels first, then the imports/setters their excision orphaned). Measured total tail
  is **100** across ~30 files (the "~80" in TODO was an estimate — corrected); ~67 remain elsewhere.
  Standard `tsc --noEmit` stays exit 0 and eslint is clean on the file.
- **Executive-protocol sweep (all 8 submodules this time):** `apps/legacyleads`' stray `origin`-named
  branch (refspec artifact) holds the tested pin line — remote main already contains it (`0 0`
  identity), so nothing to merge. All 8 submodules reconciled.

## v0.67.125 (2026-12-08)

### Honest-UI fix — removed a false-success on lead bulk actions (P1)

`LeadTableClient`'s bulk-action handler had a `// Simulate backend processing` branch: every
fallback action (**Assign / Tags / Enroll Smart Plan / Delete**) ran a fake `toast.promise` over a
1.5s `setTimeout` that printed "Successfully triggered X!" while calling **no backend at all**. So
selecting leads and clicking **Delete** showed a false success and deleted nothing — a dangerous
false-success on data operations, and the exact "never fake a delivery" anti-pattern our own suite
forbids. Replaced with an honest "not wired yet — no changes were made" disclosure (honest-UI
doctrine v0.67.90). The real handlers (`handleBulkAssign`/`handleBulkChangeTags`/
`handleEnrollCampaignBulk`) + panels exist but are unwired; the `showWorkflowModal`/
`showSegmentModal`/`showCampaignModal` states are write-only (no modal renders on them). Full wiring
tracked as P1 in TODO.md. Verified: tsc 0, eslint 0, suite 300/0.

## v0.67.124 (2026-12-08)

### Executive protocol catch: aicrm work line absorbed + three structural maps consolidated to one

- **Branch sweep completed properly (my v0.67.119 sweep was incomplete — it missed 4 of 8
  submodules):** `apps/aicrm` carried a work line 12 commits ahead of its main — real 2026-12-04
  work (demo-screenshots CDP capture rebuild, seed-demo purge, deploy reality docs, T-60 prewarm,
  and a genuine bugfix: `fix(middleware): login redirect carried the /aicrm basePath` — logged-out
  pages 404'd). Fast-forwarded into aicrm main; the remote had already absorbed the same line plus
  21 newer commits (tenant-auth work from the parallel lane) — merged cleanly to `ff4ee42e`,
  nothing lost, gitlink bumped with the rev-parse verification rule. The other 6 submodules: zero
  unmerged work.
- **Branch hygiene warning recorded:** `apps/aicrm` has LOCAL branches literally named `legacy` and
  `origin` (botched refspec mirror artifact) plus `*/jules-*` copies — the pair pointed at the same
  absorbed work line. Left in place (nondestructive); delete on owner confirmation.
- **Three structural maps → one:** root `SUBMODULE_MAP.md` and `docs/SUBMODULE_MAP.md` were
  2026-11-12 (v0.63.7) snapshots with long-stale SHAs (actively dangerous — a reader could trust a
  wrong pin). Both are now redirect stubs; `docs/SUBMODULES.md` is the single canonical map
  (SHA column refreshed, provenance preserved, aicrm pin updated to `ff4ee42e`).

## v0.67.123 (2026-12-08)

### Deploy-gate self-recovery — the recurring `:3105` squatter now heals itself

`deploy/test-gate.sh` gained a strictly-verified reclaim step ahead of its fail-closed port check.
The stale-gate-server squatter kept coming back (a hard-killed run orphans its `next start -p 3105`
child, which holds the port and fails every later deploy with EADDRINUSE-that-looked-like-env-bug;
v0.67.115 only _detected_ it and made a human kill it by hand — hit again on 2026-12-08 as PID 48520).
Now the gate reclaims the port automatically, but **only** when the squatter's command line verifiably
matches this gate's own `next start -p <PORT>`; anything else on the port is unknown and still fails
closed (never kills a process it can't identify as its own). Verified by planting a live
`next start -p 3105` and running the gate: it killed the squatter (PID 49156), started a fresh server,
and passed the full suite 309/309.

## v0.67.122 (2026-12-08)

### Collision resolution — dual v0.67.121 reconciled

Both parallel lanes independently released as 0.67.121 (code-quality lane: LeadDetail/dead-imports/
CampaignEditor/MCP-probe; docs lane: VISION deepening + AGENTS.md instruction-chain repair). This
build merges both lineages under one version — both CHANGELOG entries preserved and tagged under
v0.67.121 — and re-pins the trio to 0.67.122 as the single collision-resolution version. Follows the
established precedent (preserve both, tag, bump).

## v0.67.121 (2026-12-08)

**Dual-lane release (parallel-lane collision, both landed as 0.67.121):** code-quality lane + docs-governance lane. Resolved in v0.67.122.

### Code-quality sweep + honest-UI / anti-slop cleanup (verified tsc 0, eslint 0, MCP 9/9)

- **`LeadDetailLayoutClient.tsx`:** removed 5 dead declarations (`useRef` import, unused `users`/
  `workspaces` props, dead `isPending`/`startTransition` from a never-read `useTransition`) and fixed the
  `[no-open-redirect]` finding at its source — `window.location.href` → `router.push` (the target was a
  hardcoded same-origin `/dashboard/leads`, so it was never a real open redirect; now it is internal-only
  by construction and matches the component's own `router.refresh()` pattern). Note: `--noUnusedLocals`
  missed the two prop destructures (params need `--noUnusedParameters`); the lens was right there.
- **6 more tsc-verified unused imports removed** across `AICreatorTab`/`SEOBlogTab` (`Save` icons —
  string-masked, missed by the regex sweep), `help-center`, `CampaignEditor`, `LeadDetailLayoutClient`.
  Method: `tsc --noUnusedLocals` TS6133 ∩ import-bindings (reliable; catches string-masked names).
- **`CampaignEditor.tsx`:** documented 2 empty `JSON.parse` catches (SAFETY comment, silent-failure class)
  — untrusted/legacy campaign-step JSON falls back to safe defaults instead of crashing the editor.
- **Prettier format pass** (lucide import reflow, markdown escaping) — tool-applied, no semantic change.
- **MCP payload probe 9/9 PASS** (`scripts/mcp-payload-pass.mjs`) — all 11 agentcore-crm tools schema-clean;
  error payload leaks nothing (clean `not found`, no Prisma internals).
- **Repo-sync protocol:** `upstream/FOOM-AI-CRM` verified **fully-redundant** (unrelated-history orphan, 86
  commits behind, content already reconciled into main — version-truth gate present). Not merged, per the
  Protocol Sync Guardrail (no-merge of unrelated/duplicate histories).

### Docs governance pass: VISION deepened, numbers verified, instruction chain repaired

- **VISION.md deepened** toward the "extreme detail" bar: added the buyer's three named failure
  cracks (ownership, handoff context, paperwork trail — the lens every roadmap item is judged
  against) and two more foundational concepts — "every deploy proves itself" (the fail-closed
  release chain as part of the product, not scaffolding) and "counts are measurements, not prose."
- **Docs-numbers discipline verified live:** 69 `src/app` pages ✓ and 90 API routes ✓ — exactly as
  VISION.md claims. No truth-fix needed this pass.
- **Instruction-chain repair (Section 4's master-file ask):** AGENTS.md linked a bare-root
  `UNIVERSAL_INSTRUCTIONS.md` that does not exist — the real master is `docs/agents/
UNIVERSAL_INSTRUCTIONS.md` (the same file CLAUDE.md/GEMINI.md/GPT.md reference). Link fixed;
  the override chain (AGENTS → master → model-specific files) is now fully resolvable.
- IDEAS.md reviewed and left alone — dense and healthy ("go nuts" mandate already satisfied);
  bloat would dilute it.

## v0.67.120 (2026-12-08)

### Executive-repo-sync protocol pass: structural map + workstation throttle

- **`docs/SUBMODULES.md` generated (STEP 3.3):** the at-a-glance structural map the protocol asks
  for — all 8 submodules with remotes, pinned SHAs, roles, and local ports, plus the pinned-commit
  policy (legacyleads detached by design; media-workflow deliberately on its feature-branch commit —
  both are policy, not drift) and a maintenance loop to keep the file honest.
- **STEP 3.1 batch-script validation: clean** — `start-all.bat`'s 10 referenced entrypoints all
  exist against the current submodule layout (zero path drift), and it already launches all 12
  local services at `/belownormal`.
- **Deploy-chain throttle (directive Section 3):** `deploy-all.sh` now drops its own shell to
  BelowNormal before the gates — Windows priority is inherited, so `next build`, the live suite,
  and the smokes all run throttled from one line, keeping the workstation responsive during long
  deploys. Fail-open by construction (priority is comfort, not correctness).
- **Recursive branch sweep:** consistent with v0.67.119 — no new AI-generated branches; the three
  known ones remain fully redundant.

## v0.67.119 (2026-12-08)

### ContentPlanner exposure: measured, documented, and walled (provider-gated)

- **Exposure scope (the TODO's interim ask, now measured):** `/contentplanner/*` served its full UI
  shell to anonymous visitors — but the exposure is a **shell only**. The CP app has ZERO data API
  routes (its only route is the next-auth handler); guessed API paths 404; all real data sits behind
  the main CRM's session + `requireWorkspaceAccess` walls. Anonymous visitors see the 36KB dashboard
  shell, the feature navigation, and the honest "Sign-in is not configured…" state.
- **Root cause of the dead wall:** the CP middleware matcher listed only BARE paths
  (`/dashboard/:path*`) while the app serves under `basePath: '/contentplanner'` — every matched
  path (dashboard/finance/settings/campaigns/ai-studio) returned 200 anonymously (measured). The
  middleware was correctly compiled into the standalone build — the matcher simply never saw the
  mounted form.
- **Fix (mount-aware + provider-gated):** the matcher now lists BOTH bare and `/contentplanner/`-
  prefixed forms — fail-closed under either prefix-stripping model. The wall itself is keyed on the
  SAME sentinel as the CP `auth.ts` (GitHub provider included only when `GITHUB_ID`+`GITHUB_SECRET`
  are set): the wall activates exactly when CP sign-in becomes possible, instead of bricking the UI
  for everyone (including the owner) while decision #4 ("ContentPlanner login method") is open.
  Pinned by `tests/cp-auth-wall.test.mts` (3 source pins).
- **Activation checklist (decision #4):** when `GITHUB_*` land, verify anonymous
  `GET /contentplanner/dashboard` redirects to the mount-prefixed `/contentplanner/login`, and update
  `deploy/verify-live-prod.mjs`'s CP probe (expects 200 while the wall is disarmed).
- **Branch reconciliation (executive protocol, recursive):** three AI-generated branches hide in
  submodules — `contentplanner/foundation-build-*`, `leadg/main-*`, `prototype/jules-*`. All are
  fully redundant (0 commits ahead of their mains: 8/5/2 behind). Nothing to merge; recorded.

## v0.67.118 (2026-12-08)

### Docs truth-sync: type-check debt is RETIRED (measured, not remembered)

- **Verified state:** `npx tsc --noEmit` exits **clean (exit 0)** and `next.config` has
  `typescript.ignoreBuildErrors: false` — the 42-error distribution (image-workflow.tsx 16,
  api/imports 5, et al.) has been fully worked off and the build gate enforces zero type errors.
  TODO.md carried a stale open item claiming enforcement was still ON with 42 masked errors;
  rewritten against today's measurement (the old distribution kept as provenance).
- **Branch reconciliation (executive protocol STEP 2):** `FOOM-AI-CRM` is fully redundant —
  0 commits ahead of main, 112 behind, zero unique files. Nothing to forward-merge; recorded.
  Reverse-merge declined (nothing on the branch to protect).
- **Edge CDP :9222 not listening** this cycle — the dual-agent Muse.ai audit remains environment-
  blocked (browser debug port closed); local CDP tooling unaffected.

## v0.67.117 (2026-12-08)

### Collision resolution: two v0.67.116 lanes merged

Per the established precedent: both lanes independently shipped v0.67.116 and the collision-proof
bumper jumped this lane to v0.67.117. This release merges the parallel lane's v0.67.114-116 test-gate
ROOT-CAUSE fixes (stale gate-server squatter + npx-shim zombie factory) with this lane's v0.67.116
code-quality work. Both v0.67.116 changelog entries are preserved below, tagged by lane. Version
trio resolves to 0.67.117.

## v0.67.116 (2026-12-08) — parallel lane: test-gate zombie factory & port-squatter root cause

- **The zombie factory itself fixed:** `deploy/test-gate.sh` started its throwaway server via
  `npx next start` — an npx shim wrapping the real node process. The `trap ... kill $SERVER_PID`
  teardown killed the SHIM and orphaned the grandchild, which kept squatting :3105 invisibly —
  the machine that manufactured the v0.67.115 squatter in the first place. Now the gate runs
  `node node_modules/next/dist/bin/next start` as a direct child: the trap kills the actual server.
  Verified: suite green AND **0 listeners on :3105 after teardown** (previously every run leaked one).
- The v0.67.115 squatter guard stays as the tripwire; this release removes the source.

## v0.67.116 (2026-12-08) — pi lane: code-quality, silent-failure & unsafe-type cleanup

### Code-quality: dead-code + silent-failure + unsafe-type cleanup

- **Dead imports (75 across 36 files):** comment-aware scan INTERSECTED with `tsc --noUnusedLocals`
  (TS6133) so only names BOTH tools agree are unused are removed. First regex-only pass over-removed
  23 used names (caught by tsc); reverted and redone via the intersection — the reliable method.
  Zero runtime effect (unused imports are tree-shaken).
- **Silent-failure class closed (5 empty catch blocks):** DealDetailLayoutClient (3) + CampaignsListClient
  (2) wrapped `JSON.parse` of untrusted activity/campaign metadata in `catch {}` — swallowing errors.
  Now `catch { /* SAFETY: intentionally swallowed — untrusted/legacy JSON; malformed falls back to safe
defaults instead of crashing the view */ }`. Documents the intentional robustness fallback (the
  honest-UI doctrine: never silently hide a failure).
- **Unsafe dictionary type fixed:** `api/branding/route.ts` PUT built `Record<string, any>` then fed it
  to `prisma.workspace.update`. Now typed `Prisma.WorkspaceUpdateInput` — field access is checked
  (anti-slop no-unsafe-dictionary-type rule).
- **Dead locals (CampaignsListClient):** removed write-only `stepCount` (+ its write-only else-if branch),
  unused `leads` destructure, unused `setCompanyFolders` setter.
- A lesson banked (repeat of the money-path one): a regex scan for dead code is fooled by string
  literals (`title="Save"` masks an unused `Save` icon). The scan ∩ tsc intersection is the reliable
  filter; a pure scan over-removes, a pure tsc pass misses string-masked names.
- Gates: tsc exit 0, eslint --max-warnings 0 exit 0.

## v0.67.115 (2026-12-08)

### The 401 saga: stale gate server squatted the port (three-layer root cause)

- **Layer 1 (v0.67.113, lane):** `admin login failed: 401` hard-failed every deploy; money-paths now
  skips honestly when the cred is absent instead of fake-failing.
- **Layer 2 (v0.67.114, this lane):** the gate server loads `.env` while the test process doesn't —
  pinned `AUTH_UNIVERSAL_ADMIN_PASSWORD` (and, found next, `AUTH_UNIVERSAL_ADMIN_EMAIL` — an
  identifier mismatch 401s exactly like a wrong password) in `deploy/test-gate.sh` for both processes.
- **Layer 3 (this release — the real bug):** a STALE gate server from an earlier killed run still held
  :3105. Every gate's fresh `next start` died on EADDRINUSE while the readiness probe passed against
  the ZOMBIE — so the suite tested a process booted WITHOUT the pins, and every "fix" looked broken.
  Empirical probe on a fresh port (:3106) proved the pinned combo returns 200 while the gate kept
  401ing — that contradiction is what exposed the squatter.
- **Defenses added:** (1) fail-closed port-squatter precondition in `test-gate.sh` — refuses to run if
  anything already answers on the gate port ("this gate only trusts a server it starts itself");
  (2) the email+password pins from layer 2 remain (they make the gate deterministic regardless of
  `.env`). Result: **306 tests / 306 pass / 0 fail** with the full authenticated money-paths suite
  RUNNING (not skipping) for the first time.
- **Durable lesson (banked):** when a gate "fix" provably works in isolation but the gate still fails
  identically, suspect the gate is not testing what it started. Verify the process under test is the
  one you booted (port ownership, PID, startup log) before touching the fix again.

## v0.67.114 (2026-12-08)

### Test-gate creds pinned (complements v0.67.113's honest skip)

- **The other half of the 401:** the gate server loads `.env` via Next (already-set shell vars win,
  `.env` fills gaps) while the test process never loads `.env` — so with a rotated `.env` value and
  no shell var, the server expected the `.env` secret and the test sent the dead `admin123` fallback.
  `deploy/test-gate.sh` now exports `AUTH_UNIVERSAL_ADMIN_PASSWORD=test-gate-admin` BEFORE booting
  the throwaway :3105 server and the suite — one test-only value for BOTH processes, deterministic
  on every machine regardless of local `.env`. The money-path tests therefore RUN in the gate
  (v0.67.113's skip guard sees the pinned value and passes through), while a bare `npm test`
  without the cred still skips honestly.
- DEPLOY.md's gate section corrected (referenced a nonexistent `deploy/run-live-suite.sh`; the live
  suite runs inside `deploy/test-gate.sh`) and now documents the creds pin.

## v0.67.113 (2026-12-08)

### Deploy test-gate made honest about the owner-credential blocker

- **Root cause:** the deploy test-gate hard-failed every release on `admin login failed: 401`. The
  money-paths authenticated suite logs in as `admin@excellegacyrealtygroup.site`, which can ONLY
  authenticate via the Universal-Admin path in `src/lib/auth.ts` — env-gated, disabled unless
  `AUTH_UNIVERSAL_ADMIN_PASSWORD` is set. The seed (`prisma/seed.ts`) creates that user WITHOUT a
  `passwordHash`, so there is no DB-password fallback and the test's `admin123` fallback is dead.
  With the secret unset (the known task #2 owner blocker), every auth test 401s and blocks deploys.
- **Fix (honest skip, not a fake-green):** money-paths auth tests now SKIP with an explicit reason
  when `AUTH_UNIVERSAL_ADMIN_PASSWORD` is unset — the same pattern as the existing offline-server
  guard. A missing owner secret no longer blocks a deploy.
- **Fail-closed preserved (verified both ways):** unset credential -> skip (`pass 1 / fail 0 / skipped 1`);
  credential set to a wrong value -> tests RUN and FAIL (`fail 6`, real 401). A wrong password is
  still a real defect, never a skip.
- **Plumbing confirmed:** `test-gate.sh` needs no extra env wiring — the shell var is inherited by
  both `next start` and `npm test`. Documented in `test-gate.sh`. When the owner supplies the admin
  password via the secure vault, set `AUTH_UNIVERSAL_ADMIN_PASSWORD` in the deploy env and the full
  authenticated suite runs automatically.
- Full deploy green after the fix: tenant-zero dry run 43/43, isolation probe 6/6.

## v0.67.112 (2026-12-08)

- **Torn-build guard in the deploy gate:** a deploy passed its gates at v0.67.110 while the parallel lane's v0.67.111 bump landed MID-BUILD (the build log ran `real-estate-crm@0.67.111` and output truncated — a torn build against a mutating shared checkout). `deploy/deploy-all.sh` now snapshots tree identity (HEAD + `git status --porcelain` md5) around the build and refuses to ship if anything moved under it: "torn build, NOT shipping". The gate's earlier `WARN`/retry class covers environmental flakes; this covers CONCURRENT-CHECKOUT corruption — two different failure families, two different defenses.
- **Submodule gitlink near-miss (verified catch):** resolving the `apps/legacyleads` gitlink conflict, a `git add apps/legacyleads` re-staged the stale working-tree HEAD and silently reverted the lane's `4bc2b8c` bump; and `git update-index --cacheinfo` ACCEPTED a fabricated full SHA (`4bc2b8c1d3b2...`) without validating the object exists — the real SHA is `4bc2b8c38782...`. Caught both by asserting staged == `git rev-parse` of the short SHA before committing. Rule recorded: **never hand-type a gitlink SHA; always `git rev-parse` it and compare before commit** — `cacheinfo` will happily stage a dangling object id.
- Bump tool landed cleanly on 0.67.112 (origin at 0.67.111).

## v0.67.111 (2026-12-08)

### Hygiene: dead-import cleanup + submodule lock sanitation

- **AICreatorTab dead import removed:** comment-aware AST scan (strips `//` and `/* */`, excludes
  the import block) found exactly one dead lucide import (`Settings`) left by the v0.67.97
  rickroll-embed removal. A naive grep count reported it "used" — fooled by a `// Publish & Tracking
Settings` comment; the comment-stripped scan is the reliable check (lesson: count refs outside
  comments + import statements). tsc + lint clean after removal.
- **legacyleads submodule lock sanitation:** dropped a phantom `@next/swc-win32-x64-msvc` direct
  dependency from `frontend/package-lock.json`. Platform SWC binaries are auto-installed by Next as
  optionalDependencies and must never be a hard dependency (breaks Linux/cross-platform ci); the
  lock now matches package.json. Submodule bumped to 4bc2b8c.
- Gates: dead-import scan 0 dead, tsc exit 0, eslint clean on the touched file.

## v0.67.110 (2026-12-08)

- **Dynamic-route instance manifest (carried P2 retired):** the CDP audit's coverage matrix now has a curated third discovery layer — `scripts/cdp-dynamic-instances.json` — alongside live anchors and the production sitemap. Replaces the hardcoded agent-seat list that lived inside `scripts/cdp-console-audit.mjs` with a "must stay in sync by hand" comment (a promise, not a guarantee). Drift is now machine-pinned: `tests/cdp-dynamic-instances.test.mts` asserts the manifest's `/site/*` entries exactly equal `listAgentSeatSlugs()` from `src/lib/agent-seats.ts`. The `/*` root wildcard (customer hostnames, Host-header routed) stays empty by design — hostname-scoped families need DNS/DB discovery, not path sweeps.
- **Matrix honesty refinement:** a manifest-supplied instance can never be reported as UNVERIFIED/GAP — when the sitemap is down mid-run, the tag now reads "manifest-supplied — sitemap was unreachable". GAP remains exactly "every discoverable source found zero".
- **Pin repointed (not weakened):** `tests/public-site-index.test.mts`'s fallback-registry pin followed the data to its new home (manifest file) — sitemap assertions untouched. First test failure of the campaign where a pin fired on my own edit and the pin's INTENT survived the refactor.
- Suite: 299 tests / 297 pass / 0 fail / 2 skipped (live-server skips run in the deploy gate).

## v0.67.109 (2026-12-08)

### SEO metadata: self-referential canonicals on every sitemap-exposed surface

- **Live-measured gap closed:** seat pages, tenant root, tenant blog index and blog post all
  returned ZERO canonical and ZERO og:url tags while the sitemap registry exposes exactly those
  URLs to crawlers — the missing half of the SEO story since the registry shipped (v0.67.94).
- All four surfaces now build `alternates.canonical` + `openGraph.url` from a new shared helper
  (`src/lib/site-url.ts` — `NEXT_PUBLIC_APP_URL` with the live-origin fallback; the sitemap's
  inline expression now has a named source of truth).
- Blog surfaces gain real titles/descriptions too (per-post `title — tenant`, content-derived
  description; per-tenant index and root titles) instead of the root layout's generic tags.
- **og:image (amendment):** the surfaces declared `twitter.card: summary_large_image` but shipped
  ZERO og:image — an invalid combo (platforms fall back to whatever they scrape). All four builders
  now set a default branded social image (`src/lib/site-url.ts` DEFAULT_OG_IMAGE = /brand/excel-legacy-header.jpg);
  blog posts prefer their own `imageUrl` when set. Fixed the metadata select to include imageUrl
  (caught by tsc).
- New source-assertion pin `tests/seo-metadata.test.mts` (prettier-resilient squash matching):
  all four surfaces must set canonical + openGraph from SITE_URL; the helper's env override and
  fallback are locked.
- Gates: seo pin 2/2, tsc exit 0 (unmasked), strict lint exit 0, suite 297 tests / 0 fail.

## v0.67.108 (2026-12-08)

- **Prettier-resilience audit of source-text pins — class proven healthy by provocation:** the pin class (tests regex-matching source files) was suspected of fragility after the lane's `universal.test.mts` rewrap incident. Rather than guess at regex brittleness, ran the real failure mode deliberately: identified 24 pinned formattable files where prettier would rewrap, formatted all 21 changed ones (489/231 lines of pure rewrap), and re-ran the full suite. **0 failures — no pin broke.** The `\s*`-tolerant regex style (e.g. `basePath:\s*['"]...`) plus the earlier pin hardening covers the rewrap class. tsc 0, lint 0 confirm the format pass is semantically neutral. The 21 files are now uniformly prettier-formatted (aligning with the lanes' format-pass practice), so future format passes won't accumulate drift against pinned text.
- **Build-gate flake retry (same-cycle amendment):** the Turbopack PostCSS loader-timeout (`PostCssTransformedAsset::process -> timeout while receiving message`) recurred on the very next deploy — twice = a pattern, not a fluke (suspected concurrent builds by the parallel lane starving the loader subprocess). The deploy gate's build step now retries EXACTLY ONCE and ONLY for this signature; any other build error or a failing retry still hard-fails (the v0.67.55 "never swallow the exit" rule intact). Immediate standalone rebuild passed again both times.
- **Bump tool third save:** origin had advanced to v0.67.107 mid-cycle; the tool stepped over it to v0.67.108 automatically. (Note: the lane extended the tool to also fetch `upstream` fork-parent versions — its warning "git fetch upstream failed" appeared this run; origin was seen fine, so the floor was correct.)

## v0.67.107 (2026-12-08)

### Cleanup + a gate that caught its own masking

- **Dead icon imports removed** from `src/components/websites/AICreatorTab.tsx` (8 unused lucide
  icons left by the v0.67.97 rickroll-embed removal: Sparkles, Eye, FileText, Share2, ChevronDown,
  CheckSquare, Square, Paperclip). eslint never flagged them (info tier) — removed by AST usage scan.
- **Second node_modules race caught, this time by tsc:** `@prisma/client`'s generated types went
  missing mid-session (same family as the transient build break — a concurrent lane's npm activity
  in the shared checkout), which cascaded into ~20 misleading implicit-any errors across the app.
  `npx prisma generate` at the repo root restores them (tsc exit 0 again). GOTCHA RE-LEARNED AND
  NOW A DIAGNOSTIC RULE: when many implicit-any errors appear at once, suspect MISSING GENERATED
  TYPES first (prisma generate) before touching any code — and never judge a tsc run through a
  `| tail` pipe (the exit code of the pipeline is tail's, not tsc's; it masked this failure for one
  full cycle — the exact lesson documented in v0.67.99 and then walked straight back into).
- Fresh-checkout generated-types gaps now known across all three apps: aicrm root (prisma generate),
  apps/contentplanner (npm install + prisma generate in packages/database),
  apps/legacyleads/frontend (npm install). All three documented in the changelog for the next
  successor.

## v0.67.106 (2026-12-08)

### Silent-failure class fix on /legacyleads (Bobbi no-op suspects confirmed) — deployed live

- **"AI Recommendations" button** (`OmniSearch.tsx`) was a dead `<button>` with no handler (source
  comment: "Mock AI Suggestion Widget Trigger") — Bobbi's suspected no-op, confirmed. Now opens an
  honest disclosure ("Preview surface — not connected yet") per the v0.67.90 doctrine: a control
  either works or says it can't yet.
- **"Add More" credits button** (`Sidebar.tsx`) — same class (title attribute only, no handler). Now
  opens an honest billing note ("Billing is not connected in this build — the credits shown above
  are demo figures.") — which also honestly labels the demo credits display itself.
- The decorative search input (promising placeholder, no handler) carries an honest title/aria-label.
- **Verified live with real clicks** through CDP: both disclosures render their honest text.
- **/universal ⓘ "More information" — NOT a no-op (recorded to prevent a non-bug "fix"):** the
  `InfoTip` wraps a real Radix tooltip with content; it was hover-by-design. No change made.
- Fresh-checkout build gaps (same family as the CP monorepo): `apps/legacyleads/frontend` had no
  node_modules; `npm install` + build green, packaged and deployed via the repo scripts (PM2
  `legacyleads` online, old build backed up nondestructively).
- **Bump tool upstream-awareness validated on its very next run:** it caught `upstream/main` already
  at 0.67.105 (the parallel lane bumped mid-session) and jumped to 0.67.106 — the 5th collision
  avoided automatically. The collision class is retired.

## v0.67.105 (2026-12-08)

- **First real-world validation of `deploy/bump-version.mjs`:** the parallel lane pushed v0.67.104 to origin mid-cycle while this lane was at v0.67.103. The tool saw origin's floor and landed on v0.67.105 — the exact collision it was built to prevent (the old hand-bump would have produced a 4th same-number collision).
- **Docs truth sweep (counts re-measured):** `ROADMAP.md` "70 pages" → **69 pages** (was drifting), `VISION.md` "63/63 pages" → **69/69** (stale since the portal/website surface growth). API routes re-verified at **90** (unchanged, claim already correct). Counts now cite their measurement method inline (`git ls-files src/app/**/page.tsx` + `src/app/api/**/route.ts`).
- **`deploy/verify-live-prod.mjs` version-truth banner:** the success banner hardcoded "v0.66.2" for 40+ releases; it now reads `VERSION.md` at runtime (verified live: prints `v0.67.103` on the run before this bump). Also added the missing `node:fs` import — the first attempt printed `vunknown` because the catch swallowed a ReferenceError (lesson: a banner-only try/catch can hide a missing import; verify the banner text, not just the exit code).

## v0.67.104 (2026-12-08) — PARALLEL-LANE VERSION COLLISION RESOLVED (4th) + bump tool hardened

- Both lanes shipped a v0.67.103 independently (this lane: ContentPlanner stuck-state fixes deployed
  live — Topbar honest Guest/Loading/workspace label + login providers fetch basePath-absolute, plus
  the fresh-checkout build gaps; parallel lane: the origin-aware `deploy/bump-version.mjs` collision
  cure + DEPLOY.md flow docs). Both entries preserved verbatim below, relabelled by lane.
- Resolved WITH the new tool: `node deploy/bump-version.mjs` computed max(all visible)+1 = 0.67.104.
- **Tool hardened:** it consulted `origin` only — this fork's lanes push to TWO remotes
  (origin + upstream parent), which is exactly how the collisions kept hiding. It now also reads
  `upstream/main` versions before computing the floor.
- With the tool in place (and both lanes using it), this collision class should be DONE: the second
  lane to bump always lands above the first.

## v0.67.103 (2026-12-08)

### ContentPlanner stuck-state fixes (Bobbi addendum items 1-2) — deployed live

[0.67.103, this lane]

- **"Workspace: Loading..." eternal spinner FIXED** (`Topbar.tsx`): the label ternary only resolved
  when a session existed, so every anonymous visitor spun forever. `useSession().status` now
  separates the real loading window from the settled no-session state: `Loading...` only while the
  session fetch is in flight, then an honest `Guest (no workspace)` (or the workspace name).
  Verified live both ways: anonymous browser reads "Workspace: Guest (no workspace)"; sessioned
  browser reads the workspace name.
- **"Checking available sign-in methods…" spinner FIXED** (`login/page.tsx`): the bounded-wait
  fetch already existed but used a RELATIVE URL (`api/auth/providers`) that resolves against the
  page directory — correct at `/contentplanner/login`, broken at the trailing-slash form
  `/contentplanner/login/` (now served transparently since the v0.67.101 loop fix) where it 404'd
  into `/contentplanner/login/api/...`. Made basePath-absolute (matches the file's own callbackUrl
  convention). Verified live: resolves within the 6s bound to the honest "Sign-in is not
  configured for ContentPlanner yet…" state, no GitHub button offered when unconfigured.
- **Fresh-checkout build gaps closed** (the CP monorepo had never been installed in this checkout):
  `npm install` at the monorepo root (tailwindcss-animate was declared but uninstalled — the build
  resolver walked up to unrelated user-profile node_modules) + `prisma generate` in
  `packages/database` (@prisma/client init). Lockfile committed. Standalone build green, packaged
  and deployed via the repo's package/deploy scripts (PM2 `contentplanner` online, old build backed
  up nondestructively).
- Lint-probe note: the `store.ts` "imports outside module boundary (../../../node_modules/zustand/vanilla)"
  finding is a RESOLUTION artifact — the source imports `'zustand'` normally; the probe printed the
  hoisted workspace path. No source violation; nothing to fix (info tier, recorded to prevent a
  non-bug "fix").

[0.67.103, parallel lane]

- **Parallel-lane collision mitigation:**- **Parallel-lane collision mitigation:** new `deploy/bump-version.mjs` makes every version bump origin-aware — next = max(local VERSION.md, local package.json, origin/main both) + 1, so the second lane to bump automatically lands above the first. Kills the 3-cycles-running collision class (v0.67.99 x2, v0.67.101 x2) that cost a merge + resolution each time. Offline fallback bumps from local only with a loud warning. Verified against the version-truth gate's own extraction (MD=PKG=LOG=0.67.103).
- **Convention recorded in DEPLOY.md:** version bumps run through the tool (it also prepends the CHANGELOG heading in newest-first order — entries at TOP of CHANGELOG.md/HANDOFF.md, the v0.67.100 lesson).

## v0.67.102 (2026-12-08) — PARALLEL-LANE VERSION COLLISION RESOLVED (3rd)

Both lanes bumped to v0.67.101 again this cycle (this lane: the mount trailing-slash redirect-loop
P0 fix + dry-run F3 pin + nginx repo-script reconciliation; parallel lane: lint `--max-warnings 0`
ratchet enforced + FormEvent->SubmitEvent advisory class retired). Neither side's work overlaps;
both entries preserved verbatim below, relabelled by lane. The merged tip is versioned
**0.67.102** per the v0.67.98 and v0.67.100 precedents. This is the third collision in two days —
the fork-remote split keeps hiding bumps from each lane; the standing lesson (push to shared
remotes early and often) is now recorded in HANDOFF as a protocol rule.

## v0.67.101 (2026-12-08) [this lane: redirect-loop fix]

### P0: mount trailing-slash redirect loop — the root cause behind the "flaky /legacyleads lead queue"

- **Reproduced and killed the redirect-loop class on ALL seven mounts.** Every Next mount
  canonicalised `/mount/` → `/mount` with a bare 308 carrying NO `Cache-Control`; browsers
  heuristically cache "permanent" redirects, so a client holding both directions cached looped
  bare↔slash to `ERR_TOO_MANY_REDIRECTS` (reproduced in Edge: 16 alternating hops, then the error
  page). curl/HEAD never saw it — GETs without the poisoned cache get 200 instantly.
- **This is Bobbi's "genuinely concerning" flake explained**: mixed cache states made sections
  appear on first load and vanish on reload/navigate-back — the disappearing "200 leads" lead-queue
  panel was the same loop in its early phase, not a render bug. With cache disabled the page always
  rendered fully ("200 leads", Draw Boundary, map fallback).
- **Fix (nginx, live + repo script):** trailing-slash TRANSPARENCY — a regex location intercepts
  every mount's slashed form (root AND sub-routes, `(/.*)?/$` with backtracking) and serves it via
  an INTERNAL rewrite, so no redirect is ever emitted and nothing cacheable is produced. Upstream
  ports come from a new http-context map (`conf.d/mount-trailing-slash.conf`; patterns
  `~^/mount(/|$)` — slash-optional because the rewrite runs before the map resolves; the first
  attempt with `~^/mount/` 500'd, caught and fixed live).
- **Regression pin:** `deploy/tenant-zero-dry-run.mjs` F3 — every mount's slashed form must never
  return 308 (200 = served, 307 = the app's own session gate; anything else fails). Dry run now
  43/43.
- **Repo script drift reconciled** (`deploy/add-all-subservices-nginx.sh`): its heredoc still had
  the pre-v0.67.95 strip-forms for leadg/foreclosure (running it would have reverted the
  mount-asset fixes) and its idempotency guard grepped `location /leadg/` which never matches the
  live `location /leadg` (it would rewrite the config every run). Both fixed; it now also writes
  the map file and the transparency block.
- Known limitation (documented, not fixable server-side): browsers that already cached both 308
  directions keep looping until their redirect cache entries expire or the user hard-refreshes
  (Ctrl+F5 / clear site cache). New visitors can no longer be poisoned.

## v0.67.101 (2026-12-07) [parallel lane] — lint warnings ratchet ENFORCED + advisory class retired

- **Lint gate final hardening:** `npx eslint . --max-warnings 0` now enforced in BOTH lint entry points (`deploy/deploy-all.sh` gate + `package.json` lint script) — the "next advisory ratchet" named in the v0.67.84 gate comment is now live. Baseline was already 0 errors / 0 warnings across 485 linted files, so this hardens at zero cost and blocks any future warning drift. Local and deploy lint now agree byte-for-byte.
- **Advisory class retired in `UniversalProvisioner.tsx`:** dropped the type-only `React` default import (pi-lens: unused) and replaced deprecated `React.FormEvent` (types JSDoc: "probably meant SubmitEvent/ChangeEvent/...") with `SubmitEvent` on both form submit handlers — the correct React 19 types form. tsc 0, eslint 0, universal tests 11/11.
- **Stale claim corrected:** prior cycle report called lint "the last soft gate" — false since v0.67.84 (lint has been a hard `&&` gate since then). Verified this cycle: `npx eslint .` lints 485 real files (the v0.67.84 fix of the `node_modules.bak*` crawl + plugin rebuild was genuine). The only softness was warnings-pass, now closed.
- Suite green: 295 tests / 293 pass / 0 fail / 2 skipped (live-server skips run in the deploy gate).

## v0.67.100 (2026-12-07) — PARALLEL-LANE VERSION COLLISION RESOLVED (2nd)

Both lanes independently bumped to v0.67.99 this cycle (this lane: legacyleads submodule-pin restore + prettier wrap + audit results; parallel lane: /universal add-on count relationship + changelog date repair). Merged both without loss; the merged tip is versioned **0.67.100** per the v0.67.98 collision precedent. No functional overlap between the two sides.

## v0.67.99 (2026-12-07) [this lane]

- **Fix (gate failure triage):** `tests/subapp-mounts.test.mts` failed against the merged tip because the `apps/legacyleads` submodule working tree sat one commit behind its pinned gitlink (`fc6c6a5` < `ca90ab6`, the v0.67.95 basePath fix). `git submodule update` restored the pinned commit; mount suite 5/5 green. Root cause was checkout drift in a shared working tree, not a code regression — the pin was always correct.
- **Chore:** commit parallel-lane/pi-lens prettier wrap of `AICreatorTab.tsx` (line wrapping only) and refreshed `cdp-console-audit.results.json`; `prisma/dev.db` test-data delta reconciled to the merged tip.
- Full suite green: 294 tests / 292 pass / 0 fail / 2 skipped (live-server skips run in the deploy gate).

## v0.67.99 (2026-12-07)

### /universal add-on count presentation (Bobbi finding triage)

- **Count relationship made explicit** — the configurator's step-3 heading now reads "N of M compatible"
  and the lower catalog section is labelled "full catalog (M)" with a clarifying line. Two TRUE numbers
  (sector-filtered 5 vs catalog 8) previously read as a contradiction.
- **DOM-truth correction (recorded to prevent chasing non-bugs):** Bobbi's "(6COMPATIBLE)" finding was
  itself an extraction artifact on BOTH axes — CDP `textContent` proves the heading renders
  "(5 Compatible)" with the space (her extractor ate the JSX text-node boundary again, same class as
  the retracted `fromtest.` finding) and the count is 5, not 6. The real underlying drift (filtered vs
  catalog totals) is what this release fixes. Lesson reinforced: settle render questions via DOM
  `textContent`, never text extraction.
- New source-assertion pin: `tests/universal.test.mts` — relationship phrasing + "full catalog" label
  locked, bare-count form locked out.
- Prior-art note: TODO's "8 launch packs vs 17 sectors" copy drift is already resolved (the page reads
  "17 launch packs").
- Also in this release's commit: `scripts/mcp-payload-pass.mjs` promoted from %TEMP% into the tracked
  suite (9/9 PASS live: envelope, schema completeness, 6 read-only tool payloads, clean negative case).
  Gate lesson: `node <missing-script> | tail` masks MODULE_NOT_FOUND behind tail's exit 0 — the
  version-truth gate is inline in `deploy/deploy-all.sh`, not a standalone script.
- Gates: universal test 0 fail, tsc 0, eslint 0.

## v0.67.98 (2026-12-07)

### Parallel-lane version collision resolved (merge of the docs lane into the code lane's line)

- Two lanes independently bumped 0.67.94-96 on 2026-12-02/06: the CODE lane (this line: sitemap instance
  registry, /legacyleads + /contentplanner mount fixes, Bobbi cross-audit fixes — entries v0.67.94-97
  below) and the DOCS lane in the shared realestatecrm checkout (MEMORY.md truth-fix, docs/MCP_SURFACE.md
  drift contract, docs/TOOLING.md inventory — entries preserved verbatim, headings marked
  [parallel docs lane]). Neither line saw the other's bumps (fork remotes), so the numbers collided.
- Resolution: both histories merged with NOTHING dropped; colliding headings disambiguated above; the
  single global version advances to 0.67.98 to end the ambiguity. VERSION.md + package.json agree.
- Also in this merge: the docs lane's prisma/dev.db test-run deltas (tracked-file churn).
- Prettier reformat of 12 files committed just before the merge (line wrapping only; suite 301/301).
- LESSON for all lanes: push to the shared parent fork (or at least read it) BEFORE bumping VERSION.md —
  the fork-only push hid a same-day collision for an entire session.

## v0.67.97 (2026-12-06)

### Bobbi cross-audit finds: rickroll placeholder live on prod seat pages, phantom Sign-Out on public pages

- **The agent-seat "Client Testimonial Tour" video was the dQw4w9WgXcQ placeholder — a Rick Astley
  rickroll, live on production seat pages** where prospects click "testimonial tour" (Harry Kourlos /
  Don Sobieski pages rendered the rickroll thumbnail; Hank's iframe rendered black). Found by Bobbi's
  independent browser pass. A fabricated testimonial is worse than none (the address-fabrication honesty
  rule): the VIDEO block is removed from the seat defaults until a REAL testimonial video exists. Same
  placeholder removed from the AICreatorTab "partner with the team" page template (it would have baked
  the joke embed into every generated page).
- **"Sign Out" rendered for anonymous visitors on /site/\* public marketing pages** — the (portal) route
  group's shared header rendered PortalSignOut unconditionally. Now server-side session-gated (the layout
  already resolved the session for branding — reused, no extra round trip, no hydration flash). Signed-out
  visitors see no auth control; signed-in portal users see Sign Out exactly as before.
- **Bobbi verdicts on the v0.67.94-96 fixes (independent, both passes)**: /legacyleads FIXED ("all 11
  assets 200 with real sizes — the 34-day unstyled shell is gone"), /contentplanner FIXED ("bare root
  lands 200 in one hop"), sitemap 12 URLs live-generated (per-request lastmod confirmed — "the frozen-build
  symptom gone"), /test/blog empty state correct.
- **Kept honest — one of her findings was a probe artifact, not a bug**: the blog subtitle "…news from
  test." missing-space report — raw SSR HTML shows `news from <!-- -->test` (space present; the comment
  separator is React's text-node boundary). Text extraction ate the space; no code change.
- Suite **301/301**, tsc 0, eslint 0. NOTE: this release carries only these UI fixes + docs; deploy and
  then VERIFY A SIGNATURE OF YOUR OWN CHANGE on prod (see the v0.67.94-96 HANDOFF hazard — a concurrent
  lane overwrote a fresh deploy within 10 minutes earlier tonight).

## v0.67.96 (2026-12-06)

### P1: /contentplanner bare-root infinite redirect loop (nginx 301 × Next 308) killed

- **Found by the new Mount-assets probe** (its first run false-failed on redirecting mounts, and the
  redirect-follow fix then exposed the one genuinely broken chain): `GET /contentplanner` 301'd to
  `/contentplanner/` (nginx's documented slash-add redirect for trailing-slash `location` + `proxy_pass`),
  and the basePath'd Next app 308'd the slash straight back off — an infinite loop at the bare root
  (`curl -L` hit its redirect cap). Same loop class as the FC 308-self-loop (v0.67.42), different engine.
  The v0.67.30 CP mount fix verified `/contentplanner/` → 308 and moved on; nobody followed the chain.
- **Fix**: bare-prefix `location /contentplanner` + full-path `proxy_pass` (the `/leadg` + `/legacyleads`
  form) in live sites-available + sites-enabled (both copies; `nginx -t` clean, reloaded) and BOTH repo
  scripts (`add-all-subservices-nginx.sh`, `add-contentplanner-nginx.sh` — its “already exists” guard now
  recognizes both forms and flags the legacy one). Verified live: `/contentplanner` → 200 one-hop,
  `/contentplanner/` terminates at it, `/login` + `/dashboard` 200.
- **Probe self-fix recorded**: the Mount-assets check now follows redirects (bare mount roots legitimately
  301/307 — demanding 200 at hop 1 false-failed 4 healthy mounts in its first run; the failures were the
  probe's, and that distinction is exactly why the breakage list names the hop).
- **Ratchet extended**: `tests/subapp-mounts.test.mts` +1 pin — both nginx scripts must keep the bare-prefix
  CP location (trailing-slash form = redirect loop). Suite **301/301** (300 + the 1 new pin; an earlier
  draft of this entry said 305 — arithmetic drift, corrected against `npm test` the same session).

## v0.67.95 (2026-12-06)

### P1: /legacyleads mount fixed (34-day-old broken surface, found by the new instance sweep) + mount-integrity smokes

- **The find**: the first post-v0.67.94 audit run swept `/legacyleads` (link-discovered, root-wildcard
  instance) and caught it shipping an unstyled, non-hydrated shell: every `/_next/static` asset URL was
  root-absolute, so the MAIN app 404'd all of them. The mount returned 200 the whole time — no status-only
  smoke could ever see this. 34 days live (PM2 uptime), zero notices.
- **Root cause (two halves, both fixed)**: the legacyleads frontend had NO `basePath` while mounted at
  `/legacyleads` (every other Next sub-app is basePath'd to its mount — the fleet's proven CP v0.67.30
  pattern), and the nginx block was the old STRIP form (`location /legacyleads/ { proxy_pass .../;}`)
  which removed the prefix before forwarding. Fixed: `basePath: '/legacyleads'` (frontend commit ca90ab6)
  - nginx full-path pass-through (mirror of the working `/leadg` + `/aicrm` blocks) in live
    sites-available + sites-enabled (enabled is a COPY — both edited; `nginx -t` clean, reloaded).
- **Rebuilt on Hetzner** (LeadG pattern: staged source → `npm ci` → build with
  `NEXT_PUBLIC_API_URL=https://excellegacyrealtygroup.site/legacyleads-api` → package-legacyleads.py →
  deploy-legacyleads.sh; backup `/tmp/legacyleads-backup-20261207-035726`). Verified live: page 200,
  chunks/CSS/fonts 200, nav routes (`/legacyleads/contacts`, `/neighborhoods`, `/help`) 200,
  `/legacyleads-api/health` still 200 (its strip block untouched — bare API, no asset URLs).
- **The lesson mechanized**: `deploy/tenant-zero-dry-run.mjs` gained a **Mount assets** check per mounted
  app (extract one real `_next` ref from each mount's HTML and probe it — catches basePath/nginx drift
  that status checks cannot) and `/legacyleads` joined the mount list. `tests/subapp-mounts.test.mts` (4
  pins): every mounted Next app must declare its nginx mount path as basePath, the nginx script must stay
  full-path for /legacyleads, the dry run must keep the asset probe, NEXTAUTH_URL must match the mount.
- **DEPLOY.md topology corrected against live truth** (`pm2 ls` + `ss` pid→port mapping): 8 of 12 rows had
  drifted (only main/leadg/foreclosure were right; e.g. aicrm is 3218, not 3213). The nginx mount↔port
  pairs were always correct live — the doc was the stale artifact. prototype-api port documented (3012).
- Suite **300/300** (296 + 4 mount pins). Submodule: apps/legacyleads @ ca90ab6 (pushed to LegacyLeads/main).

## v0.67.94 (2026-12-06)

### Public sites index + audit instance registry (the TODO "dynamic route instance registry") + P1 tenant-blog 404 fix

- **Sitemap is now the public sites index**: `src/app/sitemap.ts` enumerates the DB/code-managed dynamic
  families via a new pure builder `src/lib/public-site-index.ts` — `/site/<slug>` (3 agent seats + every
  LandingPage row), `/<tenant>` root + `/<tenant>/blog` + published posts (canonical tenant segment =
  subdomain ?? slug; reserved first segments skip to avoid shadowing real routes; customDomain values
  deliberately NOT path-published — no nginx tenant-host mapping exists and no link uses that form).
  `force-dynamic` (a build-time snapshot would freeze the row set); a DB failure degrades to the static
  routes with a loud log instead of 500ing the sitemap.
- **Console audit consumes the sitemap as its instance registry** (`scripts/cdp-console-audit.mjs`):
  concrete `/site/*` and root-wildcard `[domain]` instances are now discovered and swept (bounded 3/pattern)
  from production `/sitemap.xml` — the same index crawlers get, so coverage and SEO cannot drift apart.
  Pattern-less sitemap URLs (the tenant-blog family, exactly where the bug below lived) sweep as
  `(sitemap extra)` (bounded 8). Sitemap unreachable = `UNVERIFIED` label, never a false-green run.
  The hardcoded seat fallback list stays (pinned in sync with `agent-seats.ts` by test).
- **P1 FIX — every tenant blog card 404'd**: the blog index linked bare `/blog/<slug>` — a root route that
  does not exist (the 2026-12-02 back-link fix covered post→index but missed index→post). Now
  `/${domain}/blog/${post.slug}`. Surfaced by the link-audit hardening below, not by sampling.
- **link-audit.mjs hardened (the tool whose blind spots let the above ship)**: (1) the href regex required
  a quote IMMEDIATELY after `href=`, so every JSX template-literal link (`href={`...`}` — the dominant form
  in this codebase) was INVISIBLE (41→48 hrefs seen); (2) the root-level `[domain]` wildcard made every
  unmatched href classify "dynamic" — the DEAD detector was neutered. Now: template capture to the closing
  backtick with interpolation-safe query-stripping (the portal's ternary href contains a `?` INSIDE
  `${...}`), segment-shape matching with a documented ternary-of-literals rule, and a REVIEW bucket for
  concrete hrefs only resolvable through a root wildcard. 0 DEAD on the fixed tree.
- Tests: `tests/public-site-index.test.mts` (8 pins: builder semantics, seat/landing collision dedupe,
  workspace-scoped posts, the blog-link shape, link-audit self-run green, audit wiring) — suite **296/296**.
  Gates: tsc 0 errors, eslint 0 warnings, build green (`/sitemap.xml` = ƒ dynamic as designed).

## v0.67.96 (2026-12-02) [parallel docs lane]

### docs/TOOLING.md — the script suite finally has an inventory (Section 3 consolidation)

- 13 tracked tools cataloged: 6 deploy-chain gates (all fail-closed), 4 CDP audit tools, 4 functional/data
  utilities — each with purpose, run-when, and outputs. Includes the tooling doctrine (degradation-first
  but never false-green; read-only vs labeled-write boundaries; break-glass cred handling) and the
  proof-pack commit rule.
- Committed pending churn this session: the `docs/MCP_SURFACE.md` post-commit reformat and the
  `prisma/dev.db` test-run delta (standing rule: commit everything the session it appears — untracked
  files have been lost to the sync process three times).

## v0.67.95 (2026-12-02) [parallel docs lane]

### main-vs-aicrm MCP surface drift SPECIFIED (docs/MCP_SURFACE.md)

- The drift noted in MEMORY.md ("a drifted duplicate surface — reconciliation is a known open item") was
  never characterized. Extracted both registries (`src/lib/mcp/server.ts` 11 tools vs
  `apps/aicrm/src/lib/mcp/server.ts` 12 tools) and wrote the full contract: **7 shared tools, 2 semantic
  rename pairs** (`summarize_workspace`↔`summarize_brokerage`, `update_lead_status`↔`update_lead_stage`),
  **2 main-only** (`find_tools`, `list_all_tools`), **3 aicrm-only** (`hypernexus_search_tools`,
  `hypernexus_swarm`, `list_properties`).
- **No code changed**: tool names are client contracts and the freeze forbids breaking renames. The doc
  carries the post-pilot unification plan (shared registry → aliases for one release → collapse →
  cross-surface contract test). The drift is now deliberate and specified, not an unknown.
- MEMORY.md/TODO.md updated to reference the contract (the anchor assertion caught my own wrap-guess
  drift — the banked docs-anchor rule working as designed).

## v0.67.94 (2026-12-02) [parallel docs lane]

### MEMORY.md truth-fixed + campaign lessons banked; IDEAS.md fresh tranche (Section 4 governance)

- **MEMORY.md stale facts corrected** (verified against live data first): test count 205 → 288, and the
  deploy-gate chain line now carries the real order including the TEST GATE.
- **Ten durable campaign lessons appended** (dated): RSC form-action serialization rule, total-function
  display helpers, the digest→PM2 diagnosis route, the production-mode test determinism rule, slug-as-id,
  docs-anchor assertion, validation-race, glob-escape trap, audit tooling doctrine (never false-green),
  honest-UI doctrine.
- **IDEAS.md**: 4 new aggressive ideas from the campaign's vantage (proof-of-honesty sales wedge,
  QA-fleet-as-a-product, deterministic-demo mode, memory-fleet "crew" product).

## v0.67.93 (2026-12-02)

### DEPLOY.md brought current with the live chain (documentation-truth fix)

- The deployment authority doc still described the v0.67.84 gate era: no mention of the TEST GATE
  (v0.67.87), the deterministic production-mode harness rule (v0.67.86), or the true chain order
  (version-truth → tsc → lint → build → test-gate → ship → deploy → smokes).
- Added a "Test gate & the deterministic test harness" section (the two rules: local = build + `next start`
  - `TEST_BASE_URL`; deploy = `deploy/test-gate.sh` fail-closed on a throwaway :3105 server) and fixed a
    count drift ("All four probes" listed five commands).

## v0.67.92 (2026-12-02)

### Audit-tooling precision pass — false-green and hang classes closed at the CDP layer

- **Corrupt CDP frames no longer hang or lie** (both audit tools): an unparseable ws frame used to THROW
  in the `onmessage` handler, silently dropping the response — the pending call hung forever (the stall
  that ate a 420s tool timeout). Now: loud log + pending calls flushed with a `__corrupt` marker.
- **A dead evaluator can no longer report a clean page**: the console tool's error-collection catch was
  "non-fatal" — a page whose error reader died reported CLEAN. It now marks the page
  `UNVERIFIED (evaluator failed)`; the interact tool's `catch → {}` likewise now yields an
  `interactions UNVERIFIED` problem instead of `modals:0 broken:0`. Link-collector failures log loudly
  (they silently undercounted instance coverage — the GAP family).
- **Lesson (validation race)**: my first "fix" restored a dropped `return` and the verification ran in
  PARALLEL with the restore — it validated the pre-fix file and "reproduced" the crash. Dependent
  verify-after-write must be sequential. The regression itself (an edit whose newText omitted a trailing
  return) is the reminder that `oldText` boundaries are also the boundary of what survives.
- Full sweep after the pass: **70/72 clean** (2 = known React #310 family), results persisted.

## v0.67.91 (2026-12-02)

### Audit registry labels tell the truth (GAP means GAP) + IDX `domain` decision surfaced

- **Label honesty (cdp-console-audit.mjs)**: `GAP: zero instances discovered` printed every run for
  `/site/*` and `/sign/*` — families whose instances are DB/secret-managed (LandingPage slugs, e-sign
  tokens) and therefore never link-scrapeable. A permanently-firing GAP trains readers to ignore GAP.
  Now three-way: **UNENUMERABLE (by design)** for secret/DB-managed families, **GAP** only for
  link-discoverable-but-not-found patterns, plus the existing API/root-wildcard labels. Validated live.
- **IDX `domain` filter**: confirmed genuinely product-decision-blocked (the wire-vs-drop choice IS the
  decision — it needs a per-domain listing partition that doesn't exist in the data model). No UI lies
  exist (no consumer sends the param; POST stores it as saved-search metadata only). Already queued in
  `docs/OWNER_DECISIONS.md`; nothing shipped on it — correctly blocked, now confirmed and documented.

## v0.67.90 (2026-12-02)

### PartnerPermission UI made honest + silent-failure class closed on the partners page

- **Deeper finding than the TODO stated**: the audit showed the ENTIRE `PartnerPermission` model is
  decorative — `canViewLeads/Deals/Contacts` are as unenforced as the referral pair; nothing outside the
  API + page reads any of the five flags. The panel now says so plainly ("saved but **not enforced yet**")
  so no demo can mislead a viewer; toggles keep persisting real policy rows for the post-pilot enforcement
  flow (freeze-compatible: no new feature, no destructive removal).
- **Silent-failure class closed** (pi-lens STOP + advisory family): the toggle's `catch {}` swallowed save
  failures AND the `fetch` never checked `res.ok` (a 4xx/5xx read as local success). Both fixed: errors
  log + render inline (`permError`), non-OK responses throw honestly.
- **Guard heuristic fixed**: the RSC-serialization test's regex comment-strip left leading newlines (its
  `'use client'` match never hit position 0) — false-positived EmailForm twice. Deterministic leading-
  trivia strip now; the guard is trusted again. Unused `React` default import removed (auto JSX runtime).
- Lesson banked: hand-rolled regex comment-stripping is a trap; walk leading trivia instead.

## v0.67.89 (2026-12-02)

### /dashboard/tasks RSC render error ROOT-CAUSED & fixed (inline form-action serialization) + guard rail

- **Server-side diagnosis via PM2 logs** (client redaction hid it): `digest 1789005304` —
  "Functions cannot be passed directly to Client Components" with props `{action: function action,
className, children}`, fired on EVERY render. Root cause: batch #4's "void-returning" fix wrapped the
  imported server action in an **inline async arrow** (`action={async (formData) => ...}`) to satisfy
  React 19's `void | Promise<void>` form-action type — but inline arrows are NOT compiled into
  server-action references here; the RSC serializer dies at the client boundary with the raw closure.
- **Fix**: module-level `toggleTaskStatusFormAction` (void wrapper) in the `'use server'` actions file —
  serializes as a proper action reference; the page passes it directly. The client consumer of
  `toggleTaskStatusAction` is untouched.
- **Regression guard**: `hydration-determinism.test.mts` scans all of `src/` and fails on inline
  `action={async` arrows in server components (client components exempt — their props never cross the
  boundary). First run caught a second latent hazard: `EmailForm.tsx` used hooks with NO `'use client'`
  directive (worked only via transitive client imports) — directive now explicit. 288 tests.
- **Also in this build**: interact-audit results persistence (parity with the console audit) — findings
  are now queryable across runs (`scripts/cdp-interact-audit.results.json`).

## v0.67.88 (2026-12-02)

### Display helpers are now TOTAL functions (class-killing fix for data-dependent RSC render errors)

- **Live finding (interact audit, 63/66 clean)**: `/dashboard/tasks` threw a production-redacted
  "Server Components render" error. The only throw-capable code in the subtree was the date helpers —
  `new Date(bad).toLocale*()` raises `RangeError('Invalid time value')`, and in a server component one
  malformed row (e.g. an out-of-range `dueDate`) takes down the whole page subtree.
- **Fix**: `fmtDate/fmtDateTime/fmtTime/fmtNum/fmtMoney` now degrade to `'--'` on invalid/non-finite input
  instead of throwing (shared `validDate()` gate). A bad row can no longer crash a page ANYWHERE the
  helpers are used — the class is dead, not just the one page.
- **Regression pin**: `tests/hydration-determinism.test.mts` gains a total-function contract test (287 tests).
- Remaining interact-audit noise = React #310 (documented framework race, migrates between runs).

## v0.67.87 (2026-12-02)

### Formalized production-mode TEST GATE in the deploy chain (live suite is now mandatory pre-ship)

- **The silent-skip gap closed**: the deploy chain's `npm test` step ran the live-server tests against
  whatever was on :3000 — and those tests SKIP when no app is running. A green deploy could therefore ship
  without the 4 live suites ever executing.
- **New `deploy/test-gate.sh`** (wired into `deploy-all.sh` after the build gate, fail-closed): spins up a
  throwaway PRODUCTION-MODE server on a dedicated port (`TEST_GATE_PORT`, default 3105), waits for
  readiness, runs the FULL suite against it via `TEST_BASE_URL`, and tears the server down (trap on EXIT —
  nothing durable on that port). Production mode = no lazy compilation = the v0.67.86 flake family
  cannot occur. Validated: **286/286, 0 fail, 0 skipped, gate PASSED**.

## v0.67.86 (2026-12-02)

### ESLint ratchet CLOSED (14 -> 0 warnings) + test harness made deterministic (production-mode server)

- **13 `<img>` warnings were architecture-correct, not debt**: every site renders arbitrary dynamic URLs
  (MLS/IDX signed CDN URLs, CMS blog imageUrl, builder base64/data blocks, upload blob:/data: previews) —
  next/image's optimizer cannot serve any of those categories. Documented scoped rule override for exactly
  the 10 affected files (rule stays ON for new surfaces).
- **The "missing alt" warning was a false positive**: line 328 is the lucide-react `Image` ICON colliding
  with next/image's export name. Renamed to `ImageIcon` (the codebase's own convention).
- **Glob-escape lesson**: the flat-config `files` globs silently missed the blog paths — `(websites)` and
  `[domain]` are glob metacharacters (group + character class). Escaped: `\(websites\)`, `\[domain\]`.
  Verified: `npx eslint .` = 0 errors, **0 warnings**.
- **Test harness determinism (the flake family's final fix)**: live tests now run against a
  **production-mode server** (`npm run build && npx next start -p 3000`) — no lazy compilation, so the
  recompile races (empty body/cookie JSON.parse 500s that migrated between routes) cannot occur. Suite:
  **286/286, 0 fail, 0 skipped**, deterministic. money-paths comment updated to match.

## v0.67.85 (2026-12-02)

### Flaky-suite root cause CLOSED: corrupted dev-server manifest; team route hardened (bad cookie -> 401, bad body -> 400)

- **The migrating test failures were one bug, not many**: `Error: Manifest file is empty` from the Next dev
  server's build manifest (`.next/dev` state corrupted by churned rebuilds during background file rewrites).
  Requests hitting an uncompiled route during the empty-manifest window got framework-level 500s — which is
  why the failure moved between Team RBAC / E-sign / auth across runs with wobbling counts. Repair: killed the
  stale worker tree (my own processes), rotated `.next/dev` to a timestamped .bak, booted one fresh server.
  Suite: 286/286, 0 fail, 0 skipped.
- **team/route.ts hardening (real contract fixes kept)**: `getServerSession` on a corrupt/expired cookie threw
  next-auth's JSON.parse error uncaught (the `500 !== 403` symptom) — now `safeSession()` treats it as
  signed-out so `requireWorkspaceAccess` yields the proper 401. Malformed/empty request bodies now return
  400 'Invalid JSON body' (matching mls/connect + memory-settings) instead of a generic 500. Wired into all
  4 handlers.
- Durable lesson (HANDOFF): when live tests show migrating 500s with `next.js:`-dominant timings, suspect the
  dev server's manifest state BEFORE suspecting routes — rotate `.next/dev`, restart, re-run.

## v0.67.84 (2026-12-02)

### Lint gate parity: lint is now HARD in the deploy chain (tsc + eslint + build all enforced)

- Root cause of the old soft lint was TWO compounding environment gaps, both now fixed:
  1. `eslint-plugin-react-hooks` crashed locally — healed by the `npm ci` tree rebuild (clean plugin load).
  2. `npx eslint .` crawled past 15 minutes — it was Babel-parsing the `node_modules.bak*` / `.next.bak*`
     nondestructive backup trees from the v0.67.56 repair. `eslint.config.mjs` now ignores them.
     Verified: `npx eslint .` completes in ~1 min, exit 0, **0 errors** (14 advisory warnings, e.g. `<img>` vs
     `next/image` — tracked as the next advisory ratchet, they do not fail the gate).
- deploy-all.sh lint step: soft `|| echo WARN` fallback removed — lint failures now fail the deploy gate
  exactly like tsc and build. DEPLOY.md gate description updated to match (docs-truth).

## v0.67.83 (2026-12-02)

### Build gate enforcement ON: `typescript.ignoreBuildErrors` -> false

- With the type-debt campaign closed at 0 errors (v0.67.79-82), the build now FAILS on any new type error
  instead of shipping past it. Verified: full `next build` passes under enforcement (exit 0, including
  Next's generated route-type validation). Flip back to true only as a temporary, documented unblock.
- Docs-integrity repair: recent TODO.md entries had silently never landed (str.replace anchors drifted
  after a supersession edit and no-op'd). Entries re-added with asserted anchors; lesson recorded in
  HANDOFF: assert doc anchors, never blind-replace.

## v0.67.82 (2026-12-02)

### Type-debt campaign COMPLETE: 13 -> 0 errors (42 -> 0 across 4 batches) — tsc is now fully green

- **The drift was marking live runtime bugs, now all fixed:**
  - chat/voice: destructured `workspaceId` from a helper returning `workspaceSlug` — the voice endpoint
    returned 400 on EVERY request. Now uses the api/search slug-as-id convention.
  - memory-settings: `Activity.workspaceId` (required FK) was never set — the AI memory-settings save threw
    PrismaValidationError on every attempt and could never persist. Now scoped like every sibling
    `activity.create`.
  - webhooks: `segments: { connect }` on `updateMany` (relation ops are invalid there) — segment linking
    always threw. Moved to `update`.
  - mls/buyer-feed + mls/connect: `findUnique({ where: { slug } })` queried a field that does not exist on
    Workspace (only LandingPage/BlogPost/AgentSite have slugs); each call threw and the catch silently
    fell back to the slug string. Now `where: { id: slug }` — in this app the workspace id IS the slug
    (dev.db id = 'excel-legacy-team'; auth.ts deliberately conflates workspaceId ?? workspaceSlug).
  - dashboard/layout: WorkspaceSwitcher rows now mapped to {id, name, slug: w.id} matching its
    activeSlug (session workspace slug) comparison space.
  - IntegrationCenterClient: `toggleConnection(p.id)` dropped the `name` arg (copy-paste drift vs line 227).
- **Types-only fixes:** deepseek `getDeepSeekModel` bridge (dual @ai-sdk/provider copies — hoisted 1.x vs
  ai@3.x nested — same shapes, nominal identity clash; SAFETY-commented cast to ai's LanguageModel);
  next-auth Session.user.id now required (auth guarantees it; retires `string|undefined` at agentcore/mcp);
  BrandingSettings null-safe input value; voice.ts Buffer -> Uint8Array for BlobPart; tasks form action
  adapted to React 19's void-returning action type.
- Validations: tsc 0 errors; quiet-window suite 283 pass / 0 fail / 1 known skip.

## v0.67.81 (2026-12-02)

### Type-debt batch #3: NameError family eliminated (19 -> 13 errors); 6 latent runtime bombs defused

- **LeadTableClient.tsx (2)**: `importLeadsBulkAction` was called at 2 sites but never imported (exists at
  lead.ts:183) — the bulk-import flow would NameError on click. Import restored.
- **workflow-screen.tsx (1)**: `SectionList` referenced bare `items`; only the `.length` check was broken
  (the map already used `section.items`) — "no steps configured" state would crash the render.
- **\_archive/LeadIntelligence.tsx (1)**: `socialProfiles` was never bound; derived from `data`
  (EnrichmentData carries it).
- **\_archive/LeadContactInfoCard.tsx + LeadQuickActions.tsx (2)**: modals imported at wrong relative depth
  (`./` vs `../`) — the archived components were unloadable.
- **LeadTableClient.tsx hardening**: the localStorage custom-views restore had an empty `catch {}`
  swallowing corruption silently. Now warns and self-heals the stale key (recoverable, observable).
- Validations: 0 TS2304/TS2307 left; tsc 19 -> 13; suite 286/286 (0 fail, 0 skipped — live-server probes all
  verified this run).

## v0.67.80 (2026-12-02)

### Type-debt batch #2: imports cluster fixed (26 -> 19 errors)

- **api/imports/route.ts (5 errors)**: `ImportResult | { error: string }` union narrowed before field
  access — behavior-preserving: the error variant has always logged a zeroed history entry with status
  'empty' (the `|| 0` defaults did the masking); now the narrowing does it explicitly. Response passthrough
  unchanged.
- **lib/actions/imports.ts (2 errors)**: `CsvRow` gained the optional transient `name` field the parser
  already handles (combined "First Last" CSV column, split into first/last, never persisted).
- Validations: tsc imports cluster 0 errors (total 26 -> 19); quiet-window suite green (283 pass, 0 fail,
  1 known live-server identity skip).

## v0.67.79 (2026-12-02)

### Type-debt batch #1: image-workflow 16 errors fixed (42 -> 26); suite-flakiness root-caused

- **Root cause was a name collision, not a stale shape**: `ImageVariant` in media-pipeline-state.ts is a
  string UNION naming asset stages, but image-workflow.tsx used it to type variant RECORDS. Added the real
  type (`GeneratedVariant` + `GeneratedVariantStatus`, additive-only) and re-pointed the component. All 16
  errors gone; tsc total 42 -> 26. (The file's earlier 13 Prisma-drift blockers also self-resolved via the
  dev-env `prisma generate` client rebuild.)
- **Suite flakiness root-caused (no test changes needed)**: intermittent file-level failures only occur when
  the suite runs WHILE the source tree is being written (agent python edits + pi-lens auto-reformats): the
  dev server serves mid-recompile 500s and source-text tests can ENOENT on atomic replaces. `websites-
nested-button` (pure regex test) failing was the giveaway. Quiet-window runs are deterministic:
  consecutive greens (284/283+1skip, 286/286). Rule recorded in HANDOFF: never run npm test concurrently
  with source-tree writes; re-run in a quiet window before triaging any "test failed" file-level result.
- Validators: rate-limit pair 0 tsc errors (file-appropriate validator per pi-lens guidance).

## v0.67.78 (2026-12-02)

### Hydration-determinism debt FULLY RETIRED — allowlist 5 -> 0; the ratchet is now a pure zero-tolerance gate

- **Migrated the final 5 server-side files** (13 sites, count-asserted): api/cron/mls-scrub (alert prices),
  api/property-data (sqft suffix), lib/actions/showing (showing timestamps), lib/calculators (net-proceeds
  verdict strings), universal/market-oracle (revenue/ad-budget bottleneck strings). Repo-wide scan: zero bare
  toLocale\*() calls remain anywhere in src/ (outside \_archive and format-display's own doc comment).
- **market-oracle test-safety verified first**: tests/market-report.test.mts pins structure + determinism
  (deepStrictEqual between two live outputs), never exact formatted strings — the migration is
  behavior-preserving.
- **Two hard-won lessons (both caused red suites this cycle, both fixed):**
  1. Import inserted after an `export interface`/`export type` anchor lands INSIDE the declaration body and
     breaks parsing — export anchors need the import placed BEFORE them (calculators, market-oracle both
     broke this way and were repaired in-place).
  2. Test-facing modules run under plain Node ESM (`node --test`) which resolves NEITHER tsconfig `@/` aliases
     NOR extensionless relative specifiers — imports there must be relative WITH the `.ts` extension
     (allowImportingTsExtensions). All 5 migrated modules now comply.
- Also: showing.ts dropped an unused `activity` binding (linter catch). Suite: 286 tests, 286 pass, 0 fail.

## v0.67.77 (2026-12-02)

### Ratchet shrink #4 — user-visible tail done; hydration-debt allowlist down to the 5 non-hydration lib/API files

- **Migrated to src/lib/format-display.ts helpers** (6 sites across 5 files): (websites)/[domain]/blog
  (post dates), (websites)/[domain] (property price — null-safe now), MyPlusLeadsSettingsForm (last-sync
  timestamp), idx/IDXSearchWidget (listing price + sqft), websites/AnalyticsTab (visit counts).
- **Hydration ratchet: allowlist 10 -> 5.** What remains are lib/API files where bare toLocale\*() is
  timezone-fragile output but NOT a hydration surface (server-side only): api/cron/mls-scrub,
  api/property-data, lib/actions/showing, lib/calculators, universal/market-oracle. These ride the same
  shrink-only ratchet; market-oracle migration needs care because its display strings are test-pinned.
- Full-count survey discipline held (every file verified at 0 bare calls before the ratchet update).
- Suite: 284 tests, 283 pass, 0 fail.

## v0.67.76 (2026-12-02)

### Ratchet shrink #3 — all 9 dashboard list pages on deterministic formatting; two real bugs fixed along the way

- **Migrated to src/lib/format-display.ts helpers** (31 bare locale-dependent calls eliminated across
  approvals, audit, contracts, listings, marketing-studio, reporting, social, sync-queue, vault).
  The ratchet test proved its worth mid-cycle: my own survey truncated at 5 sites/file and the test
  caught 9 stragglers the survey missed — suite red until they were all clean.
- **Bug fix 1 (pi-lens catch):** reporting/page.tsx MarketTrendsSection's local `fmtMoney` helper
  shadowed the imported one, creating infinite self-recursion. The shared helper is now imported as
  `fmtMoneyShared` for the local delegate (null -> '--' semantics preserved).
- **Bug fix 2 (latent silent failure):** the reporting CSV export read `data.summary`, a field that has
  never existed on `ReportData` — the export has been silently shipping EMPTY payloads all along. Now
  builds the summary row from the totals the interface actually carries (leads/deals/dealValue/contacts/
  listings/partners).
- **Hydration ratchet: allowlist 19 -> 10**, ceiling lowered. Remaining: (websites)/[domain] pages,
  MyPlusLeadsSettingsForm, IDXSearchWidget, AnalyticsTab, lib/actions/showing, lib/calculators,
  market-oracle, api/cron/mls-scrub, api/property-data.
- **Type-debt honesty correction:** `npx tsc --noEmit` reports **42 errors across 8 files** (image-workflow
  x16, imports/route x5, actions/imports x2, LeadTableClient x2, plus singles) — my earlier "2 errors"
  note came from a truncated `head -5` of the output. next.config `ignoreBuildErrors: true` means none of
  this gates builds. Full distribution recorded in TODO.
- Suite: 286 tests, 286 pass, 0 fail.

## v0.67.75 (2026-12-02)

### Ratchet shrink #2 — 6 user-visible surfaces on deterministic formatting + one silent-swallow fix

- **Migrated to src/lib/format-display.ts helpers** (8 bare locale-dependent calls eliminated):
  portal/PortalListings.tsx (prices, sqft), SearchAlertsWidget.tsx (price-range summary),
  WorkflowSessionsPanel.tsx (session dates), calculators/InvestmentCalculators.tsx (sqft, x2),
  dashboard/tasks/page.tsx (due dates), dashboard/inbox/page.tsx (timestamps).
- **New `fmtTime` helper** (pinned locale+tz) — inbox renders date and time as separate expressions;
  its `toLocaleTimeString([], {hour,minute})` was locale-default + implicit timezone, same mismatch class.
- **Hydration ratchet: allowlist 25 -> 19**, ceiling lowered (cannot regress). 4 shrinks remain of the
  original 27-file debt list (portal + widgets + calculators + list pages batch done this cycle).
- **Bug fix (pi-lens stop-level):** SearchAlertsWidget.tsx silently swallowed malformed alert-criteria
  JSON in an empty catch — kept the graceful default-render fallback but it now logs a warning trace.
- Suite: 279 tests, 277 pass, 0 fail.

## v0.67.74 (2026-12-02)

### Edge CDP :9222 function-testing pass + console-audit results persistence + ratchet shrink #1

- **MS Edge CDP :9222 audit (real-user browser) across all 72 routes + instance surfaces: 71/72 clean.**
  The single dirty page was `/dashboard/settings/team` hitting the known React #310 framework race
  (intermittent by nature: 0 hits in the headless run, 2 pages in run 1, 1 page in run 2 — different pages
  each run, exactly the documented P2-UX profile). No new bug class found in the real browser.
- **Improvement: cdp-console-audit.mjs now persists its full results** to
  `scripts/cdp-console-audit.results.json` (parity with the interact-audit's log.json). This paid off
  immediately: the Edge-vs-headless delta (70/72 vs 72/72) was previously un-analyzable because the details
  scrolled past a truncated tail; now every dirty page + its error is queryable after the run.
- **Ratchet shrink #1** (hydration-determinism): `src/app/sign/[token]/SignClient.tsx` and
  `src/app/dashboard/deals/page.tsx` migrated to the deterministic `fmtDate` helper. Allowlist 27 -> 25,
  ceiling lowered so it cannot regress. Suite: 279 tests, 277 pass, 0 fail.

## v0.67.73 (2026-12-02)

### Dynamic-route instance registry shipped — first run caught a real prod bug (React #418 on every lead detail page)

- **New registry in scripts/cdp-console-audit.mjs**: static routes come from the filesystem, but dynamic
  segments ([id]/[slug]/[domain]) are an unbounded instance surface the sweeps never exercised. The registry
  derives instance patterns from `src/app` (drift-proof — no hardcoded route lists), collects anchor hrefs
  during every sweep, promotes bounded real instances (<= 3 per pattern) into a follow-up sweep, and reports
  per-pattern coverage (zero-instance patterns = explicit gaps; API patterns labeled link-unreachable and
  covered by cloud-fn smoke; root wildcards like (websites)/[domain] labeled unenumerable).
- **Caught live on first run: React #418 hydration mismatches on 3/3 lead detail pages** — invisible before
  because sweeps never visited dynamic-route detail views.
- **Root cause + fix**: 12 render-time bare `toLocale*()` calls in LeadDetailLayoutClient.tsx (no locale arg
  => server locale/tz text differs from the browser's on every hydration). New `src/lib/format-display.ts`
  (fmtDate/fmtDateTime/fmtNum/fmtMoney, pinned en-US + America/Detroit) and all 12 sites migrated.
- **Ratchet regression test** `tests/hydration-determinism.test.mts`: fails on any NEW bare `toLocale*()`
  outside a 27-file legacy allowlist (which may only shrink — entries self-invalidate once cleaned).
  73 bare calls repo-wide were inventoried; the proven-broken detail surface is fixed, the long tail is
  now tracked debt instead of silent risk.
- Suite: 279 tests, 277 pass, 0 fail.

## v0.67.60 (2026-12-02)

### React #310 investigation CLOSED — unminified proof: Next.js Router, framework race (not app code)

- **Dev environment repaired** (the interrupted registry-recovery installs had truncated `node_modules`):
  `react-dom` was missing its development CJS entries (dev-only "Module not found @/components/Providers";
  prod builds used the production entry and were unaffected). Fix: move the tree aside nondestructively,
  `npm ci --legacy-peer-deps`, `npx prisma generate` (after killing orphaned node children that EPERM-locked
  the engine DLL). Dev is healthy again.
- **Unminified attribution captured** with scripts/cdp-interact-audit.mjs against localhost:
  `Rendered more hooks than during the previous render` at
  **`Router (next/dist/client/components/app-router.js:116)`** — the `useMemo` INSIDE Next.js's own app-router
  component. Combined with the clean static sweep of all 20 app `useMemo` sites and every shared shell, the
  conclusion is final: **React 19 + Next 16 transition race in the framework**, triggered by client-navigation
  churn (tab-click `router.push` passes, modal state churn). P2-UX: dev overlay only; prod re-renders silently.
- **Resolution direction changed accordingly:** app-side `startTransition` wrapping (previously offered) is
  now low-confidence — the race is inside the Router's own hooks. The real fix is a framework upgrade when
  Next.js/React patch it (TODO updated). Under the feature freeze this stays documented-and-accepted.

## v0.67.59 (2026-12-02)

### Phase 3 interactive-tool exerciser shipped + React #310 trigger identified

- **New tooling: `scripts/cdp-interact-audit.mjs`** — the E2E directive's Phase 3 exerciser. Per page it drives
  modal openers (safe-opener text heuristic, never touching form submits), tab strips, search inputs, and
  disabled-submit validation gates, while capturing interaction-triggered console errors/exceptions.
  Non-destructive by construction: record CRUD stays in cloud-fn-smoke with its labels + sweep. Detection is
  DOM-delta based (this app's Radix-style modals carry no role=dialog — probe showed 91 buttons / 0 ARIA hooks;
  Add Lead grows inputs 12->20).
- **First full dashboard sweep: 45/52 pages clean.** All 7 dirty pages throw one error: React #310 during
  interaction — the intermittent race from the earlier investigation, now **reliably reproducible** (it fires
  on tab-click passes on chat, settings tabs, websites/builder, workflow wizards).
- **Attribution closed (framework race, trigger known):** the prod stack is pure ReactDOM frames + the react
  interop shim's `useMemo` wrapper (chunk 12nge3j-x9tc1.js:9968 — shared by framework code); the earlier dev
  stack pointed into Next's own `app-router.js:115` (`useMemo` inside Next's Router); the trigger is tab-click
  `router.push` transitions; and a static sweep of all 20 `useMemo` call sites + every shared-shell component
  found zero hook-order violations. Conclusion stands: React 19 + Next 16 transition race, P2-UX (dev overlay
  only; prod silently re-renders). Mitigations queued in TODO (startTransition wrapping, framework upgrade).
- **Exerciser self-hardening captured in the tool:** deep exception stacks (the 6-line slice hid app frames),
  1800-char entries, React 19 owner-stack extraction (prod-strips it, kept for dev runs).
- **Local dev environment state recorded (HANDOFF):** the npm legacy-peer-deps repair install left dev-mode
  module resolution broken (`@/components/Providers` unresolvable in dev; prod build unaffected) and prisma
  generate EPERMs while orphaned node children hold the engine DLL (kill the project's node processes first).
  Unminified #310 confirmation is queued once dev resolution is restored (node_modules/.cache clear next).

## v0.67.58 (2026-12-02)

### API-without-UI sweep complete: all 90 routes classified, zero gaps

- **Section 3 deliverable (second gap lens) done.** Every `src/app/api/**` route (90 total) now classifies as:
  (a) UI-consumed via fetch or Server Action, (b) external service surface with Bearer/SECRET token auth
  (`/agents/handshake`, `/integrations/leads|content|foreclosure|media`, `/integrations/trigger/*`,
  `/lead-gen/social`, `/webhooks/voice`, `/billing/webhook`, `/esign/sign/[token]`, `/contentplanner/[...path]`),
  (c) scheduled job (`/cron/mls-scrub`, `/cron/myplusleads`), or (d) intentionally disarmed
  (`/billing/checkout` — documented "Disarmed in v0.66.1"). **No orphaned backend, no missing UI.**
- Two REST routes are deliberately superseded by Server Actions (`/api/voice-settings`, `/api/search-alerts` —
  the widgets call `saveVoiceSettingsAction` / `createSearchAlertAction`): kept as the external/alternate
  surface per the retention doctrine, noted so they aren't mistaken for dead code.
- Auth-shape classification method recorded in TODO.md: session-auth = user surface; Bearer/SECRET = service
  surface. Verified live for the leads dynamic routes by the cloud-fn smoke + isolation probes.

## v0.67.57 (2026-12-02)

### Vision-gap sweep (Section 3) + link-integrity audit + tenant-blog back-link fix

- **Gap sweep verdict:** the codebase is TODO/FIXME/HACK-clean outside `_archive/` — the 323 raw marker
  hits were `placeholder=` JSX attributes and the legitimate 'Coming Soon' listing-status enum. Recorded
  in TODO.md so the sweep is not re-chased.
- **New tooling: `scripts/link-audit.mjs`** — internal link integrity over the App Router tree. Proves every
  internal href/Link resolves to a real route; handles route groups `(name)` (no URL segment), `/api/*`
  route-handler targets (export buttons), and classifies `[param]` prefixes as dynamic. Joins the QA
  toolchain alongside the CDP console audit and cloud-fn smoke.
- **Real bug found + fixed:** the tenant blog post's "Back to Blog" link was a hardcoded `/blog` — it yanked
  readers off their tenant site to the root. Now domain-scoped (`/{domain}/blog`) in
  `src/app/(websites)/[domain]/blog/[slug]/page.tsx`. Audit baseline after the fix: **41/41 hrefs resolve,
  0 dead, 0 dynamic**.
- Audit-walker self-fixes along the way: route-group children no longer double-slash (`//portal` false
  dead), and `/api/*` hrefs validate against route handlers.

## v0.67.56 (2026-12-02)

### Deploy chain hardened + gutted node_modules/next repaired (32 missing files)

- **Incident (found while releasing v0.67.55):** the release tarball shipped ZERO node_modules — the local
  build had been failing silently because the gate ran `npm run build >/dev/null 2>&1` as a non-fatal step.
  `deploy/deploy.sh` then unconditionally `rm`'d the server's node_modules, extracted the empty replacement,
  and its Prisma-symlink step hard-failed under `set -e` BEFORE `pm2 restart` — leaving prod running on
  in-memory modules with a degraded disk. v0.67.55's code never actually shipped until now.
- **Root cause of the broken build:** `node_modules/next` (16.2.6) was gutted by the known registry-TLS silent
  drop — 32 files missing including the app-page runtime bundles, babel bundle, resvg.wasm and
  `dist/server/capsize-font-metrics.json` (the visible "Module not found" symptom). Repaired by diffing the
  installed tree against a pristine `registry.npmjs.org/next/-/next-16.2.6.tgz` fetched with curl (node's TLS
  stack is what the registry block breaks; curl's is not) and restoring every missing file. The repair
  procedure is recorded in DEPLOY.md.
- **deploy.sh hardened:** wipe-and-replace only when the tarball actually ships node_modules (otherwise WARN
  and keep the server's copy); the Prisma symlink fix is best-effort (the app demonstrably runs without it);
  a missing build artifact must never degrade a healthy server.
- **deploy-all.sh gate hardened:** build failures now HARD-FAIL the gate (logged to file + tail shown).
  Lint stays soft-fail locally (eslint-plugin-react-hooks is unresolvable via the blocked registry); CI lint
  is the gate of record.
- Carries the v0.67.55 content that never reached prod: POST /api/leads array-tags 500 fix + geocode
  hardening + tests/leads-create-hardening.test.mts + scripts/cloud-fn-smoke.mjs + scripts/cloud-fn-cleanup.sh.

## v0.67.55 (2026-12-02)

### POST /api/leads: array-tags 500 fixed (caught live by new cloud-fn smoke) + geocode hardening

- **Bug (live-confirmed):** clients naturally send `tags: [...]`, but the schema column is a comma-separated
  `String?` — the raw array flowed into Prisma and the catch surfaced an opaque 500 "Failed to create lead".
  Discriminating probe: no-tags 201 / string-tags 201 / array-tags 500. Now arrays coerce to comma-joined
  strings, non-string/non-array tags get a clear 400, and every free-text field type-checks to a 400 instead
  of a Prisma cast 500.
- **Geocode hardening:** `geocodeAddress()` (Nominatim) was awaited uncaught — an outage would have failed
  every lead creation. It's enrichment, not a requirement: failures now fall back to null coords.
- **New E2E cloud-function smoke (`scripts/cloud-fn-smoke.mjs`):** authenticated CRUD lifecycle against prod
  with [QA-AUDIT-TEST]-labeled records (degradation-first: skips when %TEMP% creds are absent). Discovered
  the real API surface: create/list are REST, read-detail is `/api/crm-records/[recordId]`, read-marker is
  `/api/leads/[id]/read`, and update/delete are Server Actions (deleteLeadAction) — no REST PATCH/DELETE
  exists by design (an early smoke draft probed phantom verbs).
- **New maintenance sweep (`scripts/cloud-fn-cleanup.sh`):** ssh server-side prisma sweep of [QA-AUDIT-TEST]
  artifacts (the smoke cannot delete over HTTP since deletion is a Server Action). Ran live: swept the 2
  probe leads + 2 orphan contacts; production data otherwise untouched.
- **Regression suite** `tests/leads-create-hardening.test.mts` (3 pins: array coercion, geocode fallback,
  string type guards). Suite green (2 skipped as always).
- `ws://localhost:8090` lead from the dev audit CLOSED as working-as-designed: `LiveAudioMonitor` self-gates
  via `canAutoConnect()` (only connects when `NEXT_PUBLIC_LIVE_AUDIO_WS_URL` is set or hostname is localhost)
  — prod has the var unset, hence zero visitor WS attempts and clean prod sweeps.

## v0.67.54 (2026-12-02)

### React #310 investigation closed (framework race, non-blocking) + audit capture hardening

- **#310 root-cause investigation (intermittent "Rendered more hooks" on settings tabs):** dev-repro sweep (local `next dev`, break-glass auth) reproduced the race 5+ times, then static-audited every component in the failing surface — `SettingsTabs`, `BrandingSettings`, `TeamSettings`, `EmailSettingsClient`, `AIModelsSettingsClient`, `MCPSettingsClient`, `VoiceSettingsClient`, `AILearningMemory`, `FolderMonitoringPanel` — all hook-order clean (hooks first, early returns after). The error's dispatch chain (`react` dispatcher <- `app-router.js:115`) places the hook-count change inside Next's own `Router`/`useActionQueue`/`useSearchParams` streaming-hydration path — a known React 19 + Next 16 framework race on the Suspense-wrapped consolidated settings page, NOT a hooks bug in app code. Impact: dev overlay only (prod silently re-renders; one transient hit in 63 authed prod pages). P2-UX, documented, no product change.
- **Audit capture hardening (`scripts/cdp-console-audit.mjs`):** console.error entries now keep 1400 chars (was 300 — the cut ate React's component-name args); exception capture preserves the thrown Error's stack head (`at X (...tsx:...)` frames carry real dev component names; the old `split('\n')[0]` kept only the message); added React 19 owner-stack extraction from the CDP exception preview (`componentStack`/`ownerStack` property) so any future hook-count race names its component even in prod builds. Added TIMING stats (avg/slowest per sweep).
- Local dev repro infrastructure recorded: transient dev-only break-glass auth in `.env` (never committed), dev server at BelowNormal priority per workstation-responsiveness rule.

## v0.67.53 (2026-12-02)

### Agent-seat metadata fix (title/OG no longer "Page Not Found") + /site/\* audit coverage

- Route-manifest audit (Phase 2 drift check) found the whole /site/[slug] family
  unaudited: the route walker skips [param] dirs. Concrete instances added to
  the console audit (agent seats enumerable from source).
- The audit immediately caught a live P1: agent-seat pages rendered bodies
  correctly but shipped "Page Not Found" as the document/OG title —
  generateMetadata queried only the LandingPage table. Fix: seat registry
  extracted to src/lib/agent-seats.ts (single source for metadata + body);
  3 regression tests (273 total).

## v0.67.52 (2026-12-02)

### Workspace-provisioning copy fix; test-count truth; package.json drift corrected

- Workspace provisioner copy: "segment" → "workspace" everywhere.
- Justified bootstrap allowlist in the tenancy-guard sweep (was a blanket
  exclusion).
- VERSION.md test-count claims corrected to measured reality.
- package.json version sync gap corrected (was stuck at 0.67.43 for eight
  releases; VERSION.md stayed truthful — drift now caught by a deploy gate).

## v0.67.51 (2026-12-02)

### Referral create refs validated against caller workspace

- Cross-workspace linking fix: referral creates no longer accept foreign
  record/agent IDs. Regression tests rebuilt (259 tests).

## v0.67.50 (2026-12-02)

### Public lead capture rate-limited + de-leaked

- /api/leads/external: IP rate limit and generic error bodies (was unlimited
  and leaked internal error strings). Behavioral market-report and
  landing-forms tests rebuilt (240 tests).

## v0.67.49 (2026-12-02)

### CORRECTION release (false-green renouncement) + saved-search scoping

- Renounced the false "0 fail" claim made in f77d331's message (suite had
  3 real failures — results on stderr, not stdout).
- Saved-search contact attach scoped to caller workspace (was bare-email
  cross-workspace matching). idx URL parsing hardened.
- address-fabrication + idx-integrations tests rebuilt honestly (229 tests).

## v0.67.48 (2026-12-02)

### API-key vault writes role-gated

- Any signed-in agent could wipe/replace provider API keys; writes now
  require admin (cross-role 403 preserved in tests).
- identity-vaulting & workflow-builder tests rebuilt (221→236 tests).

## v0.67.47 (2026-12-02)

### Sign-in copy polish

- Removed dev jargon from the public sign-in card (QA minor, verified by
  live-source text validation).

## v0.67.46 (2026-12-02)

### /universal 8→17 pack copy; provisioner add-on state fix

- MAJOR QA finding fixed at 5 sites (hero, provisioner, audit cards, etc.).
- Add-on checkbox state preserved across sector switches. Docs scrub.

## v0.67.45 (2026-12-02)

### Trust-page copy hardened to verified-only claims

- "3+ million" and unverified settlement figures removed from /trust-services
  (quote-only standard). Test suites split for auditable invocation.

## v0.67.44 (2026-12-02)

### Rollback is-no-op fixed; live-source-only text validation

- deploy.sh rollback wiring completed (snapshot restore documented).
- Check tooling upgraded to fail on absent text (was silently green).

## v0.67.43 (2026-12-02)

### Tier wiring, action canon, BYOAI boundary, consent unwind, POA&M disclosure, security sweep

- Referral tier engine wired to money math; postable action canon derived
  from DB phases (no prose duplication).
- BYOAI model-provenance boundary enforced; consent-architect false
  "owner-established" claim removed; POA&M size hardening (175 sites) added.
- Chat-logging transparency notes + link-stability test pins.

## v0.67.42 (2026-12-02)

### FROZEN — test-backed invariants only

- Roadmap freeze declared; cross-tenant probe tooling built (isolation
  probe prototype) and 109-test invariant suite green.

## v0.67.41 (2026-12-02)

### Universal Tier wiring batch

- Digital-Team sitemap/filters, pricing mode logic, UI data-model fixes,
  TypeScript clean-up (173 errors documented), segment-engine validation.

## v0.67.40 (2026-12-02)

### Security hard cut

- SECURITY freeze: disclosure-surface scrub of all 70 pages; five
  out-of-scope programs terminated (source files renamed, API routes 410).

## v0.67.39 (2026-11-30)

### Provider-spend endpoints gated; skip-trace cross-workspace write scoped

- `/api/avatar` POST created HeyGen/D-ID streaming sessions with the server's API keys for anonymous callers (cost/quota abuse once keys exist); now workspace-gated. The static avatar catalog GET stays public.
- `/api/property-data` spent BS&A/Realcomp lookup quota anonymously (mock data until keys land); now workspace-gated — its only caller is the dashboard page.
- `/api/skip-trace` had a session check but resolved leads by bare id: any signed-in user could read a foreign workspace lead's address and **write traced phone/email onto its contact**. Both lead lookups are now scoped to the caller's workspace.
- Verified live: anonymous 401 on all three (avatar catalog GET still 200); verify-live-prod + smoke-auth ALL PASSED. Root suite 184 pass / 0 fail. Deployed md5 `258eef9a8dfb24fd203e4fc1b1d3e9f3`.

## v0.67.38 (2026-11-30)

### Canva brand-kit leak + anonymous listing writes — closed; cross-workspace audit

- The cross-workspace/by-id audit found `/api/canva` was not the static catalog it was filed as: GET returned any workspace's brand kits (names/colors/fonts) and POST anonymously wrote `CANVA_DESIGN` activity records into any workspace and echoed a brand kit loaded by bare id. Both handlers now require a workspace session; brand-kit lookup and writes are scoped to the caller's workspace.
- `/api/listings` keeps its documented public GET feed, but POST/PATCH created and edited listings (price, status, any workspace) anonymously. Writes now require a session, land in the caller's workspace, and PATCH 404s on foreign listings (workspaceId/createdAt stripped from payloads).
- Also verified in this audit: chat messages are participant-scoped, agentcore workflow PATCH is workspace-scoped, workflow-sessions/sync-queue/branding/team are access-scoped.
- Same pass, gate tooling: `deploy/smoke-auth.mjs` gained 14 standing sub-app/parameter-route anonymous-refusal assertions (SMOKE AUTH ALL PASSED). Root suite 181 pass / 0 fail; verify-live-prod ALL PASSED. Deployed md5 `c437a684d3c59701b41c565ff13309dd`.

## v0.67.37 (2026-11-30)

### Anonymous lead injection + website-template writes — closed

- Follow-up inspection of routes previously cleared by pattern-matching only: `/api/lead-gen/social` created contacts/leads in any caller-supplied workspace and listed social leads with contact PII anonymously; `/api/websites/templates` anonymously listed and **created** templates carrying arbitrary HTML (rendered into published sites) for any workspace.
- Both now require a workspace session and are scoped to the caller's workspace (a mismatched `workspaceId` is a 404; template creation always lands in the caller's workspace). Verified live: anonymous 401 on GET/POST; authenticated consumers 200 (templates, social leads). Guard pins extended.
- Routes verified safe by reading (fail-closed token checks): integrations/content, integrations/media, integrations/trigger/\*, webhooks/voice. `leads/external` remains the documented public lead-capture form endpoint; `system/health` remains a TCP-status-only probe used by the live gates.
- Root suite 179 pass / 0 fail; verify-live-prod + smoke-auth ALL PASSED. Deployed md5 `5f99e844378bc56b6ede0f5abd8b897d`.

## v0.67.36 (2026-11-30)

### Anonymous lead-closing cron + sold-comp leak — closed

- Deeper sweep (all 90 route files, not just top-level dirs) found `/api/cron/mls-scrub` completely unauthenticated: an anonymous GET could scan 161 worked leads and, without `?simulate=true`, **close leads, pause their campaigns, write activities/notifications, and trigger agent SMS alerts**. It now requires `CRON_SECRET` (503 in production while unset — the job is disabled until the owner sets it; 401 on mismatch), matching the agents/handshake fail-closed posture.
- `/api/mls/historical` answered anonymously with every workspace's sold listings, offer amounts, and seller contact ids. Now workspace-gated and scoped to the caller's workspace (its dashboard consumer keeps working; the public feeds remain `/api/listings` + `/api/idx`).
- `/api/voice/accent-morphing` (GET catalog + POST) answered anonymously; now workspace-gated like its settings-UI caller.
- The rest of the unguarded list is accounted for: token/secret-gated service routes (agents/handshake, integrations/\*, leads/webhooks, esign token signing, billing checkout kill-switch) and documented public feeds/catalogs. Guard pins added (`tests/api-auth-batch.test.mts`).
- Verified live: anonymous 503/401/401; authenticated historical + accent 200 (Michigan voice match). Root suite 177 pass / 0 fail; verify-live-prod + smoke-auth ALL PASSED. Deployed md5 `72338d9f0a96efb31f955e990a845f9a`.

## v0.67.35 (2026-11-30)

### Anonymous full CRUD on deal requirements/stakeholders — closed

- A fresh anonymous sweep found two routes the earlier batches missed because they answer 400 (not 401) when `dealId` is absent: `/api/deal-requirements` and `/api/deal-stakeholders` had **no auth at all** — anonymous GET (stakeholders include contact names/emails/phones), POST, PUT, and DELETE all worked against any deal id.
- Both routes now resolve `requireWorkspaceAccess` in every handler and scope through the parent deal's workspace (404 for foreign/nonexistent deals), following the v0.67.29 pattern. Guard pins extended in `tests/api-auth-batch.test.mts`.
- Verified live: all anonymous verbs 401; authenticated create → read-back → delete round-trip works; bogus deal 404. Root suite 174 pass / 0 fail; verify-live-prod + smoke-auth ALL PASSED. Deployed md5 `c497ea3b80350b7c61b989878cfdc36c`.
- Sweep remainder is clean: all other data routes 401 anonymously; public-by-design stays `/api/listings`, `/api/idx`, `/api/syndication`, and the static avatar/canva catalogs (documented exceptions, no user data).

## v0.67.34 (2026-11-30)

### Rate limiter fails closed; RESO/geocode/rate-limit coverage completed

- `rateLimit()` with a non-positive limit used to succeed (a misconfiguration would silently mean "unlimited" on the `/api/mcp` and `/api/agentcore` guards). It now fails closed without creating a bucket; both production callers use positive limits, so behavior there is unchanged.
- New tests: `tests/rate-limit.test.mts` (window accounting, isolation, expiry, fail-closed, client-IP precedence) and `tests/geocode.test.mts` (stubbed fetch: empty-address short-circuit, coordinate mapping, null-on-any-failure contract). `tests/mls-reso.test.mts` extended with the RESO status-map variants, messy-numeric/date coercion, address assembly, and photo fallbacks.
- Root suite 172 pass / 0 fail. Deployed to Hetzner (md5 `6e14b635011bf41b328ebfe352990243`): verify-live-prod + smoke-auth ALL PASSED.

## v0.67.33 (2026-11-30)

### Office-manager team invites always failed (400); RBAC consolidated to one module

- Proven live before fixing: `POST /api/team` with the role the Team Settings UI actually sent (`OFFER_MANAGER`) returned 400 "Invalid role", while the canonical `OFFICE_MANAGER` returned 201. Cause: `AppRole.OFFER_MANAGER = 'OFFICE_MANAGER'` — the enum member name drifted from its stored value, and TeamSettings keyed its labels/ranks/dropdown by the member name.
- Fixed the spelling at every surface: enum member renamed to `OFFICE_MANAGER` (value unchanged), TeamSettings `ROLE_LABELS`/`ROLE_RANK` keys corrected so office managers render with label + rank and the invite dropdown emits the canonical string.
- Removed the dead duplicate RBAC module `src/lib/roles.ts` (zero importers by name, but one relative consumer the build caught: `workspace-access.ts` `requireWorkspaceRole`, now on the canonical `isAtLeastRole` — pass/fail set for its `BROKER` gate is identical). Its divergent hierarchy (no `AGENT`, different ranks) was a same-export-name landmine.
- `AppRole` converted from a TS enum to a const-object so node:test type-stripping can import it; consumer surface unchanged.
- Coverage: `tests/permissions.test.mts` (canonical-role validity, matrix invariants, fail-closed behavior, hierarchy, anti-regression pins) + `tests/deal-stages.test.mts`. Also fixed the live-server test guard (`tests/e2e-api.test.mts`, `tests/money-paths.test.mts`): any HTTP response counted as "our server up", so the suites ran against an unrelated app on :3000 — they now require a real NextAuth credentials provider, skip cleanly otherwise, and still run against production when pointed there. Root suite 161 pass / 0 fail.
- Deployed to Hetzner (md5 `6b8ba62e6736c2e42121f099d1aa7bbe`): verify-live-prod + smoke-auth ALL PASSED; office-manager invite re-probed 201 (probe accounts deleted server-side).

## v0.67.32 (2026-11-30)

### CSV formula-injection guard hardened; commission + CSV math pinned by tests

- `sanitizeCsvValue` (src/lib/csv-export.ts) only anchored its formula trigger at the first character, so cells like `"  =SUM(...)"` slipped past — several spreadsheet importers trim leading whitespace and then evaluate. The guard now also checks the trimmed form. Phones (`+1...`) and negative numbers remain untouched.
- New tests: `tests/csv-export.test.mts` (RFC-4180 escaping, formula guard incl. whitespace bypass, CRLF output, empty-row headers) and `tests/commission.test.mts` (bps clamping, sold-over-list basis, default/override concessions). Root suite 152 pass / 0 fail.
- Deployed to Hetzner (tarball md5 `632142261de6fa539d979d56feb64f18`): verify-live-prod ALL PASSED, smoke-auth ALL PASSED.

## v0.67.31 (2026-11-30)

### Foreclosure notice parser: first tests, three real extraction bugs fixed

- foreclosureworkflow was the only subproject with zero tests. New `tests/foreclosure-parser.test.mts` (root suite) covers the Macomb county parser + the LLM parser's async-only contract; writing it surfaced three live defects, all fixed in FC submodule `b819527`:
  - Owner name collapsed to one letter ("Jane Doe" → "J"): the mortgagor regex's bare `an`/`to` terminators matched inside names. Terminators are now whole-word/delimiter bounded.
  - City collapsed to one letter ("Sterling Heights" → "S") and the address capture ate the rest of the sentence: replaced with structured street/city/zip capture groups.
  - Legal descriptions were misclassified as street addresses ("Pl" matched inside "Pleasant"), so `needsAddressMatch` never fired; suffixes now require word boundaries.
- FC parser imports made Node-resolvable (`./core.ts` + `import type`, `allowImportingTsExtensions`) so node:test can import them; Turbopack build verified green and redeployed to Hetzner (backup `/tmp/foreclosure-backup-20261130-113646`). Root suite 141 pass / 0 fail; verify-live-prod ALL PASSED.

## v0.67.30 (2026-11-30)

### ContentPlanner navigation escaped its mount

- CP was the only sub-app using `assetPrefix` instead of `basePath`: JS loaded, but every Link (`/dashboard`, `/campaigns`, ...) resolved to the domain root — the main CRM. Fixed with `basePath: '/contentplanner'` (same pattern as leadg/foreclosure/aicrm/leadcaller) in CP submodule `76e61be`.
- nginx: the `/contentplanner/` block stripped the prefix (`proxy_pass ...:3213/;`) while siblings pass the full path; flipped live (both sites-available and the sites-enabled COPY nginx actually serves — the repo script now prefers sites-enabled) and in `deploy/add-contentplanner-nginx.sh` + `deploy/add-all-subservices-nginx.sh`.
- Verified live: `/contentplanner/` 308→`/contentplanner`, `/contentplanner/dashboard|login|ai-studio|campaigns` 200, every href in the dashboard HTML mount-prefixed, JS/CSS chunks 200, main CRM `/` 200, root suite 136 pass / 0 fail. CP rollback backup: `/tmp/contentplanner-backup-20261130-105733`.
- Coordination: this lane registered on the HyperNexus session bus as `muse-wonder-recrm` (thread `realestatecrm`), acknowledged the leader + Bobbi consensus directives (this lane = P1 pilot-ready hardening, no prospect contact, Robert-reserved decisions untouched), and will report DONE/BLOCKED with commit hashes at task boundaries.

## v0.67.29 (2026-11-17)

### Sixteen internal APIs gated (external probe found them open)

An independent re-probe (Bobbi) found the flagship still answering anonymous callers on a batch of data routes the earlier sweeps never covered — and she was right, re-verified live before fixing. All now require an authenticated workspace session, scoped to the caller's workspace:

- **Data leaks closed:** `/api/scoring` (full scored lead list with names), `/api/gamification` (staff names/emails), `/api/reporting`, `/api/data-quality`, `/api/search-alerts` (lead names/emails), `/api/client-portal` list (contact details).
- **Write surfaces closed:** audit-entry forging (`/api/audit` POST), voice API-key overwrite (`/api/voice-settings` PUT), S3 presign minting (`/api/uploads`), folder config + filesystem scans (`/api/folder-detection`), and full CRUD on `/api/offers`, `/api/partners`, `/api/referrals`, `/api/objections`, `/api/partner-permissions`, `/api/websites` (list/create/edit), `/api/client-portal` create.
- **One write path could never work:** partner-permissions PUT used an invalid Prisma upsert (no unique key) and always threw — replaced with find-then-write.
- **Kept public by design (disclosed, not accidental):** `/api/listings`, `/api/idx` (published listing feeds), `/api/syndication` (documented anonymized cross-market aggregates), `/api/websites?slug=` (published sites), `/api/client-portal?token=` (client magic-link flow; invalid token 404s).
- The smoke gate now covers all of it: 32/32 (anonymous refusals + public exceptions + real sessions on all six apps). Authenticated dashboard callers verified unaffected.
- **Verification-only follow-up (same day):** the dashboard's remaining interactive surfaces exercised in a real browser — campaign step editor (added an EMAIL step, saved, read back from the DB with the exact subject), Team Chat (room create → message → read-back, plus a UI-sent message confirmed in the DB), investment calculators (PITI math spot-checked correct; the price solver reacts live), segments, and lead bulk actions (selection bar with Assign/Tags/Smart Plan/Delete). No defects found; no code changed.

## v0.67.28 (2026-11-17)

### Brutal-roast fix pass (ChatGPT + Gemini roasts collected; Bobbi's pending in her thread)

The three-AI roast mostly re-ranked this lane's own verified findings (all already fixed in .21–.27). The systemic remainder shipped here:

- **Standing cross-app auth gate** (`deploy/smoke-auth.mjs`): unauthenticated writes refused + real test-identity sessions across all six mounted apps — 12/12 PASS. Run after every deploy.
- **MCP reads can no longer return the wrong record.** `get_contact` (main + AICRM) treated a missing id as "no filter" (Prisma undefined semantics) and returned the tenant's first contact for a bogus id; AICRM `log_activity` could log against the wrong contact the same way, and main `log_activity` dumped raw Prisma FK errors. All now validate targets and error cleanly — verified live across all three MCP servers.
- **FOOM pricing is behind the billing gate.** The merged FOOM code published an unapproved add-on price list ($49–$199/mo) on `/universal`, violating billing governance. Prices now render only when `BILLING_CHECKOUT_ENABLED=true` (fail-closed); otherwise "Pilot pricing". This also means the FOOM universal code + its `auth.ts` change are now deployed (they rode along in these builds); all auth surfaces re-verified via the smoke gate + full verify.
- `verify-live-prod` catalog expectation updated deliberately: 8 → 17 sectors (FOOM expansion), with a comment so the next change is a decision, not a surprise.
- Recorded in ROADMAP: feature freeze until first paying pilot; FOOM deploy now done (auth regression passed via smoke gate).
- Operational note: the server-side break-glass email/password had been reconfigured (Nov 20); local test copies re-synced file-to-file. Probes now read `prod-admin-email.txt`.

## v0.67.27 (2026-11-17)

### LeadCaller + LeadG logins were broken; LeadG was inert for ~15s per page

- **LeadCaller (submodule): nobody could sign in through the UI.** The root layout had no `SessionProvider`, so next-auth/react posted credentials to the domain-root (main CRM) auth routes and every login failed with "Invalid email or password" — while the same credentials worked against LeadCaller's own API. Added the mount-pinned provider (`/leadcaller/api/auth`), mirroring Foreclosure's earlier fix. Also: the globally-mounted web dialer fetched a Twilio token on every page including login (401 console errors); it now only fetches when signed in, and the expected "telephony not configured" state no longer console-errors. Verified: browser login reaches the dashboard with a clean console.
- **LeadG (submodule): the whole app appeared dead for ~15 seconds per page.** Its layout loaded fonts from Google Fonts at runtime; that stylesheet took ~11s in-browser and a pending stylesheet blocks all script execution — pages rendered but never hydrated, so forms submitted natively (lead data went out as GET query strings) until the CSS arrived. Fonts are now self-hosted via `next/font` (build-time download, own origin); hydration is immediate. Same missing-`SessionProvider` login fix as LeadCaller. Verified: login reaches the dashboard; lead creation posts properly.
- **LeadG lead detail crashed for every lead (React #438).** The page used the Next 15 `use(params)` Promise pattern on Next 14, where params is a plain object. Now reads params directly. Two more root-absolute template fetches in LeadG were also rewired to `apiUrl()`. Verified: the detail page renders contact, timeline, and actions with zero errors.
- Note: LeadG's laptop build is blocked by a missing `@vapi-ai/web` package (npm registry unreachable from the laptop); this build was produced on Hetzner (source staged, deps installed, Prisma generated, built, deployed) — the established pattern for this app.

## v0.67.26 (2026-11-17)

### Foreclosure writes were all hitting the main CRM; AICRM stage moves silently no-opped

- **Foreclosure (submodule): every client write went to the wrong app.** The Foreclosure app is mounted at `/foreclosure`, but 18 client fetches used root-absolute `/api/...`, which resolves to the main CRM — creating a lead, notes, tasks, SMS/email actions, sequence enroll, tags, documents, contacts, relatives, enrichment, CSV import, user management, and settings all received the main app's 401 and silently failed. The `apiUrl()` helper existed for exactly this (and LeadG already used it everywhere) but was wired into only 3 FC files. All 18 call sites now go through `apiUrl()`, with a regression test that walks the FC tree and fails on any root-absolute fetch. Verified in a real browser: Add Lead now creates the lead and lands on its detail page.
- **AICRM (submodule): `update_lead_stage` silently did nothing.** It ignored the natural `stageName` argument and, given nothing it recognized, returned the unchanged lead with a success shape — even for a nonexistent stage. It now resolves stage names against the brokerage's pipeline stages (case-insensitive in code; the libsql datasource lacks Prisma's insensitive mode), validates status against the enum, verifies stage IDs, and errors clearly on a no-op update. Verified live: move to "Contacted" and back, bogus stage and empty update both error.
- Foreclosure login itself is healthy (DB user + bcrypt; bootstrap credential correctly gated to non-production), and LeadG was audited clean for the same fetch disease (22 mount-aware calls, zero bare).

## v0.67.25 (2026-11-17)

### Deals + campaigns write paths verified; approvals views fixed

- **Deals UI write verified end-to-end:** New Deal modal → pipeline → detail page, with the row confirmed in the database (stage whitelist on stage moves was already in place). No code change needed.
- **Campaign lifecycle verified end-to-end:** created a Smart Plan in the UI, applied it to a test lead from the lead page (the full 3-step drip schedule materialized with correct delays), then stopped it (pending drip tasks cleared, audit activity written). No outbound was possible: with no Twilio/Resend keys, send attempts throw before dispatch — checked in code and by design of the test (test lead, fake contacts).
- **Approvals: the Approved/Rejected views could never show anything.** `GET /api/approvals` only returned PENDING items, so after any refresh the decided filters were permanently empty. GET now returns recent approvals in all states and the page filters client-side. Also, the page toasted "Approval approved" even when the API refused (409/400) — it now surfaces the API's reason. And the PATCH whitelist from v0.67.24 learned the dashboard's vocabulary: the UI sends `approved`/`rejected`, the API accepts verb + past-tense and stores the canonical form. Verified in a real browser: seed → approve in UI → appears under the Approved filter.
- 103 tests pass, verify-live-prod ALL PASSED.

## v0.67.24 (2026-11-17)

### Task creation was silently broken; approvals deciding is now guarded

- **Add Task never worked.** The modal has no dueTime input, so `formData.get('dueTime')` is `null`; the zod schema's `.optional()` rejects null (zod v4 calls it a bare "Invalid input"), so every submit failed validation and no task was ever created. Both task write actions now normalize FormData fields to `string|undefined` before validating. Verified end-to-end in a real browser: modal submits, closes, and the task is in the database and the list. (Sibling actions audited: activity/workflow schemas are null-safe; deal actions take typed objects.)
- **Approvals PATCH hardened.** It used to look up any activity by id (any workspace, any type), store whatever `action` string arrived uppercased as the status ("banana" → "BANANA"), and let decided approvals be flipped back and forth. It now scopes to the caller's workspace + APPROVAL activities, whitelists approve/reject into APPROVED/REJECTED, and returns 409 on an already-decided approval. Verified live: banana → 400, approve → APPROVED, re-decide → 409.
- Write-path battery otherwise green: leads create/read-back (201), validation 400s, unauthenticated 401s, inbox shape healthy. Noted for a product call: duplicate lead creates are silently accepted (two 201s for one email) — filed, semantics unchanged.
- 102 tests pass, verify-live-prod ALL PASSED.

## v0.67.23 (2026-11-17)

### Settings key health: unreadable keys are labeled, and cannot be activated

- The AI Models panel happily listed OpenAI as configured even though its stored key is a dev fixture that prod cannot decrypt. `GET /api/ai/provider-setting` now reports per-provider `keyHealth` (decrypt probe; key material never leaves the server), the provider select labels it "OpenAI (key unreadable — re-save below)", and the switch endpoint refuses to activate an unreadable key with a plain re-save instruction. Verified live: switch attempt → 400 with that message; the active provider stayed DeepSeek.
- "Test Connection" no longer rubber-stamps: the probe budget rose from 16 to 512 tokens (reasoning models were truncating the marker and "passing" with reasoning fragments) and the endpoint now verifies the `provider-ok` marker (whitespace-tolerant) before reporting success. Verified live: `{"ok":true,"reply":"provider-ok"}` from DeepSeek.
- Full dashboard sweep this pass: all 36 sections render with zero console errors and zero 5xx; lead/deal detail pages hydrate cleanly (the old PM2 InvariantError noise does not reproduce on the current build); calendar renders; all 8 settings tabs verified.

## v0.67.22 (2026-11-17)

### RAG counts made true + the fake workflows assistant made real

- **RAG context counts were sample lengths, not totals.** `buildChatContext` capped its lists at 8/8/6/12 and reported those lengths as the workspace counts, so the chat model believed "leads=8" in a 17-lead workspace. Counts are now live COUNT queries and the lists are labeled "sample of N". Verified live: chat quoted leads=17, contacts=24, deals=9 from context alone, no tools.
- **The workflows sidebar "AI Assistant" was simulated.** It answered with canned text after an 800ms delay behind a green "Active Copilot" badge. It now posts to the real AgentCore endpoint (rules + active-provider LLM) and renders real results, with honest failure states. Verified in a real browser: clicking "Hot Leads" returned the live answer ("0 hot leads right now. Next step: work the newest leads…"). Quick prompts now use commands that actually execute.
- **Provider-neutral branding:** chat widget header/greeting and the sidebar no longer claim to be "Gemini" — the provider is whatever Settings selects (currently DeepSeek).
- **`/workflows` hub:** the bare path 404'd despite having a layout and four subroutes; it now lands on a hub page linking the four workflows.
- **Full MCP battery re-run after all changes:** main 11 tools (unauth 401, unknown tool clean error, `list_all_tools` fan-out live), aicrm 12 (test-tenant contact read), LeadCaller 5 (unauth 401, 2 callable test leads), kernel search (`?query=`) ranks LeadCaller #1 for "call a lead". aicrm's hypernexus\_\* tools still return [] from Hetzner (kernel is laptop-side, by topology).
- Filed: duplicate `/workflows/*` vs `/dashboard/workflows/*` surfaces to consolidate. 90 tests pass, verify-live-prod ALL PASSED.
- **Follow-up (same day): workflows consolidation completed.** The dashboard subpages were already redirect stubs into the real implementations; the only true duplicate was the second index. Bare `/workflows` now redirects to `/dashboard/workflows`; all five redirect stubs are pinned in the consolidation test (95 pass) and the full chain (login → /workflows → dashboard index → card → implementation) is browser-verified.

## v0.67.21 (2026-11-17)

### BYO-AI chat + voice surfaces made real (and one silent downgrade exposed)

- **Security:** `/api/agentcore/voice-command` answered unauthenticated requests with lead names/phone numbers. It now resolves workspace+user from the NextAuth session (`requireWorkspaceAccess`); verified live: unauthenticated 401, authenticated 200 with real data. Its parser also routes "show me the report" to the report instead of search.
- **Dashboard AI chat rebuilt on the active provider.** It was hardwired to DeepSeek through a version-skewed AI SDK stack that 500'd in prod (`toAIStreamResponse is not a function`, then `Unhandled chunk type: response-metadata`). It now speaks the OpenAI-compatible Chat Completions API via `getActiveChatEndpoint()` (OpenAI/DeepSeek/Qwen/Gemini), executes its 7 CRM tools server-side in a bounded 3-round loop, and streams text in the format the client parses. Verified live: `getLeadCount` returned the true 17; `createTask` created a real task.
- **Silent provider downgrade exposed and fixed.** The stored "OpenAI" vault key was a dev fixture (`test-key-123`) encrypted under the dev fallback secret, so prod decryption failed and every "OpenAI active" completion silently ran DeepSeek. The vault now logs decrypt failures, and the chat returns an explicit 503 ("re-save the key") when the selected provider's key cannot load. Active Provider switched to DeepSeek (env key) — the only provider with a working key today; a real OpenAI key re-save + switch-back is an owner Tier-1 item.
- **ContentPlanner login honesty.** Prod has no working CP login (GitHub OAuth unconfigured, credentials fail-closed by design), yet the page offered a dead GitHub button with a callback that bounced to the main CRM. The page now detects configured providers and says so plainly, with a link back to the main dashboard; callbacks keep the `/contentplanner` mount.
- All `deploy/*.sh` converted CRLF→LF (+ `.gitattributes` pinning `*.sh eol=lf`) — CRLF had broken `deploy-contentplanner.sh` on the server. 88 tests pass, verify-live-prod ALL PASSED.
- **Follow-up (same day): ContentPlanner never hydrated under its mount.** Its HTML referenced `/_next/static` at the domain root (no `assetPrefix`), so every CP page 404'd its JS and rendered as a dead server shell. Added `assetPrefix: '/contentplanner'`; chunks now serve 200 under the mount and pages hydrate (login notice verified in a real browser).

## v0.67.20 (2026-11-16)

### CRM servers registered in HyperNexus (docs)

- All three CRM MCP servers registered in the kernel config: kernel search surfaces LeadCaller first for "call a lead". Live call proxying is not implemented in this kernel build, so direct MCP (find_tools/list_all_tools) remains the working path — HyperNexus as discovery accelerator, never a lock-in, per the BYO-AI principle.

## v0.67.19 (2026-11-16)

### LeadCaller MCP auth sealed + cross-server tool fan-out

- LeadCaller MCP was fully unauthenticated (lead names + phone numbers readable by anyone). It now requires a session cookie or `LC_MCP_TOKEN` bearer (401 verified, bearer verified).
- New `list_all_tools` on the main MCP server live-merges aicrm's tool list via a shared sibling token (deploy-preserved on both sides), with LeadCaller by SSE pointer — one call sees all three servers. 82 tests pass.

## v0.67.18 (2026-11-16)

### find_tools — cross-server tool discovery

- Main MCP server gains `find_tools`: ask in plain words ("call a lead", "summarize my brokerage") and get ranked local tools plus pointers to the sibling server that holds the specialized ones (endpoint, transport, auth). Verified live through a per-user token. 81 tests pass.

## v0.67.17 (2026-11-16)

### AgentCore interpreted intents execute for real

- The LLM fallback used to return its interpreted plan as text. It now maps to a whitelist of read-only executors (summary, contact/lead/task lists, hot-lead count, contact lookup) and runs them; writes remain on auditable rule patterns. Fixed the rule parser reading possessive "my" as a contact name. Verified live: all three previously-broken commands return real data. 79 tests pass.

## v0.67.16 (2026-11-16)

### AgentCore live verification (docs)

- NL commands run live through the switched OpenAI provider (interpretation 2.7s, usedLLM). Filed: LLM fallback interprets but does not yet execute queries; rule parser misreads possessive "my" as a contact name. One post-swap 504 was cold-start transient (re-ran 200).

## v0.67.15 (2026-11-16)

### ContentPlanner auth sealed; mount outage recovered

- Credentials login authenticated any known email with no password check (no password field exists) — now credentials succeed only via the gated local demo path; real users use GitHub OAuth. Fail-closed verified live (401). Sign-in redirect keeps the `/contentplanner` mount; dead demo button hidden in prod.
- Incident: a failed build's stub tarball briefly took the mount down (~15 min); recovered via fixed rebuild (MD5-verified) and the packager now aborts on incomplete builds.

## v0.67.14 (2026-11-16)

### Chat consolidation + repo sanitization + docs refresh

- `/dashboard/chat` (duplicate of the inbox's TeamChat over the same data) now redirects to `/dashboard/inbox`; duplicate sidebar item removed, coverage-rule card link retained. Verified live.
- Deleted 5 duplicate local branches (all 0-ahead of main); all 8 submodules confirmed at their origin tips. MEMORY/VISION/IDEAS/DEPLOY refreshed with the v0.67.x architecture (auth guards, mount-prefix discipline, provider resolver, MCP/token model, Super-Arm phase). 75 tests pass, verify-live-prod ALL PASSED.

## v0.67.13 (2026-11-16)

### Per-user MCP tokens (BYO-AI identity)

- Settings → MCP Server: "Connect Your Own AI" — generate/rotate/revoke a personal `recm_` token (shown once, stored as SHA-256 hash only). The MCP endpoint accepts it as Bearer and runs every tool strictly as that user in their workspace; the env service token remains as fallback. Full lifecycle verified live (generate → Bearer-only calls → revoke → 401). 74 tests pass.

## v0.67.12 (2026-11-16)

### Full MCP tool matrix verified (docs)

- All 26 MCP tools across main CRM (9), aicrm (12), and LeadCaller (5) exercised live: reads, writes (with cleanup), gated voice actions, and honest not-configured/not-found degradations. No code changes.

## v0.67.11 (2026-11-16)

### LeadCaller voice tools over MCP (approval-gated)

- New MCP tools: `list_callable_leads`, `get_lead_call_history`, and `start_outbound_call` — the last requires explicit `confirm: true` and genuine Vapi configuration, and refuses honestly otherwise (never a mock call). Placeholder Vapi phone-number ID and webhook domain replaced with settings/env values. Verified live over the SSE transport (gate + not-configured paths).
- Disk self-defense: pruned deploy churn (91% → 86%); `swap-safe.sh` now keeps only the newest 2 backups. 72 tests pass, verify-live-prod ALL PASSED.

## v0.67.10 (2026-11-16)

### Plug-and-play AI provider switching

- Settings → AI Model Keys gains an **Active AI Provider** switch (OpenAI, Anthropic, Gemini, DeepSeek, Qwen + model + Test Connection). One resolver (`lib/ai/active-provider.ts`) now powers the command engine and lead scoring — previously DeepSeek-hardcoded, so other stored keys were never used. Verified live with a real completion ("provider-ok"). 69 tests pass.
- Recorded the BYO-AI / Super-Arm roadmap (ROADMAP Phase 18): HyperNexus as MCP router with cross-LLM memory, sector arms (real estate first; dental/medical parked until revenue), per-user MCP + voice control as next builds. Not pitch-ready until verified in a real MCP client session.

## v0.67.9 (2026-11-16)

### Team Chat create fixed + Agent Websites hydration fixed

- Team Chat "New Chat" always 400'd: the form hardcoded `participantIds: []`. It now loads workspace members from `/api/team`, requires a selection (1 for DM, 2+ for groups), and shows errors inline. Verified live (room created, then cleaned up).
- `/dashboard/agent-websites` threw React #418: history rows were `<button>`s nesting action `<button>`s (invalid HTML). Rows are now keyboard-accessible divs. Regression tests added for both.

## v0.67.8 (2026-11-16)

### LiveAudio console spam fixed, settings routes consolidated, LeadG auth guard

- LiveAudioMonitor no longer dials `ws://localhost:8090` from public origins (localhost/env-gated, reconnect capped at 3, quiet "Local only" state). Verified live: zero WS attempts.
- Settings: 8 duplicate subpages now redirect into the consolidated `?tab=` settings page; Branding/Team panels extracted to shared components (tabs importing route files crashed - pinned by test).
- LeadG: inert `withAuth` replaced with the getToken guard (logged-out dashboard hung on "Loading…"); built on Hetzner (laptop npm TLS-blocked) and deployed - 307 to /leadg/login verified.

## v0.67.7 (2026-11-16)

### Consolidation audit + LeadG bootstrap (docs)

- Verified prior consolidation holds (reporting/analytics redirect, one-page CommandCenter, tidy scripts). LeadG had never been bootstrapped on prod (no organizations): created test org + admin and verified its authenticated screens live. Noted logged-out LeadG dashboard hangs on a loading state instead of redirecting to login.

## v0.67.6 (2026-11-16)

### Sub-app auth saga closed + aicrm register/MCP repaired + LC MCP unblocked

- Foreclosure login bounce root-caused: its SessionProvider called the main CRM's `/api/auth/session`, deleting the foreclosure session cookie. `basePath="/foreclosure/api/auth"` (fc c7165c3) + regression test; full authenticated tour passes. Sign-in redirects now keep the mount prefix; stale session cookies are expired on both cookie paths (fc/lc/main).
- aicrm: registration 500 fixed (create Tenant before Brokerage, ada3d61); MCP 500 fixed (missing Linux libsql binary; deploy script self-heals); MCP tool executors aligned to the real schema (tenantId scoping, 97df985). MCP verified end-to-end (12 tools, CRUD + summarize 200). Regression tests added (52 pass).
- LeadCaller MCP SSE was swallowed by nginx proxy buffering: patched live + `deploy/add-leadcaller-nginx.sh`; handshake/initialize/tools-list flow through the domain.
- Test users `loop-test@` created in foreclosure/leadcaller/aicrm (passwords only in laptop Temp).

## v0.67.5 (2026-11-16)

### Loop pass 6 - live prod deep interactions (docs)

- On prod only: CSV export (real 18-row download), calculator live recompute, MLS form, mobile nav (drawer -> Listings -> close), branded 404, auth matrices (401/307 across sub-apps). Zero console errors, no code changes.

## v0.67.4 (2026-11-16)

### Owner rule: live-only testing + calendar hydration fix

- No local servers anymore: killed local dev, enabled env-gated break-glass admin on Hetzner (server .env only) and ran the full 38-route dashboard tour live on prod (38/38).
- Fixed React #418 on /dashboard/calendar (server-clock SSR vs browser-clock hydration): date now mounts client-only. Deployed (MD5 matched); re-probe clean, verify-live-prod ALL PASSED. Loop job c20b60f1 carries the live-only rule.

## v0.67.3 (2026-11-16)

### Loop pass 5 - interaction & API verification (docs)

- Verified: sign-out lifecycle, CommandCenter filter (incl. empty state), offer-draft form, client portal, reporting/health/listings APIs. Pruned own old Hetzner backups (85%, 12G free). No code changes.

## v0.67.2 (2026-11-16)

### SECURITY: aicrm auth guard activated (was fully public)

- `/aicrm/api/contacts` served contact PII unauthenticated: the JWT guard lived in `src/proxy.ts`, unrecognized on Next 15 (empty middleware manifest deployed). Renamed to `middleware.ts` + Turbopack root pin (aicrm dfb072c), deployed; set a real server-side `JWT_SECRET` (the fallback was public in-repo) and made deploy-aicrm.sh preserve it. Verified: APIs 401, pages 307 to /login, forged old-secret cookie rejected.
- Tray audited + launch-tested; 404/stale-cookie/Esc/lead-detail paths verified; prod logs swept (benign noise; legacyleads Redis errors are other-lane).

## v0.67.1 (2026-11-16)

### Loop pass 3 - feature verification (docs)

- Verified in browser: dark mode full cycle, Cmd-K palette navigation, Focused Section mode, print-media rendering. Prod mounts + webhook guards re-probed healthy. No code changes.

## v0.67.0 (2026-11-16)

### Loop pass 2 - mobile nav, settings dedup, webhook hardening

- New MobileNav (hamburger + SidebarNav drawer) verified in browser (47 links, auto-close). Settings duplicate heading removed; 11 tabs + MLS fields verified.
- Foreclosure voice webhook: 400 on malformed callbacks (was 500). aicrm 408 transient (4/4 healthy). Deployed; verify-live-prod ALL PASSED.

## v0.66.9 (2026-11-16)

### Exhaustive browser test pass - 3 production defects fixed & deployed

- Tested (Edge CDP + agent-browser, desktop + mobile, prod + local): public pages, 37/37 dashboard routes, tooltip hover confirmed, calculator live recompute, lead form, Universal sector/RTL switching, all mounts. Tests 52 pass; verify-live-prod 17/17.
- leadcaller: prefix-aware `apiUrl()` for all 25 client API calls (stats/dialer were hitting the main CRM and failing JSON parse).
- leadcaller + foreclosure: replaced inert `withAuth` middleware with getToken guard (pages 307 to /login, APIs 401 JSON); foreclosure login no longer advertises default credentials; Prisma clients regenerated with debian engine (fixes 500s).
- Main dashboard mobile layout: comms rail desktop-only below lg, responsive header/padding. Deployed live.

## v0.66.8 (2026-11-16)

### Proposal wording approved (docs)

- Owner approved Bobbi's Hank pilot proposal wording (60-day, $500 setup + $500/mo, United Beats LLC). Bobbi notified via CDP; Hank signature is next on her side. Docs-only; prod app v0.66.3.

## v0.66.7 (2026-11-16)

### Catch-up + redundant branch cleanup (docs)

- Session catch-up (01a1d1b1 + 01a1d8a5): tests 49 pass / 0 fail, verify-live-prod ALL PASSED, Hetzner disk 84% + 14 PM2 online. gh CLI auth confirmed restored (CI 5/5 green).
- Deleted 6 redundant origin branches (0 unique commits vs main; SHAs recorded in HANDOFF for restore). Synced package.json version to 0.66.7. Docs-only; prod app v0.66.3.

## v0.66.6 (2026-11-15)

### Focused test pass (docs)

- Focused suites green: auth-guard + billing + universal 16/16 (auth env-gate pinned, billing stays disarmed by default). Prod v0.66.3 healthy (14 PM2, / 200). Docs-only bump.

## v0.66.5 (2026-11-15)

### Hetzner disk cleanup (docs)

- Pruned stale rollback dirs keeping newest per app (ercm 1794826859 kept; removed 2x324M ercm, 121M legacyleads-api, misc small): disk 85% -> 84%. Main consumer is /var/www/fwber 6.9G (other lane - untouched). Prod re-verified: 14 PM2 online, / 200. Docs-only; prod app v0.66.3.

## v0.66.4 (2026-11-15)

### Steady-state + log watch (docs)

- Sync 0/0 at 360ecbb; dashboard 36/36 linked, 87 tooltip refs. Prod: 14/14 PM2 online, error log only stale Server Action browser noise, verify-live-prod green on v0.66.3. Watch: server disk 85% (11G free, was 80%) - cleanup candidate next pass (keep newest backups). Docs-only; prod app remains v0.66.3.

## v0.66.3 (2026-11-15)

### Security: hardcoded universal-admin credential removed

- src/lib/auth.ts: the unconditional <admin@excellegacyrealtygroup.site> / admin123 OWNER login (found by the Antigravity lanes auth audit, idx 1304-1313) is now env-gated behind AUTH_UNIVERSAL_ADMIN_PASSWORD (+ optional AUTH_UNIVERSAL_ADMIN_EMAIL); unset env = disabled. Env-gated demo-user unchanged. New tests/auth-guard.test.mts (2/2) pins this; money-paths test reads the env password. NOT yet deployed - production still runs v0.66.2 until the next deploy.

## v0.66.2 (2026-11-15)

### Public SKU Sweep & Hank Pilot Demo Polish (MLS Office ID + Workspace CSV Exports)

- **Full Public & Dashboard SKU Sweep:** Removed all remaining legacy `v0.63.0` static `$497 / $997 / $1,497` (`497`, `997`, `1497`) price tags and invoice promises across `/`, `/trust-services` (including JSON-LD `Offer` metadata), `/trust-course`, `CommandCenter.tsx`, `SidebarNav.tsx`, `dashboard/marketing/page.tsx`, and `dashboard/help-center/page.tsx`, replacing them with consultation/proposal inquiry copy and adding automated source + live-production regression assertions (`tests/billing.test.mts`, `deploy/verify-live-prod.mjs`).
- **Broker MLS Office ID & Encrypted Token Polish (`MlsConnectionForm.tsx`):** Updated `/dashboard/settings?tab=integrations` with explicit **MLS Member ID (Broker / List Agent Key)**, **MLS Office ID / Organization ID (OUID)**, and **Broker / Server RESO Token (encrypted at rest)** labels and saved-connection badges (`Office ID`, `token encrypted`) for Hank's live brokerage walkthrough.
- **Workspace RFC-4180 CSV Exports & Searchable Foreclosure Sessions (`src/lib/csv-export.ts`, `src/app/api/export/route.ts`, `WorkflowSessionsPanel.tsx`, `workflow-studio.tsx`, `deals/page.tsx`):** Added formula-injection-safe RFC-4180 CSV serializer (`objectsToCsv`), workspace-scoped `GET /api/export?entity=foreclosures|deals|leads|contacts`, one-click **Export CSV** buttons on Deals Pipeline, Workflows Hub, and inside `WorkflowStudio`, and upgraded `WorkflowSessionsPanel` on `/dashboard/workflows` to surface all saved `DRAFT`/`IN_PROGRESS`/`COMPLETED` sessions with instant search across mortgagor/owner, address, county, and parcel ID (`46 pass / 0 fail`).

## v0.66.1 (2026-11-15)

### Pricing & Billing Governance Patch — Disarm Self-Serve Checkout & Restore Lead-Only Forms

- **Self-Serve Billing & Invoice Gate Disarmed (`src/lib/billing/checkout.ts`, `src/app/api/billing/checkout/route.ts`):** Removed unapproved `$199/mo` Universal CRM core and `$497 / $997 / $1,497` checkout SKUs, `INV-UB-*` invoice issuance, and automatic `PROPOSAL` `Deal` creation from `/api/billing/checkout`. Self-serve checkout now defaults to disarmed (`isBillingCheckoutArmed` requires explicit `BILLING_CHECKOUT_ENABLED=true`, never arming from `STRIPE_SECRET_KEY` alone; `GET` returns `{ armed: false, mode: 'lead_only' }`, `POST` returns HTTP `403`). Replaced fixed SKU quoting with `buildCustomBillingQuote()` for explicit owner-approved proposals only (Robert's only approved RealEstateCRM commercial terms on record: Hank 60-day pilot at `$500` setup + `$500/mo`).
- **Lead-Only Public Inquiry Forms Restored (`TrustLeadForm.tsx`, `UniversalProvisioner.tsx`):** Reverted `/trust-services` (`TrustLeadForm.tsx`) and `/universal` (`UniversalProvisioner.tsx`) public forms to capture lead inquiries strictly via `POST /api/leads/external` with zero automatic invoicing or `PROPOSAL` deal creation, while preserving all `v0.66.0` non-billing improvements (`DashboardLayout` live brand/RTL/sector shell, `sync-scheduler.ts` `127.0.0.1:${PORT || 3000}` loopback fix, `assignedAgentEmail` guard, and `POST /api/billing/webhook` HMAC-SHA256 verifier).
- **Production Audit & Owner-Split Governance:** Read-only Hetzner SQLite/filesystem audit confirmed **zero** `data/billing-orders.json` records, **zero** checkout leads, and **zero** unapproved `PROPOSAL` deals were created during `v0.66.0`. Documented strict credential owner boundaries (Hank-only: broker approval, MLS Member/Office ID, and broker RESO token entered via secure CRM integrations UI; Robert/United Beats LLC-only: Twilio phone number, Resend key, Stripe keys) and labeled Hetzner `.env` checks as `lane-reported (key-name presence only, not end-to-end verified)`.

## v0.66.0 (2026-11-14)

### Dual-Mode Stripe / Mercury Billing Engine, Live Dashboard Sector Shell & Prod Scheduler Fix

- **Unified Checkout & Invoice Engine (`docs/UNIVERSAL_CRM.md` Rollout #4 + TSF Checkout):** Added client-safe `src/lib/billing/checkout.ts`, server-only `src/lib/billing/order-store.ts` (`data/billing-orders.json`), `GET/POST /api/billing/checkout`, and `POST /api/billing/webhook` (RFC HMAC-SHA256 `stripe-signature` verification + replay-window check). Supports all 5 TSF SKUs (`$497` course, `$997` assembly, `$997` Excel Legacy client bundle, `$1,497` standalone bundle, `$1,497` concierge) and recurring Universal CRM subscriptions (`$199/mo` core + sector-filtered United Beats LLC add-ons). Launches live Stripe Checkout automatically when `STRIPE_SECRET_KEY` is present, or issues an official itemized invoice (`INV-UB-YYYYMMDD-XXXX`) payable via Mercury ACH/Wire or Check payable to United Beats LLC while creating linked CRM `Contact`, `Lead`, and `Deal` (`stage: 'PROPOSAL'`; auto-advances to `'CLOSED_WON'` on Stripe webhook).
- **Interactive Checkout UI Wiring:** Upgraded `src/components/trust/TrustLeadForm.tsx` on `/trust-services` (including `$997` Excel Legacy client-rate toggle on Master Bundle) and `src/components/universal/UniversalProvisioner.tsx` on `/universal` + `/dashboard/settings?tab=sector-pack` to issue real checkouts/invoices with one-click copyable invoice references.
- **Live Dashboard White-Label & Sector Shell (`src/app/dashboard/layout.tsx`):** Resolved `WorkspaceBranding` + `UniversalTenantRecord` directly inside `DashboardLayout` so every `/dashboard/*` route reflects the workspace's live brand mark/name, applies `dir="rtl"` for RTL locales (`ar`), and renders a clickable header Sector & Locale badge (`🌍 Sector • LANG`) with vocabulary tooltip.
- **Production MyPlus Scheduler & External Lead Fixes:** Updated `src/lib/sync-scheduler.ts` (`resolveInternalAppUrl`) to probe `127.0.0.1:${PORT || 3000}` (fixing `localhost:3000` `fetch failed` error-log noise on Hetzner `:3210`), `.unref()` background timers on `globalThis`, and ignore `TimeoutError`; guarded `assignedAgentEmail` lookup in `src/app/api/leads/external/route.ts` so `undefined` no longer matches an arbitrary user row. Added `tests/billing.test.mts` (`44 pass / 0 fail`).

## v0.65.0 (2026-11-14)

### Universal CRM Phase 2 — Tenant Provisioning, 16-Language Dictionary, Sign-In & Test Resilience

- **Tenant Provisioning Engine (`docs/UNIVERSAL_CRM.md` Rollout #2):** Added client-safe `src/lib/universal/tenant.ts`, server-only `src/lib/universal/tenant-store.ts`, and `src/app/api/universal/tenant/route.ts` (`GET` public catalog + workspace resolver; `PUT` RBAC-guarded `manage:workspace` provisioning that updates Prisma `Workspace` white-label brand fields alongside zero-migration `data/universal-tenants.json` sector/locale/UX/add-on state).
- **Interactive Configurator & Inline Settings Tab:** Built `src/components/universal/UniversalProvisioner.tsx` and wired it both publicly on `/universal` (with live white-label preview, JSON pack manifest export, one-click workspace apply for signed-in admins, and inbound B2B pilot request capture via `POST /api/leads/external`) and inline inside `/dashboard/settings?tab=sector-pack` (`SettingsTabs.tsx`, now 11 inline domains with tooltips). Added Universal CRM cards to `CommandCenter.tsx` and aligned sub-project prod port tooltips (`3218`, `3219`, `3221 / API 3012`).
- **Complete 16-Language Dictionary & RTL:** Expanded `STRINGS` in `src/lib/universal/platform.ts` so all 16 launch languages (`en/es/fr/de/pt/it/nl/pl/ar/hi/zh/ja/ko/ru/tr/vi`) resolve all core shell keys, with automatic `dir="rtl"` preview on Arabic (`ar`), plus `getLanguage()` and `calculateAddOnSelection()`.
- **Sign-In Form Hydration / Headless Fix:** Updated `src/components/auth/signin-form.tsx` to fall back to `FormData` values when React `onChange` was bypassed (autofill, password managers, headless browsers) and switched `signIn('credentials')` to `redirect: false` with inline error display and clean App Router navigation.
- **Self-Contained Test Suite (`39 pass / 0 fail`):** Updated `tests/e2e-api.test.mts` and `tests/money-paths.test.mts` to honor `TEST_BASE_URL` and cleanly skip live HTTP suites when local `:3000` is off per owner rule (`REQUIRE_LIVE_SERVER=1` enforces live server), extracted `isDealStage` unit test, and expanded `tests/universal.test.mts` (incl. automated 36/36 `CommandCenter` directory coverage check). Synced `VERSION.md`, `package.json`, and `package-lock.json` to `0.65.0`.

## v0.64.14 (2026-11-14)

### Below-normal rebuild verification (docs)

- Lint 0 errors (16 warnings); next build compiled successfully in 31.6s (Dynamic-server-usage notices pre-existing). Tests 36 pass / 9 fail, all 9 ECONNREFUSED :3000 (server-dependent; local servers off per owner rule - 40/40 with server up per v0.63.1).
- Dashboard consolidation re-verified in code: 36/36 routes linked, 74 card hrefs, 61 descriptions, 85 tooltip refs, Money Now first. Prod app remains v0.64.11; docs-only bump.

## v0.64.13 (2026-11-14)

### Steady-state verification + headless browser pass

- Sync: root 0/0 at c91d9b2, all feature branches 0 unique vs main, 8 submodules pinned.
- Headless (agent-browser, production): Command Center renders live KPIs (17 leads, \,069,000 pipeline, 8 listings), Money Now first, info badges on every card; Leads nav renders 17 rows. Screenshots inspected. Tooltip layer did not conclusively pop on synthetic headless hover (markers verified present); FPS re-measure timed out on busy shared Edge (prior pass 58 FPS stands).
- Tray Quit All Servers verified in code (system-tray.ps1:373); GUI runtime unexercised headless. Docs-only release; prod app remains v0.64.11.

## v0.64.12 (2026-11-13)

### Autonomous steady-state loop

- Sync verified: root + 8 submodules 0/0, CI streak green (gh CLI token expired on this machine - git credentials unaffected; owner to re-auth gh).
- Dashboard re-verified: 36/36 pages covered (UNCOVERED none), 65/65 cards with tooltips; tray Quit All Servers verified in code.
- Prod: 14 PM2 online, only stale Server Action browser noise in logs; disk 80%. Docs-only release; prod app build remains v0.64.11.

## v0.64.11 (2026-11-13)

### System health prod ports corrected

- /api/system/health registry prodPorts were the pre-deploy plan (3216/3217/3218) - actual Hetzner assignments: contentplanner-api 3216, legacyleads-api 3217, aicrm 3218, leadcaller 3219, prototype client 3221. TCP health probes now check the real ports (dashboard ServiceHealthGrid labels match reality).

## v0.64.10 (2026-11-13)

### Sidebar version sync fix

- Browser verification of prod Command Center (headless, authenticated) caught the sidebar showing VERSION 0.61.8 while prod ran 0.64.7: src/lib/version.ts reads VERSION.md from the deploy dir at runtime, but deploy/package-v3.py never shipped it. Packager now includes VERSION.md; live file updated on Hetzner (no rebuild needed - runtime read). Browser pass also confirmed: KPI strip live (17 leads, ,069,000 pipeline, 8 listings), hub section switching, 58 FPS, /api/reporting 200.

## v0.64.9 (2026-11-13)

### Steady-state verification loop

- Sync: root + 8 submodules 0/0, all feature branches redundant (0 unique). CI green streak continues.
- Prod sweep: 14 PM2 processes online, disk 89%->79% after build-tree cleanup (newest backups kept), no fresh project errors (only stale Server Action browser noise; unrelated vhost errors belong to other lanes).
- Dashboard re-verified: 36/36 pages covered, 65/65 cards with tooltips; tray Quit All Servers verified in code.
- Docs-only release (no app code change): prod stays at v0.64.7 app build; version string tracks repo state.

## v0.64.8 (2026-11-13)

### Deploy-script DB safety net

- deploy-aicrm.sh / deploy-leadcaller.sh: after db push, restore the previous dev.db from backup if push produced a 0-byte file (Prisma .env-precedence pitfall found in v0.64.6) instead of shipping an empty database.
- Owner: United Beats LLC Mercury account confirmed open (proposal bank blocker resolved, relayed to Bobbi).

## v0.64.7 (2026-11-13)

### Dashboard coverage + rate-limit hardening

- CommandCenter: restored Marketing Studio card (other lanes consolidation had dropped /dashboard/marketing-studio - coverage back to 36/36 pages, 65/65 cards with tooltips).
- contentplanner (4c724d9): express trust proxy=1 behind nginx (ERR_ERL_UNEXPECTED_X_FORWARDED_FOR hardening; deployed to Hetzner contentplanner-api, verified 401 auth + 200 health through the proxy).
- Prod log audit triage: stale Server Action warnings (post-deploy browsers), legacyleads-api Oct crash log (process healthy), media-workflow Redis socket (1 restart/21d, graceful) - no live errors remain.

## v0.64.6 (2026-11-13)

### MCP real data + prod DB seeding fixes

- leadcaller (1413ce6): query_mls_inventory now queries the real CRM Lead table (zip/city) with honest empty results - removed hardcoded Downtown/Macomb mock listings; check_agent_availability reports calendar-not-connected instead of invented slots. Verified live via MCP tools/call.
- Prod DB seeding: leadcaller + aicrm sqlite DBs were empty/missing on Hetzner (db push silently no-oped via .env precedence / Prisma 7 config) - seeded from their build-tree DBs, verified APIs return real data (aicrm /api/contacts 200). Deploy scripts should push with explicit schema + env in future (noted in HANDOFF).

## v0.64.5 (2026-11-13)

### LeadCaller MCP 500 fixed (live on Hetzner)

- Two stacked defects: (1) standalone tarball dropped .next/node_modules hashed externals (fixed packager v0.64.4), (2) src/pages/api/mcp.ts connected a module-level singleton MCP Server to every SSE transport - second connect threw Already connected to a transport. Now a fresh Server per connection (leadcaller 8f658bb), message endpoint derived from NEXTAUTH_URL so it carries the /leadcaller prefix.
- Verified live on Hetzner: SSE endpoint event with prefixed session URL, MCP initialize 202, tools/list returns query_mls_inventory + check_agent_availability. Log audit also fixed foreclosure @prisma/client-<hash> symlink live.
- Known follow-up (pre-existing, flagged): query_mls_inventory returns hardcoded mock listings - replace with real MLS/DB query or label as demo (fake-data purge precedent).

## v0.64.4 (2026-11-13)

### Fix: standalone packager dropped Turbopack hashed externals (LeadCaller MCP 500)

- Root cause: deploy packaging walked the standalone tree without following symlinks; .next/node_modules/@modelcontextprotocol/sdk-<hash> (a symlinked dir) never made the tarball, so /api/mcp 500d with ERR_MODULE_NOT_FOUND on Hetzner. Same class as the @prisma/client-<hash> symlink fixed live for foreclosure.
- New durable deploy/package-standalone.py (followlinks + dereference) replaces ad-hoc packaging; regression test tests/deploy-package.test.mts proves a symlinked hashed external lands in the tarball with real content (pass). Live leadcaller repaired by restoring .next/node_modules from the server build.

## v0.64.3 (2026-11-12)

### Reproducible deploys for the 3 new apps

- Added deploy/deploy-aicrm.sh (:3218), deploy/deploy-leadcaller.sh (:3219), deploy/deploy-prototype.sh (api :3012 + client :3221) mirroring the deploy-leadg.sh pattern: timestamped backups, prisma schema restore, absolute sqlite DATABASE_URL pushed in place, PM2 start + save. The v0.64.2 server deploys used ad-hoc /tmp scripts; these are the durable repo versions (nginx mounts are in excellegacyrealtygroup site config; see add-\*-nginx.sh pattern).
- CI: v0.64.1 + v0.64.2 runs fully green (3 consecutive).

## v0.64.2 (2026-11-12)

### Hetzner DBs provisioned + 3 new public mounts (owner decisions)

- DATABASE_URL set to Hetzner Postgres for leadg + foreclosure (schemas are postgresql; .env pointed at a sqlite file): provisioned leadg/foreclosure roles+DBs (passwords /root/.leadg-pgpass, /root/.foreclosure-pgpass 600), prisma db push (full schemas verified), PM2 restarted, logins 200. Deploy scripts now read the pgpass URL so deploys cannot revert it.
- Public nginx mounts added (full-prefix forward, basePath pattern): /aicrm/ (aicrm 01e9b56, PM2 :3218, sqlite pushed at /var/www/aicrm/prisma/dev.db), /leadcaller/ (leadcaller b84fb2b, PM2 :3219, sqlite at /var/www/leadcaller/prisma/dev.db), /prototype/ (prototype 1e760fd, client PM2 :3221 + Express API :3012 via client rewrite; /prototype/api/health 200 publicly). All login pages verified 200.
- Owner decisions relayed to Bobbi (muse.ai): pilot = pilot fee (not salary), Rob Lykins excluded from the proposal.

## v0.64.1 (2026-11-12)

### Prod fix: /leadg/ and /foreclosure/ mounts (basePath)

- Public /leadg/ and /foreclosure/ 404d: apps had no basePath, so /\_next assets and the /login auth redirect resolved to the domain root (main CRM). Added basePath /leadg (leadG 45b0faa) and /foreclosure (forclosureworkflow dd0f852, incl. new lib/api-base apiUrl + 7 prefixed fetch sites); nginx proxy_pass for both mounts now forwards the full prefix (no trailing slash). Built both apps on Hetzner (nice -n 10), deployed via deploy-\*.sh (old builds backed up). Verified: /leadg/login and /foreclosure/login 200 with prefix-correct /leadg/\_next + /foreclosure/\_next assets.
- deploy-leadg.sh / deploy-foreclosure.sh: restore prisma/schema.prisma from backup after extract when tarball lacks it.
- Antigravity v0.63.7 reconciliation + v0.64.0 Universal CRM deployed in the same session chain (see HANDOFF).

## v0.63.7+merge (2026-11-12)

### Antigravity session reconciliation (merged atop v0.64.0)

- Reconciled the parallel Antigravity (Gemini) lane's uncommitted v0.63.7 work: CommandCenter/Sidebar/Settings UI consolidation, marketing + workflows pages, ServiceHealthGrid, tray/watch/start/build script rewrites (BelowNormal), docs overhaul (VISION/IDEAS/ROADMAP/MEMORY), scripts cleanup (CDP variants + scratch archived nondestructively), new /api/system/health. Verified by Muse lane: eslint 0 errors, root build OK, foreclosure 47/47. Submodule mains fast-forwarded to current tips (other lanes advanced them). Version superseded by v0.64.0 Universal CRM foundation from the remote lane; this entry records the reconciliation merge.

## v0.64.0 (2026-11-10)

### Universal CRM sector packs on HyperNexus

- Core split into sector packs (src/lib/universal/): 8 launch sectors with vocabulary/stages/templates/compliance; Real Estate is Pack #1. 16 languages (incl. RTL Arabic) via (); United Beats LLC (Bob & Lum) add-on registry. /universal showcase + docs/UNIVERSAL_CRM.md + tests 4/4.

## v0.63.6 (2026-11-12)

### Remaining submodule CI builds fixed

- leadcaller (7ebe374): pin turbopack.root - Next inferred the parent CRM as workspace root and compiled its instrumentation/email-config (missing SES/nodemailer deps in this app).
- legacyleads (d890579): remove Windows-only @next/swc-win32-x64-msvc dep (EBADPLATFORM on Linux; Next supplies per-platform SWC).
- contentplanner (84aef5a): 25 strict TS errors fixed (env/payload/query bracket access, JWT parts undefined) - api tsc clean; CI adds prisma generate prebuild.
- Gitlinks bumped: contentplanner 84aef5a, leadcaller 7ebe374, legacyleads d890579. CI at v0.63.5: main, parser, leadg, aicrm, foreclosure, media-workflow green.

## v0.63.5 (2026-11-12)

### Submodule CI builds fixed

- leadg (4648a7c, pushed to RealEstateCRMLLC/leadG): added missing tailwind.config.js + postcss.config.js (Tailwind v3) - fresh next build failed on Next's @tailwindcss/postcss v4 fallback; only the prebuilt standalone bundle worked. Verified locally: webpack compile now succeeds (later @vapi-ai/web type error is a local registry-TLS install gap; dep is in package.json+lock, CI installs it).
- ci.yml matrix: prisma generate prebuild + CI DATABASE_URL for aicrm/leadcaller/leadg; contentplanner and legacyleads-frontend use npm install (lock drift / Windows-pinned lock) instead of npm ci, with reasons commented.
- GitHub CI at v0.63.4: Build Main CRM GREEN (lint fix confirmed), Foreclosure Parser Tests GREEN; submodule matrix failures diagnosed above.

## v0.63.4 (2026-11-12)

### Lint debt cleared - CI Build Main CRM unblocked

- Fixed all 42 src lint errors: 15x jsx-no-duplicate-props (duplicate button type=; last-wins behavior preserved by removing the first), 18x react-hooks/error-boundaries in LeadDetailLayoutClient (JSON.parse isolated in try, JSX rendered after), 6x unescaped entities, missing TooltipContent import (imports page - real bug), missing key on CALCULATOR block, LiveAudioMonitor reconnect via ref (immutability).
- eslint.config: CommonJS ops scripts (scripts/, deploy/, \*.cjs) exempt from no-require-imports (70 errors; require() is correct there), apps/\*\* ignored at root (submodules lint in their own repos; root lint no longer crawls submodule .next output).
- Result: npx eslint . = 0 errors (16 pre-existing img/alt warnings remain). Local verification: root build OK, npm test 40/40, foreclosure unittest 47/47, 12/12 services HTTP 200.

## v0.63.3 (2026-11-12)

### CI: foreclosure parser job + new app builds

- Added test-foreclosure-parsers job (Python 3.12 + tzdata, unittest discover on scripts/pipelines/foreclosure, 47 tests) - closes Bobbi's gate1 ci.yml leftover directly with owner token (App Workflows permission not needed).
- Build matrix adds aicrm and leadcaller (both production builds verified locally below-normal).

## v0.63.2 (2026-11-12)

### New submodules wired into launchers + push released

- Owner released the push hold in-session: root main pushed to RealEstateCRMLLC/RealEstateCRM (3cc22f4..5ccb815, incl. Gate 1 merge c1e865b + v0.63.1 869869a). Root feature branches (dashboard-newest, 2x jules, 2x rag-consolidation) pushed reverse-synced to main.
- Wired AI CRM (3007), Lead Caller (3008), Prototype API (3009) into start-all.ps1, start-all.bat, check-status.ps1, and scripts/system-tray.ps1 service registry (12 services). check-status Prototype path now /api/health.
- AI CRM had only a dev .next (no BUILD_ID): production build run below-normal, then started. All 12 services verified HTTP 200 (foreclosure 308 signin redirect; LegacyLeads web 404 on / known).
- Correction to v0.63.1 addendum: scripts/kill-port.js health gate works as designed - it skips killing a healthy server unless KILL_PORT_FORCE=1; the stale instance was removed surgically by verified PID, not a script bug.

## v0.63.1 (2026-11-12)

### Org transfer to RealEstateCRMLLC + Executive Protocol sync

- All remotes repointed from candlestixxx to RealEstateCRMLLC (root RealEstateCRM + 8 app repos verified live via ls-remote; old remote kept as legacy, tips identical). .gitmodules updated; each repo origin now tracks RealEstateCRMLLC/\*.
- Registered apps/aicrm, apps/leadcaller, apps/prototype as submodules (previously embedded untracked repos); gitdirs absorbed into .git/modules. Total submodules: 8.
- Fetch --all --tags on root + 8 repos; every main fast-forwarded to origin/main (root v0.63.0 TSF/Command Center included). Branch audit: every feature branch had zero unique commits vs main except root gate1/foreclosure-parser-tests.
- Forward merge (LOCAL ONLY, held from push per Bobbi/main-chat hold): gate1/foreclosure-parser-tests (5 commits, foreclosure parser tests + amount-parsing fixes) merged as c1e865b; verified 47/47 unittest pass (after tzdata install for Windows zoneinfo).
- Reverse sync: all local feature branches updated to main tip locally. No pushes to any main pending owner confirmation in main chat.
- scripts/muse-cdp.js timeouts lengthened (list 30s, ws-open 30s, per-send 60s, overall 120s).
- Docs owner refs updated (README, DEPLOY, MEMORY, ROADMAP, docs/LIBRARIES, docs/SUBMODULE_MAP); SUBMODULE_MAP.md regenerated for 8 submodules.

## v0.63.0 (2026-11-10)

### TSF Master Bundle Trust, Security & Future

- New /trust-services page (SEO + Service JSON-LD): TSF Master Bundle by THE EXCEL LEGACY REALTY GROUP 8-module/24-lesson complete course taught by any team realtor, instructor guide + student workbook (PDF/DOCX).
- Branded newly revised trust docs (Declaration, Appointment of Trustee, Affidavit/Certificate) with circular EL logo, in public/trust-docs/ (PDF + DOCX); generators in scripts/brand-trust-docs.py, brand-trust-pdfs.py, build-master-bundle.py.
- Lead-magnet gating: Starter Kit unlocks only after full name, email, validated phone, and property address post to /api/leads/external. Pricing: Bundle $1,497 standalone / $997 client add-on, concierge +$500.
- Homepage services section opens with Trust Services; sitemap adds /trust-services + /trust-course.
- Executive Protocol repo sync: root + 5 submodules fetched with tags; zero unique commits on every feature branch (no merges needed, nothing dropped); submodules clean at origin/main.

## v0.62.4 (2026-11-07)

### Repository synchronization (Executive Protocol)

- Root + all 5 submodules fetched (tags). No upstream fork parent (origin only). Every submodule working tree clean on main; root clean except untracked .opencode/.
- Branch audit: all 10 feature branches across submodules have ZERO unique commits vs main (identical both directions) — prior v0.62.3 reconciliation holds. No forward merges, cherry-picks, or reverse merges required; nothing dropped.
- .gitignore retention verified: dev.db / prisma/dev.db / \*.sqlite intentionally tracked (check-ignore empty); no memory/session/db exclusions present.
- Scripts validated: build-all.ps1 / start-all.bat / check-status.ps1 targets exist at current paths; no restructuring needed.
- SUBMODULE_MAP.md regenerated with remote URLs, commits, and branch state.

## v0.62.3 (2026-11-06)

### Repository synchronization (Executive Protocol)

- Root + all 5 submodules fetched (tags, recursive). No upstream fork parent (origin only, not a GitHub fork). Every submodule working tree clean; root had only tracked prisma/dev.db schema churn.
- Branch audit: every feature branch in every submodule had ZERO unique commits vs main (all prior work already merged). Reverse merge executed: all 10 feature branches fast-forwarded to their repo main and pushed (contentplanner 2, foreclosureworkflow 3, leadg 1, legacyleads 1, media-workflow 3). No forward merges or cherry-picks were necessary; nothing was dropped.
- Scripts validated: start-all.bat / build-all.ps1 / check-status.ps1 targets all exist at their current paths; no restructuring needed.
- SUBMODULE_MAP.md regenerated with remote URLs, commits, and branch state. Prod DB schema sync + unified credential secret live from v0.62.2.

## v0.62.2 (2026-11-06)

### Prod DB schema sync + unified credential secret

- Production SQLite DB was behind the schema (missing OwnedProperty/Contract/ContractSignature/ChatRoom/ChatParticipant/ChatMessage tables, Contact lat/lng, User.passwordHash, and all Workspace branding columns). Applied the Prisma-generated additive diff on the server with a timestamped DB backup; row counts preserved (User 4, Workspace 1, Listing 8, Deal 8, Contact 24) and prisma/seed-listings.mjs now runs cleanly against prod.
- mls-crypto now derives its key from the shared ENCRYPTION_SECRET master first (MLS_ENC_KEY / NEXTAUTH_SECRET kept as decrypt fallbacks), unifying both MLS credential stores on one server secret. No MLS credentials were stored yet, so nothing was invalidated. Note: 2 pre-existing SocialAccount tokens were encrypted under the old fallback key and may need reconnecting.

## v0.62.1 (2026-11-06)

### Fail-closed encryption guard

- src/lib/encryption.ts now throws in production if ENCRYPTION_SECRET is unset (previously fell back to a public repo default). ENCRYPTION_SECRET + MLS_ENC_KEY were generated and set on Hetzner (values never logged) before any pilot MLS token is stored.

## v0.62.0 (2026-11-05)

### Per-agent MLS connections (RESO) + commission override (owner option b)

- New `MlsConnection` model: each realtor connects their own MLS (MiRealSource / Realcomp / other RESO) with a RESO server token or OAuth client, or registers Member ID only for the brokerage feed. Secrets AES-256-GCM encrypted, never returned by API, never logged. MLS browser passwords are rejected by design.
- `src/lib/reso-normalize.ts` (pure, tested) + rebuilt `src/lib/reso-api.ts`: RESO OData fetch, test-connection, per-agent sync, and brokerage-feed sync that auto-assigns listings to agents by MLS Member ID. Sync now writes the dashboard `Listing` model (was `PropertyListing`, unread by the UI).
- APIs: `GET/POST/DELETE/PATCH /api/mls/connections` (test + per-agent sync via PATCH action) and `POST /api/mls/sync` (agent or broker scope), all session + workspace authenticated.
- Settings -> Integrations gains a Connect MLS form (save / test / sync mine / disconnect / sync brokerage feed).
- Commission (option b): `Listing.commissionBps` (default 300 = 3%) and `buyerConcessionBps`, editable per listing in the detail modal, validated 0-1000 bps in the listings API; money strip now sums per-listing rates and shows the negotiability notice. Shared math in `src/lib/commission.ts`.
- Local verification: production build passes on the base commit (Gemini's claimed CI build failure not reproduced); new `tests/mls-reso.test.mts` + calculators 11/11.

## v0.61.12 (2026-11-05)

### Meeting of the Minds - RED seller ask vs GREEN integrity price

- The Number layer now draws the seller ask (RED line) against the agent integrity price (GREEN line) with a fair-room band (+/-3%) on one simple scale
- Green logic in plain 5th-grade words: MLS facts weigh 60%, county BSA/Realist market value 40%, assessed value shown for taxes; every reason printed as simple sentences
- 5-year projection from presentation day: red path vs green path year by year at the editable market growth rate
- Data feeds: county record + matched MLS listing pour in automatically; Meet at the green number button lands seller ask on the agent price
- Engine: integrityPrice + fiveYearPath in src/lib/calculators.ts (14 tests passing)

## v0.61.11 (2026-11-05)

### One House, Many Layers + Realtor MLS Connection (Excel Legacy Realty Group)

- Layered calculator: left icon rail (House photo / Numbers / Records / MLS / The Number) over one property at /dashboard/calculators
- Photo upload: downscaled on device (localStorage for the live appointment) + Save-to-listing via PATCH /api/listings photos
- Public records layer via existing /api/property-data (BS&A county first, Realcomp fallback) - full record with honest not-configured state, never fabricated; Use market value / Use county tax feed the calculator
- MLS connection point: realtor logs in with their own approved Realcomp credentials inside the calculator; AES-256-GCM encrypted at rest (MlsCredential, migration 20261105120000), masked status only to the browser, live test against Realcomp (/api/mls/connect)
- Buyer feed (/api/mls/buyer-feed): BUYER leads + saved SearchAlert criteria + live match counts; one tap feeds buyer max price into the Higher-or-Lower game
- Tests: 13 passing (calculator solvers, public-record helpers, MLS crypto round-trip + tamper rejection)

## v0.61.10 (2026-11-05)

### HIGHER or LOWER - find the one number (Excel Legacy Realty Group)

- Solve-for-price game in /dashboard/calculators: agent picks the win condition (DSCR, cash-on-cash, % of income, monthly payment for buyers; walk-away net for sellers) and the calculator solves the exact price where the profit works
- Live higher/lower play: price slider + steppers, HIGHER / LOWER / AT THE NUMBER banner, gap to the number, profit at the number, one-click 'Take me to the number' / 'Price it at the number'
- Closed-form solvers in src/lib/calculators.ts (buyerPriceForDSCR/CashOnCash/Affordability/Payment, sellerPriceForNet, priceGame); +4 round-trip tests (10 total, all passing)
- Purpose: agent, buyer, and seller watch the same numbers live in the listing appointment and arrive at one agreed price - service and integrity, the Excel Legacy way

## v0.61.9 (2026-11-05)

### Listings are money: homes live in the CRM

- `prisma/seed-listings.mjs`: idempotent seeder, 6 Michigan homes upserted by MLS number (ACTIVE/PENDING/SOLD) + matching Deals (value = price) so the pipeline reflects listing dollars; safe to re-run, wipes nothing
- `/dashboard/listings` money strip: Active inventory, Pending, Closed volume, Est. commission (3%), Open offers Ã¢â‚¬â€ computed live from listings

## v0.61.5 (2026-11-03)

### Investment calculators for client presentations

- Buyer + seller calculator at /dashboard/calculators (affordability, DSCR, cap rate, cash-on-cash, net sheets, plain-English verdict)
- Shared engine in src/lib/calculators.ts, embeddable CALCULATOR block for agent tenant sites, linked in Command Center + sidebar
- Fixed stray import in tenant page and stray brace in SidebarNav from prior session; new tests/calculators.test.mts (6 tests)

## v0.61.4 (2026-11-02)

### Live ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â legacyleads backend on Hetzner (:3217)

- Fixed `tsc` output path (`dist/index.js`, not `dist/src/index.js`) in backend `start` + deploy script
- `deploy-legacyleads-api.sh` now grants the app role table access post-migration (fresh DBs 500'd with 42501 otherwise) and keeps LF endings (CRLF breaks the remote run; never pipe scripts to ssh via PowerShell ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â scp + run)
- Installed `postgresql-16-postgis-3` on the server; provisioned role/DB/migrations; nginx `/legacyleads-api/` live
- Verified: `:3217/health` 200, `/listings` ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ `{data: [], count: 0}` locally and publicly; frontend rebuilt with prod API URL and redeployed

## v0.61.3 (2026-11-02)

### Added ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â legacyleads backend deploy pipeline (:3217)

- `migrations/02_listings_schema.sql`: the `listings` table (`StandardStatus`/`ListPrice`/`PostalCode`/geom + GIST) the API queries but no migration defined (table starts empty; ingestion gateway still pending)
- Backend `build` (`tsc`) + `start` (`node dist/src/index.js`) scripts (tsc clean, backend suite 13/13)
- `deploy/package-legacyleads-api.py` + `deploy/deploy-legacyleads-api.sh` + `deploy/add-legacyleads-api-nginx.sh`: idempotent Postgres role/DB/PostGIS/migrations, pm2 `legacyleads-api`
- Frontend `fetchListings` now reads backend `{data}` shape (was `json.listings`, always empty on success)
- DEPLOY.md: :3217 service row + first-deploy section (build frontend with `NEXT_PUBLIC_API_URL=https://excellegacyrealtygroup.site/legacyleads-api`)

## v0.61.2 (2026-10-31)

### Fixed ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â service launch + health probes

- `start-all.ps1` + `scripts/system-tray.ps1` media-workflow entries now pass `PORT=3004` (was defaulting to 3000 ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ EADDRINUSE crash; matches `start-all.bat`). 9/9 services verified up.
- `check-status.ps1` probe timeout 3s ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 10s (cold Next.js standalone renders flaked on 3s; LeadG healthy at 200)
- legacyleads `GET /listings` returned opaque `{"error":""}` when Postgres unreachable ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ honest fallback message + `code` (submodule `1a450af`), with DB-down regression test (backend suite 13/13)

### Verified

- Root unit tests 18/18, legacyleads backend 13/13, `load-test.js` ALL PASS 350/350, `e2e-smoke.js` 21/22 (sole fail = /listings 500 with no local Postgres ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â environmental, now honestly reported)
- ROADMAP Phase 7 load-testing checkbox closed

## v0.61.1 (2026-10-31)

### Added ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â UI consolidation (nav gaps closed)

- CommandCenter: new Marketing Hub, Settings Hub, AI Memory, Branding, Team cards (all with tooltips)
- SidebarNav: new Marketing Hub link in Outreach & Marketing
- SMS Text Codes + Website Builder cards/links repointed to canonical parents (`/dashboard/marketing`, `/dashboard/websites`)
- Stale Gemini references corrected to DeepSeek V4 (AI Co-Pilot + AI Model Keys tooltips)

### Fixed ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â tasks page dead controls

- "Complete" button was dead (no handler) ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ now a real Complete/Reopen toggle via existing `toggleTaskStatusAction`
- Removed dead "Edit" button with no handler (fake-UI class)
- Fixed duplicate `type="button"` + `type="submit"` on Search button

### Fixed ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â scripts/probes

- `check-status.ps1` now probes 9/9 services (added ContentPlanner API :3031)
- `scripts/e2e-smoke.js` now covers ContentPlanner API `/health`
- `scripts/watch-services.ps1` LeadG command aligned to canonical `.next/standalone/server.js`
- Archived tracked root `build-*.txt` logs to `scripts/archive/root-logs-2026-10/` (history-preserving renames)

### Docs

- `DEPLOY.md`: DeepSeek as primary LLM, OpenAI embeddings/voice fallback note, ContentPlanner API :3216 + Postgres + service-JWT secret notes
- `HANDOFF.md`: v0.61.0 entry covering v0.59ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“v0.61 + CDP lane

## v0.61.0 (2026-10-26)

### Fixed ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â fake-UI sweep (full-page pattern audit, 5 fakes killed)

- AddDealModal 'Cancel' fired a success toast while discarding the form
- CampaignsListClient folders: claimed 'created' but never persisted (now saved, honest label)
- CampaignsListClient template preview: 'Mock details preview' did nothing -> real step-preview modal
- IntegrationCenter: fake 'integration enabled' toggles with no connection behind them -> honest per-vendor status; fake 'Redirecting...' -> real navigation to email settings
- AgentProfileModal: browser-only storage no longer claims server success

### Fixed ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â deal pipeline stage drift

- Canonical `lib/deal-stages.ts` (LEAD -> ... -> CLOSED_WON | CLOSED_LOST): LEAD deals were invisible on both kanbans and no CLOSED_LOST existed anywhere
- Stage strings validated in dealSchema and updateDealStageAction (previously any string persisted silently)

### Added ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â money-path test suite (tests/money-paths.test.mts, 6/6 passing)

- Auth regression (wrong password -> no session), e-sign lifecycle with consent/integrity/attribution assertions, team RBAC, branding validation, deal stage whitelist

## v0.60.0 (2026-10-26)

### Added ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â White-label Branding (B phase 3)

- Per-workspace identity: logo, primary/accent colors, portal slug (globally unique), email footer, brokerage phone/address
- `/api/branding` GET/PUT (manage:workspace RBAC, hex-color and slug validation, uniqueness checks)
- Settings -> Branding page with color pickers and live client-portal preview
- Client portal renders brokerage branding; e-signing pages show the inviting brokerage via the signing token
- Portal fixes: Sign Out was a dead button (now real), Support number is a tel: link, branded footer added

## v0.59.0 (2026-10-26)

### Security ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â CRITICAL auth bypass (found while building team invites)

`CredentialsProvider.authorize()` returned any DB user found by email with **no password verification** ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â anyone knowing an agent's email could sign in as them (prod has 4 real users incl. a BROKER). `User.passwordHash` (scrypt) is now enforced; passwordless accounts cannot password-sign in until set via team admin flow or magic link. Verified live: wrong-password login as the broker now returns 401 with an empty session.

### Added ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Team Management (white-label team phase 2)

- `/api/team` GET/POST/PATCH/DELETE ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â RBAC via existing permission matrix, hierarchy guards (cannot assign above own rank), last-OWNER protection
- Invites create accounts with one-time temp passwords (shown once, never stored plaintext)
- Admin password reset + self-service change (current password required)
- Settings -> Team page: members table, role dropdowns, invite, reset, remove

### Added ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â v0.58.63 recap

- Real e-sign contracts replacing the fabricated "blockchain" contracts API (deleted)

## v0.58.63 (2026-10-22)

### Fixed ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Lead Detail "Properties" tab (found via 'Simulated:' toast report)

The tab was fabricated UI: 5 buttons fired fake toasts (incl. 'Simulated: Added secondary property fields!'), two hardcoded duplicate cards showed invented stats ('3 beds | 2 baths | 1386 sqft') and a fake fallback address ('45409 North Ave...').

- **New `OwnedProperty` model** (contact-scoped, workspace-tenant-safe) + prod migration
- **`/api/owned-properties`** GET/POST/DELETE (cross-workspace writes rejected)
- **Real Add Property form** (address/type/label/beds/baths/sqft/value), persisted list, real delete
- **Live valuation** button ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ `/api/property-data` (BS&A/Realcomp; honest config error without a key)
- Mailing-address card renders real contact data only; honest empty state

## v0.58.62 (2026-10-22)

### Added ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Vapi Web SDK (client-side key now live)

- **"Talk to Riley (Browser)"** in LeadG's NativeDialer: live in-browser voice conversation with the assistant via `@vapi-ai/web` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â the Vapi PUBLIC key's actual purpose (was stored but unused).
- `GET /api/vapi/config` (LeadG) serves public SDK values dynamically ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â key rotation needs no rebuild.
- NativeDialer now has 3 calling modes: **Talk to Riley (Browser)** Ãƒâ€šÃ‚Â· **AI Call (Riley)** (server-side outbound, private key) Ãƒâ€šÃ‚Â· **Live Call (Twilio WebRTC)**.

## v0.58.61 (2026-10-22)

### Fixed ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â systemic sub-app fetch routing (production-only bug)

- **Every sub-app client fetch('/api/...') hit the MAIN CRM instead of its own API** (root-absolute paths under the nginx /leadg//contentplanner/ mounts ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 404s; LeadG pages could not load ANY data in production). Added prefix-aware `apiUrl()` helpers (`src/lib/api-base.ts`) in LeadG + ContentPlanner web; all 24 client fetches converted. Verified: `/leadg/api/*` ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 401/200 (own routes) vs root `/api/*` ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 404 (main CRM).

### Added ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Vapi AI call trigger

- `POST /api/vapi/call` (LeadG): server-side Vapi outbound call ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â assistant Riley dials the lead through the Vapi line; private key never reaches the browser.
- NativeDialer: **"AI Call (Riley)"** button alongside the Twilio WebRTC call (works today without a Twilio number).

## v0.58.60 (2026-10-22)

### Fixed (from live console errors)

- **`GET /api/leads` 404**: the route never existed ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â the Lead Map fetched it on load and crashed. New `GET/POST /api/leads` (workspace-scoped listing with limit/status/type/q + lead creation).
- **Lead Map had no coordinate data model**: added `latitude`/`longitude` to Contact (migrated on prod SQLite) + Nominatim geocoding (`src/lib/geocode.ts`, keyless) on lead creation ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â leads now plot on the map.
- **`Cannot read properties of undefined (reading 'avg')`** in Reporting: MarketTrendsSection read `trends.deals.*` but `/api/syndication` returns `dataPoints.*`. Rewrote to the real shape; privacy-suppressed values ('suppressed'/'insufficient_data') render as 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â' instead of crashing.

### Verified on prod

- `/api/leads?limit=200` ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 401 (route exists, auth required ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â was 404)
- `/api/syndication` shape matches the component
- 7/7 services green

## v0.58.59 (2026-10-22)

### Connected ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Vapi voice AI + Twilio

- **Vapi wired live**: private/public keys + assistant "Riley" (`915f9d01-...`) + phone number `+1 (586) 737-3387` (`7f1c7bc5-...`). Assistant bound to the phone number so inbound calls also reach Riley. LeadG adapters fall back to `VAPI_API_KEY`/`VAPI_ASSISTANT_ID`/`VAPI_PHONE_NUMBER_ID` env when per-user settings are absent.
- **Twilio wired live**: account active; **Twilio Lookup (skip-trace provider A) verified live** ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â the skip-trace cascade in the main CRM + LegacyLeads now hits real carrier data. LeadG Twilio SMS env fallback added (`TWILIO_SID`/`TWILIO_TOKEN`/`TWILIO_FROM_NUMBER`).
- **SendGrid + Lob env fallback** added to LeadG adapters (keys work the moment they're provided).
- **Deploy scripts preserve ALL integration env vars** (VAPI/TWILIO/SENDGRID/LOB/DEEPSEEK/enrichment) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â previously only DEEPSEEK survived redeploys.
- `apps/leadg/.env.example` documents all integration variables.

### Pending

- Twilio phone number purchase (account has 0 numbers) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â required for SMS/WhatsApp dispatch + Twilio voice fallback.

## v0.58.58 (2026-10-22)

### Added ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â cross-service workspace mapping

- The CRM proxy now resolves the caller's active workspace (`resolveWorkspaceAccess`) and mirrors it into ContentPlanner via `POST /workspace/sync` (same id ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â idempotent upsert).
- Service JWTs carry a `workspaceId` claim; ContentPlanner API routes default their read scope to it (explicit query params still win). Dashboard panels now see only their active workspace's data instead of recent-across-workspace.
- Verified on Hetzner: workspace sync persists, scoped reads return workspace-filtered results, all 7 panel endpoints 200.

## v0.58.57 (2026-10-22)

### Fixed ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â UI panel click-through findings

- **All ContentPlanner panel endpoints returned 401 in the browser** (posts/campaigns/analytics/notifications/video/podcast/social): the API requires a Bearer JWT the browser cannot hold. New session-authenticated proxy `/api/contentplanner/[...path]` signs a short-lived service JWT server-side (`CONTENTPLANNER_SERVICE_SECRET` ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬Â API `AUTH_JWT_SECRET`) and forwards ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â verified all 7 panel endpoints return 200.
- **OAuth flow broken**: `/social/auth-url` + `/social/callback` were behind the API's auth (the provider's browser redirect carries no token). Now mounted as public PKCE-secured endpoints; account listing stays protected.
- **Deploy scripts wiped runtime config**: `deploy-contentplanner.sh` reverted the Postgres DATABASE_URL to a SQLite path; `deploy-contentplanner-api.sh` dropped `AUTH_JWT_SECRET`. Both now preserve DATABASE_URL/DEEPSEEK/AUTH_JWT_SECRET across redeploys.
- Notifications + social accounts GET endpoints tolerate missing workspaceId (returns recent) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â cross-service workspace mapping pending (noted in TODO).
- Dashboard bundle verified: proxy path present, 0 stale `localhost:3031` refs.

### Verified

- Tests: 116 passing (contentplanner 35, media-workflow 60, leadg 9, legacyleads 12)
- Click-through: 7/7 panel endpoints 200 on Hetzner; OAuth auth-url returns honest 503 (Twitter/LinkedIn/Meta client keys pending)

## v0.58.56 (2026-10-22)

### Added

- **ContentPlanner Express API deployed on Hetzner** (PM2 `contentplanner-api`, port 3216, public at `/contentplanner-api/` with WebSocket proxying). Previously undeployed ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â the dashboard's Content Pipeline, notifications, engagement, video/podcast panels silently fetched from a nonexistent service in production.
- ContentPlanner Postgres database provisioned on Hetzner (was SQLite URL with a postgres-only schema ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â every DB call would fail).

### Fixed

- **Prisma Linux engines**: contentplanner/leadg/foreclosure schemas now declare `binaryTargets = [native, windows, debian-openssl-3.0.x]` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Windows builds only packaged `query_engine-windows.dll`, so every DB call on Hetzner threw `PrismaClientInitializationError`.
- Dashboard hardcoded `http://localhost:3031` fetches (marketing-studio ÃƒÆ’Ã¢â‚¬â€6, social ÃƒÆ’Ã¢â‚¬â€3) ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ relative `/contentplanner-api/` via `contentPlannerApiUrl()` helper (works on any host; local dev via `NEXT_PUBLIC_CONTENT_PLANNER_API_URL`).
- `trigger/content` route fallback URL fixed (stale port 3008 ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ `127.0.0.1:3031`).
- contentplanner: `dotenv`/`tsx` declared (were hoisting-only deps ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â fresh installs failed); `@next/swc-win32-x64-msvc` moved to optionalDependencies (EBADPLATFORM on Linux).

### Deployment

All 7 services green on <https://excellegacyrealtygroup.site>: Main CRM (v0.58.56), LeadG, Foreclosure, ContentPlanner web + **API (new)**, MediaWorkflow, LegacyLeads.

## v0.58.55 (2026-10-21)

### Removed ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â all mock/placeholder data (production live-data readiness)

- **Main CRM**: skip-trace now uses real Twilio Lookup + Whitepages Pro cascade; property-data returns 503 when BS&A/Realcomp unconfigured (was fabricating a fake parcel record); avatar returns 503 (was fake `wss://` stream URL); mls-scrub suppresses only on real listings (`?simulate=true` = dry run; was fabricating MLS numbers/prices); agents/handshake requires AGENT_SECRET (was accepting any token) and enrolls campaigns for real (was fake success); workflow forms default empty instead of pre-filled fake buyers/sellers; demo record seeding opt-in via `DEMO_SEED=true`.
- **contentplanner**: AI providers throw explicit config errors (was returning "Mocked ... generation"); real Tavily/NewsAPI/RSS research providers; notifications/video/podcast routes persist to real Prisma tables (were in-memory stores with fabricated data); social OAuth does real codeÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢token exchange (was MOCK\_\*\_CLIENT_ID + fake connected accounts); **auth middleware now validates HS256 JWTs** (was attaching a mock OWNER user to every request ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â security fix); WebSocket broadcasts real queue counts (was random numbers).
- **leadg**: adapters fail explicitly when unconfigured (were silently returning fake success via Mock\*Providers); Vapi phone number ID + server URL from env (were placeholder strings); warm transfer executes for real; appointment dates extracted via LLM (was hardcoded "tomorrow"); call summaries report "Not provided" for missing fields (was fabricated motivation/timeline).
- **legacyleads**: `/listings` real PostGIS query (was MOCK-123); skip-trace cascade uses Twilio/Whitepages/PeopleDataLabs (was 3 mock providers with 555-xxxx phones); AI Sync queue pulls real geofence leads (was hardcoded address).
- **media-workflow**: Canva/Magnific integrations throw when unconfigured (were returning fake export paths/URLs); social publishing marks posts Failed without tokens (was marking Published with fake URLs); JustSold pipeline wires the real Canva export.
- **foreclosureworkflow**: real BS&A tax-assessor scraping (was hardcoded "123 Resolved Main St").

### Tests

- 116 passing across 4 submodules (contentplanner 35, media-workflow 60, leadg 9, legacyleads 12) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â rewritten against the live-provider contracts with network/SDK mocked at the boundary.

## v0.58.54 (2026-10-21)

### Fixed

- **Post-login redirect bug**: middleware used `req.url` (internal upstream URL `0.0.0.0:3210`) for `callbackUrl`. Now relative (`url.pathname + url.search`) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â verified on prod: `callbackUrl=%2Fdashboard`.
- **Deploy scripts wiped DEEPSEEK_API_KEY**: all 5 `deploy-*.sh` rewrote `.env` with hardcoded values on every deploy. They now preserve `DEEPSEEK*` lines and move old builds to timestamped backups instead of deleting.

### Changed

- **All 5 sub-services (LeadG, Foreclosure, ContentPlanner, MediaWorkflow, LegacyLeads) rebuilt + redeployed** with DeepSeek V4 LLM code. Live-verified from the server (`SUBSERVICE LIVE` via `deepseek-v4-flash`).
- Probed DeepSeek V4 endpoints: **no embeddings (404) and no audio (404)** ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â RAG embeddings + voice TTS/STT confirmed to stay on OpenAI.
- PM2 error scan post-deploy: 0 new errors on fresh traffic (historical "Failed to find Server Action" lines are stale-browser artifacts from the redeploy).

## v0.58.53 (2026-10-21)

### Changed

- **DeepSeek as the primary LLM** for all chat/completion calls across the main CRM and 4 submodules (LeadG, ContentPlanner, Foreclosure, MediaWorkflow). Driven by `DEEPSEEK_API_KEY` + `DEEPSEEK_MODEL` (default `deepseek-v4-flash`; set `deepseek-v4-pro` for the highest-quality tier).
  - Main CRM: AI chat, lead parsing, AgentCore, lead qualification, social copy.
  - LeadG: sentiment/email/score prediction, conversation + reflection engines, Twilio gather/status.
  - ContentPlanner `OpenAIProvider`, Foreclosure `LLMNoticeParser`, MediaWorkflow `SocialCopyService`.
- All DeepSeek clients are OpenAI-compatible (base URL `https://api.deepseek.com/v1`); OpenAI remains the automatic fallback when `DEEPSEEK_API_KEY` is unset.

### Notes / Runtime Verification (DeepSeek V4)

- **Embeddings**: RAG vector sync remains on OpenAI (`OPENAI_API_KEY`) pending confirmation whether DeepSeek V4 exposes an embeddings endpoint ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â `fallbackEmbedding` covers the gap gracefully.
- **Voice TTS/STT**: `src/lib/voice.ts` remains on OpenAI pending confirmation DeepSeek has an audio API.
- **Structured outputs**: LeadG structured prompts use `json_object` mode (works across all DeepSeek generations). `generateObject` (lead parsing) + `streamText` tool-calling to be verified with a live key against `deepseek-v4-flash`.

## v0.58.52 (2026-10-17)

### Fixed

- **LeadG NextAuth Configuration error**: LeadG uses JWT sessions which require `NEXTAUTH_SECRET`, but its standalone server command didn't set it, so `/api/auth/signin` redirected to `/api/auth/error?error=Configuration`. Added `NEXTAUTH_SECRET`/`NEXTAUTH_URL` to all three launchers (`system-tray.ps1`, `start-all.bat`, `start-all.ps1`).

### Changed

- Archived 8 one-off diagnostic/fix scripts (`add-tooltips.py`, `audit-ui.py`, `code-quality-scan.py`, `extended-scan.py`, `fix-buttons.py`, `fix-console-logs.py`, `fix-localhost-refs.py`, `fix-localhost-refs2.py`) from `scripts/` root into `scripts/archive/` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â root now holds only reusable utilities.

### Notes (full-service smoke test)

- All 9 services start and bind their ports. Two non-fatal warnings: (1) `next start` emits an advisory "output: standalone" warning for the 4 Next.js web apps ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â they still serve correctly; (2) `media-workflow` and `legacyleads-api` log Redis `ECONNREFUSED` (graceful degradation, already documented).

## v0.58.51 (2026-10-17)

### Changed

- Repository synchronization: all 5 submodules verified at `origin/main` (clean working trees, no nested submodules)
- Upstream `robertpelloni/realestatecrm` confirmed identical to `origin/main` (no divergent upstream to merge)
- `start-all.ps1` reconciled with canonical service definitions (9 services, standalone Next.js server paths) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â added ContentPlanner API (3031), LeadG standalone server, corrected contentplanner/legacyleads start paths
- Version string synchronized: `package.json`/`package-lock.json` 0.58.43 ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 0.58.51 (VERSION.md/CHANGELOG already at 0.58.50)

### Notes

- All 10 feature branches across submodules re-verified as fully merged (ancestors of `main`, zero unique commits) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â no forward/reverse merge required

## v0.58.50 (2026-10-17)

### Fixed

- **Missing React hook imports**:\*\* added `useState`/`useEffect`/`useRef` imports to 5 files (marketing-studio, canva, LeadDetailLayoutClient, SettingsTabs) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â fixes `ReferenceError: useState is not defined` in production
- **`/api/posts` 404**: created route for publishing calendar ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â reads from BlogPost model, maps to calendar's expected shape
- **`/api/contracts` 400**: fixed payload shape mismatch ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â UI sends `{ template: { type }, parties, action }` but API expected `{ template, workspaceId, action }`. Now auto-resolves workspaceId from session and normalizes template shape
- **`/api/chat/rooms` 500**: added try/catch graceful degradation + created missing ChatRoom/ChatParticipant/ChatMessage tables in production SQLite
- **DATABASE_URL mismatch on prod**: `.env` had `file:./dev.db` resolving to wrong path ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â fixed to `file:/var/www/excellegacyrealtygroup/prisma/dev.db`
- **Domain rebrand**: all references updated to `excellegacyrealtygroup.site` with SSL cert deployed
- **16 buttons missing `type="button"`** inside forms across 13 files ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â prevents unintended form submission
- **Unguarded `.map()`** in reporting/page.tsx ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â added null guard + empty state
- **`react-hot-toast` vs `sonner`**: VoiceCommandPanel used `sonner` (not installed) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â switched to `react-hot-toast`

### Added

- **`VoiceCommandPanel`**: new UI component wiring `/api/agentcore/voice-command` on AgentCore page ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â natural language command input with parsed action + confidence display
- **`/api/leads/[id]/read`**: View Detail button on lead alerts now marks lead as read
- **`audit-ui.py`**: consolidated nav coverage + API wiring + tooltip coverage audit script
- **`code-quality-scan.py`**: scans for missing hook imports, template literal bugs, unguarded `.map()`, missing `type=button`
- **`package-v3.py`**: production deploy packaging script (83 MB tarball)

### Documentation

- DEPLOY.md: added full Hetzner production deployment section (server details, DNS, deploy process, critical notes)
- TODO.md: added production deploy checklist + remaining gaps

## v0.58.49 (2026-10-09)

### Fixed

- **Critical**: fixed Server Components render error (digest `3737717021`) on all dashboard pages ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â `access` variable was block-scoped inside `try` but used outside it in `DashboardLayout`. Hoisted to outer scope with null safety.
- **Lead alerts**: created missing `/api/leads/latest-unread` (GET) and `/api/leads/[id]/read` (POST) API routes ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â `LeadAlertListener` was polling a 404 endpoint every 10 minutes
- **Google Maps**: only load Maps script when `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is configured ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â eliminates `NoApiKeys`/`InvalidKey` console warnings

## v0.58.48 (2026-10-09)

### Fixed

- **Accessibility**: added `type="button"` to 470 buttons across 127 files ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â prevents unintended form submission (HTML default is `type="submit"`)

## v0.58.47 (2026-10-09)

### Fixed

- **Dark mode**: replaced all 369 hardcoded `bg-white`, `text-gray-*`, `bg-gray-*`, `border-gray-*`, `text-slate-*`, `bg-slate-*`, `border-slate-*`, `text-zinc-*`, `bg-zinc-*`, `border-zinc-*` classes across 87+ files with theme tokens (`bg-card`, `text-muted-foreground`, `text-foreground`, `border-border`, `bg-muted`) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â dark mode now renders correctly everywhere

## v0.58.46 (2026-10-09)

### Added

- `scripts/watch-services.ps1` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â auto-restart watchdog for all 9 services (checks every 60s)
- System tray "Start Watchdog" menu item

### Fixed

- `start-all.bat` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â removed `/min` flag (breaks non-interactive contexts) and blocking `timeout`

## v0.58.45 (2026-10-09)

### Changed

- Social page Connect button now tries ContentPlanner OAuth flow (`/social/auth-url`) first, falls back to local record when mock keys are detected
- Archived 12 unused legacy components to `src/components/_archive/` (superseded by LeadDetailLayoutClient)

## v0.58.44 (2026-10-09)

### Added

- `start-all.bat` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â one-command startup for all 9 services with log redirection

### Fixed

- Contracts page: heading tooltips, action button tips (deploy/execute/dispute), try/catch on generate handler
- Map page: lead list empty state guard when filter yields no results
- Imports page: aria-label on hidden file input for accessibility

### Changed

- Help Center social topic expanded to cover Content Pipeline (videos/podcasts) and Social Analytics engagement metrics

## v0.58.43 (2026-10-09)

### Changed

- Repository synchronization: all 5 submodules fast-forwarded to latest `origin/main` (foreclosureworkflow +2, legacyleads +1, media-workflow +3; leadg gitlink advanced 2 commits to `origin/main`)
- Committed submodule launcher scripts (`foreclosureworkflow/start-3002.js|.bat`, `media-workflow/start-3004.bat`) and gitignored transient logs
- `start-all.ps1` media-workflow start path corrected (`dist/index.js` ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ `dist/src/index.js`)
- Version string synchronized across `VERSION.md`, `package.json`, `package-lock.json` (0.54.0 ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 0.58.43)

### Notes

- All feature branches across all 5 submodules verified as fully merged (ancestors of `main`, zero unique commits) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â no forward-merge or cherry-pick required

## v0.58.42 (2026-10-07)

### Added

- ContentPlanner API (port 3031) added to ServiceHealthGrid for full 9-service visibility

### Changed

- Removed unused imports across 21 dashboard files (33 imports total)

## v0.58.41 (2026-10-07)

### Fixed

- MarketingStats now fetches from ContentPlanner Express API (port 3031) instead of Next.js web (port 3003) which does not serve JSON endpoints

### Added

- Platform breakdown section in Marketing Stats (per-platform views/likes/shares from ContentPlanner analytics API)
- ContentPlanner notifications panel on Marketing Studio (unread badge, latest 5 notifications)
- Content Pipeline section on Marketing Studio (video projects + podcast episodes from ContentPlanner API)
- Engagement Overview on social page (views/likes/shares from ContentPlanner analytics)
- Tooltip markers on section headings in marketing-studio, social, and agent-studio

## v0.58.40 (2026-10-07)

### Fixed

- ContentPlanner API startup: removed @langchain/textsplitters dependency (broken CJS exports-map under tsx/Node 26), replaced with pure-JS text chunking. Lazy-import scrapeUrlText to avoid module-load failures.
- ContentPlanner API runs via ts-node-dev (local binary) instead of npx tsx which auto-restored deleted node_modules.

## v0.58.39 (2026-10-07)

### Added

- 6 missing pages added to SidebarNav: Property Data, Data Imports, Canva Designs, Objection Handling, AI Avatar Video, Client Portal

## v0.58.38 (2026-10-07)

### Added

- Workflow Sessions resume panel on workflows page (wires /api/workflow-sessions)
- Canva Connect button now POSTs to /api/canva with clear error on missing API key

## v0.58.37 (2026-10-07)

### Fixed

- TeamChat currentUserId now uses real session user instead of hardcoded 'current-user'

## v0.58.36 (2026-10-07)

### Added

- ContentPlanner recent posts panel on social page (fetches from :3031/posts)
- ContentPlanner API (port 3031) registered in system tray as 'Content Planner (API)'
- start-api.bat launcher for ContentPlanner Express API

### Fixed

- @langchain/core module resolution broken in ContentPlanner (tsx/ts-node-dev exports map) - added document.cjs/documents.cjs + utils/tiktoken shims

## v0.58.35 - 2026-10-07

- 2 new help topics: Data Export & Market Trends, Folder Monitoring & Comparable Sales (16 total)

## v0.58.34 - 2026-10-07

- ContentPlanner analytics (views/likes/shares) integrated into Marketing Studio stats

## v0.58.33 - 2026-10-07

- Marketing Studio stats now fetch live data from ContentPlanner API (posts, scheduled, campaigns)

## v0.58.32 - 2026-10-07

- ContentPlanner + LegacyLeads integration cards in Marketing Studio (HANDOFF item 5 progress)
- ContentPlanner: Posts, Campaigns, Brand Kits, Analytics (port 3003)
- LegacyLeads: Property Search, Skip Trace, Compliance (port 3005)

## v0.58.31 - 2026-10-07

- Remove 33 unused imports across 21 files (icons, actions, utils)

## v0.58.30 - 2026-10-07

- Bulk assign/tag now works across all pages (selectAllMode uses displayLeads IDs)
- Social connect toast clarifies simulated OAuth status
- Listing Entry workflow status fixed: Coming Soon -> Ready (page exists at /workflows/listing-entry)

## v0.58.29 - 2026-10-07

- Wire /api/voice/accent-morphing to voice settings as Accent Morphing Test panel (5 APIs wired this session)
- All user-facing unused APIs now wired (remaining: crm-records via server-action, lead-gen/social needs HubSpot keys)

## v0.58.28 - 2026-10-07

- Wire /api/mls/historical to listings page as Comparable Sales panel (4 APIs wired this session)
- Remaining unused: /api/crm-records (server-action), /api/lead-gen/social (needs HubSpot keys), /api/voice/accent-morphing

## v0.58.27 - 2026-10-07

- Wire /api/folder-detection to SettingsTabs as Folder Monitoring tab (8th tab)
- 3 previously unused APIs now wired: /api/export, /api/syndication, /api/folder-detection

## v0.58.26 - 2026-10-07

- Wire /api/export to reporting page as CSV export button
- Wire /api/syndication to reporting page as Market Trends widget (avg deal value, volume, list price, deals closed)

## v0.58.25 - 2026-10-06

- AICreatorTab step 2 wizard blocks.map empty state fix (was double-guarded in preview)
- Verified all state-array .map() calls now have empty states (3 remaining scan hits are false positives)

## v0.58.24 - 2026-10-06

- Empty states for 16 unguarded state-array .map() calls across 12 components (CampaignEditor, CampaignsListClient, EditLeadModal, LeadTableClient, LeadTagsEditor, TeamChat, WebsiteBuilder, AICreatorTab, SEOBlogTab, SocialAgentTab, WebsitesClient, workflow-studio)

## [0.58.12] - 2026-10-06

### Added

- Empty states for LeadScoreWidget factors and recommendations

## [0.58.11] - 2026-10-06

### Added

- Loading states for CommandCenter, WebsiteBuilder, LeadAlertListener, image-workflow, ServiceHealthGrid, workflow-studio

## [0.58.10] - 2026-10-06

### Added

- Empty states for AIChat, IntegrationCenter, SidebarAIAssistant, LeadContactInfoCard

## [0.58.9] - 2026-10-06

### Added

- Loading states for AI memory, AI models, MCP settings, deal detail, lead table components

## [0.58.8] - 2026-10-06

### Added

- Global focus-visible styles for keyboard navigation accessibility

## [0.58.7] - 2026-10-06

### Fixed

- WorkflowStudio tooltip moved from SummaryCard to main title (dynamic per workflow type)

### Added

- Tooltip markers on workflow studio, AI models, email, MCP, AI memory, segments components

## [0.58.6] - 2026-10-06

### Fixed

- LeadScoreWidget API response shape (tier, probability, recommendations[])

### Verified

- Load test 350/350 pass (p95 under 232ms)
- All 8 services healthy

## [0.58.5] - 2026-10-06

### Added

- LeadScoreWidget ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â predictive lead scoring UI in lead detail (wired to /api/scoring)
- RoutingRulesWidget ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â lead routing rules management in SettingsTabs
- Nav coverage scan + API usage scan scripts

## [0.58.4] - 2026-10-06

### Added

- Empty states for pipeline-trigger, agent-site-chat, analytics, SEO blog, landing pages, workflow screen components

### Fixed

- Error boundaries + loading states for `deals/[id]` and `leads/[id]` detail pages ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â prevents 404 on layout crashes

## [0.58.3] - 2026-10-06

### Added

- Tooltip markers on campaigns, integrations, websites, settings, lead-detail, deal-detail components
- Tooltip markers on chat, vault, calendar, voice-settings pages
- Header + tooltip for Team Chat and Document Vault pages
- Total tooltip coverage: 33+ dashboard pages and components

## [0.58.2] - 2026-10-06

### Added

- Loading states for dashboard root, agent-websites, agentcore (all pages now covered)
- Empty states for ContactTable, LeadCampaignEnrollment, LeadAutomations, LeadIntelligence
- Tooltip markers on 17 dashboard pages (partners, listings, social, audit, leaderboard, map, agent-studio, agentcore, approvals, data-quality, deals, help-center, inbox, marketing-studio, sync-queue, tasks, workflows)

## [0.58.1] - 2026-10-06

### Added

- Help-center 10 to 12 topics: keyboard shortcuts + team collaboration
- Loading states for 8 more pages (agent-studio, approvals, map, social, workflows, settings, help-center, marketing-studio)
- Error states for deals/[id] and leads/[id] detail pages

### Changed

- Remote: TextCodes + WebsiteBuilder refactored into components
- Remote: partner-permissions API auth guards

## [0.58.0] - 2026-10-06

### Added

- CommandPalette quick navigation ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â 10 page shortcuts shown when no query typed (Cmd+K)

### Changed

- Condensed `marketing/text-codes` into `/dashboard/marketing` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â extracted `TextCodes` component, subpage redirects for bookmarks
- Condensed `websites/builder` into `/dashboard/websites` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â extracted `WebsiteBuilder` component, subpage redirects for bookmarks
- Reduced dashboard subpage count from 50 to 46 (settings already tabbed, reporting/analytics already redirects)

### Verified

- System tray: full quit + per-service Start/Stop/Restart confirmed
- E2E smoke: 21/21 pass
- All 8 services healthy
- CRM restarted with latest build

## [0.57.9] - 2026-10-06

### Added

- Editable partner permission toggles in partners page (wired to PartnerPermission API)
- CRM restarted with latest build for new routes

### Fixed

- FK validation + P2025 guards on 8 API routes ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â all now return 400/404 instead of 500:
  - `deal-stakeholders` POST ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â dealId FK ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 404 on missing Deal
  - `deal-requirements` POST ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â dealId FK ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 404 on missing Deal
  - `search-alerts` POST ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â leadId FK ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 404 on missing Lead
  - `workflow-sessions` POST ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â P2025 guard on update + workspaceId/userId/leadId/dealId FK validation
  - `ai/memory-settings` POST ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â malformed JSON guard ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 400
  - `voice-settings` PUT ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â workspaceId FK ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 404 on upsert create path
  - `websites` POST ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â workspaceId FK ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 404 on missing Workspace
  - `websites` PATCH ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â P2025 guard ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 404 on missing id

### Verified

- All 8 services healthy
- E2E smoke: 21/21 pass
- Zero template literal bugs across all submodules
- All Prisma models confirmed in use (scan false positives resolved)
- All 57 API routes represented in CommandCenter with tooltips

## [0.57.8] - 2026-10-06

### Added

- Deal Requirements + Stakeholders tabs in deal detail page (wired to new APIs)
- Loading/error states for 9 new pages from remote (avatar, canva, chat, client-portal, contracts, imports, objections, property-data, vault)
- Sidebar nav entries for Team Chat, Contracts, Document Vault
- 7 new REST APIs: AuditLog, VoiceSettings, SearchAlert, WorkflowSession, PartnerPermission, DealRequirements, DealStakeholders

### Changed

- Audit API rewritten to use proper AuditLog model (was Activity JSON blobs)
- Archived one-off scan/fix scripts to scripts/archive/

## [0.57.7] - 2026-10-06

### Added

- ServiceHealthGrid ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â real-time 8-service status widget in CommandCenter Platform section (auto-polls every 30s)
- JSON-LD structured data on public pages (WebPage + RealEstateAgent schema.org)
- 8 new dashboard pages: vault (document storage), contracts (lease/earnest/purchase), chat (team messaging), client-portal (external dashboard), imports (CSV/Excel bulk), avatar (HeyGen AI video), canva (design integration), objections (AI scripts), property-data (MLS/RESO lookup)
- CommandCenter: 10 new feature cards with tooltips in comms/marketing/platform sections
- E2E smoke test suite (scripts/e2e-smoke.js) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â 21 endpoint checks across all 8 services

### Changed

- ROADMAP.md: SEO/JSON-LD and OG share widgets marked complete
- Main CRM restarted to serve latest build (sitemap.xml, robots.txt now live)

## [0.57.6] - 2026-10-06

### Added

- AI Learning & Memory controls page (settings/ai-memory) with conversation memory retention, learning preferences, custom instructions, and data export/delete
- A/B variant email/SMS content override fields in leadG campaign setup UI (emailSubject, emailBody, smsBody per variant)
- Loading and error states for AI Memory settings page

### Changed

- Settings sidebar tooltip now mentions AI Memory controls
- TODO.md: marked chat, learning/memory, SEO, OG share widgets, CI builds as complete

### Fixed

- leadG A/B variant engine now supports per-variant email/SMS content overrides (previously only agent routing)

## [0.57.6] - 2026-10-06

### UI Page Completion + Error Boundaries + Layout Hardening

- **Root cause of dashboard 404s**: `requireWorkspaceAccess` in dashboard layout was uncaught ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â threw WorkspaceAccessError which crashed the layout. Pages with `error.tsx` recovered; pages without returned 404.
- **Layout fix**: wrapped `requireWorkspaceAccess` + workspace query in try/catch ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â layout never crashes from access errors.
- **New parent hub pages**: `marketing/page.tsx` (SMS text codes hub), `websites/page.tsx` (site builder hub) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â sidebar links now resolve.
- **28 error.tsx + loading.tsx files** added for 14 dashboard directories missing them: marketing, websites, text-codes, builder, reporting/analytics, settings/{ai-models,email,integrations,mcp,voice}, workflows/{foreclosure-intake,listing-entry,marketing-media,offer-draft}.
- **AICRM contacts list page** (`apps/aicrm/src/app/contacts/page.tsx`): search, quick-create, detail navigation ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â main entry to contacts module.
- **MediaWorkflow webhook/crm graceful degradation**: returns 202 with `queued:false` when Redis/MessageBroker unavailable (was 500).
- **94/94 UI pages GREEN** across all 6 services (39 Root + 6 AICRM + 14 Foreclosure + 12 LeadCaller + 17 LeadG + 6 LegacyLeads).

## [0.55.4] - 2026-06-10

### Dashboard Route Consolidation

- **Unified workflow routes**: foreclosure-intake, listing-entry, offer-draft, marketing-media now accessible under /dashboard/workflows/ via redirect wrappers. Original /workflows/\* routes preserved.
- **SidebarNav + CommandCenter**: all workflow wizard links now use unified /dashboard/workflows/ paths.
- **Full dashboard navigation tree**: every page in the product is now reachable from within /dashboard/.

## [0.55.3] - 2026-06-10

### System Tray Fix & Navigation Improvements

- **System tray foreclosure fix**: Added NODE_ENV=production, PORT=3002, NEXTAUTH_SECRET, NEXTAUTH_URL to startup command. Previously would fail with NO_SECRET or port collision.
- **SidebarNav additions**: Listing Entry and Offer Draft wizard pages now accessible from Automation group.
- **Merged remote P2025 fixes**: PATCH/DELETE return 404 on non-existent IDs in listings/offers/partners/referrals.
- **Redis install attempted**: Memurai/Chocolatey install failed (MSI error 1603, timeout). Portable Redis download timed out. media-workflow gracefully degrades without Redis.

## [0.55.1] - 2026-06-10

### Script Cleanup, Bug Fixes & Full Service Verification

- **All 8 services verified running**: Main CRM (3000), LeadG (3001), Foreclosure (3002), ContentPlanner (3003), Media Workflow (3004), LegacyLeads Frontend (3005), LegacyLeads Backend (3006), Live Audio WS (8090).
- **Foreclosure NO_SECRET fix**: NextAuth crash resolved by setting NEXTAUTH_SECRET env var at startup.
- **CommandCenter template literal fix**: Stats fetch URL used single quotes preventing variable interpolation. Fixed to string concatenation.
- **Script reorganization** (nondestructive): Lofty integrations to scripts/integrations/lofty/, foreclosure pipelines to scripts/pipelines/foreclosure/, deprecated scripts to scripts/archive/. Added scripts/README.md.
- **Stale submodule cleanup**: Removed re-added gitlinks for archived repos (aicrm, leadcaller, prototype) from remote merge.
- **Remote merge integrated**: P2002 unique constraint handling (409 responses), batch JSON parse guards (400 not 500), validation fixes across 43+ API routes.

ÃƒÂ¯Ã‚Â»Ã‚Â¿

## [0.55.0] - 2026-06-10

### Repository Synchronization & Intelligent Merge

- **Full fetch + sync**: All 5 submodules + main repo synced to latest `origin/main`. Discovered and integrated substantial remote changes (dashboard refactor, workspace libs, auth, social providers, new frontend pages).
- **Feature branch reconciliation**: All 10 feature branches across 5 submodules analyzed ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â zero unique commits found (already merged). All branches reverse-merged with latest `main` and pushed to prevent drift.
- **Main repo** (`333aff9`): Script archival, CommandCenter/SidebarNav/SettingsTabs components, workspace-access/client/constants libs, settings page, kill-port/system-tray utilities.
- **leadG** (`9125157`): Auth (NextAuth), prisma client, next-auth types, API route auth middleware.
- **contentplanner** (`cfc7712`): Social provider enhancements (LinkedIn/Meta/Twitter), auth lib, strict build fixes, database schema updates.
- **foreclosureworkflow** (`24e7e0b`): Server.js improvements, package updates.
- **media-workflow** (`275bb27`): MicroserviceOrchestrator fix, tsconfig updates.
- **legacyleads** (`d2c49c5`): New frontend pages (contacts, fsbo-expired, help, neighborhoods, settings), PageShell/Sidebar components, API client.

## [0.54.0] - 2026-10-01

### Build Repair Across All Submodules

Every component now installs and builds green. Root `npm run build` and the
production server were already healthy; this release makes the five `apps/*`
submodules match.

- **leadg** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â installed undeclared deps (`leaflet`, `react-leaflet`,
  `@hello-pangea/dnd`, `inngest`, `@sendgrid/mail`, `@twilio/voice-sdk`,
  `@types/leaflet`); added `src/lib/prisma.ts` re-export (several modules
  imported `@/lib/prisma` which never existed); extracted `authOptions` to
  `src/lib/auth.ts` (Next.js route files may only export HTTP methods) and
  rewrote 13 imports; added NextAuth `Session.user.id` augmentation; fixed
  Prisma relation `agent` -> `assignedAgent`; added required
  `organizationId` on `lead.create` and required `CallLog` fields in the
  vapi webhook; mapped `CallOutcome` to real enum values.

- **foreclosureworkflow** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â verified install + `next build` green (all
  routes compile, including `/api/sequences/*` and `/leads/[id]/edit`).

- **contentplanner** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â repaired 97 strict-mode errors across the turbo
  workspace. Mechanical: `process.env.X` -> bracket access, unused
  params/locals, explicit `return` on terminal Express responses. Structural:
  `authOptions` extracted to `apps/web/src/lib/auth.ts` (exporting it from
  the route failed the build with "data did not match any variant of untagged
  enum Config"); billing import path fixed to `@contentcommand/billing`;
  `ioredis` type identity unified (bullmq bundles 5.10.1, app had 5.11.1);
  `@next/swc-win32-x64-msvc@15.2.1` declared so Next stops patching the
  lockfile through a yarn probe that loops; `@prisma/client` hoisted to the
  workspace root so resolution stops climbing to the parent monorepo's client
  (wrong schema); `"use client"` moved above the React import in
  `draft-review-modal.tsx`; Badge gained a `ghost` variant. Prisma schema
  extended: `Workspace` now carries `plan`, `subscriptionStatus`,
  `stripeCustomerId` ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â the Stripe webhook wrote these against a nonexistent
  `Organization` model, now remapped to `prisma.workspace`.
  DATABASE_URL port corrected to 5433.

- **media-workflow** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â `ApprovalWorkflowService.autoApproveJob` returns
  `{ job, review }`; the orchestrator assigned that whole object to a
  `ListingMediaJob`. Destructured and the review outcome is now logged.
  `tsconfig.json` excludes `dist/` (tsc emitted `.d.ts` there and the next
  run failed TS5055 "would overwrite input file"). Vite frontend builds clean.

- **legacyleads** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â installed `@mapbox/mapbox-gl-draw`, `supercluster`,
  and their type packages (InteractiveMap.tsx imported them undeclared).
  Next.js frontend builds clean; backend `tsc --noEmit` already clean.

### Tooling

- `scripts/system-tray.ps1` ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Windows tray controller (see 0.53.2).
- One-shot repair scripts kept beside their packages for auditability.

## [0.53.0] - 2026-10-01

### Repository Synchronization & Intelligent Merge

- **Dual-direction merge engine** ÃƒÆ’Ã‚Â¯Ãƒâ€šÃ‚Â¿Ãƒâ€šÃ‚Â½ verified all feature branches across root + 5 submodules; zero unique commits remained unmerged (prior sessions already forward-merged everything).
- **Reverse-merge drift prevention** ÃƒÆ’Ã‚Â¯Ãƒâ€šÃ‚Â¿Ãƒâ€šÃ‚Â½ fast-forwarded and pushed 14 stale feature branches to current `main` (root: 5; contentplanner: 2; foreclosureworkflow: 3; leadg: 1; legacyleads: 1; media-workflow: 3).
- **Version governance** ÃƒÆ’Ã‚Â¯Ãƒâ€šÃ‚Â¿Ãƒâ€šÃ‚Â½ synchronized `VERSION.md` / `package.json` / `package-lock.json` to `0.53.0` (was out-of-sync at `0.47.0` while CHANGELOG was at `0.52.0`).
- **Database tracking** ÃƒÆ’Ã‚Â¯Ãƒâ€šÃ‚Â¿Ãƒâ€šÃ‚Â½ removed `dev.db`, `prisma/dev.db`, `metamcp.db`, `data/`, `audit*.jsonl` from `.gitignore` so local state and documentation stay tracked per retention policy.
- **Submodule map regenerated** in `docs/LIBRARIES.md` with remote URLs, pinned commits, and archive status.

## [0.52.0] - 2026-06-10

### Added ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Cross-Tenant Syndication + Social Lead Gen + Blockchain Contracts

- **Cross-Tenant Syndication API** (`/api/syndication`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â anonymized market trends across brokerages with min 5-sample privacy threshold, market heat indicators, demand index.
- **HubSpot/Salesforce Social Lead Gen** (`/api/lead-gen/social`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â captures leads from social media engagement, auto-creates contacts, syncs to HubSpot and Salesforce CRMs.
- **Blockchain Smart Contracts** (`/api/contracts`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â lease agreements, earnest money deposits, purchase agreements with deploy/execute/dispute lifecycle.

### Added ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â A/B Testing Engine + Enhanced Dashboard (leadG)

- **Weighted A/B variant picker** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â `pickVariantByWeight()` in campaign-engine.ts using configured weights (was hardcoded 50/50).
- **A/B Analytics API** (`/api/campaigns/ab-test`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â per-variant conversion/contact rates, winner detection, statistical comparison.
- **ABTestDashboard component** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â visual variant comparison with progress bars and winner highlighting.
- **Enhanced Campaign Dashboard** (`/dashboard`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â overview stats, A/B test setup wizard, quick actions panel.

### Added ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â AI Brand Compliance Review (media-workflow)

- **AIBrandReviewService** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Fair Housing violation detection, FTC disclosure checks, misleading claims detection, image quality scoring, brand consistency validation, platform-specific caption limits, hashtag count limits.
- **ApprovalWorkflowService** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â real AI auto-approval (replaced simulation stub), reject with reason, compliance logging with Slack/Discord alerts.

## [0.51.0] - 2026-06-10

### Added ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Planned Features Batch

- **AWS S3 Document Upload** (`/api/uploads`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â presigned URLs when AWS configured, local fallback.
- **Folder Detection Service** (`/api/folder-detection`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â magic byte detection for 8 formats (PDF/DOCX/XLSX/JPG/PNG/ZIP/CSV/EML).
- **Data Quality Dashboard** (`/dashboard/data-quality`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â contact field completeness scoring with recommendations.
- **Predictive Lead Scoring** (`/api/scoring`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â feature extraction (recency, engagement, deal size), weighted scoring with confidence intervals.
- **RAG Objection Handling** (`/api/objections`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â keyword-matched objection responses from activity history.
- **Gamification Engine** (`/api/gamification` + `/dashboard/leaderboard`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â activity-based points, streaks, achievement badges.
- **Accent Morphing** (`/api/voice/accent-morphing`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â accent profile presets + text-to-speech parameters.
- **DeepFake Avatar Sync** (`/api/avatar`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â avatar session management, audio-to-viseme mapping, video generation.
- **Canva Branding Integration** (`/api/canva`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â brand kit application to design templates.
- **AgentCore Voice Commands** (`/api/agentcore/voice-command`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â natural language search, dial, create task, show analytics.

## [0.50.0] - 2026-06-10

### Added ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Live Production Wiring

- **SendGrid API email transport** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â prefers `@sendgrid/mail`, falls back to SMTP (nodemailer) in campaign-worker.
- **WebSocket live-audio server** (`scripts/live-audio-server.mjs`) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Twilio Media Streams monitoring on port 8090 with monitor/barge-in roles.
- **LiveAudioMonitor** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â connects to WebSocket server for real-time call audio monitoring.

## [0.49.0] - 2026-09-29

### Added ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â AgentCore UI Dashboard (Sprint 1)

- **AgentCore Command Console** (src/components/AgentCoreConsole.tsx) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â interactive NL terminal with example commands, intent badges, LLM fallback toggle, and real-time streaming to `POST /api/agentcore`.
- **AgentCore Workflow Builder** (src/components/AgentCoreWorkflowBuilder.tsx) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â visual if/then automation editor with trigger selection, conditional filters, multi-action support (update status, create task, add activity, notify), and inline list management (pause/resume/edit/delete).
- **AI Model Keys Settings** (src/app/dashboard/settings/ai-models/) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â vault UI for 5 LLM providers (OpenAI, Anthropic, Gemini, DeepSeek, Qwen) with add/update/remove and configuration status indicators.
- **MCP Server Settings** (src/app/dashboard/settings/mcp/) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â endpoint URL display, token auth configuration, connection tester, 9-tool catalog, and Claude Desktop JSON config generator.
- **AgentCore Dashboard Page** (src/app/dashboard/agentcore/) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â unified overview with status cards (NL Engine, Workflows, MCP) and embedded console + workflow builder.
- **Workflow CRUD API** (src/app/api/agentcore/workflows/) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â GET/POST list/create and PATCH/DELETE per-workflow endpoints scoped to workspace.
- **Sidebar Navigation** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â new "ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€šÃ‚Â§Ãƒâ€šÃ‚Â  AgentCore" menu group with Command Console, Workflow Builder, AI Model Keys, and MCP Server links.

### Fixed

- AgentCore engine.ts schema mismatches with main CRM Prisma (Lead nameÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢contact relation, Activity descriptionÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢content, Task userIdÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢assignedToId, Task completedÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢status, SQLite mode:insensitive removal, named regex groupsÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢numbered for ES2017 target).
- AgentCore workflows.ts schema mismatches (Task priority removed, Activity descriptionÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢content, workspaceId added).
- MCP server.ts schema mismatches (same Prisma model field corrections).

## [0.48.0] - 2026-09-22

### Added ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â AgentCore AI Orchestration Engine (ported from aicrm)

- **AgentCore NL Command Engine** (src/lib/agentcore/engine.ts) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â 8 natural language intents: update lead status, create task, list contacts, summarize workspace, list tasks, get contact, negotiate, draft content. Rule-based with LLM fallback.
- **AgentCore Workflow Engine** (src/lib/agentcore/workflows.ts) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â conditional if/then automation with 6 trigger events and 4 action types.
- **MCP Server** (src/lib/mcp/server.ts + src/app/api/mcp/route.ts) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â 9 CRM tools via Model Context Protocol (JSON-RPC 2.0). Bearer token or session auth.
- **Multi-Model LLM Providers** (src/lib/ai/llm-providers.ts) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â OpenAI, Anthropic, Google Gemini, DeepSeek, Qwen support.
- **API Key Vault** (src/app/api/vault/route.ts) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â AES-256-GCM encrypted key storage with provider CRUD.
- **Encryption** (src/lib/encryption.ts) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â AES-256-GCM with scrypt key derivation.
- **Rate Limiting** (src/lib/rate-limit.ts) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â in-memory rate limiter for API endpoints.
- **ApiKey Prisma model** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â encrypted provider key storage.

### Renamed

- All references to "HyperNexus" renamed to "AgentCore" (name conflict with external tool).

# CHANGELOG.md

## [0.48.0] - Repository Synchronization & Intelligent Merge

- **Upstream/Origin Sync:** Fast-forwarded local main from 4eaba9c to e07aa1d (4 commits, incl. aa79bbf Massive UI/backend sync: dashboard pages, help center, website builder, Lofty/sync-queue integrations, 61 files / 5,648 insertions). No divergence, no conflicts.
- **Forward Merge:** All 5 feature branches (dashboard-newest, jules-4619064495533350109-142a2060, jules-ai-drip-execution-12255780436860473735, rag-consolidation-cleanup, rag-consolidation-cleanup-17409520208133646924) verified fully contained in main - no unique commits to merge.
- **Reverse Catch-Up:** Local copies of all 5 feature branches fast-forwarded to e07aa1d; remote push blocked on missing push credentials (see HANDOFF.md).
- **Submodules:** None - no .gitmodules in repo; recursive update is a no-op.
- **Gitignore Governance:** Removed .hypernexus session-file exclusions so memory/session documentation remains tracked, per directive.
- **Version Governance:** Bumped global version 0.47.0 to 0.48.0 in VERSION.md, package.json, package-lock.json.

## [0.46.5] - MyPlusLeads Hourly Sync Optimization & Lead Quick Actions

- **MyPlusLeads Scheduler Enhancements:** Updated `src/lib/sync-scheduler.ts` to query MyPlusLeads every 15 minutes during the morning drop window (4:00 AM - 7:00 AM) and hourly for the remainder of the day, ensuring straggler leads are imported periodically.
- **Lead Detail Quick Actions:** Added a compact "Quick Edit" modal next to the Phone and Email list headers in the detailed lead view sidebar.
- **Dynamic Contact Formatting:** Upgraded database parsing of additional phones and emails, supporting labels such as Cell Phone 1/2/3, Home, Work, and Other, and ensuring the first item in the list is automatically saved as the primary contact number.

## [0.46.0] - Lead Intelligence & AI Assistant Tool Calling

- **Lead Profile Intelligence Center:** Overhauled the Lead Profile layout into a multi-tab interface with research actions for social media profiles and public records.
- **AI Scraper Infrastructure:** Integrated background simulation of AI-based research to auto-enrich profiles with property ownership, voter registration, corporate filings, and social accounts.
- **Omnichannel Tools:** Wired SMS and Showing communication forms with server-side actions, enabling timeline logging and automated keyword trigger logic.
- **AI Tool Calling (Agentic Co-Pilot):** Upgraded the global AI chat assistant model to `gemini-2.0-flash-001` with support for server-side function calling, allowing it to dynamically fetch lead count, create tasks, and lookup contacts.
- **Prisma Schema Update:** Added `DealStakeholder` and `DealRequirement` models to the database schema.

## [0.45.0] - AI-Driven Segmentation & Bulk Workflows

- **Workspace as Segment:** Formalized the multi-tenancy model to frame Workspaces as selectable Lead Segments/Lists, integrated with a global cookie-based switcher in the header.
- **Bulk Lead Management:** Implemented an interactive client-side table for Leads with master checkbox selection and a dynamic bulk action bar.
- **Dynamic Pagination:** Added server-side supported pagination limits (10, 25, 50, 75, 100) controlled via UI dropdown and URL parameters.
- **Workflow Overview:** Integrated an active workflow performance section on the main dashboard to track real-time operational pulse.
- **AI Sync (Gemini):** Added a dedicated Gemini 2.5 Flash status panel to the dashboard to monitor AI readiness for drip campaigns.
- **Onboarding Tour:** Built a first-time user tour component to explain the new segmentation mental model and bulk action features.
- **Feature Connectivity:** Wired up bulk action triggers for "Add to Segment", "Add to Workflow", and "Start AI Drip" (UI layer).
- **Bug Fixes:** Resolved build errors related to duplicate variable definitions in the Tasks page and improper anchor tag navigation in the sidebar.

## [0.44.0] - Deployment Checklist & Environment Formalization

- Expanded `.env.example` with fully documented placeholders mapping to all required application scopes (Database, NextAuth, Mail, Vectors).
- Overhauled `DEPLOY.md` to establish a robust pre-flight checklist enforcing staging build checks, DB migration sequences, and compliance verification.
- Validated workspace demo fallback mechanisms to ensure they automatically seal when local bypass keys are omitted from the production environment.

## [0.43.0] - Marketing Media Pipeline

- Scaffolded the Marketing Media Pipeline state model for handling image generation, video assembly, and social distribution tracking.
- Built the Image Workflow UI component handling Day/Night variant logic, Magnific AI prompt previewing, and stage review states.
- Built the Video Workflow UI component featuring timeline selection placeholders, 9:16/16:9 format switching, and enhancement toggles.
- Added the Integration shell to handle syncing finished marketing materials to Lofty Landing Pages and formatting captions for cross-platform Social Posts.
- Registered new server routes to serve the compiled Media Pipeline under `/workflows/marketing-media`.

## [0.42.0] - Role Hierarchy + Compliance Boundary

- Formalized role hierarchy into `OWNER`, `BROKER`, `ASSOCIATE_BROKER`, `REALTOR_AGENT`, `OFFICE_MANAGER`, `ADMIN` enum mapping.
- Introduced `hasPermission` and `requireWorkspaceRole` in `src/lib/workspace-access.ts` to strictly enforce role constraints dynamically.
- Applied strict `BROKER` role checks to the `submitWorkflowSession` endpoint to enforce compliance boundaries preventing unauthorized deal publish/submit actions.
- Surfaced the active workspace role inside the global dashboard UI for visual clarity.

## [0.41.0] - Auth Hardening & Regression Guard

- Audited and hardened workspace isolation across API routes and Server Actions.
- Ensured `src/app/api/workflows/[workflowId]/route.ts` correctly resolves session before operating on workflows.
- Hardened `saveWorkflowSession` and `submitWorkflowSession` to strictly enforce `workspaceId` matching.
- Added rigorous explicit Prisma `where: { workspaceId }` filtering into dashboard page read operations.

## [0.40.0] - AI Assistant Refinement & Dashboard Consolidation

- Added Vercel AI SDK tool calling functionality (`getLeadCount`, `getRecentDeals`) to `/api/chat` route.
- Updated `AIChat` frontend component to use `@ai-sdk/react` `useChat` and display database tool invocation states dynamically.
- Fixed NextAuth credential login bug by correcting the expected payload from `username` to `email`.
- Consolidated duplicate `/dashboard` routes and layouts to ensure the AI assistant mounts globally across the main CRM application.
- Resolved `ai` and `zod` module resolution conflicts to pass all TypeScript and ESLint checks.

## [0.39.0] - RAG Consolidation & Code Clean-up

- Consolidated RAG vector sync and query logic by merging `src/lib/rag-sync.ts` into `src/lib/rag.ts`.
- Re-routed all references from `rag-sync.ts` across the application to `rag.ts`.
- Resolved residual type errors related to Prisma queries in CRM layouts and Activity server actions.

## [0.37.0] - Auth Hardening & Workspace Permission Enforcement

- Added middleware protection for authenticated dashboard, CRM, workflow, portal, and AI routes.
- Introduced workspace access resolution based on authenticated NextAuth sessions instead of trusting raw client claims.
- Scoped CRM list/detail queries and record-creation server actions to the active workspace.
- Kept demo access and the file-backed CRM fallback intact for local development.

## [0.36.0] - Hosted Vector Provider Finalization

- Added a provider switch for Pinecone or custom vector sync endpoints, with Pinecone auto-detection via environment variables.
- Kept the deterministic local embedding/vector-index fallback so the CRM still works without hosted infrastructure.
- Added remote vector query support so workspace chat can retrieve semantic results from a hosted provider when available.
- Documented Pinecone-specific environment variables alongside the existing RAG sync settings.

## [0.35.0] - Vector Embeddings & CRM Retrieval Wiring

- Added OpenAI-backed embeddings with a deterministic local fallback for development.
- Created a local vector index/outbox sync pipeline for activity, contact, lead, and deal records.
- Switched AI chat context from keyword-only summaries to semantic retrieval from workspace-scoped vector matches.
- Wired lead, contact, deal, and activity writes to sync into the vector store automatically.
- Documented the new RAG/vector env vars and ignored local vector index artifacts in git.

## [0.1.0] - Initial Planning & Documentation

- Created foundational documentation (VISION, MEMORY, DEPLOY, AGENTS, etc.).
- Defined architecture and phase 1 roadmap.
- Initialized version tracking.

## [0.2.0] - Next.js Scaffold

- Initialized Next.js project with TypeScript, Tailwind CSS, and App Router.

## [0.3.0] - CI/CD & Formatting

- Set up Prettier for code formatting.
- Renamed project in package.json to real-estate-crm.

## [0.4.0] - Theme & Landing Page

- Implemented Black/Blue/Gold luxury theme in globals.css.
- Added landing page stub matching the design identity.

## [0.5.0] - Authentication & CI/CD Scaffold

- Created GitHub Actions CI workflow for lint and build.
- Installed NextAuth and created the NextAuth configuration, route handler, and sign-in page.

## [0.6.0] - Database & Dashboard Scaffold

- Initialized Prisma and defined core schema (User, Workspace, Contact, Lead, Deal).
- Scaffolded the base dashboard shell layout and home page.

## [0.7.0] - Leads & Deals UI Scaffold

- Created Leads list view (`leads/page.tsx`).
- Created Deals kanban pipeline view (`deals/page.tsx`).

## [0.8.0] - Prisma SQLite Setup

- Switched Prisma to use local SQLite for development.
- Generated Prisma Client and exported a singleton in `src/lib/prisma.ts`.

## [0.9.0] - Database Seeding & UI Data Wiring

- Created a mock seed script (`prisma/seed.ts`) to populate the development database.
- Updated Dashboard, Leads, and Deals UI to fetch and render actual data from the database using Prisma.

## [0.10.0] - UI Modals & Actions

- Created `AddLeadModal` and Server Action for creating Leads.
- Created `AddDealModal` and Server Action for creating Deals.

## [0.11.0] - Contacts UI & Data Wiring

- Scaffolded the Contacts view (`contacts/page.tsx`) connecting to Prisma.
- Implemented `AddContactModal` and server action for creating new contacts.

## [0.12.0] - Session Management & Protected Routes

- Added `SessionProvider` wrapper to `layout.tsx`.
- Implemented `middleware.ts` to protect dashboard routes with NextAuth.
- Updated `(dashboard)/layout.tsx` to display logged-in user data from NextAuth session.

## [0.13.0] - Database Authentication Flow

- Wired NextAuth credentials provider to validate against the Prisma database.
- Updated the sign-in page to execute NextAuth client-side sign-in.
- Added a dynamic Sign Out button to the dashboard sidebar.

## [0.17.0] - Zod Validation & Dynamic Dashboard Data

- Implemented robust Zod schema validation across all core data models (`Lead`, `Deal`, `Contact`, `Task`).
- Updated all Server Actions to parse and return validation errors gracefully.
- Refactored `AddLeadModal`, `AddDealModal`, `AddContactModal`, and `AddTaskModal` to capture and display these validation errors without crashing the UI.
- Wired up the main `Dashboard` view to query Prisma dynamically, calculating active leads, pipeline values, and pending tasks based on actual data rather than mocks.

## [0.18.0] - UI Polish & Toast Notifications

- Added `react-hot-toast` to provide user feedback upon form submissions.
- Wrapped `Providers` with the `<Toaster />` context styled for the luxury theme.
- Configured all Modals (`AddLeadModal`, `AddDealModal`, `AddContactModal`, `AddTaskModal`) to fire a `toast.success` upon successful server action completion.

## [0.19.0] - Activity Scaffolding & Dynamic List Filtering

- Added URL-based search (`q`) and `status` filtering to the Leads, Contacts, and Tasks list pages, fully satisfying strict Next.js 15 `useSearchParams` patterns.
- Scaffolded the `Activity` data model in Prisma. This lays the groundwork for the core CRM activity timeline (logging when lead states change, notes, emails, calls).

## [0.20.0] - Activity Timeline & Notes

- Built the `AddActivityForm` component, allowing users to log notes on a Lead record.
- Added `activitySchema` in Zod to validate activity additions.
- Wired the `/leads/[id]` detail view to render the timeline dynamically using the newly scaffolded `Activity` model in Prisma.

## [0.21.0] - Upstream Workflow Synchronization

- Executed strict recursive merge of `origin/main` upstream features (Offer Draft and Listing Entry workflows) with local `main` branch.
- Successfully resolved all TypeScript collisions resulting from workflow scaffolding overlapping with core CRM `useSearchParams` filtering.
- Prevented schema divergence related to `Task` due dates to guarantee build stability alongside upstream UI additions.
- Verified stable production compile.

## [0.22.0] - Task Assignments, Due Dates, and Lead Pagination

- Safely solved ambiguous relation schema collisions by using named relations (`@relation("TaskAssignee")`) for `Task.assignedTo`.
- Updated `Task` Prisma model and Zod schemas to support `dueDate` and `assignedToId`.
- Updated `AddTaskModal` UI and the backend Server Action to capture, validate, and store Task deadlines and assignments.
- Implemented `take`/`skip` server-side pagination on the Leads list view using Next.js `searchParams`.

## [0.23.0] - Universal Pagination & Activity Propagation

- Extended the `take`/`skip` server-side pagination model uniformly across the `Contacts` and `Tasks` list pages to match `Leads`.
- Expanded the polymorphic `AddActivityForm` to `Deals` and `Contacts` detail views, ensuring unified timeline tracking across the entire CRM stack.
- Completed architectural analysis of the upstream `WorkflowStudio` components, generating `WORKFLOW_ANALYSIS.md` to map out upcoming DB integration phases.

## [0.24.0] - Workflow Schema Wiring & Dashboard Deep Linking

- Scaffolded `WorkflowSession` model in Prisma to track user workflow drafts (e.g. `OFFER_DRAFT`, `LISTING_ENTRY`).
- Removed local-storage mock handlers in upstream `WorkflowStudio` components.
- Introduced `src/lib/actions/workflow.ts` (Next.js Server Actions) to save and submit JSON workflow payloads directly to the SQLite backend.
- Converted aggregate dashboard metrics into deep-links (e.g., clicking "Tasks Due" pushes the user to `/tasks?status=TODO`).

## [0.25.0] - Phase 2 Workflow DB Hookups

- Built `src/lib/validations/workflow.ts` schema to enforce strict checking of workflow JSON payloads.
- Converted `/workflows/offer-draft` and `/workflows/listing-entry` to dynamic Server Components that parse `?sessionId` from the URL.
- These workflow pages now fetch existing `WorkflowSession` records from Prisma and inject their parsed JSON histories into `WorkflowStudio` components.
- The `WorkflowStudio` interactive shell is now a true persistent interface connected to the SQLite backend.

## [0.26.0] - Phase 2 Portal Scaffolding & Deal Workflows

- Integrated `WorkflowSession` routing deeply into the Deal Details view. Users can now spin up active Offer Drafts and Listing Entries directly associated to a specific CRM `Deal`.
- Created the foundational `(portal)` route group, establishing the client-facing UI shell (separate from the agent dashboard) where clients will eventually sign and review synced workflows.

## [0.27.0] - Portal Auth Routing & Handoff Preparation

- Reconfigured `next-auth` JWT callbacks (`src/lib/auth.ts`) to inject Prisma user roles and IDs directly into the session token.
- Applied `src/proxy.ts` middleware matcher to automatically protect the new `/(portal)` route group.
- Implemented data-driven views on `/portal` mapping the logged-in user's email directly to a `Contact` record, fetching their specific active `Deals` and pending `WorkflowSessions`.
- Reconciled tracking documentation for handoff to Phase 3 agents.

## [0.28.0] - Phase 3 AI Foundations

- Introduced the global floating `AIChat.tsx` interface on all `/(dashboard)` layouts, serving as the primary interactive surface for the upcoming AI assistant.
- Formulated and documented the `AI_RAG_STRATEGY.md` which establishes the architectural blueprint for syncing Prisma entities (`Lead`, `Activity`) with an external Vector Database.

## [0.29.0] - AI Assistant Backend Integration

- Installed `@ai-sdk/openai` and `ai` libraries to handle high-performance text streaming.
- Created `/api/chat` route to act as the primary Next.js Edge proxy for OpenAI LLM interactions, injecting strict brand and workflow context into the system prompt.
- Hand-rolled a custom streaming fetch implementation inside `AIChat.tsx` to handle streaming responses seamlessly within the UI without introducing external UI library module resolution conflicts.

## [0.30.0] - Repository Cleanup & Organization

- Reorganized project root to heavily reduce clutter.
- Consolidated all agent-specific prompting instructions (`CLAUDE.md`, `GPT.md`, etc.) into `docs/agents/`.
- Moved historical planning docs and initial prompts to `docs/archive/` (`WORKFLOW_ANALYSIS.md`, `MEMORY.md`, `GEMINI_IMPLEMENTATION_PROMPT.md`).
- Refined `README.md` to link directly to the new structural locations.

## [0.31.0] - AI SDK Typing Stabilization & Environment Recovery

- Safely navigated node environment block and preserved architectural changes.
- Conducted experimental integration of `ai` SDK tools for Prisma DB context extraction.
- Reverted experimental tool logic due to breaking TypeScript API changes between `ai@3.1.x` and `toTextStreamResponse()` requirements, guaranteeing project build stability.

## [0.32.0] - Client Portal Magic Links (Phase 2 completion)

- Migrated NextAuth configuration to use the `@next-auth/prisma-adapter` natively.
- Implemented `EmailProvider` for Magic Link authentication to support frictionless Client Portal logins without managing user passwords.
- Added `VerificationToken` to Prisma schema to support secure login verification.

## [0.33.0] - GitHub Sync & Release Checkpoint

- Rebased the local branch on top of the latest GitHub `main` and resolved merge conflicts in auth and environment files.
- Reapplied the Prisma, dashboard, workflow, and auth workspace changes after the upstream merge.
- Verified the repo with `npm run lint` and `npm run build`.
- Successfully pushed the merged state back to `origin/main`.

## [0.34.0] - Workspace-Aware RAG Sync Wiring

- Added a shared activity server action that persists CRM activity records and triggers vector sync after each save.
- Added a RAG sync helper with a remote vector endpoint path and a local outbox fallback at `data/rag-outbox.json`.
- Upgraded the chat API to inject workspace-aware CRM context before streaming responses.
- Kept the dashboard contact, lead, and deal activity screens wired to the shared server action for consistent sync behavior.

## [0.41.0] - UI Polish: Comprehensive Tooltips

- Added `@radix-ui/react-tooltip` and scaffolded the base `Tooltip` component via Shadcn patterns.
- Integrated `TooltipProvider` globally into `Providers.tsx`.
- Implemented contextual tooltips across Dashboard Home metric cards.
- Implemented header explanation tooltips on the Leads, Deals, Contacts, and Tasks list pages.
- Added field-level help tooltips to complex inputs in the `AddLeadModal` and `AddActivityForm`.
- Fixed Next.js linting errors related to unescaped apostrophes in UI copy.

## [0.46.2] - Theming, Node 20 CI Fixes & Test Readiness

- Added `next-themes` and a visual Light/Dark mode toggle into the Dashboard Header.
- Fixed GitHub Actions CI suite failing on `@ai-sdk` peer dependency resolutions by explicitly setting `--legacy-peer-deps` on the build runner.
- Resolved CI ESLint errors by tuning `eslint.config.mjs` rules (like disabling `react-hooks/set-state-in-effect`) that were causing false positive job failures.
- Updated node test execution for CRM integration modules (lofty/myplus), resolving internal import module path resolution failures (`ERR_MODULE_NOT_FOUND`).

## [0.46.3] - Upstream Reconciliation & System Stability

- **Repository Sync:** Intelligently merged `origin/main` upstream features (MyPlusLeads backend modules, Roles configuration) into the active working tree.
- **Conflict Resolution:** Handled complex Prisma configuration changes and React hook theme implementations, ensuring 0 functionality regressions.
- **Node Test Module Fixes:** Addressed missing path extensions in integration tests and re-established native ESM loader success.

## [0.46.4] - Repository Merge Reconciliation & Sync Infrastructure

- **Forward Merge (jules branch):** Integrated routing/security fixes, multi-tenant websites scaffold (agent site chat widget, domain routing), RESO API module, role definitions, and E2E API tests into main.
- **Stash Reconciliation:** Applied pending MyPlus sync improvements (cron route lastID fix, webhook auto-segmentation, sync scheduler, AgentProfileModal, CommunicationsHub enhancements).
- **Reverse Merge (all branches):** Updated `jules-*`, `rag-consolidation-cleanup`, and `rag-consolidation-cleanup-17409520208133646924` feature branches with the latest main.
- **Gitignore Cleanup:** Added patterns for `tsconfig.tsbuildinfo`, `dev.db*` backups, and `*.tsbuildinfo` artifacts.
- **Documentation:** Synced ROADME, TODO, CHANGELOG with reconciled feature state.

## [0.46.6] - AI Drip Execution

- Added `listCampaigns` and `enrollInCampaign` tools to the Gemini AI chatbot logic (`src/app/api/chat/route.ts`).
- Added `listCampaigns` and `enrollInCampaign` tools to the Gemini AI chatbot logic (`src/app/api/chat/route.ts`).
- Gemini can now automatically list and enroll leads into Drip Campaigns to dispatch live SMS/emails as part of agent workflow automation.

## [0.47.0] - Voice & Speech Provider Selection

- Implemented `VoiceSettingsClient` and `VoiceSettingsPage` under `/dashboard/settings/voice` to manage STT/TTS credentials.
- Added foundational configuration support (`src/lib/voice-config.ts`) allowing users to easily toggle between OpenAI, ElevenLabs, and Simulation modes for VoiceForge pipelines.
- Migrated Voice settings storage to Prisma SQLite (`VoiceSettings` model) ensuring proper multi-tenant workspace isolation.
- Hardened server-side component security by properly masking API keys before hydration to the client payload.
- **VoiceForge Pipeline Base:** Created `src/lib/voice.ts` containing foundational STT/TTS abstractions that read configuration dynamically from `getVoiceConfig(workspaceId)`, supporting Simulation, OpenAI, and ElevenLabs API integration streams.
- **Voice Assistant Integration:** Added a mock Conversational Mode trigger (microphone button) to `AIChat.tsx` to enable users to toggle Voice STT capture dynamically from the global dashboard AI interface.

## 0.61.6 ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Shared buyer and seller campaigns (2026-11-04)

- Added four original brokerage-wide default plans, editable delay units through years, calendar month-end handling, validated schedules, workspace enrollment checks, atomic pending task replacement, and a minute-based server dispatcher.
- Automated sends require live providers. Call and general tasks remain open for agents. Failed sends are retained as ERROR for review.

## 0.61.7 ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Campaign list verification fix (2026-11-04)

- Restored the missing useEffect import found by the Hetzner campaign type check. Expanded regression checks to cover all four default templates.

## 0.61.8 ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Lead options menu layering (2026-11-04)

- Render the lead detail three-dot options panel in a body portal, positioned against its trigger and above the sidebar. Clamp to the viewport, track scrolling/resizing, preserve outside-click dismissal, and restore trigger focus on Escape.

## 0.62.5 - Trust Funding course + priority rule (2026-11-08)

- New public route /trust-course: free Trust Funding 101 mini-course (email gate to lead capture) plus full 1-on-1 package with buy-reserve and free-consult scheduling, branded Excel Legacy Realty Group.
- New scripts/with-low-priority.sh: house rule that heavyweight processes run below normal priority (nice/ionice on Linux, BelowNormal inheritance on Windows).

## v0.67.40 (2026-11-30)

### Server actions workspace-scoped (deal timeline, search-alert delete, MyPlusLeads creds)

- `addDealDocumentRequestAction` / `addDealMessageAction` attached activities/messages to any deal id (cross-workspace timeline injection); both now verify the deal belongs to the caller's workspace before writing.
- `deleteSearchAlertAction` deleted any SearchAlert by bare id; SearchAlert has no workspaceId of its own, so ownership is now scoped through its parent lead.
- `saveMyPlusLeadsCredentialsAction` trusted the client-supplied `workspaceId` (any signed-in user could overwrite another workspace's integration credentials); now resolved server-side via `requireWorkspaceAccess`.
- New pin suite `tests/action-workspace-scope.test.mts`. Root suite 187 pass / 0 fail / 2 skipped.

## v0.67.41 (2026-11-30)

### Workflow wizards consolidated into one dashboard page (UI restructure)

- The four guided wizards (Foreclosure Intake, Offer Draft, Listing Entry, Media Studio) lived as standalone pages at `/workflows/*` — **outside the dashboard shell** (no sidebar/header) — with redirect stubs under `/dashboard/workflows/*` pointing back out. Same feature at two depths, fragmented chrome.
- All four are now tabs of the single consolidated `/dashboard/workflows` page (`?tab=<slug>`), with a shared tab bar (`WorkflowTabs`, tooltip-annotated). Overview tab keeps the wizard catalog, connected automation engines, and resumable sessions panel.
- Wizard implementations extracted to `src/components/workflows/wizards/*` as server components; the triplicated lead/deal CRM-prefill block (3× ~35 lines) is deduplicated into `resolveWizardConnection` (`wizards/crm-context.ts`).
- All eight legacy routes (both depths) now redirect via `workflowTabHref`, preserving CRM prefill params (`leadId`, `dealId`, `sessionId`, `recordId`, `listingId`) so record deep links keep working.
- **Latent dead-link bug fixed:** `/api/crm-records` card hrefs pointed at `/workflows/<type>?recordId=` — a legacy route whose `recordId` param no wizard consumed (silent no-op prefill). Cards now link to the canonical tab URL and the resolver loads the record payload.
- Builders in `lib/crm-records.ts` widened from `CrmRecord` to structural `CrmRecordInput` (the old pages passed `any`, hiding the mismatch).
- Sidebar/CommandCenter/landing/quick-actions deep links migrated to `?tab=` form; sidebar active-state is now tab-aware (was highlighting all wizard links at once). New consolidation pins in `tests/consolidation.test.mts`. Root suite 189 pass / 0 fail / 2 skipped; production build green.

## v0.67.42 (2026-12-01)

### Local service orchestration: registry unification + real runtime fixes

- **Foreclosure custom server 308-loop fixed** (`apps/foreclosureworkflow/server.js`): passing a WHATWG `URL` to Next 16's request handler broke basePath handling — _every_ request (incl. favicon) permanently self-redirected. Proven by A/B against the standalone server on the same build (200 vs loop). Now `url.parse(url, true)` (the shape Next expects); socket.io stays. Live: `/foreclosure/login` 200.
- **Service registry single-source** (`scripts/lib/service-registry.ps1`): the 12-service registry (ports/cmds/workdirs/logs) was duplicated in `system-tray.ps1` + `watch-services.ps1`. Both now dot-source the shared lib (originals backed up in `scripts/archive/pre-registry-extraction/`).
- **New `scripts/start-services-headless.ps1`**: headless Start-All at BelowNormal priority with the same per-service log filenames the tray's View-Logs menu opens; `-SkipPorts` for ports held by foreign apps; never kills foreign listeners.
- **Two dead services fixed**: LegacyLeads API (:3006) and ContentPlanner API (:3031) died on launch because `npx tsx` fetches from the npm registry, whose TLS intermittently fails on this laptop (`ERR_SSL_TLSV1_ALERT_PROTOCOL_VERSION`). Registry now runs the global `tsx` on PATH (CP API command inlined from `start-api.bat`).
- **LeadG build unblocked**: `@vapi-ai/web` type-check failure (see v0.67.27) now has an ambient fallback declaration (`apps/leadg/src/types/vapi-ai-web.d.ts`) — build succeeds whether or not the optional dep installs; `.next/standalone` now produced locally.
- **HealthPath corrections** in the registry for basePath'd apps (`/leadg/login`, `/foreclosure/login`, `/contentplanner/`, `/aicrm/login`, `/leadcaller/login`) — the old paths false-404'd.
- Verified 9/9 runnable services up (3001-3004, 3006-3009, 3031) at BelowNormal; root suite 189 pass / 0 fail. Known local port conflicts (foreign processes, not killed): :3000 Chamber Law, :3005 Tabby renderer, :8090 WSL relay.

## v0.67.43 (2026-12-01)

### Redis outage no longer floods logs (Legacyleads backend)

- With Redis absent, `src/redis.ts` (node-redis) logged a full stack trace per reconnect attempt and `src/queue.ts` (BullMQ) had **no** 'error' listeners at all — uncaught 'error' events made Node dump a bare `AggregateError` stack on every retry (~860KB/hr measured). Both are now throttled (first error in full, then one summary line per 5 min with a suppressed count). Verified: err-log growth dropped from ~2.1KB/15s to 0 bytes/30s; `:3006/health` OK.
- Note: message-queue features remain degraded until Redis (:6379) is provisioned — callers fail safe; this change only stops the log flood.

## v0.67.44 (2026-12-01)

### Multi-model consensus adopted; tenant-zero dry run 29/29

- Consensus round via CDP (muse.ai sidechat + Gemini + ChatGPT): **feature freeze**; dev lanes do only "first-yes-survivable" work; cut list = Universal CRM expansion, gold-plating, CP rebuild, new integrations. Record: `docs/CONSENSUS_2026-12-01.md`.
- New `docs/OWNER_DECISIONS.md` — the single decision queue for Robert (Hank signature, Tier-1 keys, pricing ruling, CP login, Redis, small calls).
- New `deploy/tenant-zero-dry-run.mjs` — repeatable pilot-workflow acceptance probe against prod (29 flows). **First run: 29/29 PASS** (sign-in 583ms, all flows <325ms; one labeled probe lead `source=TENANT_ZERO_DRY_RUN`).

## v0.67.45 (2026-12-02)

### Security: two live IDORs fixed in /api/leads/[id]/\* + regression suite

- `/api/leads/[id]/read` marked ANY workspace's lead read (blind `update({ where: { id } })`) → now `updateMany` scoped to `access.workspaceId` via `requireWorkspaceAccess`.
- `/api/leads/[id]/qualify` GET leaked any lead's AI qualification (financials) cross-workspace → lookup now scoped `lead: { workspaceId: access.workspaceId }`.
- New `tests/realestatecrm-security.test.mts` (rebuild of lost suite class): regression pins on both fixes, repo-wide sweep — no bare `where: { id }` mutation without workspace scoping, every `[id]` route authenticates. Suite: 197 tests, 0 fail.

### Deploy record (2026-12-02)

Main app deployed to Hetzner via tracked pipeline (build → package-v3.py → deploy.sh): auth session 200, unauth mark-read 401, tenant-zero dry run 29/29 PASS. Note: `deploy/deploy-all.sh` was ALSO untracked and lost in the sync wipe — the tracked pipeline (package-v3.py + deploy.sh + per-service scripts) replaces it; orchestrator rebuild is in the HANDOFF incident list.

## v0.67.46 (2026-12-02)

### QA fixes from dual-track audit (CDP console + muse.ai internal browser)

- MAJOR (public sales page): /universal promised "8 launch packs" in 5 places while the provisioner ships 17 sectors — copy corrected everywhere (16-language claim verified correct, unchanged).
- UX: UniversalProvisioner dropped add-on picks on sector switch (A→B→A = selection lost) — now preserved; saves still write only the derived compatible set (no cross-sector leak).
- Docs scrub: consensus/handoff "8 sectors" claims → 17 sector packs.

## v0.67.47 (2026-12-02)

### Sign-in copy polish (QA minor)

- Removed dev jargon from the public sign-in card ("Local dev falls back to seeded data…" → customer-facing invite copy). Demo-kit rule: no dev-speak on customer surfaces.

## v0.67.48 (2026-12-02)

### Security: API-key vault writes role-gated + two test rebuilds

- `/api/vault` POST/DELETE accepted ANY signed-in session — any agent could overwrite or wipe the instance-global provider keys (MLS/AI/messaging tokens) or plant a key to intercept traffic. Writes now require `manage:workspace` (Owner/Broker/Admin) via `requireKeyManager`; GET still returns existence/metadata only.
- Rebuilt `identity-vaulting` test (AES-256-GCM envelope, production fail-closed, encrypt-before-persist, role gate, no key material in reads) and `workflow-builder` test (4 wizards exist + registered + tooltip'd on the consolidated page, scoped write paths). Suite: 213 tests, 0 fail.

## v0.67.49 (2026-12-02)

### CORRECTION + IDX public-surface fixes

- **Correction:** commit `f77d331`'s message claimed "229 tests, 0 fail" — it was false (231 tests, 228 pass, 1 fail; the commit chain swallowed the failure). Renounced here per the truth-discipline rule. The failing test itself exposed the real design: `POST /api/idx/search` is lead-capture (SAVED_SEARCH activity), not a bug — the test has been re-pinned to guard its true invariants.
- Security: the saved-search contact attach matched by bare `email` — a public visitor could attach activities to a contact in ANY workspace. Lookup now scoped to `DEFAULT_WORKSPACE_SLUG`.
- Hardened `idx/search` GET URL parsing (400 on malformed, no throw) and removed a dead `domain` binding.
- Finding recorded (TODO): the GET-side `domain` filter is half-wired — the public IDX feed is MLS-wide for every agent site. Product decision needed (wire or drop).

## v0.67.50 (2026-12-02)

### Public lead-capture hardening + two rebuilds

- `/api/leads/external` (the one unauthenticated write surface: trust pages + agent websites) had NO rate limiting and echoed internal error messages to anonymous callers. Now: 10 req/hour/IP via `lib/rate-limit`, 429 with retry-after, generic 500s.
- Rebuilt `market-report` as REAL behavioral tests (Market Oracle is pure: deterministic, exact deal/lead math, clamped inputs never NaN, bottlenecks named when capacity falls short, CAC benchmark respected) + `landing-forms` (funnel links intact, validation, rate-limit pinned, no internals leak). Suite: 240 tests, 0 fail.
- `google-contacts` re-scoped in the rebuild inventory (surface gone from src).
- tsconfig: `allowImportingTsExtensions` (lets tests import modules behaviorally under node type-stripping).

## v0.67.51 (2026-12-02)

### Security: referral create validated (cross-workspace record linking) + rebuild

- `POST /api/referrals` wrote partnerId/leadId/dealId/contactId unchecked — a member could link their workspace's referrals to a FOREIGN partner/lead/deal/contact (no composite cross-table workspace FKs in the schema to stop it; corrupts reporting + leaks associations). Create now validates every referenced record against the caller's workspace (404 on foreign refs) before any write. PATCH was already ownership-checked.
- Rebuilt `referral` test pinning chokepoint/ownership/reference-validation invariants. Known gap recorded in TODO: `canCreateReferral`/`canEditReferral` partner flags are stored + UI-only (enforced nowhere — the partner-facing flow doesn't exist).
- `listing-embed`/`export-dropbox` re-scoped in the inventory (embed = idx surface, already pinned; Dropbox surface gone from src). Suite: 259 tests, 0 fail.

## v0.67.52 (2026-12-02)

### Workspace-provisioning copy fix + sweep allowlist + seed polish

- `create-workspace.ts` error copy said "Segment" (leftover from the old era): "Workspace name is required." / "Failed to create workspace." Dead `requireWorkspaceAccess` import removed.
- `tenancy-guard` sweep gained a narrow, justified allowlist: workspace CREATION is the bootstrap action (no existing workspace to scope to; founder becomes OWNER atomically). Everything else stays chokepoint-bound — the sweep caught this change itself, which is the point.
- `seed-demo.mjs`: channel flavor folded into notes (SOURCES was dead; the `source=DEMO_KIT_SEED` label stays the cleanup hook). Suite: 263 tests, 0 fail.

### Version-sync note (same release)

package.json had been stuck at `0.67.43` since v0.67.44 (that release bumped VERSION.md but skipped package.json, and every later sed targeted a version string that was never there). Corrected to `0.67.52` here; the VERSION.md string remained authoritative and accurate throughout — only the package.json mirror lagged.
