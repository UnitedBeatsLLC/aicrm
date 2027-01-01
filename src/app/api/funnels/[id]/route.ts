import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { tenantForRequest, tenantErrorStatus } from '@/lib/auth/tenant';
import { requirePermission } from '@/lib/auth/session-guard';
import { isPlainObject } from '@/lib/crm/validate';
import { isValidFunnelRouteParam, parseFunnelPatch } from '@/lib/funnels/landing-page';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guard = await requirePermission('workflows', 'update');
    if (guard instanceof NextResponse) return guard;

    const { id } = await params;
    if (!isValidFunnelRouteParam(id)) {
      return NextResponse.json({ error: 'Invalid funnel id' }, { status: 400 });
    }

    let parsed: unknown;
    try {
      parsed = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    if (!isPlainObject(parsed)) {
      return NextResponse.json({ error: 'Request body must be a JSON object' }, { status: 400 });
    }

    const patch = parseFunnelPatch(parsed);
    if (!patch.ok) {
      return NextResponse.json({ error: patch.error }, { status: 400 });
    }

    const rawTenant = parsed.tenantId;
    const requestedTenant = typeof rawTenant === 'string' ? rawTenant : undefined;
    const auth = await tenantForRequest(requestedTenant);
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error === 'forbidden' ? 'tenantId does not match your session' : 'Unauthorized' },
        { status: tenantErrorStatus(auth.error) }
      );
    }

    const existing = await prisma.funnel.findFirst({
      where: { id, tenantId: auth.tenantId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Funnel not found' }, { status: 404 });
    }

    const funnel = await prisma.funnel.update({
      where: { id },
      data: patch.value,
      include: { pages: { orderBy: { createdAt: 'asc' } } },
    });

    return NextResponse.json({ success: true, funnel });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
      return NextResponse.json(
        { error: 'A funnel with this domain already exists' },
        { status: 409 }
      );
    }
    console.error('Failed to update funnel:', error);
    return NextResponse.json({ error: 'Failed to update funnel' }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guard = await requirePermission('workflows', 'delete');
    if (guard instanceof NextResponse) return guard;

    const { id } = await params;
    if (!isValidFunnelRouteParam(id)) {
      return NextResponse.json({ error: 'Invalid funnel id' }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const auth = await tenantForRequest(searchParams.get('tenantId'));
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error === 'forbidden' ? 'tenantId does not match your session' : 'Unauthorized' },
        { status: tenantErrorStatus(auth.error) }
      );
    }

    const existing = await prisma.funnel.findFirst({
      where: { id, tenantId: auth.tenantId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Funnel not found' }, { status: 404 });
    }

    await prisma.funnel.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete funnel:', error);
    return NextResponse.json({ error: 'Failed to delete funnel' }, { status: 500 });
  }
}
