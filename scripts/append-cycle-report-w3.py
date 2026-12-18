# -*- coding: utf-8 -*-
"""Append W3 setup-templates cycle report to aicrm (canonical) + coreconsole reports.
Idempotent on commit hash a906180. String concatenation only - no f-strings
(the block contains literal braces in JSON-ish snippets)."""
import io, os, sys

HASH = "a906180"
BLOCK = """
---
## 2026-12-15 - W3 Snapshots / provisioning (setup templates) - v0.14.76

**What changed** (commit `""" + HASH + """`, 13 files / 1163 insertions):
- **Schema:** `SetupTemplate` model (`id, tenantId, name, description?, payload Json, timestamps` + `tenant` relation + `@@index([tenantId])`) + reverse `setupTemplates SetupTemplate[]` on `Tenant`. `prisma db push` OK + `prisma generate` OK (2026-12-15).
- **Pure compute:** `src/lib/provisioning/bundle.ts` - `parseBundle` / `summarizeBundle` / `emptyBundle`. Bundle payload = `{ settings: {appName,logoUrl,primaryColor}, pipelines+stages, workflows+triggers+actions, funnels+pages }`.
- **API (session-tenant scoped, `settings.{read,create,delete,manage}`):**
  - `GET/POST /api/setup-templates` - list + create-from-payload OR snapshot current setup (`{snapshot:true,name?}`)
  - `GET/DELETE /api/setup-templates/[id]`
  - `POST /api/setup-templates/[id]/apply` - branding overwrite; pipelines/workflows/funnels **skip on same-name** (idempotent re-apply)
- **UI:** `SetupTemplatesCard.tsx` mounted in DashboardShell `team` section after `branding` (tab `setup-templates`) - snapshot button, template list with bundle summaries, per-template apply.
- **Tests:** `src/lib/provisioning/bundle.test.ts` - **11/11 green** (vitest targeted run, 2026-12-15). Covers parse accept/reject, unknown-key rejection, summarize counts, emptyBundle.
- **tsc:** `npx tsc --noEmit --pretty false` **CLEAN** (2026-12-15). One fix en route: parse result union needed an explicit `ok` discriminant.

**Honest scope labels:**
- **Cross-tenant replication is DEFERRED.** PARITY.md row 198 says "Replicate a setup across clients"; this ships the **template bundle + apply action** in-tenant only. There is no platform/super-admin role in `BUILTIN_ROLE_GRANTS` (only `agent`/`admin`/`brokerage_admin`), so a cross-tenant write has no permission home. A future platform-admin role unlocks the row's "across clients" outcome. Do NOT add `targetTenantId` to apply without that role.
- **`Funnel.domain` is never copied** on apply (it is `@unique` and would collide) - same trap class as `Contact.email`.
- **The "settings" slice is branding only** (`appName`/`logoUrl`/`primaryColor`). `Tenant.domain` (unique) and `rolePermissions` (security-sensitive) are explicitly excluded.
- Snapshot+delete are **brokerage_admin-only** (`settings.create`/`settings.delete` are absent from the admin grant); read+apply work for admin too.
- Browser-verify of `SetupTemplatesCard` is still outstanding (same machine-load blocker as the rest of the UI backlog) - UNVERIFIED live, code-complete.

**Verifiers (2026-12-15):** vitest 11/11 (bundle.test.ts) + tsc clean + db push/generate OK + commit `a906180` (13 files/1163 insertions).

**What is next:** only M4 (reputation/reviews) remains - **BLOCKED-ON-ROBERT** (needs Google/Zillow review-platform credentials). No unblocked parity rows left. Next cycle = review/verification pass (browser-verify the unverified card backlog) or a BLOCKED-ON-ROBERT unblock if credentials land.

**Blockers:** M4 needs external review-platform credentials. W3 cross-tenant apply needs a platform-admin role (not in the W4 matrix). Browser verification still blocked by machine load (7+ cycles).
"""

paths = [
    r"C:\Users\hyper\bobbi-system\fleet\aicrm\report.md",
    r"C:\Users\hyper\bobbi-system\fleet\coreconsole\report.md",
]
for p in paths:
    if not os.path.exists(p):
        print("SKIP (missing)", p)
        continue
    t = io.open(p, encoding="utf-8").read()
    if HASH in t:
        print("SKIP (already has", HASH + ")", p)
        continue
    if not t.endswith("\n"):
        t += "\n"
    t += BLOCK
    if not t.endswith("\n"):
        t += "\n"
    io.open(p, "w", encoding="utf-8", newline="\n").write(t)
    print("APPENDED", p, "bytes", len(BLOCK))
print("done")
