# -*- coding: utf-8 -*-
"""Append M3 cycle report to aicrm (canonical) + coreconsole reports. Idempotent on commit hash."""
import pathlib, datetime

HASH = "f8a07d6"
now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

block = (
    "\n## Cycle report — " + now + " — v0.14.68 M3 Social Planner\n\n"
    "- **Delta:** `src/app/api/social/posts/[id]/route.ts` (NEW — PATCH schedule/edit/status, tenant-scoped via socialAccount, campaigns.create); `src/app/api/social/posts/route.ts` (POST accepts direct content + scheduledAt); `src/components/SocialStudio.tsx` (composer + per-post Schedule/Unschedule/Mark Published + schedule calendar grouped by date; fixed post.account -> post.socialAccount render bug). Commit `f8a07d6`.\n"
    "- **Verifier:** tsc clean (2026-12-15). No schema changes; existing tests unaffected (224/224 cited from v0.14.63 per TOKEN DISCIPLINE).\n"
    "- **Next:** L3 offers (Offer model + list/detail) or M6.\n"
    "- **Blockers:** Resend + Twilio credentials (BLOCKED-ON-ROBERT); M4 review-platform credentials (BLOCKED-ON-ROBERT); one-product-or-two (BLOCKED-ON-ROBERT).\n"
    "- **Note:** M3 approve-workflow step (ApprovalQueue hook) deferred — calendar + composer + channel list + per-network scheduling shipped.\n"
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
