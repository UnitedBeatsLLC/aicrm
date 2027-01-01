import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';

/** DELETE /api/links/[id] — remove a tenant-owned trigger link. */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requirePermission('campaigns', 'delete');
  if (guard instanceof NextResponse) return guard;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  if (typeof id !== 'string' || !id.trim() || id.length > 128) {
    return NextResponse.json({ error: 'Invalid link id' }, { status: 400 });
  }

  try {
    const existing = await prisma.triggerLink.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Link not found' }, { status: 404 });
    }

    await prisma.triggerLink.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error deleting trigger link:', error);
    return NextResponse.json({ error: 'Failed to delete link' }, { status: 500 });
  }
}
