# -*- coding: utf-8 -*-
"""Append the C1 cycle report to both fleet report paths."""
import datetime
import os

now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")

block = f"""

---

## Cycle report — {now}

directive channel verified for this tab

**What I did:**
1. Implemented **C1 Saved-view tabs** (contacts list), commit `b31d06f` (v0.14.50):
   - `src/lib/segments/criteria.ts` + 13 unit tests — criteria normalize/validate,
     built-in view table (All / Company / My / Priority / Unassigned), criteria→query
     map. `mine` without a session `agentId` returns null rather than silently
     widening to "all".
   - `GET|POST /api/segments`, `PATCH|DELETE /api/segments/[id]` — owner-scoped to
     the session `agentId` (never client-supplied).
   - `GET /api/contacts` gains `owner=mine|unassigned`, `priority=true`, `search=`.
     Priority is schema-backed (Lead.status `hot` OR Lead.timeline `immediate`).
     Search covers name/email/phone — `city` is NOT a Contact column and is not
     queried (honesty rule: no invented where-clause fields).
   - `SavedViewTabs` wired into the contacts page; switching refetches
     server-side; "+ Add View" saves the current slice as a Segment.
2. Fixed a C10 bug found on the way: `isLead` is not a schema column, yet the
   list UI keyed the Lead badge and the C10 score chip on it — **neither ever
   rendered**. `GET /api/contacts` now derives `isLead` from the included
   `leads` relation.
3. Verification: `npx vitest run` **163/163 green** (13 new C1 tests);
   `npx tsc --noEmit` clean.

**What is next:**
- Browser-verify (still blocked by machine load this cycle):
  - C1 SavedViewTabs (demo login, Contacts: switch tabs, Add View, delete view)
  - C10 LeadScoreBadge (Contacts list chip + detail Lead panel)
  - R4/R5 AccountabilityCard (Growth → Accountability)
- P2 queue after C1/C10: Unified Inbox density vs Follow Up Boss (measure first),
  HubSpot-style craft pass (empty states, tooltips, onboarding).

**Blockers:**
- BLOCKED-ON-ROBERT: Resend + Twilio credentials for
  `src/lib/delivery/{{resend,twilio}}.ts` (campaign scheduler → real sends).
- BLOCKED-ON-ROBERT: one product (AiCRM + RealEstateCRM) or two? Parity
  programme is scoped by the answer.
- Local commits NOT pushed: `b0e6e75`, `cfd5ff2` (v0.14.48), `01140dd` (v0.14.49),
  `b31d06f` (v0.14.50). T1 push needs the council gate; none attempted.
- Machine load blocked: browser/agent-browser (connection refused/timeouts),
  health endpoint curl, several `tsc`/`git add`/`python` calls at default
  timeouts. Worked around with longer explicit timeouts, background tsc +
  polling, and a stale `index.lock` cleanup after a killed `git add`.
- `fleet\\coreconsole\\report.md` + `fleet\\aicrm\\report.md` both updated (path
  mismatch still in play; treat `aicrm` as canonical).

**Version:** 0.14.50 (VERSION.md / VERSION / package.json / CHANGELOG.md).
"""

targets = [
    r"C:\Users\hyper\bobbi-system\fleet\coreconsole\report.md",
    r"C:\Users\hyper\bobbi-system\fleet\aicrm\report.md",
]

for t in targets:
    os.makedirs(os.path.dirname(t), exist_ok=True)
    if os.path.exists(t):
        with open(t, "r", encoding="utf-8") as f:
            existing = f.read()
    else:
        existing = ""
    if "b31d06f" in existing:
        print("SKIP", t, "- this cycle already recorded")
        continue
    with open(t, "a", encoding="utf-8") as f:
        if existing and not existing.endswith("\n"):
            f.write("\n")
        f.write(block)
    print("APPENDED cycle report to", t)

for t in targets:
    with open(t, "r", encoding="utf-8") as f:
        content = f.read()
    if "FULL CATCH-UP COMPLETE" not in content:
        with open(t, "a", encoding="utf-8") as f:
            f.write("\nFULL CATCH-UP COMPLETE\n")
        print("Added FULL CATCH-UP COMPLETE to", t)
    else:
        print("FULL CATCH-UP COMPLETE present in", t)

print("DONE")
