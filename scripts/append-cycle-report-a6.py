# -*- coding: utf-8 -*-
"""Append A6 cycle report to aicrm (canonical) + coreconsole reports. Idempotent on commit hash."""
import pathlib, datetime

HASH = "5aa6d3f"
now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

block = (
    "\n## Cycle report — " + now + " — v0.14.70 A6 Reminder Rules\n\n"
    "- **Delta:** `prisma/schema.prisma` (new `ReminderRule` model: name, stage filter, days threshold, agent-owned); `src/lib/reminders/rules.ts` (pure compute: missed = overdue nextFollowUp OR stale lastContacted OR never contacted) + `rules.test.ts`; `src/app/api/reminders/route.ts` + `[id]/route.ts` (GET with missed counts / POST / PATCH / DELETE, tasks.* permissions, agent-scoped with explicit agentId guard); `ReminderRulesCard.tsx` mounted in DashboardShell CRM section (after Tasks). Commit `5aa6d3f`.\n"
    "- **Verifier:** 11/11 targeted tests green (vitest, 2026-12-15); `prisma db push` OK + `prisma generate` OK; tsc clean (2026-12-15).\n"
    "- **Next:** M6 direct mail (template + send queue) or L4 transactions or W2 branded shell.\n"
    "- **Blockers:** Resend + Twilio credentials (BLOCKED-ON-ROBERT); M4 review-platform credentials (BLOCKED-ON-ROBERT); one-product-or-two (BLOCKED-ON-ROBERT).\n"
    "- **Note:** A6 segment-scoped rules deferred — v1 rule scope is stage + days threshold. Missed counts evaluate the session agent's own contacts (same mine semantics as C1).\n"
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
