# -*- coding: utf-8 -*-
"""Append route-enforcement cycle report to both fleet report paths. Idempotent on e7eeab9."""
import os, pathlib, datetime

STAMP = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
BLOCK = f"""
---

## {STAMP} — W4 route enforcement (v0.14.56)

**Commit:** `e7eeab9` — feat(auth): wire requirePermission into team/invite, audit, secrets routes (v0.14.56)
**Tests:** 224/224 green (21 files) + tsc clean.

### What landed
- `POST /api/team/invite` — `requirePermission('team', 'manage')`
- `GET /api/audit` — `requirePermission('audit', 'read')`
- `GET /api/secrets` — `requirePermission('vault', 'read')`
- `POST /api/secrets` — `requirePermission('vault', 'create')`
- All four routes now enforce the W4 capability matrix (403 on deny).

### Next
- Full route-enforcement sweep (wire `requirePermission()` into remaining routes).
- Then a `SavedReport` model if server-side saved reports are needed.
- Then workflow-level execution logs (`WorkflowExecutionLog`) if wanted.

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
        if "e7eeab9" in t:
            print(f"SKIP (already has e7eeab9): {p}")
            continue
    with open(p, "a", encoding="utf-8") as f:
        f.write(BLOCK)
    print(f"APPENDED: {p}")
