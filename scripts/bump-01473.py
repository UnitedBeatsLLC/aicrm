# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.73 + CHANGELOG entry for L6 documents."""
import io
import re

NEW = "0.14.73"
ENTRY = (
    "## " + NEW + " (2026-12-15)\n\n"
    "- **L6 Documents/contracts:** `Document` model (brokerage-scoped, optional agent/contact/property/"
    "transaction links; `kind` contract|disclosure|addendum|other; `status` draft|sent|signed|declined|expired "
    "with sentAt/signedAt stamping; local file attach via `fileKey` under `uploads/`). "
    "API `GET/POST /api/documents` + `PATCH/DELETE /api/documents/[id]` + "
    "`POST /api/documents/[id]/upload` + `GET /api/documents/[id]/file` (path-traversal-guarded stream). "
    "Permission `leads.{read,create,update,delete}` (agents lack delete). "
    "UI `DocumentsCard` mounted in DashboardShell `crm` section (tab `documents`). "
    "Real e-sign delivery (DocuSign etc.) is provider-credential-gated — status transitions are "
    "human-in-the-loop acknowledgements until a provider integration exists.\n"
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


bump("VERSION", "0.14.72", NEW)
bump("VERSION.md", "0.14.72", NEW)
bump("package.json", '"version": "0.14.72"', '"version": "' + NEW + '"')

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
