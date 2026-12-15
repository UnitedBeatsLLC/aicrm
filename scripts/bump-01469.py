# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.69 + CHANGELOG entry for L3 offers."""
import datetime, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
NEW = "0.14.69"
OLD = "0.14.68"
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
    "- **L3 offers** — negotiation records against properties: `Offer` Prisma model "
    "(amount, terms, status pending/countered/accepted/rejected/withdrawn, counter fields) "
    "via `prisma db push`. API `GET/POST /api/offers` + `PATCH/DELETE /api/offers/[id]` "
    "(properties.{read,create,update,delete}, brokerage-scoped). `/offers` page: list with "
    "status filter, create form, inline detail with counter + status tracking.\n"
)
idx = t.find("\n## ")
if idx == -1:
    t = t + entry
else:
    t = t[: idx] + entry + t[idx:]
cl.write_text(t, encoding="utf-8")

print("Bumped to", NEW)
