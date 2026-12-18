# -*- coding: utf-8 -*-
"""Find which (module, action) cell brokerage_admin fails."""
import subprocess, json, textwrap

script = textwrap.dedent(r"""
    const { can, capabilityMatrix, effectivePermissions } = require('./src/lib/auth/permissions.ts');
""")

# Can't require TS directly. Let's just parse the source.
import re

t = open(r'src\lib\auth\permissions.ts', encoding='utf-8').read()

# Extract PERMISSION_MODULES array items
m = re.search(r'export const PERMISSION_MODULES: PermissionModule\[\] = \[(.*?)\];', t, re.S)
mods = re.findall(r"'([^']+)'", m.group(1))

# Extract PERMISSION_ACTIONS array items
a = re.search(r'export const PERMISSION_ACTIONS: PermissionAction\[\] = \[(.*?)\];', t, re.S)
acts = re.findall(r"'([^']+)'", a.group(1))

print(f'PERMISSION_MODULES ({len(mods)}):', mods)
print(f'PERMISSION_ACTIONS ({len(acts)}):', acts)

# Extract brokerage_admin block
bm = re.search(r'brokerage_admin: \{(.*?)\n  \}', t, re.S)
block = bm.group(1)
# For each module, find its action list
missing = []
for mod in mods:
    mm = re.search(re.escape(mod) + r':\s*\[([^\]]*)\]', block)
    if not mm:
        missing.append((mod, 'MODULE MISSING'))
        continue
    found = re.findall(r"'([^']+)'", mm.group(1))
    for act in acts:
        if act not in found:
            missing.append((mod, act))

print('Missing cells:', missing if missing else 'NONE')
