# -*- coding: utf-8 -*-
"""Insert 0.14.61 CHANGELOG entry above 0.14.60."""
import pathlib

p = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole\CHANGELOG.md")
text = p.read_text(encoding="utf-8")

entry = """## [0.14.61] — 2026-12-14

### A4 WorkflowExecutionLog — workflow-level execution logs

- Schema: `WorkflowExecutionLog` model (`id, workflowId, status, trigger, summary,
  actionCount, error, startedAt, finishedAt`) + `Workflow.executions` relation.
- `triggerWorkflows` now writes a log row per workflow execution with per-action
  status, error capture, and timing.
- `GET /api/workflows/[id]/executions` — list execution logs for a workflow
  (`workflows.read`, tenant-scoped).

"""

marker = "## [0.14.60]"
if "## [0.14.61]" in text:
    print("0.14.61 already in CHANGELOG")
elif marker in text:
    text = text.replace(marker, entry + marker, 1)
    p.write_text(text, encoding="utf-8")
    print("inserted 0.14.61 entry")
else:
    print("ERROR: marker not found")
