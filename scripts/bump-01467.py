# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.67 + CHANGELOG entry for L1 listing detail view."""
import datetime, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
NEW = "0.14.67"
now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

# VERSION
(ROOT / "VERSION").write_text(NEW + "\n", encoding="utf-8")

# VERSION.md
vm = ROOT / "VERSION.md"
t = vm.read_text(encoding="utf-8")
t = re.sub(r"0\.14\.66", NEW, t, count=1)
vm.write_text(t, encoding="utf-8")

# package.json
pj = ROOT / "package.json"
t = pj.read_text(encoding="utf-8")
t = t.replace('"version": "0.14.66"', '"version": "' + NEW + '"', 1)
pj.write_text(t, encoding="utf-8")

# CHANGELOG.md — insert entry after the header block
cl = ROOT / "CHANGELOG.md"
t = cl.read_text(encoding="utf-8")
entry = (
    "\n## " + NEW + " — " + now + "\n\n"
    "- **L1 listing detail view** — `/properties/[id]` page: price, key facts, photos, "
    "description, MLS metadata, listing agent, status history timeline. "
    "List rows now link to the detail view. `GET /api/properties/[id]` includes `statusLogs`.\n"
)
# Insert after the first line that starts with '## ' (most recent entry) — actually prepend
idx = t.find("\n## ")
if idx == -1:
    t = t + entry
else:
    t = t[: idx] + entry + t[idx:]
cl.write_text(t, encoding="utf-8")

print("Bumped to", NEW)
print("CHANGELOG entry inserted")
