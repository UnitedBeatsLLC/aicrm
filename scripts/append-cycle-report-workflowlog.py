# -*- coding: utf-8 -*-
"""Append WorkflowExecutionLog cycle report to both fleet paths. Idempotent on commit hash."""
import os, pathlib, datetime

COMMIT = "a378c6c"
LINE = "directive channel verified for this tab"

now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

block = f"""
## Cycle report — {now} — v0.14.61 WorkflowExecutionLog (A4)

- **Commit:** `{COMMIT}` — feat(workflows): WorkflowExecutionLog for A4 workflow execution logs
- **What:** Added `WorkflowExecutionLog` Prisma model (workflowId, status, trigger, summary, actionCount, error, startedAt, finishedAt) + `Workflow.executions` relation. `triggerWorkflows` now writes a log row per execution with per-action status and error capture. `GET /api/workflows/[id]/executions` lists logs (`workflows.read`, tenant-scoped).
- **Tests:** 224/224 green + tsc clean.
- **Next:** Remaining getSession routes (help/ai/hypernexus/social) for role checks — lower priority. Parity rows still open (C6, A4 workflows UI, A6, M3, M5, M6, L1, L3–L6, W1–W3).
- **Blockers:** Resend + Twilio credentials (BLOCKED-ON-ROBERT); review-platform credentials for M4 (BLOCKED-ON-ROBERT); one-product-or-two question (BLOCKED-ON-ROBERT).
- {LINE}
"""

paths = [
    r"C:\Users\hyper\bobbi-system\fleet\coreconsole\report.md",
    r"C:\Users\hyper\bobbi-system\fleet\aicrm\report.md",
]

for path_str in paths:
    p = pathlib.Path(path_str)
    os.makedirs(p.parent, exist_ok=True)
    existing = p.read_text(encoding="utf-8") if p.exists() else ""
    if COMMIT in existing:
        print(f"SKIP (already has {COMMIT}): {path_str}")
        continue
    with open(p, "a", encoding="utf-8") as f:
        f.write(block)
    print(f"APPENDED: {path_str}")
