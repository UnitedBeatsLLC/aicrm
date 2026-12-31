import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { parseLinkCreate } from '@/lib/crm/validate';

/** GET /api/links — list trigger links for the session's tenant. */
export async function GET() {
  const guard = await requirePermission('campaigns', 'read');
  if (guard instanceof NextResponse) return guard;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const links = await prisma.triggerLink.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ links });
  } catch (error) {
    console.error('Error fetching trigger links:', error);
    return NextResponse.json({ error: 'Failed to fetch links' }, { status: 500 });
  }
}

/** POST /api/links — create a trigger link. */
export async function POST(req: NextRequest) {
  const guard = await requirePermission('campaigns', 'create');
  if (guard instanceof NextResponse) return guard;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = parseLinkCreate(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const link = await prisma.triggerLink.create({
      data: { tenantId, label: parsed.value.label, url: parsed.value.url },
    });

    return NextResponse.json({ link }, { status: 201 });
  } catch (error) {
    console.error('Error creating trigger link:', error);
    return NextResponse.json({ error: 'Failed to create link' }, { status: 500 });
  }
}
