# -*- coding: utf-8 -*-
"""Append auth-gap sweep 3 cycle report. Idempotent on 2839f79."""
import pathlib, datetime

STAMP = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
BLOCK = f"""
---

## {STAMP} — Auth gap sweep 3: campaigns/contacts/leads role checks (v0.14.59)

**Commit:** `2839f79` — feat(auth): role checks on campaigns/contacts/leads/hypernexus-workflows (v0.14.59)
**Tests:** 224/224 green (21 files) + tsc clean.

### What landed
- `campaigns/*` (list, detail, enroll, executions) — `requirePermission('campaigns', ...)`.
- `contacts` GET/POST — `requirePermission('contacts', read/create)` on top of `sessionTenantId()`.
- `contacts/export` — `requirePermission('contacts', 'read')`.
- `leads` — `requirePermission('leads', 'read')`.
- `hypernexus/workflows/[id]` — `requirePermission('workflows', 'manage')`.

### Next
- Remaining getSession routes (help, ai/engines, hypernexus/kernel, social) — lower
  priority (internal/AI surfaces, not CRM data).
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
        if "2839f79" in t:
            print(f"SKIP (already has 2839f79): {p}")
            continue
    with open(p, "a", encoding="utf-8") as f:
        f.write(BLOCK)
    print(f"APPENDED: {p}")
