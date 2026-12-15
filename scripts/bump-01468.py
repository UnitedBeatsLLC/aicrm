# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.68 + CHANGELOG entry for M3 social planner."""
import datetime, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
NEW = "0.14.68"
OLD = "0.14.67"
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
    "- **M3 social planner** — composer (own content + channel select + optional schedule time), "
    "per-post Schedule/Unschedule/Mark Published controls, and a schedule calendar grouped by date. "
    "New `PATCH /api/social/posts/[id]` (schedule/edit/status, tenant-scoped via socialAccount). "
    "`POST /api/social/posts` accepts direct `content` + `scheduledAt`. "
    "Fixed SocialStudio rendering `post.account` where the API returns `socialAccount`.\n"
)
idx = t.find("\n## ")
if idx == -1:
    t = t + entry
else:
    t = t[: idx] + entry + t[idx:]
cl.write_text(t, encoding="utf-8")

print("Bumped to", NEW)
