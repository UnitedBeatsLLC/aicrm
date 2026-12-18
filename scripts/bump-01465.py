# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.65 + CHANGELOG entry for M5 Trigger Links."""
import json, pathlib

ROOT = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole")

(ROOT / "VERSION").write_text("0.14.65\n", encoding="utf-8")
(ROOT / "VERSION.md").write_text("0.14.65\n", encoding="utf-8")

pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
pkg["version"] = "0.14.65"
(ROOT / "package.json").write_text(json.dumps(pkg, indent=2) + "\n", encoding="utf-8")

# CHANGELOG
p = ROOT / "CHANGELOG.md"
text = p.read_text(encoding="utf-8")
entry = (
    "## [0.14.65] — 2026-12-15\n"
    "\n"
    "### M5 Trigger links — trackable links with click counts\n"
    "\n"
    "- Schema: `TriggerLink` model (id, tenantId, label, url, clickCount, createdAt) + `Tenant.triggerLinks` relation.\n"
    "- `GET/POST /api/links` — list + create (campaigns.{read,create}).\n"
    "- `GET /api/links/[id]/redirect` — public click-tracking redirect (increments clickCount, 302s to target).\n"
    "- `src/components/TriggerLinksCard.tsx` — link list with click counts, create form, copy tracking URL.\n"
    "\n"
)
marker = "## [0.14.64]"
if "## [0.14.65]" not in text and marker in text:
    text = text.replace(marker, entry + marker, 1)
    p.write_text(text, encoding="utf-8")
    print("bumped to 0.14.65 + changelog")
else:
    print("bumped to 0.14.65 (changelog already present or marker missing)")
