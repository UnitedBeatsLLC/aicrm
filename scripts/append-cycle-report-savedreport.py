# -*- coding: utf-8 -*-
"""Append SavedReport cycle report. Idempotent on b22163c."""
import pathlib, datetime

STAMP = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
BLOCK = f"""
---

## {STAMP} — R6 SavedReport model (v0.14.60)

**Commit:** `b22163c` — feat(reports): SavedReport model + server-side saved reports for R6 (v0.14.60)
**Tests:** 224/224 green (21 files) + tsc clean.

### What landed
- Schema: `SavedReport` model (`id, agentId, name, config Json, createdAt, updatedAt`)
  + `Agent.savedReports` relation. `config` holds `{{ dimension, metric, days }}`.
- `GET/POST /api/reports/saved` — list + create (scoped to session's `agentId`).
- `PATCH/DELETE /api/reports/saved/[id]` — update/delete (ownership check).
- `CustomReportBuilder.tsx` — save/load/delete saved reports via API; localStorage
  kept for last-used config only.

### Next
- Workflow-level execution logs (`WorkflowExecutionLog`) if wanted.
- Remaining parity rows: C6, A6, M3, M5, M6, L1, L3–L6, W1–W3.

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
        if "b22163c" in t:
            print(f"SKIP (already has b22163c): {p}")
            continue
    with open(p, "a", encoding="utf-8") as f:
        f.write(BLOCK)
    print(f"APPENDED: {p}")
