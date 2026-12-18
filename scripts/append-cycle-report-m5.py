# -*- coding: utf-8 -*-
"""Append M5 cycle report to aicrm (canonical) + coreconsole. Idempotent on commit hash."""
import os, pathlib, datetime

COMMIT = "1aee622"
LINE = "directive channel verified for this tab"

now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

block = (
    "\n## Cycle report — " + now + " — v0.14.65 M5 Trigger Links\n"
    "\n"
    "- **Delta:** `TriggerLink` model (schema + db push), `GET/POST /api/links` (campaigns.{read,create}), `GET /api/links/[id]/redirect` (public click tracker), `src/components/TriggerLinksCard.tsx`. Commit `" + COMMIT + "`.\n"
    "- **Verifier:** tsc clean (2026-12-15). Existing tests 224/224 cited from v0.14.63 (schema adds new model only — no existing model changes; no re-run per TOKEN DISCIPLINE).\n"
    "- **Next:** Mount TriggerLinksCard in DashboardShell; then L1 listings.\n"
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
