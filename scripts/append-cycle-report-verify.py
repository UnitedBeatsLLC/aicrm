# -*- coding: utf-8 -*-
"""Append live-verification cycle report to both fleet reports.
Idempotent on commit hash 60cff3a. String concatenation only (braces in text)."""
import io, os

HASH = "60cff3a"
BLOCK = """
---
## 2026-12-16 - Live verification pass (browser) + Team error-state fix

**CORRECTION to the previous cycle report.** That report said port 3000 "is not serving coreconsole" and blamed an environmental blocker. **That was WRONG.** `next.config.ts` sets **`basePath: '/aicrm'`** (mounted under /aicrm/ on the production domain behind nginx), so `/` and `/api/contacts` 404ing was *correct* Next.js behavior. The server (PID 59440, `start-server.js` for this repo) is healthy. The right probe is `http://localhost:3000/aicrm/...`. Future cycles: always account for the basePath.

**What changed** (commit `""" + HASH + """`, 1 file / +13 -2):
- `src/components/TeamManager.tsx` - the SWR fetcher treated a 403 as success (it parsed the error body as data), so an admin opening Team got a silent empty table. Fetcher now throws on non-OK with the API's error message, and the card renders it. No permission-matrix change: `team` is intentionally brokerage_admin-only (admin has no `team` grant at all; `team` GET is `requirePermission('team','read')`, POST `manage`).

**Live browser verification (2026-12-16, playwright against localhost:3000/aicrm, seed user demo@aicrm.com / admin role):**
- Login page renders and auth works (session cookie set; `/aicrm` no longer bounces to `/aicrm/login`).
- **BrandChrome (W2) RENDERS** - initials avatar "A" + "AiCRM" + "Agentic Real Estate CRM" tagline in the shell bar.
- **DashboardShell sections/tabs verified**: CRM Core (Contacts, Contact List, Pipeline, Properties, Segments, Tasks, Reminder Rules, Transactions, Documents) and Team & Security (Team, Permissions, **Custom Domain [W1]**, **Branding [W2]**, **Setup Templates [W3]**, Vault, Audit Log, Approval Queue). W3 sits after Branding as designed.
- **SetupTemplatesCard (W3) RENDERS** - snapshot form (Template name + Description), "Capture snapshot" button, empty state "No templates yet."
- **Permission split verified live** - clicking Capture snapshot as `admin` shows `"Forbidden: role 'admin' cannot create settings"` (admin lacks `settings.create`; snapshot is brokerage_admin-only). Exactly the designed behavior.
- `GET /aicrm/api/settings/branding` and `GET /aicrm/api/contacts` both return **401** unauthenticated (routes live, guards working). `GET /aicrm/api/setup-templates` returns **401** after one cold compile (first hit timed out at 8s; 45s probe succeeded).
- **Bug found live:** `/aicrm/api/team` returns **403** for admin (correct - no `team` grant) but TeamManager swallowed it into an empty table / stuck "Loading team...". Fixed in `""" + HASH + """`.

**Verifiers (2026-12-16):** playwright session (login + tab walk + snapshot form + 403 message observed live) + `npx tsc --noEmit --pretty false` clean + commit `""" + HASH + """`. Console log at `.playwright-mcp/console-2026-12-16T12-*.log`.

**What is next:** only M4 (reputation/reviews) remains - **BLOCKED-ON-ROBERT** (Google/Zillow review-platform credentials). The unblocked parity programme is COMPLETE; remaining useful work is the still-unverified older card backlog (now unblocked by the basePath correction - just probe /aicrm/) or a BLOCKED-ON-ROBERT unblock.

**Blockers:** M4 needs external review-platform credentials (BLOCKED-ON-ROBERT). W3 cross-tenant apply needs a platform-admin role (not in the W4 matrix). Remaining older cards still unverified live (I verified the W1/W2/W3 cluster this cycle).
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
