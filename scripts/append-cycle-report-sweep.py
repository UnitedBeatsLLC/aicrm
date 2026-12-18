# -*- coding: utf-8 -*-
"""Append route-enforcement sweep cycle report. Idempotent on be28a40."""
import pathlib, datetime

STAMP = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
BLOCK = f"""
---

## {STAMP} — W4 full route-enforcement sweep (v0.14.57)

**Commit:** `be28a40` — feat(auth): full route-enforcement sweep — requirePermission on all 21 remaining routes (v0.14.57)
**Tests:** 224/224 green (21 files) + tsc clean.

### What landed
- All 21 remaining `requireBrokerageSession` API routes now use
  `requirePermission(module, action)` with the correct capability check.
- `team/roles` PUT switched to `requirePermission('team', 'manage')` (removed
  inline `can()` check); GET stays open to any session (reads the matrix).
- Permission mapping: approvals→approvals, insights→reports.read,
  inbox/communications→inbox, properties/listings→properties, pipelines→pipeline,
  leads→leads.update, team→team, vault/secrets→vault, workflows→workflows,
  assistant→contacts.read, hypernexus/mcp→settings.read.
- `mcp/route.ts` uses `requirePermission('settings', 'read', rpcErrorResponder)`
  to preserve the JSON-RPC error shape.

### Next
- `SavedReport` model if server-side saved reports are needed (R6 v1 uses localStorage).
- Workflow-level execution logs (`WorkflowExecutionLog`) if wanted.
- Consider auth on the ~20 `NONE` routes (contacts, campaigns, tasks, etc.) —
  those currently have no session guard at all (separate concern from W4).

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
        if "be28a40" in t:
            print(f"SKIP (already has be28a40): {p}")
            continue
    with open(p, "a", encoding="utf-8") as f:
        f.write(BLOCK)
    print(f"APPENDED: {p}")
