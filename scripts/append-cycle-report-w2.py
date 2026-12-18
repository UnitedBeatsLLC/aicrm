# -*- coding: utf-8 -*-
"""Append W2 branded-shell cycle report to aicrm (canonical) + coreconsole (secondary)."""
import io
import os

BLOCK = (
    "\n## 2026-12-15 — W2 Branded app shell (v0.14.75)\n"
    "\n"
    "**Delta:** commit `11e0724` (10 files, +510). `Tenant.appName` / `Tenant.logoUrl` / "
    "`Tenant.primaryColor` (all optional, null = platform default). "
    "API `GET/PATCH /api/settings/branding` (permission `settings.{read,update}`, admin-only; "
    "appName ≤80 chars, logoUrl must be http(s) URL, primaryColor must be `#rrggbb`; empty string "
    "clears). `BrandChrome.tsx` shell bar — logo (or initials-avatar fallback tinted with the "
    "accent) + app name + tagline — rendered above DashboardShell and swapped per tenant via SWR. "
    "`BrandingSettingsCard.tsx` mounted in DashboardShell `team` section (tab `branding`, after "
    "`domain`) with a live preview of the chrome + accent button. "
    "DashboardShell imports BrandChrome directly (shell chrome, not lazy — must paint with the page).\n"
    "\n"
    "**Verifiers (2026-12-15):** `npx prisma db push` OK (522ms) + `npx prisma generate` OK "
    "(Client v7.9.1) + `npx tsc --noEmit --pretty false` clean (no output). "
    "Commit `11e0724` = `git log -1`.\n"
    "\n"
    "**Next:** W3 snapshots/provisioning (template bundle + apply) — the last unblocked parity row.\n"
    "\n"
    "**Blockers:** mobile/desktop *install* shell (PWA manifest, splash screen, app icons) deferred "
    "— the row's Primary UI is the white-labelled shell chrome, which shipped. "
    "M4 (review platforms) and real postage (M6) remain BLOCKED-ON-ROBERT. "
    "After W3, the parity programme's unblocked rows are complete; remaining work is "
    "BLOCKED-ON-ROBERT items + the deferred clauses noted in prior cycle reports.\n"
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
    if "W2 Branded app shell (v0.14.75)" in t or "11e0724" in t:
        print("already present in " + p)
        continue
    with io.open(p, "a", encoding="utf-8", newline="") as f:
        f.write(BLOCK)
    print("appended to " + p)

print("DONE")
