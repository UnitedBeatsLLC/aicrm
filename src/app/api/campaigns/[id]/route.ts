import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { sessionTenantId } from '@/lib/auth/tenant';
import { requirePermission } from '@/lib/auth/session-guard';
import { isValidRouteId, parseCampaignPatch } from '@/lib/crm/validate';

// Tenant resolution lives in src/lib/auth/tenant.ts now. This file used to carry its
// own `tenantFor()` copy of that logic which returned '' on failure — which would
// have matched rows holding an empty tenant string rather than failing closed.
// Consolidated so there is exactly one tenant-resolution path in the codebase.

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('campaigns', 'read');
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid campaign id' }, { status: 400 });
  }

  try {
    // Resolve the session tenant once per handler and fail closed. Prisma will not
    // accept a nullable value in a where-clause, and defaulting it would silently
    // widen the query to rows with an empty tenant.
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const campaign = await prisma.campaign.findFirst({
      where: { id, tenantId },
      include: { steps: { orderBy: { orderIndex: 'asc' } } },
    });

    if (!campaign) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    return NextResponse.json({ campaign });
  } catch (error) {
    console.error('Error fetching campaign:', error);
    return NextResponse.json(
      { error: 'Failed to fetch campaign' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('campaigns', 'update');
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid campaign id' }, { status: 400 });
  }

  try {
    // Resolve the session tenant once per handler and fail closed. Prisma will not
    // accept a nullable value in a where-clause, and defaulting it would silently
    // widen the query to rows with an empty tenant.
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const existing = await prisma.campaign.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = parseCampaignPatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const campaign = await prisma.campaign.update({
      where: { id },
      data: parsed.value,
      include: { steps: { orderBy: { orderIndex: 'asc' } } },
    });

    return NextResponse.json({ campaign });
  } catch (error) {
    console.error('Error updating campaign:', error);
    return NextResponse.json(
      { error: 'Failed to update campaign' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('campaigns', 'delete');
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid campaign id' }, { status: 400 });
  }

  try {
    // Resolve the session tenant once per handler and fail closed. Prisma will not
    // accept a nullable value in a where-clause, and defaulting it would silently
    // widen the query to rows with an empty tenant.
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const existing = await prisma.campaign.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    await prisma.campaign.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting campaign:', error);
    return NextResponse.json(
      { error: 'Failed to delete campaign' },
      { status: 500 }
    );
  }
}
