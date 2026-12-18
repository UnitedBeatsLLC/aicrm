# -*- coding: utf-8 -*-
"""Add requirePermission to getSession/tenant-less routes. Simple string replace."""
import pathlib, re

ROOT = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole")

# (file, method, module, action)
JOBS = [
    ("src/app/api/contacts/[id]/route.ts", "GET", "contacts", "read"),
    ("src/app/api/contacts/[id]/route.ts", "PATCH", "contacts", "update"),
    ("src/app/api/contacts/[id]/route.ts", "DELETE", "contacts", "delete"),
    ("src/app/api/segments/route.ts", "GET", "segments", "read"),
    ("src/app/api/segments/route.ts", "POST", "segments", "create"),
    ("src/app/api/segments/[id]/route.ts", "PATCH", "segments", "update"),
    ("src/app/api/segments/[id]/route.ts", "DELETE", "segments", "delete"),
    ("src/app/api/tasks/route.ts", "GET", "tasks", "read"),
    ("src/app/api/tasks/route.ts", "POST", "tasks", "create"),
    ("src/app/api/tasks/[id]/route.ts", "GET", "tasks", "read"),
    ("src/app/api/tasks/[id]/route.ts", "PATCH", "tasks", "update"),
    ("src/app/api/tasks/[id]/route.ts", "DELETE", "tasks", "delete"),
]

OLD_PATTERNS = [
    # getSession + null check
    """const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }""",
    """const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }""",
    # sessionAgent + null check
    """const session = await sessionAgent();
      if (!session) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }""",
    """const session = await sessionAgent();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }""",
    # segments/[id] variant with optional chaining
    """const session = await getSession();
      if (!session?.agentId) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }""",
]

def new_block(mod: str, act: str, indent: str = "  ") -> str:
    return (
        f"const auth = await requirePermission('{mod}', '{act}');\n"
        f"{indent}if (auth instanceof NextResponse) return auth;\n"
        f"{indent}const session = auth.session;"
    )

# Process each file
files = {}
for path, method, mod, act in JOBS:
    files.setdefault(path, []).append((method, mod, act))

for path, jobs in files.items():
    p = ROOT / path
    t = p.read_text(encoding="utf-8")
    orig = t

    for method, mod, act in jobs:
        # Find the handler, then replace the first auth block inside it
        handler_start = t.find(f"export async function {method}(")
        if handler_start == -1:
            print(f"  WARN {path} {method}: handler not found")
            continue

        # Search for the first OLD_PATTERN after handler_start
        best = None
        for pat in OLD_PATTERNS:
            idx = t.find(pat, handler_start)
            if idx != -1 and (best is None or idx < best[0]):
                best = (idx, pat)

        if best is None:
            print(f"  WARN {path} {method}: no auth block found")
            continue

        idx, pat = best
        # Detect indent from the line containing 'const session'
        line_start = t.rfind("\n", 0, idx) + 1
        indent = t[line_start:idx]

        t = t[:idx] + new_block(mod, act, indent) + t[idx + len(pat):]

    # Add requirePermission import if missing
    if "requirePermission" in t and "requirePermission" not in orig:
        if "from '@/lib/auth/session-guard'" not in t:
            # Insert after last import line
            lines = t.split("\n")
            last_import = -1
            for i, l in enumerate(lines):
                if l.startswith("import "):
                    last_import = i
            if last_import >= 0:
                lines.insert(last_import + 1, "import { requirePermission } from '@/lib/auth/session-guard';")
                t = "\n".join(lines)

    # Remove unused getSession import
    if "await getSession(" not in t and "getSession" in t:
        t = re.sub(r"import \{ getSession \} from '@/lib/auth/jwt';\n?", "", t)
        t = re.sub(r"import \{ getSession \} from \"@/lib/auth/jwt\";\n?", "", t)

    if t != orig:
        p.write_text(t, encoding="utf-8")
        print(f"OK   {path}")
    else:
        print(f"SKIP {path} (no change)")
