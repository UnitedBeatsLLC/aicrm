# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.72 + CHANGELOG entry for L4 transactions."""
import io
import re

NEW = "0.14.72"
ENTRY = (
    "## " + NEW + " (2026-12-15)\n\n"
    "- **L4 Transactions (contract-to-close):** `Transaction` + `TransactionMilestone` models "
    "(brokerage-scoped, optional agent/property/contact/offer links; milestone checklist with dueDate + completedAt). "
    "API `GET/POST /api/transactions` + `PATCH/DELETE /api/transactions/[id]` + "
    "`POST /api/transactions/[id]/milestones` + `PATCH/DELETE .../milestones/[milestoneId]`. "
    "Permission `leads.{read,create,update,delete}` (agents lack delete). "
    "UI `TransactionsCard` mounted in DashboardShell `crm` section (tab `transactions`). "
    "Documents/compliance uploads deferred (no file-storage surface yet).\n"
)


def bump(path, old_line, new_line):
    with io.open(path, "r", encoding="utf-8") as f:
        t = f.read()
    if NEW in t:
        print("skip " + path + " (already " + NEW + ")")
        return
    if old_line not in t:
        print("WARN " + path + ": pattern not found")
        return
    t = t.replace(old_line, new_line, 1)
    with io.open(path, "w", encoding="utf-8", newline="") as f:
        f.write(t)
    print("bumped " + path)


bump("VERSION", "0.14.71", NEW)
bump("VERSION.md", "0.14.71", NEW)
bump("package.json", '"version": "0.14.71"', '"version": "' + NEW + '"')

with io.open("CHANGELOG.md", "r", encoding="utf-8") as f:
    cl = f.read()
if NEW not in cl:
    marker = re.search(r"^## ", cl, re.M)
    if marker:
        cl = cl[: marker.start()] + ENTRY + "\n" + cl[marker.start():]
    else:
        cl = ENTRY + "\n" + cl
    with io.open("CHANGELOG.md", "w", encoding="utf-8", newline="") as f:
        f.write(cl)
    print("changelog updated")
else:
    print("changelog already has " + NEW)

print("DONE")
