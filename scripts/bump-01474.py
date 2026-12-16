# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.74 + CHANGELOG entry for W1 custom domain."""
import io
import re

NEW = "0.14.74"
ENTRY = (
    "## " + NEW + " (2026-12-15)\n\n"
    "- **W1 Custom domain:** domain settings panel on the existing `Tenant.domain` (unique) column — "
    "no schema change. API `GET/PATCH /api/settings/domain` (`settings.{read,update}`, admin-only; "
    "hostname normalization + validation; P2002 → 409 friendly conflict). "
    "UI `DomainSettingsCard` mounted in DashboardShell `team` section (tab `domain`, after `permissions`): "
    "status chip, set/clear domain, and the CNAME record to publish. "
    "Actual DNS + edge routing / certificate provisioning is ops-side (BLOCKED-ON-ROBERT class) — "
    "this panel records the mapping intent and shows the record, it does not provision DNS.\n"
)


def bump(path, old_line, new_line):
    with io.open(path, "r", encoding="utf-8") as f:
        t = f.read()
    if NEW in t:
        print("skip " + path + " (already " + NEW + ")")
        return
    if old_line not in t:
        print("WARN " + path + ": pattern not found")
        return
    t = t.replace(old_line, new_line, 1)
    with io.open(path, "w", encoding="utf-8", newline="") as f:
        f.write(t)
    print("bumped " + path)


bump("VERSION", "0.14.73", NEW)
bump("VERSION.md", "0.14.73", NEW)
bump("package.json", '"version": "0.14.73"', '"version": "' + NEW + '"')

with io.open("CHANGELOG.md", "r", encoding="utf-8") as f:
    cl = f.read()
if NEW not in cl:
    marker = re.search(r"^## ", cl, re.M)
    if marker:
        cl = cl[: marker.start()] + ENTRY + "\n" + cl[marker.start():]
    else:
        cl = ENTRY + "\n" + cl
    with io.open("CHANGELOG.md", "w", encoding="utf-8", newline="") as f:
        f.write(cl)
    print("changelog updated")
else:
    print("changelog already has " + NEW)

print("DONE")
