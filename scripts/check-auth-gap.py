# -*- coding: utf-8 -*-
import re, glob
files = glob.glob('src/app/api/**/route.ts', recursive=True)
for f in sorted(files):
    t = open(f, encoding='utf-8').read()
    if 'requireBrokerageSession' in t or 'requirePermission' in t:
        continue
    methods = re.findall(r'export async function (GET|POST|PUT|PATCH|DELETE)', t)
    if not methods:
        continue
    tags = []
    if 'sessionTenantId' in t: tags.append('tenantId')
    if 'tenantForRequest' in t: tags.append('tenantForReq')
    if 'getSession' in t: tags.append('getSession')
    if 'requireSession' in t: tags.append('requireSession')
    if not tags: tags.append('NO_AUTH')
    print(f, methods, tags)
