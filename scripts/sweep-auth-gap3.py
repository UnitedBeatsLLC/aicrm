# -*- coding: utf-8 -*-
"""Upgrade remaining getSession routes (campaigns/contacts/leads) to requirePermission."""
import pathlib, re

ROOT = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole")

JOBS = [
    ("src/app/api/campaigns/route.ts", "GET", "campaigns", "read"),
    ("src/app/api/campaigns/route.ts", "POST", "campaigns", "create"),
    ("src/app/api/campaigns/[id]/route.ts", "GET", "campaigns", "read"),
    ("src/app/api/campaigns/[id]/route.ts", "PATCH", "campaigns", "update"),
    ("src/app/api/campaigns/[id]/route.ts", "DELETE", "campaigns", "delete"),
    ("src/app/api/campaigns/[id]/enroll/route.ts", "POST", "campaigns", "manage"),
    ("src/app/api/campaigns/[id]/executions/route.ts", "GET", "campaigns", "read"),
    ("src/app/api/contacts/route.ts", "GET", "contacts", "read"),
    ("src/app/api/contacts/route.ts", "POST", "contacts", "create"),
    ("src/app/api/contacts/export/route.ts", "GET", "contacts", "read"),
    ("src/app/api/leads/route.ts", "GET", "leads", "read"),
    ("src/app/api/hypernexus/workflows/[id]/route.ts", "PATCH", "workflows", "manage"),
    ("src/app/api/hypernexus/workflows/[id]/route.ts", "DELETE", "workflows", "manage"),
]

OLD = [
    "const session = await getSession();\n  if (!session) {\n    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });\n  }",
    "const session = await getSession();\n    if (!session) {\n      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });\n    }",
]

def new_block(mod, act, indent):
    return (
        f"const auth = await requirePermission('{mod}', '{act}');\n"
        f"{indent}if (auth instanceof NextResponse) return auth;\n"
        f"{indent}const session = auth.session;"
    )

files = {}
for path, method, mod, act in JOBS:
    files.setdefault(path, []).append((method, mod, act))

for path, jobs in files.items():
    p = ROOT / path
    t = p.read_text(encoding="utf-8")
    orig = t

    for method, mod, act in jobs:
        hs = t.find(f"export async function {method}(")
        if hs == -1:
            print(f"  WARN {path} {method}: handler not found")
            continue

        best = None
        for pat in OLD:
            idx = t.find(pat, hs)
            if idx != -1 and (best is None or idx < best[0]):
                best = (idx, pat)

        if best is None:
            print(f"  WARN {path} {method}: no auth block found")
            continue

        idx, pat = best
        line_start = t.rfind("\n", 0, idx) + 1
        indent = t[line_start:idx]
        t = t[:idx] + new_block(mod, act, indent) + t[idx + len(pat):]

    # Add requirePermission import if missing
    if "requirePermission" in t and "requirePermission" not in orig:
        if "from '@/lib/auth/session-guard'" not in t:
            lines = t.split("\n")
            last_import = -1
            for i, l in enumerate(lines):
                if l.startswith("import "):
                    last_import = i
            if last_import >= 0:
                lines.insert(last_import + 1, "import { requirePermission } from '@/lib/auth/session-guard';")
                t = "\n".join(lines)

    # Remove unused getSession import
    if "await getSession(" not in t:
        t = re.sub(r"import \{ getSession \} from '@/lib/auth/jwt';\n?", "", t)

    if t != orig:
        p.write_text(t, encoding="utf-8")
        print(f"OK   {path}")
    else:
        print(f"SKIP {path} (no change)")
