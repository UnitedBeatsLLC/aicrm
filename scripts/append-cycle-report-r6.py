# -*- coding: utf-8 -*-
"""Append R6 custom-report cycle report to both fleet report paths. Idempotent on 2ca7840."""
import os, datetime

COMMIT = "2ca7840"
NOW = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

BLOCK = f"""
---

## Cycle {NOW} — R6 Custom Report Builder (v0.14.53)

**Commit:** `{COMMIT}` `feat(reporting): R6 custom report builder — dimensions + metrics (v0.14.53)` — 9 files, 934 insertions.

**What shipped:**
- `src/lib/reporting/custom-report.ts` + `custom-report.test.ts` (16 tests) — pure compute grouping contacts by a chosen dimension (source / stage / agent / leadStatus) with a chosen metric (contacts / leads / hot / won / lost / winRate). Every dimension maps to a real schema column.
- `GET /api/insights/custom-report` — tenant/brokerage-scoped, `dimension` + `metric` + `days` query params. Agent names resolved from `AgentProfile`.
- `CustomReportBuilder.tsx` — dropdowns + bar chart + detail table. Last-used config in localStorage. Wired as **Report Builder** tab in Growth.

**Verification:** `npx vitest run --reporter=default` → **201/201 green** (20 files); `npx tsc --noEmit --pretty false` → clean.

**directive channel verified for this tab**

**What is next:** W4 permissions/roles (needs a role model + capability matrix + route enforcement — big structural item) or M4 reputation/reviews (blocked on external review-platform credentials). Browser-verify the five outstanding surfaces if machine load allows.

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
