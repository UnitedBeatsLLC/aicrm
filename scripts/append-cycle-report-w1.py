# -*- coding: utf-8 -*-
"""Append W1 custom-domain cycle report to aicrm (canonical) + coreconsole (secondary)."""
import io
import os

BLOCK = (
    "\n## 2026-12-15 — W1 Custom domain (v0.14.74)\n"
    "\n"
    "**Delta:** commit `3dcc5fb` (8 files, +341). No schema change — `Tenant.domain` (`String? @unique`) "
    "already existed and was unused by any UI/API. "
    "API `GET/PATCH /api/settings/domain` (permission `settings.{read,update}`, admin-only — agents "
    "have no `settings` grant; `sessionTenantId()` scoping; hostname normalize + validate; "
    "null/empty clears the mapping; Prisma P2002 → 409 friendly 'already claimed'). "
    "UI `DomainSettingsCard.tsx` mounted in DashboardShell `team` section (tab `domain`, after "
    "`permissions`): status chip (set / not set), set + clear controls, and the CNAME record to "
    "publish (Type/Name/Value block).\n"
    "\n"
    "**Verifiers (2026-12-15):** `npx tsc --noEmit --pretty false` clean (no output). "
    "Commit `3dcc5fb` = `git log -1`. No `db push` needed this cycle (no schema delta) — cited, not re-run.\n"
    "\n"
    "**Next:** W2 branded app shell (logo, palette, app name per tenant) — the smallest remaining row.\n"
    "\n"
    "**Blockers:** actual DNS + edge routing / TLS certificate provisioning is ops-side "
    "(BLOCKED-ON-ROBERT class) — the panel records the mapping intent and shows the record; it does "
    "not provision DNS or claim certificates. W2/W3 are the remaining parity rows after this. "
    "M4 (review platforms) and real postage (M6) remain BLOCKED-ON-ROBERT.\n"
)

PATHS = [
    r"C:\Users\hyper\bobbi-system\fleet\aicrm\report.md",
    r"C:\Users\hyper\bobbi-system\fleet\coreconsole\report.md",
]

for p in PATHS:
    if not os.path.exists(p):
        print("missing " + p)
        continue
    with io.open(p, "r", encoding="utf-8") as f:
        t = f.read()
    if "W1 Custom domain (v0.14.74)" in t or "3dcc5fb" in t:
        print("already present in " + p)
        continue
    with io.open(p, "a", encoding="utf-8", newline="") as f:
        f.write(BLOCK)
    print("appended to " + p)

print("DONE")
