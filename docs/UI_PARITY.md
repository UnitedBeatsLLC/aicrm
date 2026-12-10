# UI Parity Doctrine — Parity-First Interface Program

> **Standing directive from Robert (2026-12-09).** This is a design doctrine, not a one-off task:
> it governs every customer-facing surface going forward. Source of truth for the parity program.
> Companion: `VISION.md` (vision), `ROADMAP.md` (program milestones), `TODO.md` (granular tasks).

## The directive (verbatim intent, condensed)

Every customer-facing surface — web interface, web client, mobile app (whether a wrapper over the
web client or native controls), and all resulting branded pages when white-labeled — must be
**visually identical in layout and function to comparable competing products by default**.

At the same time: **keep every piece of progress and functionality**, especially what has improved
beyond competition or is unique to us — simply **hide it by default** and keep developing and
innovating with new and superior functionality. When we flip a switch, we can also do much better.

## Why this doctrine exists (purpose)

1. **Proof of parity:** it must be unmistakably clear we can do everything the competitors do —
   same elements, same layout logic, same function. No evaluator should find a checkbox we lack.
2. **Proof of superiority on demand:** the innovation layer is built, tested, and shippable — a
   switch reveals it. Parity is the default *presentation*, not a ceiling on the *product*.
3. **Organized interface evolution:** the two-layer structure (parity layer + innovation layer)
   gives us a controlled place to try interface variations and A/B different approaches.
4. **Learning by re-implementation:** building the same element multiple ways (competitor-style
   and ours) forces deep understanding of why each design works, and what "better" actually means.
5. **Efficiency through rational ordering:** layout is prioritized the way the most successful
   products prioritize it — most important / most-used elements first — then re-optimized in the
   innovation layer with our own judgment.

## Competitor set (pinned 2026-12-09 — owner may adjust)

The products brokerages evaluate us against (real-estate CRM / lead-gen platforms):

| # | Product | Why comparable |
|---|---------|----------------|
| 1 | Follow Up Boss | The CRM workflow standard for producing teams |
| 2 | kvCORE (Inside Real Estate) | All-in-one brokerage platform |
| 3 | Sierra Interactive | IDX + CRM + lead nurture |
| 4 | Wise Agent | Long-standing agent CRM baseline |
| 5 | LionDesk | CRM + video/communication |
| 6 | Real Geeks | IDX sites + lead capture |
| 7 | CINC | Paid-lead + conversion platform |
| 8 | BoomTown | Brokerage lead-gen platform |

Adjacent (enterprise comparisons): HubSpot CRM, Salesforce RE vertical.

## Element taxonomy (the inventory contract)

Each competitor UI element is catalogued with seven fields:

1. **Meaning** — what the element is.
2. **Purpose** — why it exists / what job it does for the user.
3. **Appearance** — layout position, visual structure, affordances.
4. **Description** — its labels, copy, and tone.
5. **Function** — behavior, interactions, data shown, actions taken.
6. **Our equivalent** — the page/component in our product that serves the same job.
7. **Status** — `PARITY` (matches by default) · `FLAGGED` (superior variant exists behind a flag)
   · `MISSING` (must be built to reach parity) · `NOT-ADOPTED` (deliberately not matched, with the
   reason recorded — never silently absent).

The living inventory lives in `docs/UI_PARITY_INVENTORY.md` (one section per competitor surface:
global navigation, lead list, lead detail, pipeline, calendar, dialer, marketing, reporting,
settings, mobile shell, white-label branding).

## The mechanism (how "flip a switch" works)

- `src/lib/ui-mode.ts` is the single source of truth:
  - `getUiMode()` → `'parity' | 'innovation'`, **default `'parity'`** (honest default: parity is
    what shows if nothing is configured).
  - `isFeatureVisible(feature)` → per-feature override map (a feature can be revealed while the
    rest stays in parity view — the switch is per-capability, not all-or-nothing).
- Global control: `UI_MODE` env (`parity`/`innovation`). Per-feature control: `UI_FEATURES`
  env (comma-separated feature ids to reveal in parity mode).
- **Hidden ≠ deleted.** Both variants stay built, typed, tested, and in the bundle. Only default
  visibility differs. Test suites pin BOTH variants (parity layout assertions + innovation
  layout assertions), so neither rots.
- White-labeled branded pages inherit the same mode: a tenant sees exactly parity (or whatever
  its flag map reveals) under its own branding.

## Rules of the program

1. **Honesty rule (overrides everything):** parity means *we actually have the capability*. If we
   cannot match an element, the UI says so honestly (consistent with the repo's honest-UI
   doctrine) — never a fake control that pretends to work. `MISSING` is a respectable status;
   a lying button is not.
2. **Both layers ship.** A parity change must not break the innovation variant and vice versa.
3. **Rank like the market:** within each surface, order elements by the competitor's priority
   logic first; the innovation layer may re-order, but the parity layer follows the market's
   proven information architecture.
4. **Every parity element maps to exactly one status** — no unmapped controls on any surface.
5. **Inventory before interface:** no surface is declared "parity" until its inventory section
   exists and every row has a status.

## Program status (updated as waves land)

- [x] Doctrine + mechanism + tests (v0.67.155)
- [x] Inventory: global navigation + dashboard shell (v0.67.156–157)
- [x] Inventory: leads (list + detail) (v0.67.158)
- [x] Inventory: pipeline/deals + tasks/calendar (v0.67.159)
- [x] Inventory: marketing (campaigns, content, IDX) (v0.67.161 — Wave 4, MISSING 0)
- [x] Inventory: reporting/analytics (v0.67.161 — Wave 5, MISSING 0)
- [x] Inventory: settings/white-label branding (v0.67.162 — Wave 6, MISSING 0)
- [x] Inventory: mobile shell (wrapper + native) (v0.67.162 — Wave 7, MISSING 0; native app NOT-ADOPTED)
- [ ] Parity layout waves (per surface) + innovation flag registration

## Artifact map (reconciled 2026-12-09 — two lanes, one doctrine)

The parity program spans four artifacts; keep them in their lanes so they never contradict:

| Artifact | Role | Owner |
|---|---|---|
| `docs/UI_PARITY.md` (this file) | The doctrine + program status + rules | shared |
| `docs/UI_PARITY_INVENTORY.md` | **Element-level** waves, measured from source (7-field taxonomy rows) | pi lane |
| `docs/PARITY.md` | **Surface-level** matrix (Leads, Deals/pipeline, Campaigns rows) | parallel lane |
| `COMPETITIVE_PARITY.md` (repo root) | **Registry-driven catalog** — every feature from the live `FEATURE_REGISTRY`, with competitor cells deliberately blank until real product evidence fills them (the "homework" artifact) | parallel lane |
| `src/lib/ui-mode.ts` + `src/lib/featureParity.ts` | The switch mechanism (bridged: `UI_MODE=innovation` → `enhanced`, canonical-wins semantics; `FeatureModeToggle` is the live UI switch) | shared |

Reconciliation rules: element rows live in the inventory, surface summaries in the matrix,
registry-level feature catalog in COMPETITIVE_PARITY.md; all three must agree where they
overlap (Leads is covered by all three — the inventory is the authoritative element record,
the registry catalog is authoritative for feature-flag wiring); the two switch modules are
bridged, not duplicated logic. Competitor claims never appear in any artifact without either
`VERIFY:`-style marking or real product evidence — COMPETITIVE_PARITY.md's blank columns are
the clearest statement of this rule.
