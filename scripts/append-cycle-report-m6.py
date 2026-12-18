# -*- coding: utf-8 -*-
"""Append M6 cycle report to aicrm (canonical) + coreconsole reports. Idempotent on commit hash."""
import pathlib, datetime

HASH = "66222ba"
now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

block = (
    "\n## Cycle report — " + now + " — v0.14.71 M6 Direct Mail\n\n"
    "- **Delta:** `prisma/schema.prisma` (new `MailTemplate` + `MailSend` models, agent-owned); "
    "API `GET/POST /api/mail/templates` + `PATCH/DELETE /api/mail/templates/[id]` + "
    "`GET/POST /api/mail/sends` + `PATCH /api/mail/sends/[id]` (campaigns.* permissions, "
    "agent-scoped with explicit agentId guard); `DirectMailCard.tsx` (templates + queue a send "
    "+ send queue with status transitions) mounted in DashboardShell Growth after Campaigns. "
    "Commit `66222ba`.\n"
    "- **Verifier:** `prisma db push` OK (798ms) + `prisma generate` OK + tsc clean (2026-12-15). "
    "API+UI surface, no pure compute; existing tests unaffected.\n"
    "- **Next:** L4 transactions (contract-to-close checklist) or W2 branded shell.\n"
    "- **Blockers:** Resend + Twilio credentials (BLOCKED-ON-ROBERT); M4 review-platform "
    "credentials (BLOCKED-ON-ROBERT); one-product-or-two (BLOCKED-ON-ROBERT); **M6 actual "
    "postage/printing needs a print/mail provider (Lob/PostGrid) — queue records intent only.**\n"
    "- **Note:** Recipient mailing address is typed per send — `Contact` has no address column, "
    "so segment-bulk queueing is deferred until address fields exist.\n"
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
