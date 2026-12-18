# -*- coding: utf-8 -*-
"""Append W3b verification-pass cycle report to both fleet reports.
Idempotent on commit hash b8fac38. String concatenation only (braces in text)."""
import io, os

HASH = "b8fac38"
BLOCK = """
---
## 2026-12-15 - Verification pass (all unblocked parity rows DONE) + L3 link follow-up

**Status:** the unblocked parity programme is COMPLETE. Only **M4 (reputation/reviews)** remains and it is **BLOCKED-ON-ROBERT** (needs Google/Zillow review-platform credentials). This cycle is the review/verification pass the done-branch calls for - no invented work.

**What changed** (commit `""" + HASH + """`, 2 files / +39 -7):
- `src/app/properties/[id]/page.tsx` - the listing detail page now links to `/offers` ("View offers" beside the status chip). Closes the documented L3 gap (offers were unreachable from a property). No version bump - small UI wiring follow-up to L3, per the established rule.
- `scripts/checkpoint-w3b.py` - pre-tsc progress checkpoint helper.

**Verification pass results (2026-12-15):**
1. **W3 API routes - PASS (static security review).** `GET/POST /api/setup-templates`, `GET/DELETE [id]`, `POST [id]/apply`:
   - every query is tenant-scoped (`where: { id, tenantId }`) - grep for `where: {...undefined}` / empty-where across `setup-templates` + `settings` returned **no matches** (the Prisma undefined-filter data-leak class is absent).
   - `requirePermission` returns `BrokerageSession` where `brokerageId` is a **required** `string` (resolved in `session-guard.ts:112`), so the snapshot path cannot pass an undefined filter. Apply additionally guards `if (!session.brokerageId) return 401` defensively.
   - permission mapping correct: read = `settings.read`, snapshot/create+delete = `settings.create`/`settings.delete` (brokerage_admin-only), apply = `settings.manage`.
   - apply never copies `Funnel.domain` (unique) or `rolePermissions`; pipelines created with `isDefault: false`, workflows `isActive: false`, pages `published: false`; same-name skip makes re-apply idempotent.
2. **SetupTemplatesCard - PASS (static).** SWR against `/api/setup-templates`, apply/delete POSTs hit the right endpoints. Fetcher convention matches the rest of the app's cards.
3. **Live / browser verification - BLOCKED (environmental, NEW diagnosis).** Port 3000 **is** open but returns **404 for every path including `/`** - `/api/setup-templates`, `/api/settings/branding`, `/api/settings/domain`, and long-shipped `/api/contacts` all 404. The listener on :3000 is **not serving coreconsole** (a stub, a proxy, or a different app). This is a concrete cause for the 7+ cycle "browser-verify blocked" line - it is not only machine load. **Next step for anyone with a free cycle: identify what holds :3000 and start this repo's `next dev`, then browser-verify the card backlog.**
4. **tsc:** `npx tsc --noEmit --pretty false` clean after the `[id]` page edit (2026-12-15, no output).

**Verifiers:** tsc clean (2026-12-15) + commit `""" + HASH + """` + grep sweep (no undefined-where) + static route review. Live UI = UNVERIFIED (see item 3).

**What is next:** unblock M4 (Robert: Google/Zillow credentials) OR fix the :3000 serving situation and browser-verify the unverified card backlog (SetupTemplatesCard, BrandingSettingsCard, DomainSettingsCard, BrandChrome, and ~15 older cards).

**Blockers:** M4 needs external review-platform credentials (BLOCKED-ON-ROBERT). Cross-tenant apply needs a platform-admin role (not in the W4 matrix). Live UI verification blocked by the :3000 environmental issue above.
"""

for p in [
    r"C:\Users\hyper\bobbi-system\fleet\aicrm\report.md",
    r"C:\Users\hyper\bobbi-system\fleet\coreconsole\report.md",
]:
    if not os.path.exists(p):
        print("SKIP (missing)", p)
        continue
    t = io.open(p, encoding="utf-8").read()
    if HASH in t:
        print("SKIP (already has " + HASH + ")", p)
        continue
    if not t.endswith("\n"):
        t += "\n"
    t += BLOCK
    if not t.endswith("\n"):
        t += "\n"
    io.open(p, "w", encoding="utf-8", newline="\n").write(t)
    print("APPENDED", p, "bytes", len(BLOCK))
print("done")
