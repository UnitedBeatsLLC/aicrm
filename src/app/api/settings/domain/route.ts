import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { isPlainObject } from '@/lib/crm/validate';

// Loose hostname check: labels of alnum/hyphen, at least one dot, TLD 2+ chars.
// Deliberately not a full RFC 1035 parser — this records intent, not DNS truth.
const HOSTNAME_RE = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;

function normalizeDomain(raw: string): string {
  return raw.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/\.$/, '');
}

/** GET /api/settings/domain — the session tenant's custom-domain setting. */
export async function GET() {
  const guard = await requirePermission('settings', 'read');
  if (guard instanceof NextResponse) return guard;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, domain: true },
    });
    if (!tenant) {
      return NextResponse.json({ error: 'Tenant not found' }, { status: 404 });
    }

    return NextResponse.json({
      domain: tenant.domain,
      tenantName: tenant.name,
    });
  } catch (error) {
    console.error('Error fetching tenant domain:', error);
    return NextResponse.json({ error: 'Failed to load domain settings' }, { status: 500 });
  }
}

/** PATCH /api/settings/domain — set or clear the tenant's custom domain. */
export async function PATCH(request: NextRequest) {
  const guard = await requirePermission('settings', 'update');
  if (guard instanceof NextResponse) return guard;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!isPlainObject(body)) {
    return NextResponse.json({ error: 'Request body must be a JSON object' }, { status: 400 });
  }

  const { domain } = body;
  if (domain === undefined) {
    return NextResponse.json({ error: 'domain is required (null to clear)' }, { status: 400 });
  }

  // null / empty string clears the mapping.
  if (domain === null || (typeof domain === 'string' && !domain.trim())) {
    try {
      const tenant = await prisma.tenant.update({
        where: { id: tenantId },
        data: { domain: null },
        select: { id: true, name: true, domain: true },
      });
      return NextResponse.json({ domain: tenant.domain, tenantName: tenant.name });
    } catch (error) {
      console.error('Error clearing tenant domain:', error);
      return NextResponse.json({ error: 'Failed to update domain' }, { status: 500 });
    }
  }

  if (typeof domain !== 'string') {
    return NextResponse.json({ error: 'domain must be a string or null' }, { status: 400 });
  }

  const normalized = normalizeDomain(domain);
  if (!HOSTNAME_RE.test(normalized)) {
    return NextResponse.json({ error: 'domain must be a valid hostname (e.g. app.example.com)' }, { status: 400 });
  }

  try {
    const tenant = await prisma.tenant.update({
      where: { id: tenantId },
      data: { domain: normalized },
      select: { id: true, name: true, domain: true },
    });
    return NextResponse.json({ domain: tenant.domain, tenantName: tenant.name });
  } catch (error) {
    // P2002 = unique constraint — another tenant already claimed this domain.
    if (typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'P2002') {
      return NextResponse.json({ error: 'That domain is already claimed by another tenant' }, { status: 409 });
    }
    console.error('Error updating tenant domain:', error);
    return NextResponse.json({ error: 'Failed to update domain' }, { status: 500 });
  }
}
