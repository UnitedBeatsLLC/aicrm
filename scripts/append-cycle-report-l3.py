# -*- coding: utf-8 -*-
"""Append L3 offers cycle report to aicrm (canonical) + coreconsole reports. Idempotent on commit hash."""
import pathlib, datetime

HASH = "aaf09af"
now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

block = (
    "\n## Cycle report — " + now + " — v0.14.69 L3 Offers\n\n"
    "- **Delta:** `prisma/schema.prisma` (new `Offer` model: amount, terms, status pending/countered/accepted/rejected/withdrawn, counter fields; reverse relations on Property/Contact/Brokerage); `src/app/api/offers/route.ts` (GET/POST); `src/app/api/offers/[id]/route.ts` (PATCH/DELETE); `src/app/offers/page.tsx` (list + status filter + create form + inline detail with counter/status tracking). Commit `aaf09af`.\n"
    "- **Verifier:** `npx prisma db push` OK (839ms) + `npx prisma generate` OK + tsc clean (2026-12-15). No tests added (API+UI surface, no pure compute; existing suites unaffected).\n"
    "- **Next:** M6 or A6 or W1.\n"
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
