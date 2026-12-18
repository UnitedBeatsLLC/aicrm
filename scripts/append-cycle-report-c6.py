# -*- coding: utf-8 -*-
"""Append C6 cycle report to both fleet paths. Idempotent on commit hash."""
import os, pathlib, datetime

COMMIT = "6093488"
LINE = "directive channel verified for this tab"

now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

block = (
    "\n## Cycle report — " + now + " — v0.14.63 C6 Role & status in Name cell\n"
    "\n"
    "- **Commit:** `" + COMMIT + "` — feat(contacts): C6 role chip + status dot in Name cell\n"
    "- **What:** Added `role String?` to Contact schema (buyer/seller/renter/investor). Contacts list name cell now renders a color-coded role chip + status dot (green=hot/closed, amber=nurturing, blue=new) with hover title showing stage.\n"
    "- **Tests:** 224/224 green + tsc clean.\n"
    "- **Next:** Parity rows still open (M3, M5, M6, L1, L3-L6, W1-W3). Browser-verify outstanding for 7 surfaces.\n"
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
