import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import {
  computeCustomReport,
  REPORT_DIMENSIONS,
  REPORT_METRICS,
  type ReportFact,
  type ReportDimension,
  type ReportMetric,
} from '@/lib/reporting/custom-report';

/**
 * GET /api/insights/custom-report — R6 custom report builder.
 *
 * "Answer a question we didn't anticipate": group contacts by a chosen
 * dimension and compute a chosen metric over a date range. Definitions and
 * honesty caveats live in `src/lib/reporting/custom-report.ts`.
 *
 * Query: `dimension` (source|stage|agent|leadStatus), `metric`
 * (contacts|leads|hot|won|lost|winRate), `days` (default 90, clamped 1–365).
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

  let params: URLSearchParams;
  try {
    params = new URL(request.url).searchParams;
  } catch {
    return NextResponse.json({ error: 'Invalid request URL' }, { status: 400 });
  }

  const dimensionRaw = params.get('dimension') ?? 'source';
  if (!REPORT_DIMENSIONS.includes(dimensionRaw as ReportDimension)) {
    return NextResponse.json(
      { error: `Invalid dimension. Use one of: ${REPORT_DIMENSIONS.join(', ')}` },
      { status: 400 }
    );
  }
  const dimension = dimensionRaw as ReportDimension;

  const metricRaw = params.get('metric') ?? 'contacts';
  if (!REPORT_METRICS.includes(metricRaw as ReportMetric)) {
    return NextResponse.json(
      { error: `Invalid metric. Use one of: ${REPORT_METRICS.join(', ')}` },
      { status: 400 }
    );
  }
  const metric = metricRaw as ReportMetric;

  const rawDays = params.get('days');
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
        stage: true,
        agentId: true,
        createdAt: true,
        leads: {
          select: { status: true },
          take: 1,
        },
      },
    });

    const facts: ReportFact[] = contacts.map((c) => ({
      source: c.source,
      stage: c.stage,
      agentId: c.agentId,
      leadStatus: c.leads[0]?.status ?? null,
      createdAt: c.createdAt,
    }));

    // Agent display names for the `agent` dimension (caveat 4: key is always
    // Contact.agentId -> AgentProfile.id; managerAgentId is NOT folded in).
    // Scoped strictly to the authenticated session's brokerageId.
    let agentNames: Map<string, string> | undefined;
    if (dimension === 'agent') {
      const agents = await prisma.agentProfile.findMany({
        where: { brokerageId: auth.session.brokerageId },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      });
      agentNames = new Map(
        agents.map((a) => [
          a.id,
          [a.firstName, a.lastName].filter(Boolean).join(' ') || a.email || a.id,
        ])
      );
    }

    const report = computeCustomReport(facts, dimension, metric, agentNames);

    return NextResponse.json({
      days,
      since: since.toISOString(),
      ...report,
    });
  } catch (error) {
    console.error('Custom report error:', error);
    return NextResponse.json(
      { error: 'Failed to compute custom report' },
      { status: 500 }
    );
  }
}
