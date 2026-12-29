# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.78 + CHANGELOG entry for S8 setup checklist."""
import io, re, sys

NEW = "0.14.78"
ENTRY = (
    "## v" + NEW + " - 2026-12-28\n\n"
    "### Added (S8 - Onboarding / setup checklist)\n"
    "- `src/lib/onboarding/checklist.ts`: pure compute `computeSetupChecklist(facts)` -> "
    "{steps, completed, total, complete}. Five derived-view steps (contacts / task / property / "
    "automation / email) — each a count/presence check against a real Prisma model; no stored "
    "onboarding state to desync. Automation is workflow OR campaign. Email is Resend key "
    "presence-only (a configured key does not prove a send).\n"
    "- `src/lib/onboarding/checklist.test.ts`: 6 unit tests.\n"
    "- API `GET /api/onboarding/checklist` (`requireBrokerageSession` + `sessionTenantId`). "
    "Scoping: Contact/Workflow/Campaign on `tenantId`; Task on `agent.brokerageId`; Property on "
    "`brokerageId`. `resolveResendApiKey()` for the email step.\n"
    "- `SetupChecklistCard.tsx`: Launchpad-style card with progress bar, 5-step list, "
    "`onNavigate` tab jumps, refresh button. Mounted as DashboardShell tab `setup-checklist` "
    "(Help section, before Tour). `PanelProps` gains optional `onNavigate`.\n"
    "- PARITY.md S8 was \"Absent entirely\" — closed by this release.\n"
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
