import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';

/** GET /api/links — list trigger links for the session's tenant. */
export async function GET() {
  const guard = await requirePermission('campaigns', 'read');
  if (guard instanceof NextResponse) return guard;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const links = await prisma.triggerLink.findMany({
    where: { tenantId },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ links });
}

/** POST /api/links — create a trigger link. */
export async function POST(req: NextRequest) {
  const guard = await requirePermission('campaigns', 'create');
  if (guard instanceof NextResponse) return guard;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { label?: string; url?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { label, url } = body;
  if (!label || !url) {
    return NextResponse.json({ error: 'label and url are required' }, { status: 400 });
  }

  const link = await prisma.triggerLink.create({
    data: { tenantId, label, url },
  });

  return NextResponse.json({ link }, { status: 201 });
}
