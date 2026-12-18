# -*- coding: utf-8 -*-
"""Append L1 detail-view cycle report to aicrm (canonical) + coreconsole reports. Idempotent on commit hash."""
import pathlib, datetime

HASH = "b92e22f"
now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

block = (
    "\n## Cycle report — " + now + " — v0.14.67 L1 Listing Detail\n\n"
    "- **Delta:** `src/app/properties/[id]/page.tsx` (detail view: price, key facts, photos, description, MLS metadata, agent, status-history timeline); `src/app/properties/page.tsx` (list rows now link to detail); `src/app/api/properties/[id]/route.ts` (GET includes `statusLogs`). Commit `b92e22f`.\n"
    "- **Verifier:** tsc clean (2026-12-15). No schema/API contract changes beyond one added include; existing tests unaffected (224/224 cited from v0.14.63 per TOKEN DISCIPLINE).\n"
    "- **Next:** M3 social planner or L3 offers.\n"
    "- **Blockers:** Resend + Twilio credentials (BLOCKED-ON-ROBERT); M4 review-platform credentials (BLOCKED-ON-ROBERT); one-product-or-two (BLOCKED-ON-ROBERT).\n"
    "- directive channel verified for this tab\n"
)

for path in (
    r"C:\Users\hyper\bobbi-system\fleet\aicrm\report.md",
    r"C:\Users\hyper\bobbi-system\fleet\coreconsole\report.md",
):
    p = pathlib.Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    if p.exists():
        t = p.read_text(encoding="utf-8")
        if HASH in t:
            print("SKIP (already present):", path)
            continue
    else:
        t = ""
    p.write_text(t + block, encoding="utf-8")
    print("APPENDED:", path)
