# -*- coding: utf-8 -*-
"""Append L6 documents cycle report to aicrm (canonical) + coreconsole (secondary)."""
import io
import os

BLOCK = (
    "\n## 2026-12-15 — L6 Documents/contracts (v0.14.73)\n"
    "\n"
    "**Delta:** commit `05c8ebe` (13 files, +815). `Document` model (brokerage-scoped; optional "
    "agent/contact/property/transaction links; kind contract|disclosure|addendum|other; status "
    "draft|sent|signed|declined|expired with sentAt/signedAt stamping semantics matching M6). "
    "Local file attach: `POST /api/documents/[id]/upload` (FormData, 20 MB cap, random-prefix "
    "stored under `uploads/`) + `GET /api/documents/[id]/file` (path-traversal-guarded stream). "
    "API `GET/POST /api/documents` + `PATCH/DELETE /api/documents/[id]`. "
    "Permission `leads.{read,create,update,delete}` (agents lack delete). "
    "UI `DocumentsCard.tsx` mounted in DashboardShell `crm` section (tab `documents`, after `transactions`). "
    "`.gitignore` += `uploads/` (user data, not project state).\n"
    "\n"
    "**Verifiers (2026-12-15):** `npx prisma db push` OK (901ms, first try — P1012 reverse relations "
    "added proactively) + `npx prisma generate` OK (Client v7.9.1) + `npx tsc --noEmit --pretty false` "
    "clean (no output). Commit `05c8ebe` = `git log -1`.\n"
    "\n"
    "**Next:** W1 custom-domain settings panel (smallest remaining unblocked row).\n"
    "\n"
    "**Blockers:** real e-sign delivery (DocuSign/HelloSign) is provider-credential-gated "
    "(BLOCKED-ON-ROBERT class) — status transitions are human-in-the-loop acknowledgements until a "
    "provider integration exists. Document *templates* (the row's full-outcome clause) deferred; "
    "list + e-sign status + upload is the row's Primary UI column. M4 (review platforms) and real "
    "postage (M6) remain BLOCKED-ON-ROBERT. W2/W3 depend on W1 branding fields.\n"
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
    if "L6 Documents/contracts (v0.14.73)" in t or "05c8ebe" in t:
        print("already present in " + p)
        continue
    with io.open(p, "a", encoding="utf-8", newline="") as f:
        f.write(BLOCK)
    print("appended to " + p)

print("DONE")
