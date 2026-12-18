# -*- coding: utf-8 -*-
"""Append L5 cycle report to aicrm (canonical) + coreconsole paths. Idempotent on commit hash."""
import os, pathlib, datetime

COMMIT = "e3f7fdf"
LINE = "directive channel verified for this tab"

now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

block = (
    "\n## Cycle report — " + now + " — v0.14.64 L5 Calculators\n"
    "\n"
    "- **Delta:** `src/lib/calculators/{mortgage,affordability,roi}.ts` (pure compute), `src/lib/calculators/calculators.test.ts`, `src/components/CalculatorCards.tsx`. Commit `" + COMMIT + "`.\n"
    "- **Verifier:** 12/12 calculator tests green (targeted run 2026-12-15); tsc clean (2026-12-15). Full suite not re-run per TOKEN DISCIPLINE — last full run was 224/224 at v0.14.63.\n"
    "- **Next:** Mount CalculatorCards in DashboardShell; then L1 listings or M5 trigger links.\n"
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
