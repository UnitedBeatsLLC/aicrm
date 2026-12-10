# ROADMAP.md — Structural Milestones (2026-12-02)

_Major, long-term direction. Granular work: `TODO.md`. Owner gates: `docs/OWNER_DECISIONS.md`. Historical roadmap detail: `docs/ROADMAP.md`._

## Now — Pilot Activation (feature freeze)

Everything serves one milestone: **a signed, onboarded, paying pilot whose agents work in the product daily.**

- [x] Product completeness (70 pages / 91 API routes / 17 sector packs / 16 languages / trust
      funnels) — counts re-measured 2026-12-09 (v0.67.149) with BOTH methods: `find src/app -name
page.tsx` = 70, `git ls-files 'src/app/**/page.tsx'` = 69 (the glob undercounts — it misses
      zero-depth `src/app/page.tsx`; find is authoritative). API routes 91 (both methods agree;
      +1 vs the 2026-12-08 sweep = `api/version` v0.67.143). Method note kept because the 69/70
      discrepancy is pure counting-tool semantics, not drift.
- [x] API auth-surface hardening + IDOR sweeps (v0.67.1–47); tenant-zero dry run 29/29 green
- [x] Demo kit + QA tooling (seed script, deploy orchestrator rebuilt)
- [x] **E2E test harness** — CDP against deployed prod: `scripts/cdp-console-audit.mjs` (full authed route
      sweep), `cdp-probe-tab.mjs` (A/B repro), `cdp-interact-audit.mjs`; cookie-jar auth via break-glass creds
- [x] **Authenticated QA sweep complete** (was "blocked on vault login" — break-glass creds unlocked it):
      **76/76 authed pages clean, 0 console errors / 0 uncaught exceptions** after the React #310 fix (v0.67.138)
- [ ] **Signed pilot → first collected dollar** (owner chain: signature, Tier-1 keys, pricing ruling)
- [ ] Interactive-tool + money-path E2E (read-only UI interactions tested; CRUD/billing deliberately unexercised)

## Next — Pilot Delivery Reliability

- [ ] Tenant-isolation proof pack beyond source scans: two provisioned tenants, negative tests, snapshot restore, audit export (the existential item before a real client's data lands)
- [ ] Onboarding automation: workspace provisioning runbook → scripted (14-day promise needs a 14-minute path)
- [ ] Real messaging live (Twilio/Resend keys) + billing armed on owner ruling
- [ ] MLS live feed (RESO keys) replacing mock/listing rows

## Later — Scale the Universal Story

- [ ] Self-serve white-label provisioning (sector/brand/language in three taps → paid)
- [ ] Multi-region data plane (Postgres + replicas; SQLite is the current ceiling)
- [ ] Tool marketplace on the MCP surface (metered add-ons per workspace)
- [ ] Voice-native workflows (leadcaller → full dashboard control)

## Explicitly not doing (until further notice)

New features, new sectors, new languages, new sub-apps, redesigns, rewrites, billing arm-up, and anything that can't name the pilot it serves. (Consensus cut list, 2026-12-01.)

## Retained upstream branches — FOOM WIP integration (discovered in repo sync)

Repo sync surfaced `upstream/backup/foom-universal-20261208` and
`upstream/archive/realestatecrm-workdir-2026-12-08` — the **same project**
(`real-estate-crm`) forked at **v0.67.52** (≈110 versions behind aicrm's 0.67.163),
carrying valuable WIP. **Not blindly merged**: the base divergence is huge and a
direct merge would regress aicrm's advanced state. The work is **retained** on those
upstream branches (no data loss) and should be integrated by **targeted cherry-pick**:

- **Background-check integration** (`CyberBackgroundChecks`): `api/cron/backgroundchecks`,
  `api/integrations/background-check`, `BackgroundCheckEnrichment.tsx`,
  `CyberBackgroundChecksSettingsForm.tsx` — real feature (agent/tenant background
  checks). Integration needs: adapt imports/types to current structure, wire into
  Settings + nav, and the CyberBackgroundChecks API credentials (external service).
- **Foreclosure data** (commit `c3477c2`): normalize ISO datetimes, pull Macomb
  foreclosure notices, auto-tag leads — real feature. Integration needs: adapt to the
  current lead/auto-tag system (don't regress the existing lead pipeline).
- **Optical theme** (`components/optical/*`): OpticalSpectrumOverlay, OpticalThemeBubble,
  optical-sound — purely additive UI components (lowest-risk cherry-pick). Needs a
  wiring decision (where the theme is exposed) before landing.

**Integration plan (executed 2026-12-10, Protocol #404 next-pass):** all three
features cherry-picked onto current main, adapted to the current structure,
external-service ones gated like the billing/dispatch pattern (present + honest
when unconfigured), tsc/tests verified per feature. FOOM branch NOT merged wholesale.

- **Optical theme** — landed `95412d2` (additive components; wiring decision still open).
- **Background-check** — landed `48cb81d`. Adapted to `requireWorkspaceAccess`
  (FOOM trusted client workspaceId), `fmtDateTime()` (hydration ratchet), and a
  Prisma model applied as targeted DDL (DEPLOY.md migrations landmine). Wired into
  Settings -> Integrations and a lead-detail "Background Check" tab. The site has
  no public API; deep links + paste-back only. `CYBERBG_API_KEY`/`_ENDPOINT`
  reserved for a future official API.
- **Foreclosure** — landed `4a6f955` (the take half). Adjudicated refusals kept:
  `now_ms()` timestamps stay integer ms (ISO would break `ORDER BY createdAt`
  and every date query in the lead pipeline), and agent Gmail imports stay
  `.local` placeholders. The Macomb pull + auto-tag pieces were already in HEAD;
  the only FOOM delta left on that path is the refused ISO/Gmail change.
