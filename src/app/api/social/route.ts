import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { parseSocialOAuthCreate } from '@/lib/crm/validate';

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
    const parsed = parseSocialOAuthCreate(rawBody);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    await prisma.socialAccount.deleteMany({
      where: { tenantId, agentId: session.agentId, platform: parsed.value.platform },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error disconnecting social account:', error);
    return NextResponse.json(
      { error: 'Failed to disconnect account' },
      { status: 500 }
    );
  }
}
