# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.76 + CHANGELOG entry for W3 setup templates."""
import io, re, sys

NEW = "0.14.76"
ENTRY = (
    "## v" + NEW + " - 2026-12-15\n\n"
    "### Added (W3 - Snapshots / provisioning)\n"
    "- `SetupTemplate` model: tenant-owned named JSON bundle (`name`, `description?`, `payload`) "
    "capturing branding settings + pipelines/stages + workflows/triggers/actions + funnels/pages.\n"
    "- `src/lib/provisioning/bundle.ts`: pure compute (`parseBundle`, `summarizeBundle`, "
    "`emptyBundle`) + 11 unit tests. Rejects unknown keys and malformed rows.\n"
    "- API `GET/POST /api/setup-templates` (list, create-from-payload, snapshot current setup) + "
    "`GET/DELETE /api/setup-templates/[id]` + `POST /api/setup-templates/[id]/apply` "
    "(`settings.{read,create,delete,manage}`). Session-tenant scoped.\n"
    "- `SetupTemplatesCard.tsx` mounted in the Team section (tab `setup-templates`): "
    "snapshot button, template list with bundle summaries, per-template apply.\n"
    "- Apply semantics: branding overwrite; pipelines/workflows/funnels skip on same-name to keep "
    "re-apply idempotent. `Funnel.domain` is never copied (unique constraint).\n"
    "- **Cross-tenant replication is DEFERRED** - the role matrix has no platform/super-admin, so "
    "apply runs in-tenant only. A future platform-admin role unlocks the 'across clients' outcome.\n"
)

def bump(path, pattern, repl):
    t = io.open(path, encoding="utf-8").read()
    t2 = re.sub(pattern, repl, t, count=1)
    if t2 == t:
        raise SystemExit("no change: " + path)
    io.open(path, "w", encoding="utf-8", newline="\n").write(t2)
    print("ok", path)

bump("VERSION", r"[\s\S]*", NEW + "\n")
bump("package.json", r'("version"\s*:\s*")[^"]+(")', r"\g<1>" + NEW + r"\g<2>")
bump("VERSION.md", r"[\s\S]*", "# " + NEW + "\n")
bump("CHANGELOG.md", r"(# Changelog\n\n)", r"\g<1>" + ENTRY + "\n")
print("Bumped to", NEW)
