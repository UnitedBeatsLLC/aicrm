# -*- coding: utf-8 -*-
"""Append L1 cycle report to aicrm (canonical) + coreconsole. Idempotent on commit hash."""
import os, pathlib, datetime

COMMIT = "46114e0"
LINE = "directive channel verified for this tab"

now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

block = (
    "\n## Cycle report — " + now + " — v0.14.66 L1 Listings\n"
    "\n"
    "- **Delta:** `src/app/properties/page.tsx` — listing list view with status filter, city search, pagination, status color coding. Commit `" + COMMIT + "`.\n"
    "- **Verifier:** tsc clean (2026-12-15). Pure UI page — no schema/API changes; existing tests unaffected (224/224 cited from v0.14.63 per TOKEN DISCIPLINE).\n"
    "- **Next:** Listing detail view; then M3 social planner or L3 offers.\n"
    "- **Blockers:** Resend + Twilio credentials (BLOCKED-ON-ROBERT); M4 review-platform credentials (BLOCKED-ON-ROBERT); one-product-or-two (BLOCKED-ON-ROBERT).\n"
    "- " + LINE + "\n"
)

paths = [
    r"C:\Users\hyper\bobbi-system\fleet\aicrm\report.md",
    r"C:\Users\hyper\bobbi-system\fleet\coreconsole\report.md",
]

for path_str in paths:
    p = pathlib.Path(path_str)
    os.makedirs(p.parent, exist_ok=True)
    existing = p.read_text(encoding="utf-8") if p.exists() else ""
    if COMMIT in existing:
        print(f"SKIP (already has {COMMIT}): {path_str}")
        continue
    with open(p, "a", encoding="utf-8") as f:
        f.write(block)
    print(f"APPENDED: {path_str}")
