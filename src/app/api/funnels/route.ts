import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { tenantForRequest, tenantErrorStatus } from '@/lib/auth/tenant';
import { requirePermission } from '@/lib/auth/session-guard';
import { isPlainObject } from '@/lib/crm/validate';
import {
  aggregateFunnelStats,
  buildLandingPageTemplate,
  DEFAULT_LANDING_PAGE_CONTENT,
  parseFunnelCreateStrict,
  readStoredLandingPageContent,
  type FunnelStats,
} from '@/lib/funnels/landing-page';

export async function POST(req: Request) {
  try {
    const guard = await requirePermission('workflows', 'create');
    if (guard instanceof NextResponse) return guard;

    let parsed: unknown;
    try {
      parsed = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    if (!isPlainObject(parsed)) {
      return NextResponse.json({ error: 'Request body must be a JSON object' }, { status: 400 });
    }

    const body = parseFunnelCreateStrict(parsed);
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
    const tenantId = auth.tenantId;
    const { name, domain, template } = body.value;

    const initialContent =
      template === 'custom'
        ? { ...DEFAULT_LANDING_PAGE_CONTENT }
        : buildLandingPageTemplate(template);

    const funnel = await prisma.funnel.create({
      data: {
        tenantId,
        name,
        domain,
        pages: {
          create: [
            {
              name: 'Home',
              slug: 'home',
              content: initialContent,
              published: false,
            },
          ],
        },
      },
      include: {
        pages: { orderBy: { createdAt: 'asc' } },
      },
    });

    return NextResponse.json(
      {
        success: true,
        funnel: {
          ...funnel,
          pages: funnel.pages.map((p) => ({
            ...p,
            content: readStoredLandingPageContent(p.content),
          })),
          stats: {
            totalPages: funnel.pages.length,
            publishedPages: funnel.pages.filter((p) => p.published).length,
            capturedLeads: 0,
          },
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
      return NextResponse.json(
        { error: 'A funnel with this domain already exists' },
        { status: 409 }
      );
    }
    console.error('Failed to create funnel:', error);
    return NextResponse.json({ error: 'Failed to create funnel' }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const guard = await requirePermission('workflows', 'read');
    if (guard instanceof NextResponse) return guard;

    const { searchParams } = new URL(req.url);
    const auth = await tenantForRequest(searchParams.get('tenantId'));
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error === 'forbidden' ? 'tenantId does not match your session' : 'Unauthorized' },
        { status: tenantErrorStatus(auth.error) }
      );
    }
    const tenantId = auth.tenantId;

    const [funnels, funnelContacts] = await Promise.all([
      prisma.funnel.findMany({
        where: { tenantId },
        include: { pages: { orderBy: { createdAt: 'asc' } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.contact.findMany({
        where: { tenantId, source: { startsWith: 'funnel:' } },
        select: { source: true },
      }),
    ]);

    const funnelIds = funnels.map((f) => f.id);
    const pagesByFunnel = new Map<string, Array<{ published: boolean }>>(
      funnels.map((f) => [f.id, f.pages.map((p) => ({ published: p.published }))])
    );
    const statsMap = aggregateFunnelStats(
      funnelIds,
      pagesByFunnel,
      funnelContacts.map((c) => c.source)
    );

    let totalPages = 0;
    let publishedPages = 0;
    let capturedLeads = 0;

    const enriched = funnels.map((f) => {
      const stats: FunnelStats = statsMap.get(f.id) ?? {
        totalPages: f.pages.length,
        publishedPages: f.pages.filter((p) => p.published).length,
        capturedLeads: 0,
      };
      totalPages += stats.totalPages;
      publishedPages += stats.publishedPages;
      capturedLeads += stats.capturedLeads;
      return {
        ...f,
        pages: f.pages.map((p) => ({
          ...p,
          content: readStoredLandingPageContent(p.content),
        })),
        stats,
      };
    });

    return NextResponse.json({
      success: true,
      funnels: enriched,
      summary: {
        totalFunnels: funnels.length,
        totalPages,
        publishedPages,
        capturedLeads,
      },
    });
  } catch (error) {
    console.error('Failed to fetch funnels:', error);
    return NextResponse.json({ error: 'Failed to fetch funnels' }, { status: 500 });
  }
}
