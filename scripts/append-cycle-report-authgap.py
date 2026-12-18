# -*- coding: utf-8 -*-
"""Append auth-gap sweep cycle report. Idempotent on aed8877."""
import pathlib, datetime

STAMP = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
BLOCK = f"""
---

## {STAMP} — Auth gap sweep: cross-tenant IDOR fix (v0.14.58)

**Commit:** `aed8877` — feat(auth): cross-tenant IDOR fix + role checks on contacts/segments/tasks/vault/router (v0.14.58)
**Tests:** 224/224 green (21 files) + tsc clean.

### What landed
- `contacts/[id]`, `segments`, `segments/[id]`, `tasks`, `tasks/[id]` — switched
  from `getSession` (no brokerage narrowing) to `requirePermission(module, action)`.
  These were the cross-tenant IDOR risk: `getSession` returns an optional
  `brokerageId`, and Prisma drops an `undefined` filter.
- `vault` — upgraded from `requireSession` to `requirePermission('vault', ...)`.
- `router` — upgraded from `requireSession` to `requirePermission('settings', 'read')`.
- `segments/[id]` now guards `session.agentId` (optional on `SessionPayload`).

### Next
- Remaining `getSession` routes (campaigns*, contacts, leads — already tenant-scoped
  via `sessionTenantId` but no role check) — upgrade to `requirePermission`.
- `SavedReport` model if server-side saved reports are needed (R6 v1 uses localStorage).
- Workflow-level execution logs (`WorkflowExecutionLog`) if wanted.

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
        if "aed8877" in t:
            print(f"SKIP (already has aed8877): {p}")
            continue
    with open(p, "a", encoding="utf-8") as f:
        f.write(BLOCK)
    print(f"APPENDED: {p}")
