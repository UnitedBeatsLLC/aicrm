import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { computeOperationalReport } from '@/lib/reporting/operational';

/**
 * GET /api/insights/accountability — BoomTown-style operational reporting.
 *
 * R4 agent accountability + R5 follow-up compliance, computed from `Task` rows
 * only (the sole model with `agentId`). Definitions and honesty caveats live in
 * `src/lib/reporting/operational.ts` — do not widen the input to
 * Activity/Communication without adding a real author column first.
 *
 * Query: `days` (default 30, clamped 1–365) bounds the completion-timeliness
 * window. Point-in-time counts (open / overdue / dueToday) ignore it.
 */
export async function GET(request: NextRequest) {
  const auth = await requirePermission('reports', 'read');
  if (auth instanceof NextResponse) return auth;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rawDays = new URL(request.url).searchParams.get('days');
  const parsed = Number.parseInt(rawDays ?? '30', 10);
  const days = Number.isFinite(parsed) ? Math.min(365, Math.max(1, parsed)) : 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const asOf = new Date();

  try {
    // Task is agent-scoped and hangs off brokerage — same resolver as the rest
    // of the app. Never take tenant/brokerage from the client.
    const [tasks, agents] = await Promise.all([
      prisma.task.findMany({
        where: { agent: { brokerageId: auth.session.brokerageId } },
        select: {
          agentId: true,
          status: true,
          type: true,
          dueDate: true,
          updatedAt: true,
        },
      }),
      prisma.agent.findMany({
        where: { brokerageId: auth.session.brokerageId },
        select: {
          id: true,
          user: { select: { name: true, email: true } },
        },
      }),
    ]);

    const report = computeOperationalReport({
      tasks: tasks.map((t) => ({
        agentId: t.agentId,
        status: t.status,
        type: t.type,
        dueDate: t.dueDate,
        updatedAt: t.updatedAt,
      })),
      agents: agents.map((a) => ({
        agentId: a.id,
        name: a.user?.name ?? null,
        email: a.user?.email ?? null,
      })),
      asOf,
      since,
    });

    return NextResponse.json({
      ...report,
      windowDays: days,
    });
  } catch (error) {
    console.error('Accountability report error:', error);
    return NextResponse.json({ error: 'Failed to compute accountability report' }, { status: 500 });
  }
}
