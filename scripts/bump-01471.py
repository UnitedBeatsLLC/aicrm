# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.71 + CHANGELOG entry for M6 direct mail."""
import datetime, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
NEW = "0.14.71"
OLD = "0.14.70"
now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

(ROOT / "VERSION").write_text(NEW + "\n", encoding="utf-8")

vm = ROOT / "VERSION.md"
t = vm.read_text(encoding="utf-8")
t = re.sub(re.escape(OLD), NEW, t, count=1)
vm.write_text(t, encoding="utf-8")

pj = ROOT / "package.json"
t = pj.read_text(encoding="utf-8")
t = t.replace('"version": "' + OLD + '"', '"version": "' + NEW + '"', 1)
pj.write_text(t, encoding="utf-8")

cl = ROOT / "CHANGELOG.md"
t = cl.read_text(encoding="utf-8")
entry = (
    "\n## " + NEW + " — " + now + "\n\n"
    "- **M6 direct mail** — letter/postcard templates + send queue: `MailTemplate` and "
    "`MailSend` Prisma models via `prisma db push`; API `GET/POST /api/mail/templates` + "
    "`PATCH/DELETE /api/mail/templates/[id]` + `GET/POST /api/mail/sends` + "
    "`PATCH /api/mail/sends/[id]` (campaigns.* permissions, agent-scoped); `DirectMailCard` "
    "mounted in DashboardShell Growth section after Campaigns. Queue records intent and "
    "status (queued/sent/failed/canceled); actual postage is gated on an external "
    "print/mail provider (BLOCKED-ON-ROBERT).\n"
)
idx = t.find("\n## ")
if idx == -1:
    t = t + entry
else:
    t = t[: idx] + entry + t[idx:]
cl.write_text(t, encoding="utf-8")

print("Bumped to", NEW)
