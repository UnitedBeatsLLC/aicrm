import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { isValidRouteId, parseSocialOAuthCreate } from '@/lib/crm/validate';

export async function GET() {
  const guard = await requirePermission('campaigns', 'read');
  if (guard instanceof NextResponse) return guard;
  const session = guard.session;
  if (!session.agentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const accounts = await prisma.socialAccount.findMany({
      where: { tenantId, agentId: session.agentId },
      select: {
        id: true,
        platform: true,
        profileName: true,
        agentId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ accounts });
  } catch (error) {
    console.error('Error fetching social accounts:', error);
    return NextResponse.json(
      { error: 'Failed to fetch social accounts' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const guard = await requirePermission('campaigns', 'delete');
  if (guard instanceof NextResponse) return guard;
  const session = guard.session;
  if (!session.agentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return NextResponse.json({ error: 'Request body must be a JSON object' }, { status: 400 });
    }
    const body = rawBody as Record<string, unknown>;
    const rawAccountId = typeof body.accountId === 'string' ? body.accountId.trim() : '';

    let whereClause:
      | { tenantId: string; agentId: string; id: string }
      | { tenantId: string; agentId: string; platform: string };

    if (rawAccountId) {
      if (!isValidRouteId(rawAccountId)) {
        return NextResponse.json({ error: 'Invalid accountId' }, { status: 400 });
      }
      whereClause = { tenantId, agentId: session.agentId, id: rawAccountId };
    } else {
      const parsed = parseSocialOAuthCreate(rawBody);
      if (!parsed.ok) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      whereClause = { tenantId, agentId: session.agentId, platform: parsed.value.platform };
    }

    const deleted = await prisma.socialAccount.deleteMany({
      where: whereClause,
    });
    if (deleted.count === 0) {
      return NextResponse.json({ error: 'Social account not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, deleted: deleted.count });
  } catch (error) {
    console.error('Error disconnecting social account:', error);
    return NextResponse.json(
      { error: 'Failed to disconnect account' },
      { status: 500 }
    );
  }
}
