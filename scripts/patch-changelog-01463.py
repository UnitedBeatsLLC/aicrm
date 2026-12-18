# -*- coding: utf-8 -*-
"""Insert 0.14.63 CHANGELOG entry above 0.14.62."""
import pathlib

p = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole\CHANGELOG.md")
text = p.read_text(encoding="utf-8")

entry = (
    "## [0.14.63] — 2026-12-15\n"
    "\n"
    "### C6 Role & status in the Name cell\n"
    "\n"
    "- Schema: added `role String?` to `Contact` (buyer | seller | renter | investor).\n"
    "- `ContactRow` interface gained `role` and `stage` fields.\n"
    "- Contacts list name cell now renders a color-coded role chip and a status dot\n"
    "  (green=hot/closed, amber=nurturing, blue=new, slate=other) with hover title.\n"
    "\n"
)

marker = "## [0.14.62]"
if "## [0.14.63]" in text:
    print("0.14.63 already in CHANGELOG")
elif marker in text:
    text = text.replace(marker, entry + marker, 1)
    p.write_text(text, encoding="utf-8")
    print("inserted 0.14.63 entry")
else:
    print("ERROR: marker not found")
