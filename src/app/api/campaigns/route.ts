import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { sessionTenantId } from '@/lib/auth/tenant';
import { requirePermission } from '@/lib/auth/session-guard';
import { parseCampaignCreate } from '@/lib/crm/validate';

export async function GET() {
  const auth = await requirePermission('campaigns', 'read');
  if (auth instanceof NextResponse) return auth;

  // BUGFIX: this used to be `where: { tenantId: session.brokerageId }`, which
  // compares a Tenant.id column against a Brokerage.id value — different id
  // spaces, so the query matched nothing and campaigns silently showed as empty.
  // The tenant must be resolved through the brokerage (see lib/auth/tenant.ts).
  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const campaigns = await prisma.campaign.findMany({
      where: { tenantId },
      include: {
        steps: { orderBy: { orderIndex: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ campaigns });
  } catch (error) {
    console.error('Error fetching campaigns:', error);
    return NextResponse.json(
      { error: 'Failed to fetch campaigns' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('campaigns', 'create');
  if (auth instanceof NextResponse) return auth;

  // Same wrong-id-space bug as GET: the created campaign was written with the
  // brokerage id in a tenant column, so it was invisible to every later query.
  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = parseCampaignCreate(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { name, status, steps } = parsed.value;

    const campaign = await prisma.campaign.create({
      data: {
        name,
        status,
        tenantId,
        steps: {
          create: steps.map((s, i) => ({
            type: s.type,
            content: s.content,
            delayHours: s.delayHours,
            orderIndex: i,
          })),
        },
      },
      include: { steps: { orderBy: { orderIndex: 'asc' } } },
    });

    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error) {
    console.error('Error creating campaign:', error);
    return NextResponse.json(
      { error: 'Failed to create campaign' },
      { status: 500 }
    );
  }
}
