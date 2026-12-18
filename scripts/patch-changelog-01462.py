# -*- coding: utf-8 -*-
"""Insert 0.14.62 CHANGELOG entry above 0.14.61."""
import pathlib

p = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole\CHANGELOG.md")
text = p.read_text(encoding="utf-8")

entry = """## [0.14.62] — 2026-12-15

### Auth gap sweep PART 3 — role checks on workflows/funnels/social/hypernexus/AI

- `workflows`, `funnels` — `requirePermission` (workflows.{read,create}) before
  `tenantForRequest` (adds role check on top of existing tenant scoping).
- `social/posts`, `social/oauth` — `requirePermission` (campaigns.{read,create,manage})
  before `tenantForRequest`.
- `social`, `social/connect` — replaced `getSession` with `requirePermission`
  (campaigns.{read,delete}); added explicit `agentId` guard (prevents Prisma
  `undefined` filter leak).
- `hypernexus/kernel`, `kernel/chat`, `kernel/memory`, `swarm`, `tools` —
  `requirePermission` (settings.read) replacing `getSession`.
- `ai/engines` — `requirePermission` (settings.read) replacing `getSession`.
- `help` and `auth/me` intentionally left as `getSession` (any authenticated user).
- All remaining non-public API routes now have `requirePermission` or a documented
  intentional open-read. Intentionally public: `auth/*`, `health`, `webhooks/*`,
  `social/callback/*`.

"""

marker = "## [0.14.61]"
if "## [0.14.62]" in text:
    print("0.14.62 already in CHANGELOG")
elif marker in text:
    text = text.replace(marker, entry + marker, 1)
    p.write_text(text, encoding="utf-8")
    print("inserted 0.14.62 entry")
else:
    print("ERROR: marker not found")
