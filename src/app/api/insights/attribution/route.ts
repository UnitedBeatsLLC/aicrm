import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { computeAttribution, type ContactFact } from '@/lib/reporting/attribution';

/**
 * GET /api/insights/attribution — R3 source / attribution reporting.
 *
 * "What marketing actually works": contacts grouped by `Contact.source`, with
 * lead-to-close conversion per bucket. Definitions and honesty caveats live in
 * `src/lib/reporting/attribution.ts` — the pure compute does no time math;
 * the date range is applied here on `Contact.createdAt` (caveat 4).
 *
 * Query: `days` (default 90, clamped 1–365) bounds `Contact.createdAt`.
 * Tenant scoping follows the other insights routes: session -> brokerage ->
 * tenant. Never take tenant/brokerage from the client.
 */
export async function GET(request: NextRequest) {
  const auth = await requirePermission('reports', 'read');
  if (auth instanceof NextResponse) return auth;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rawDays = new URL(request.url).searchParams.get('days');
  const parsed = Number.parseInt(rawDays ?? '90', 10);
  const days = Number.isFinite(parsed) ? Math.min(365, Math.max(1, parsed)) : 90;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  try {
    const contacts = await prisma.contact.findMany({
      where: {
        tenantId,
        createdAt: { gte: since },
      },
      select: {
        source: true,
        createdAt: true,
        leads: {
          select: { status: true },
          take: 1,
        },
      },
    });

    const facts: ContactFact[] = contacts.map((c) => ({
      source: c.source,
      createdAt: c.createdAt,
      leadStatus: c.leads[0]?.status ?? null,
    }));

    const report = computeAttribution(facts);

    return NextResponse.json({
      days,
      since: since.toISOString(),
      ...report,
    });
  } catch (error) {
    console.error('Attribution report error:', error);
    return NextResponse.json(
      { error: 'Failed to compute attribution report' },
      { status: 500 }
    );
  }
}
