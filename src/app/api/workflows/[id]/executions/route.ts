import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { isValidRouteId } from '@/lib/workflows/parse-prompt';

/**
 * GET /api/workflows/[id]/executions — workflow execution log (parity A4).
 *
 * Mirrors `GET /api/campaigns/[id]/executions` for workflows. Returns the
 * execution history plus a simple diagnosis of "why did nothing happen?"
 * (same shape as the campaign diagnosis).
 *
 * Tenant scoping: `sessionTenantId()` resolves the tenant from the session,
 * then the workflow must belong to that tenant.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('workflows', 'read');
  if (auth instanceof NextResponse) return auth;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid workflow id' }, { status: 400 });
  }

  try {
    const workflow = await prisma.workflow.findFirst({
      where: { id, tenantId },
      select: {
        id: true,
        name: true,
        isActive: true,
        triggers: { select: { type: true } },
        actions: { select: { type: true } },
      },
    });

    if (!workflow) {
      return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
    }

    const executions = await prisma.workflowExecutionLog.findMany({
      where: { workflowId: id },
      orderBy: { executedAt: 'desc' },
      take: 50,
      select: {
        id: true,
        actionType: true,
        status: true,
        error: true,
        detail: true,
        executedAt: true,
      },
    });

    // Simple diagnosis — same spirit as campaign execution diagnosis.
    const reasons: string[] = [];
    if (!workflow.isActive) reasons.push('WORKFLOW_INACTIVE');
    if (workflow.triggers.length === 0) reasons.push('NO_TRIGGERS');
    if (workflow.actions.length === 0) reasons.push('NO_ACTIONS');
    if (workflow.isActive && workflow.triggers.length > 0 && workflow.actions.length > 0 && executions.length === 0) {
      reasons.push('NO_EXECUTIONS_YET');
    }

    return NextResponse.json({
      workflow: {
        id: workflow.id,
        name: workflow.name,
        isActive: workflow.isActive,
        triggerTypes: workflow.triggers.map((t) => t.type),
        actionTypes: workflow.actions.map((a) => a.type),
      },
      executions,
      diagnosis: {
        reasons,
        allClear: reasons.length === 0,
      },
    });
  } catch (error) {
    console.error('Error fetching workflow executions:', error);
    return NextResponse.json({ error: 'Failed to fetch workflow executions' }, { status: 500 });
  }
}
