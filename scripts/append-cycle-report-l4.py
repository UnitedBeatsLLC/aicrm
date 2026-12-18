# -*- coding: utf-8 -*-
"""Append L4 transactions cycle report to aicrm (canonical) + coreconsole (secondary)."""
import io
import os

BLOCK = (
    "\n## 2026-12-15 — L4 Transactions (v0.14.72)\n"
    "\n"
    "**Delta:** commit `7dcf545` (12 files, +898). `Transaction` + `TransactionMilestone` models "
    "(brokerage-scoped; optional agentId/propertyId/contactId/offerId links; milestones with dueDate + completedAt). "
    "API: `GET/POST /api/transactions`, `PATCH/DELETE /api/transactions/[id]`, "
    "`POST /api/transactions/[id]/milestones`, `PATCH/DELETE .../milestones/[milestoneId]`. "
    "Permission `leads.{read,create,update,delete}` (agents lack delete — verified in `BUILTIN_ROLE_GRANTS`). "
    "UI `TransactionsCard.tsx` mounted in DashboardShell `crm` section (tab `transactions`, after `reminders`).\n"
    "\n"
    "**Verifiers (2026-12-15):** `npx prisma db push` OK (1.23s) + `npx prisma generate` OK (Client v7.9.1) + "
    "`npx tsc --noEmit --pretty false` clean (no output). Commit `7dcf545` = `git log -1`.\n"
    "\n"
    "**Next:** L6 or W1 (custom domain settings panel).\n"
    "\n"
    "**Blockers:** none for this row. Real document/compliance uploads deferred (no file-storage surface) — "
    "same class as provider-credential gaps if binary storage is needed. M4 (review platforms) and real "
    "postage (M6) remain BLOCKED-ON-ROBERT.\n"
)

PATHS = [
    r"C:\Users\hyper\bobbi-system\fleet\aicrm\report.md",
    r"C:\Users\hyper\bobbi-system\fleet\coreconsole\report.md",
]

for p in PATHS:
    if not os.path.exists(p):
        print("missing " + p)
        continue
    with io.open(p, "r", encoding="utf-8") as f:
        t = f.read()
    if "L4 Transactions (v0.14.72)" in t or "7dcf545" in t:
        print("already present in " + p)
        continue
    with io.open(p, "a", encoding="utf-8", newline="") as f:
        f.write(BLOCK)
    print("appended to " + p)

print("DONE")
