# -*- coding: utf-8 -*-
"""Wire requirePermission into all remaining requireBrokerageSession routes."""
import re, pathlib

ROOT = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole")

# file → { METHOD: (module, action) }  — METHOD '*' means every handler
# team/roles GET stays requireBrokerageSession (open read); PUT gets team.manage
MAP = {
    "src/app/api/approvals/route.ts": {"GET": ("approvals", "read"), "PATCH": ("approvals", "manage")},
    "src/app/api/assistant/route.ts": {"GET": ("contacts", "read"), "POST": ("contacts", "read")},
    "src/app/api/communications/route.ts": {"GET": ("inbox", "read"), "POST": ("inbox", "create")},
    "src/app/api/contacts/import/route.ts": {"POST": ("contacts", "create")},
    "src/app/api/hypernexus/route.ts": {"POST": ("settings", "read")},
    "src/app/api/hypernexus/workflows/route.ts": {"GET": ("workflows", "read"), "POST": ("workflows", "manage"), "PATCH": ("workflows", "manage")},
    "src/app/api/insights/accountability/route.ts": {"GET": ("reports", "read")},
    "src/app/api/insights/attribution/route.ts": {"GET": ("reports", "read")},
    "src/app/api/insights/automation/route.ts": {"GET": ("reports", "read")},
    "src/app/api/insights/custom-report/route.ts": {"GET": ("reports", "read")},
    "src/app/api/leads/[id]/route.ts": {"PATCH": ("leads", "update")},
    "src/app/api/listings/sync/route.ts": {"GET": ("properties", "read"), "POST": ("properties", "manage")},
    "src/app/api/mcp/route.ts": {"POST": ("settings", "read")},
    "src/app/api/pipelines/board/route.ts": {"GET": ("pipeline", "read")},
    "src/app/api/pipelines/route.ts": {"GET": ("pipeline", "read"), "POST": ("pipeline", "create")},
    "src/app/api/properties/[id]/route.ts": {"GET": ("properties", "read"), "PATCH": ("properties", "update"), "DELETE": ("properties", "delete")},
    "src/app/api/properties/route.ts": {"GET": ("properties", "read"), "POST": ("properties", "create")},
    "src/app/api/secrets/[id]/route.ts": {"GET": ("vault", "read"), "PATCH": ("vault", "update"), "DELETE": ("vault", "delete")},
    "src/app/api/team/[id]/route.ts": {"PATCH": ("team", "manage"), "DELETE": ("team", "manage")},
    "src/app/api/team/route.ts": {"GET": ("team", "read"), "POST": ("team", "manage")},
}

def convert(path: str, method_map: dict) -> None:
    p = ROOT / path
    t = p.read_text(encoding="utf-8")
    orig = t

    # Find each handler and replace its requireBrokerageSession() call
    for method, (mod, act) in method_map.items():
        pattern = rf"(export async function {method}\([^)]*\)[^{{]*\{{[^}}]*?)requireBrokerageSession\(\)"
        replacement = rf"\1requirePermission('{mod}', '{act}')"
        t, n = re.subn(pattern, replacement, t, count=1, flags=re.DOTALL)
        if n == 0:
            print(f"  WARN {path} {method}: no match")

    # Update import: keep requireBrokerageSession only if still used
    if "requireBrokerageSession()" in t:
        if "requirePermission" not in t.split("\n")[0:5].__str__():
            t = t.replace(
                "import { requireBrokerageSession } from '@/lib/auth/session-guard';",
                "import { requireBrokerageSession, requirePermission } from '@/lib/auth/session-guard';",
            )
    else:
        t = t.replace(
            "import { requireBrokerageSession } from '@/lib/auth/session-guard';",
            "import { requirePermission } from '@/lib/auth/session-guard';",
        )

    if t != orig:
        p.write_text(t, encoding="utf-8")
        print(f"OK   {path}")
    else:
        print(f"SKIP {path} (no change)")

for path, mmap in MAP.items():
    convert(path, mmap)
