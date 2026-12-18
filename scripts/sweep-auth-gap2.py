# -*- coding: utf-8 -*-
"""Upgrade vault and router from requireSession to requirePermission."""
import pathlib

ROOT = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole")

# vault: GET=read, POST=create, DELETE=delete
p = ROOT / "src/app/api/vault/route.ts"
t = p.read_text(encoding="utf-8")

t = t.replace(
    "import { requireSession } from '@/lib/auth/session-guard';",
    "import { requirePermission } from '@/lib/auth/session-guard';",
)

# Replace the three requireSession() calls in order: GET, POST, DELETE
parts = t.split("const auth = await requireSession();")
assert len(parts) == 4, f"Expected 3 calls, found {len(parts)-1}"
t = parts[0] + "const auth = await requirePermission('vault', 'read');" + parts[1] + "const auth = await requirePermission('vault', 'create');" + parts[2] + "const auth = await requirePermission('vault', 'delete');" + parts[3]

p.write_text(t, encoding="utf-8")
print("OK   vault/route.ts")

# router: POST=settings.read
p2 = ROOT / "src/app/api/router/route.ts"
t2 = p2.read_text(encoding="utf-8")
t2 = t2.replace(
    "import { requireSession } from '@/lib/auth/session-guard';",
    "import { requirePermission } from '@/lib/auth/session-guard';",
)
t2 = t2.replace(
    "const auth = await requireSession();",
    "const auth = await requirePermission('settings', 'read');",
)
p2.write_text(t2, encoding="utf-8")
print("OK   router/route.ts")
