import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { tenantForRequest, tenantErrorStatus } from '@/lib/auth/tenant';
import { requirePermission } from '@/lib/auth/session-guard';
import { isPlainObject } from '@/lib/crm/validate';
import {
  isValidFunnelRouteParam,
  parseLandingPageCreate,
  slugLookupCandidates,
} from '@/lib/funnels/landing-page';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guard = await requirePermission('workflows', 'create');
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

    const body = parseLandingPageCreate(parsed);
    if (!body.ok) {
      return NextResponse.json({ error: body.error }, { status: 400 });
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

    const { name, slug, content, published } = body.value;
    const duplicate = await prisma.landingPage.findFirst({
      where: { funnelId: id, slug: { in: slugLookupCandidates(slug) } },
      select: { id: true },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: 'A page with this slug already exists in this funnel' },
        { status: 409 }
      );
    }

    const page = await prisma.landingPage.create({
      data: {
        funnelId: id,
        name,
        slug,
        content,
        published,
      },
    });

    return NextResponse.json({ success: true, page }, { status: 201 });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
      return NextResponse.json(
        { error: 'A page with this slug already exists in this funnel' },
        { status: 409 }
      );
    }
    console.error('Failed to create landing page:', error);
    return NextResponse.json({ error: 'Failed to create landing page' }, { status: 500 });
  }
}
