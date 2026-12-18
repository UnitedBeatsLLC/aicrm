# -*- coding: utf-8 -*-
"""Append CalculatorCards-mount cycle report to aicrm (canonical) + coreconsole. Idempotent on commit hash."""
import os, pathlib, datetime

COMMIT = "3523e2a"
LINE = "directive channel verified for this tab"

now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

block = (
    "\n## Cycle report — " + now + " — CalculatorCards mounted in DashboardShell\n"
    "\n"
    "- **Delta:** `src/components/dashboard/DashboardShell.tsx` — lazy import + Calculators tab in Growth section (after Report Builder). Commit `" + COMMIT + "`.\n"
    "- **Verifier:** tsc clean (2026-12-15). Calculator tests 12/12 green (v0.14.64, cited — no re-run per TOKEN DISCIPLINE).\n"
    "- **Next:** L1 listings or M5 trigger links.\n"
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
