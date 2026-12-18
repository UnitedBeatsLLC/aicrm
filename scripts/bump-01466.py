# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.66 + CHANGELOG entry for L1 Listings."""
import json, pathlib

ROOT = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole")

(ROOT / "VERSION").write_text("0.14.66\n", encoding="utf-8")
(ROOT / "VERSION.md").write_text("0.14.66\n", encoding="utf-8")

pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
pkg["version"] = "0.14.66"
(ROOT / "package.json").write_text(json.dumps(pkg, indent=2) + "\n", encoding="utf-8")

# CHANGELOG
p = ROOT / "CHANGELOG.md"
text = p.read_text(encoding="utf-8")
entry = (
    "## [0.14.66] — 2026-12-15\n"
    "\n"
    "### L1 Listings — inventory list view\n"
    "\n"
    "- `src/app/properties/page.tsx` — listing list with status filter, city search,\n"
    "  pagination, and status color coding via `listingStatusMeta`.\n"
    "\n"
)
marker = "## [0.14.65]"
if "## [0.14.66]" not in text and marker in text:
    text = text.replace(marker, entry + marker, 1)
    p.write_text(text, encoding="utf-8")
    print("bumped to 0.14.66 + changelog")
else:
    print("bumped to 0.14.66 (changelog already present or marker missing)")
