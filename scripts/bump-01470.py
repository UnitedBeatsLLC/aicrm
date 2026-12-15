# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.70 + CHANGELOG entry for A6 reminder rules."""
import datetime, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
NEW = "0.14.70"
OLD = "0.14.69"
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
    "- **A6 reminder rules** — per-stage follow-up thresholds with missed-reminder counts: "
    "`ReminderRule` Prisma model (name, stage filter, days threshold) via `prisma db push`; "
    "pure compute `src/lib/reminders/rules.ts` + 11 tests (missed = overdue nextFollowUp, "
    "stale lastContacted beyond threshold, or never contacted); API `GET/POST /api/reminders` + "
    "`PATCH/DELETE /api/reminders/[id]` (tasks.* permissions, agent-scoped); `ReminderRulesCard` "
    "mounted in DashboardShell CRM section. Segment-scoped rules deferred (v1 scope = stage + days).\n"
)
idx = t.find("\n## ")
if idx == -1:
    t = t + entry
else:
    t = t[: idx] + entry + t[idx:]
cl.write_text(t, encoding="utf-8")

print("Bumped to", NEW)
