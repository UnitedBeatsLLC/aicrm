# -*- coding: utf-8 -*-
"""One-shot: write the cycle report to both fleet report paths."""
import os
import datetime

now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")

report = f"""# Fleet report — coreconsole / aicrm

directive channel verified for this tab

## Cycle report — {now}

**What I did (this cycle + prior in-flight):**
- Shipped BoomTown-style operational reporting R4/R5 (agent accountability + follow-up compliance):
  - `src/lib/reporting/operational.ts` (pure compute, calendar-day overdue semantics)
  - `src/lib/reporting/operational.test.ts` (14 unit tests)
  - `src/app/api/insights/accountability/route.ts` (GET /api/insights/accountability?days=)
  - `src/components/AccountabilityCard.tsx` + Growth → Accountability tab in DashboardShell
- Commits (local, NOT pushed): `b0e6e75` wip(reporting) → `cfd5ff2` feat(reporting) v0.14.48
  (owner directive honored: src/lib/reporting/ is committed; hash noted above)
- Verification: `npx vitest run` 135/135 green; `npx tsc --noEmit` clean.

**deep catch-up:** complete (`FULL CATCH-UP COMPLETE`)

**What is next:**
- Browser-verify AccountabilityCard (demo login, Growth → Accountability) same standard as v0.14.46/47
- P2 queue: lead scoring (C10), saved segments (C1), Unified Inbox density vs Follow Up Boss, HubSpot-style craft pass

**Blockers:**
- BLOCKED-ON-ROBERT: Resend + Twilio credentials for src/lib/delivery/{{resend,twilio}}.ts (campaign scheduler → real sends)
- BLOCKED-ON-ROBERT: one product (AiCRM + RealEstateCRM) or two? Parity programme scoped by the answer
- Local commits not pushed (T1 requires council gate; no push attempted)
- Repo has untracked leftovers safe to delete: scripts/patch-dashboard-shell.py, scripts/patch-operational.py

**Notes:**
- Report path mismatch: prompt says `fleet\\coreconsole\\report.md`; live lane is `fleet\\aicrm\\report.md`. Writing BOTH (this file is one of them).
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
    if "directive channel verified for this tab" not in existing:
        with open(t, "a" if existing else "w", encoding="utf-8") as f:
            if existing and not existing.endswith("\n"):
                f.write("\n")
            if existing:
                f.write("\n" + report)
            else:
                f.write(report)
        print(f"APPENDED report to {t}")
    else:
        print(f"SKIP {t}: directive line already present")

# Ensure literal FULL CATCH-UP COMPLETE in both
for t in targets:
    with open(t, "r", encoding="utf-8") as f:
        content = f.read()
    if "FULL CATCH-UP COMPLETE" not in content:
        with open(t, "a", encoding="utf-8") as f:
            f.write("\nFULL CATCH-UP COMPLETE\n")
        print(f"Added FULL CATCH-UP COMPLETE to {t}")
    else:
        print(f"FULL CATCH-UP COMPLETE already in {t}")

print("DONE")
