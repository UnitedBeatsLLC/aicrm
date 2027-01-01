import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { tenantForRequest, tenantErrorStatus } from '@/lib/auth/tenant';
import { requirePermission } from '@/lib/auth/session-guard';
import { isPlainObject } from '@/lib/crm/validate';
import {
  isValidFunnelRouteParam,
  parseLandingPagePatch,
  slugLookupCandidates,
} from '@/lib/funnels/landing-page';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; pageId: string }> }
) {
  try {
    const guard = await requirePermission('workflows', 'update');
    if (guard instanceof NextResponse) return guard;

    const { id, pageId } = await params;
    if (!isValidFunnelRouteParam(id) || !isValidFunnelRouteParam(pageId)) {
      return NextResponse.json({ error: 'Invalid funnel or page id' }, { status: 400 });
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

    const patch = parseLandingPagePatch(parsed);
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

    const funnel = await prisma.funnel.findFirst({
      where: { id, tenantId: auth.tenantId },
      select: { id: true },
    });
    if (!funnel) {
      return NextResponse.json({ error: 'Funnel not found' }, { status: 404 });
    }

    const existing = await prisma.landingPage.findFirst({
      where: { id: pageId, funnelId: id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Landing page not found' }, { status: 404 });
    }

    if (patch.value.slug !== undefined) {
      const duplicate = await prisma.landingPage.findFirst({
        where: {
          funnelId: id,
          id: { not: pageId },
          slug: { in: slugLookupCandidates(patch.value.slug) },
        },
        select: { id: true },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: 'A page with this slug already exists in this funnel' },
          { status: 409 }
        );
      }
    }

    const page = await prisma.landingPage.update({
      where: { id: pageId },
      data: patch.value,
    });

    return NextResponse.json({ success: true, page });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
      return NextResponse.json(
        { error: 'A page with this slug already exists in this funnel' },
        { status: 409 }
      );
    }
    console.error('Failed to update landing page:', error);
    return NextResponse.json({ error: 'Failed to update landing page' }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string; pageId: string }> }
) {
  try {
    const guard = await requirePermission('workflows', 'delete');
    if (guard instanceof NextResponse) return guard;

    const { id, pageId } = await params;
    if (!isValidFunnelRouteParam(id) || !isValidFunnelRouteParam(pageId)) {
      return NextResponse.json({ error: 'Invalid funnel or page id' }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const auth = await tenantForRequest(searchParams.get('tenantId'));
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error === 'forbidden' ? 'tenantId does not match your session' : 'Unauthorized' },
        { status: tenantErrorStatus(auth.error) }
      );
    }

    const funnel = await prisma.funnel.findFirst({
      where: { id, tenantId: auth.tenantId },
      select: { id: true },
    });
    if (!funnel) {
      return NextResponse.json({ error: 'Funnel not found' }, { status: 404 });
    }

    const existing = await prisma.landingPage.findFirst({
      where: { id: pageId, funnelId: id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Landing page not found' }, { status: 404 });
    }

    await prisma.landingPage.delete({ where: { id: pageId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete landing page:', error);
    return NextResponse.json({ error: 'Failed to delete landing page' }, { status: 500 });
  }
}
