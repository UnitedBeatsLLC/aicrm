# -*- coding: utf-8 -*-
"""Append S3 inbox cycle report to both fleet report paths. Idempotent on 0a6d4f6."""
import os, datetime

COMMIT = "0a6d4f6"
NOW = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

BLOCK = f"""
---

## Cycle {NOW} — S3 Unified Inbox v1 (threads + channel tabs)

**Commit:** `{COMMIT}` `feat(inbox): S3 unified inbox v1 — threads + channel tabs (v0.14.51)` — 9 files, 604 insertions.

**What shipped:**
- `src/lib/inbox/threads.ts` + `threads.test.ts` (10 tests) — `buildInboxThreads` groups Communications by contact, sorts by last activity, computes unread-less thread shape (no read-state column exists — documented, not invented).
- `GET /api/communications` — tenant-scoped, returns Communications ordered by `createdAt desc` with contact include for thread building.
- `src/app/inbox/page.tsx` — `/inbox` page with channel tabs (All / SMS / Email / Call) + per-contact thread list. SWR-backed.
- `src/lib/encryption.test.ts` — added `ENCRYPTION_TEST_TIMEOUT` (30s) to all `it()` blocks (load flake: 5s vitest default vs 6s under load). 173/173 green.
- Version bump to **v0.14.51** (`CHANGELOG.md` / `VERSION.md` / `VERSION` / `package.json`).

**Verification:** `npx vitest run --reporter=default` → **173/173 green** (18 files); `npx tsc --noEmit --pretty false` → clean.

**directive channel verified for this tab**

**What is next:** HubSpot-style craft pass (empty states, tooltips, onboarding) or browser-verify the three outstanding surfaces (SavedViewTabs, LeadScoreBadge, AccountabilityCard) if machine load allows. S3 is done for v1; a future iteration could add message sending/reply from the inbox (currently read-only threads).

**Blockers:** Browser verification still blocked by machine load (os error 10060). Resend + Twilio credentials still needed for real campaign sends. Product-scope question (one product or two) still open.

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
