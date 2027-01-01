import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';

const DEFAULT_APP_NAME = 'AiCRM';

// `#rrggbb` only — deliberately not `#rgb`/named colors so the value can be
// dropped straight into CSS variables without a normalization step.
const HEX_RE = /^#[0-9a-f]{6}$/i;

const BRAND_FIELDS = ['appName', 'logoUrl', 'primaryColor'] as const;

function validateField(field: string, value: string | null): string | null {
  if (value === null) return null;
  if (typeof value !== 'string') return 'must be a string or null';
  const trimmed = value.trim();
  if (!trimmed) return null; // empty string clears, same as null

  if (field === 'appName') {
    if (trimmed.length > 80) return 'appName must be 80 characters or fewer';
    return null;
  }
  if (field === 'logoUrl') {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return 'logoUrl must be a valid URL';
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'logoUrl must use http or https';
    }
    return null;
  }
  if (field === 'primaryColor') {
    if (!HEX_RE.test(trimmed)) return 'primaryColor must be a hex color like #2563eb';
    return null;
  }
  return 'unknown field';
}

/** GET /api/settings/branding — the session tenant's white-label branding. */
export async function GET() {
  const guard = await requirePermission('settings', 'read');
  if (guard instanceof NextResponse) return guard;

  try {
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, appName: true, logoUrl: true, primaryColor: true },
    });
    if (!tenant) {
      return NextResponse.json({ error: 'Tenant not found' }, { status: 404 });
    }

    return NextResponse.json({
      appName: tenant.appName,
      logoUrl: tenant.logoUrl,
      primaryColor: tenant.primaryColor,
      tenantName: tenant.name,
      defaultAppName: DEFAULT_APP_NAME,
    });
  } catch (error) {
    console.error('Error fetching tenant branding:', error);
    return NextResponse.json({ error: 'Failed to load branding' }, { status: 500 });
  }
}

/** PATCH /api/settings/branding — set or clear any of the branding fields. */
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

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const raw = body as Record<string, unknown>;
  const data: Record<string, string | null> = {};
  for (const field of BRAND_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(raw, field)) continue;
    const value = raw[field];
    if (value === null || value === '') {
      data[field] = null;
      continue;
    }
    const error = validateField(field, value as string);
    if (error) {
      return NextResponse.json({ error: field + ': ' + error }, { status: 400 });
    }
    data[field] = (value as string).trim();
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: 'No branding fields supplied' }, { status: 400 });
  }

  try {
    const tenant = await prisma.tenant.update({
      where: { id: tenantId },
      data,
      select: { id: true, name: true, appName: true, logoUrl: true, primaryColor: true },
    });
    return NextResponse.json({
      appName: tenant.appName,
      logoUrl: tenant.logoUrl,
      primaryColor: tenant.primaryColor,
      tenantName: tenant.name,
      defaultAppName: DEFAULT_APP_NAME,
    });
  } catch (error) {
    console.error('Error updating tenant branding:', error);
    return NextResponse.json({ error: 'Failed to update branding' }, { status: 500 });
  }
}
