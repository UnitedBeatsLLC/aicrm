# -*- coding: utf-8 -*-
"""Append W4 permissions cycle report to both fleet report paths. Idempotent on dace23f."""
import os, datetime

COMMIT = "dace23f"
NOW = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

BLOCK = f"""
---

## Cycle {NOW} — W4 Permissions / Roles v1 (v0.14.54)

**Commit:** `{COMMIT}` `feat(auth): W4 role capability matrix + requirePermission guard (v0.14.54)` — 10 files, 643 insertions.

**What shipped:**
- `src/lib/auth/permissions.ts` + `permissions.test.ts` (19 tests) — capability matrix (15 modules × 5 actions), built-in role defaults for agent/admin/brokerage_admin, `can()` fail-closed. Audit is append-only: no role grants create/update/delete on it.
- `requirePermission(module, action)` in `session-guard.ts` — route guard checking `SessionPayload.role` against the matrix. Returns 403 (not 401) on refusal.
- `GET /api/team/roles` — full matrix + effective grants per role.
- `PermissionMatrix.tsx` — read-only capability grid, wired as **Permissions** tab in Team & Security. The grant/restrict editor needs a `rolePermissions Json?` field on `Tenant` the schema does not carry — documented, not faked.

**Verification:** `npx vitest run --reporter=default` → **220/220 green** (21 files); `npx tsc --noEmit --pretty false` → clean.

**directive channel verified for this tab**

**What is next:** W4 v2 (the grant/restrict editor — needs a `rolePermissions` schema field on `Tenant` + migration) or M4 reputation/reviews (blocked on external review-platform credentials). Browser-verify the six outstanding surfaces if machine load allows.

**Blockers:** Browser verification still blocked by machine load. Resend + Twilio credentials still needed for real campaign sends. Product-scope question (one product or two) still open.

**FULL CATCH-UP COMPLETE**
"""

PATHS = [
    r"C:\Users\hyper\bobbi-system\fleet\coreconsole\report.md",
    r"C:\Users\hyper\bobbi-system\fleet\aicrm\report.md",
]

for path in PATHS:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if not os.path.exists(path):
        open(path, "w", encoding="utf-8").write("# Fleet report\n")
    existing = open(path, encoding="utf-8").read()
    if COMMIT in existing:
        print(f"SKIP (already has {COMMIT}): {path}")
        continue
    with open(path, "a", encoding="utf-8") as f:
        f.write(BLOCK)
    print(f"APPENDED: {path}")
