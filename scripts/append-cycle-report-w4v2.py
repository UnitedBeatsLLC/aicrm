# -*- coding: utf-8 -*-
"""Append W4 v2 cycle report to both fleet report paths. Idempotent on e890312."""
import os, pathlib, datetime

STAMP = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
BLOCK = f"""
---

## {STAMP} — W4 v2 grant/restrict editor (v0.14.55)

**Commit:** `e890312` — feat(auth): W4 v2 grant/restrict editor + rolePermissions schema (v0.14.55)
**Tests:** 224/224 green (21 files) + tsc clean.

### What landed
- Schema: `rolePermissions Json?` on `Tenant` (per-tenant role override map).
- `src/lib/auth/permissions.ts` — `resolveRoleGrants()` + replace semantics in
  `effectivePermissions()` (overrides REPLACE builtins, so the editor can both
  grant AND revoke). Tests updated (23).
- `PUT /api/team/roles` — saves overrides (requires `team.manage`), validates
  every module/action against the capability matrix before writing.
- `PermissionMatrix.tsx` — editable checkboxes (grant/restrict per cell),
  append-only cells stay non-interactive, dirty tracking + save/discard.
- `prisma db push` used for the column (DB was created via `db push`, not
  migrations — `migrate dev` wanted a reset).

### Next
- Wire `requirePermission()` into 2–3 key routes as proof
  (`POST /api/team/invite` = `team.manage`, `GET /api/audit` = `audit.read`,
  `GET /api/secrets` = `vault.read`).
- Then a `SavedReport` model if server-side saved reports are needed.

### Blockers
- BLOCKED-ON-ROBERT: Resend + Twilio credentials for delivery.
- BLOCKED-ON-ROBERT: M4 reputation/reviews needs external platform credentials.

directive channel verified for this tab
"""

PATHS = [
    pathlib.Path(r"C:\Users\hyper\bobbi-system\fleet\coreconsole\report.md"),
    pathlib.Path(r"C:\Users\hyper\bobbi-system\fleet\aicrm\report.md"),
]

for p in PATHS:
    p.parent.mkdir(parents=True, exist_ok=True)
    if p.exists():
        t = p.read_text(encoding="utf-8")
        if "e890312" in t:
            print(f"SKIP (already has e890312): {p}")
            continue
    with open(p, "a", encoding="utf-8") as f:
        f.write(BLOCK)
    print(f"APPENDED: {p}")
