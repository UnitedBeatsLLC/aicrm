# -*- coding: utf-8 -*-
"""Append R3 attribution cycle report to both fleet report paths. Idempotent on 8d5b1d8."""
import os, datetime

COMMIT = "8d5b1d8"
NOW = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

BLOCK = f"""
---

## Cycle {NOW} — R3 Source Attribution Reporting (v0.14.52)

**Commit:** `{COMMIT}` `feat(reporting): R3 source attribution + lead-to-close (v0.14.52)` — 9 files, 594 insertions.

**What shipped:**
- `src/lib/reporting/attribution.ts` + `attribution.test.ts` (12 tests) — pure compute grouping contacts by `Contact.source` with lead-to-close conversion. Unattributed contacts land in `Unknown` bucket. `winRate` = won/(won+lost), in-flight excluded. Source is free-text — spellings are not merged.
- `GET /api/insights/attribution` — tenant/brokerage-scoped, `days` param (default 90) bounds `Contact.createdAt`.
- `AttributionCard.tsx` — proportional bar chart + detail table, wired as **Source Attribution** tab in Growth (DashboardShell).

**Verification:** `npx vitest run --reporter=default` → **185/185 green** (19 files); `npx tsc --noEmit --pretty false` → clean.

**directive channel verified for this tab**

**What is next:** R6 custom report builder or W4 permissions/roles. Browser-verify the outstanding surfaces (SavedViewTabs, LeadScoreBadge, AccountabilityCard, now AttributionCard) if machine load allows.

**Blockers:** Browser verification still blocked by machine load. Resend + Twilio credentials still needed for real campaign sends. Product-scope question (one product or two) still open.

**FULL CATCH-UP COMPLETE**
"""

PATHS = [
    r"C:\Users\hyper\bobbi-system\fleet\coreconsole\report.md",
    r"C:\Users\hyper\bobbi-system\fleet\aicrm\report.md",
]

for path in PATHS:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if not os.path.exists(path):
        open(path, "w", encoding="utf-8").write("# Fleet report\n")
    existing = open(path, encoding="utf-8").read()
    if COMMIT in existing:
        print(f"SKIP (already has {COMMIT}): {path}")
        continue
    with open(path, "a", encoding="utf-8") as f:
        f.write(BLOCK)
    print(f"APPENDED: {path}")
