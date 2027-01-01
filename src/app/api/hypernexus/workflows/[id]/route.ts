import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import prisma from '@/lib/db/prisma';
import { sessionTenantId } from '@/lib/auth/tenant';
import { requirePermission } from '@/lib/auth/session-guard';
import {
  isValidRouteId,
  parseWorkflowPatch,
  type ParsedWorkflowAction,
} from '@/lib/crm/validate';

type WorkflowWithRelations = {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  triggers?: { id: string; type: string; config: unknown }[];
  actions?: { id: string; type: string; config: unknown }[];
  executions?: { id: string; executedAt: Date }[];
};

function formatWorkflow(w: WorkflowWithRelations) {
  const triggers = w.triggers ?? [];
  const actions = w.actions ?? [];
  const firstTrigger = triggers[0];
  const rawCond = firstTrigger?.config;
  const triggerCondition =
    rawCond && typeof rawCond === 'object' && !Array.isArray(rawCond)
      ? rawCond
      : null;
  return {
    id: w.id,
    tenantId: w.tenantId,
    name: w.name,
    description: w.description,
    isActive: w.isActive,
    status: w.isActive ? 'active' : 'paused',
    triggerEvent: firstTrigger?.type ?? null,
    triggerCondition,
    actions: actions.map((a) => ({
      type: a.type,
      ...(a.config && typeof a.config === 'object' && !Array.isArray(a.config)
        ? (a.config as Record<string, unknown>)
        : {}),
    })),
    triggers,
    runCount: w.executions?.length ?? 0,
    lastRunAt: w.executions?.[0]?.executedAt ?? null,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  };
}

async function verifyActionStageIds(
  actions: ParsedWorkflowAction[],
  brokerageId: string
): Promise<string | null> {
  for (const action of actions) {
    if (!action.stageId) continue;
    const stage = await prisma.pipelineStage.findFirst({
      where: { id: action.stageId, pipeline: { brokerageId } },
      select: { id: true },
    });
    if (!stage) return action.stageId;
  }
  return null;
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('workflows', 'manage');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid workflow id' }, { status: 400 });
  }

  try {
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const existing = await prisma.workflow.findFirst({
      where: { id, tenantId },
      include: { triggers: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = parseWorkflowPatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { name, description, triggerEvent, triggerCondition, actions, status } =
      parsed.value;

    if (actions !== undefined) {
      const missingStageId = await verifyActionStageIds(actions, session.brokerageId);
      if (missingStageId) {
        return NextResponse.json({ error: 'Pipeline stage not found' }, { status: 404 });
      }
    }

    const workflow = await prisma.workflow.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(status !== undefined && { isActive: status === 'active' }),
        ...((triggerEvent !== undefined || triggerCondition !== undefined) && {
          triggers: {
            deleteMany: {},
            create: [
              {
                type:
                  triggerEvent ?? existing.triggers[0]?.type ?? 'communication_received',
                ...(triggerCondition !== undefined
                  ? triggerCondition !== null
                    ? { config: triggerCondition as unknown as Prisma.InputJsonValue }
                    : {}
                  : existing.triggers[0]?.config != null
                    ? { config: existing.triggers[0].config as Prisma.InputJsonValue }
                    : {}),
              },
            ],
          },
        }),
        ...(actions !== undefined && {
          actions: {
            deleteMany: {},
            create: actions.map((a) => {
              const { type, ...config } = a;
              return {
                type,
                config: config as unknown as Prisma.InputJsonValue,
              };
            }),
          },
        }),
      },
      include: {
        triggers: true,
        actions: true,
        executions: {
          select: { id: true, executedAt: true },
          orderBy: { executedAt: 'desc' },
        },
      },
    });

    return NextResponse.json({ workflow: formatWorkflow(workflow) });
  } catch (error) {
    console.error('Error updating workflow:', error);
    return NextResponse.json(
      { error: 'Failed to update workflow' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('workflows', 'manage');
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid workflow id' }, { status: 400 });
  }

  try {
    // Tenant comes from the shared resolver (session -> brokerage -> tenant) and
    // fails CLOSED. The old inline lookup fell back to '' on failure, which either
    // matched orphaned rows or silently created them. See src/lib/auth/tenant.ts.
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const existing = await prisma.workflow.findFirst({
      where: { id, tenantId: tenantId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
    }

    await prisma.workflow.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting workflow:', error);
    return NextResponse.json(
      { error: 'Failed to delete workflow' },
      { status: 500 }
    );
  }
}
