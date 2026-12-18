# -*- coding: utf-8 -*-
"""Append auth-gap PART 3 cycle report to both fleet paths. Idempotent on commit hash."""
import os, pathlib, datetime

COMMIT = "4ce7a38"
LINE = "directive channel verified for this tab"

now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

block = (
    "\n## Cycle report — " + now + " — v0.14.62 Auth gap sweep PART 3\n"
    "\n"
    "- **Commit:** `" + COMMIT + "` — feat(auth): role checks on workflows/funnels/social/hypernexus/AI routes\n"
    "- **What:** Added `requirePermission` to all remaining non-public API routes: `workflows`/`funnels` (workflows.{read,create}), `social/posts`/`social/oauth` (campaigns.{read,create,manage}), `social`/`social/connect` (campaigns.{read,delete}) — also fixed a Prisma `undefined` filter leak on `agentId`. `hypernexus/kernel/*`/`swarm`/`tools`/`ai/engines` (settings.read). `help`/`auth/me` intentionally left open to any authenticated session. Intentionally public: `auth/*`, `health`, `webhooks/*`, `social/callback/*`.\n"
    "- **Tests:** 224/224 green + tsc clean.\n"
    "- **Next:** Parity rows still open (C6, A4 workflows UI, M3, M5, M6, L1, L3-L6, W1-W3). Browser-verify outstanding for 7 surfaces.\n"
    "- **Blockers:** Resend + Twilio credentials (BLOCKED-ON-ROBERT); review-platform credentials for M4 (BLOCKED-ON-ROBERT); one-product-or-two question (BLOCKED-ON-ROBERT).\n"
    "- " + LINE + "\n"
)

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
