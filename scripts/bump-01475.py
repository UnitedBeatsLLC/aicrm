# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.75 + CHANGELOG entry for W2 branded app shell."""
import io
import re

NEW = "0.14.75"
ENTRY = (
    "## " + NEW + " (2026-12-15)\n\n"
    "- **W2 Branded app shell:** `Tenant.appName` / `Tenant.logoUrl` / `Tenant.primaryColor` "
    "(all optional — null = platform default). API `GET/PATCH /api/settings/branding` "
    "(`settings.{read,update}`, admin-only; appName ≤80 chars, logoUrl must be http(s), "
    "primaryColor must be `#rrggbb`; empty string clears). "
    "`BrandChrome` shell bar (logo or initials avatar + app name + accent) renders above "
    "DashboardShell and swaps per tenant. `BrandingSettingsCard` mounted in the `team` section "
    "(tab `branding`, after `domain`) with a live preview. "
    "Mobile/desktop *install* shell (PWA manifest, splash) deferred — this covers the in-app "
    "white-labelled chrome the row's Primary UI names.\n"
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


bump("VERSION", "0.14.74", NEW)
bump("VERSION.md", "0.14.74", NEW)
bump("package.json", '"version": "0.14.74"', '"version": "' + NEW + '"')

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
