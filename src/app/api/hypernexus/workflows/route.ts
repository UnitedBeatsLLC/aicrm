import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { triggerWorkflows, TRIGGER_EVENTS } from '@/lib/hypernexus/workflows';
import {
  parseWorkflowCreate,
  parseWorkflowTest,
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

export async function GET() {
  const auth = await requirePermission('workflows', 'read');

  if (auth instanceof NextResponse) return auth;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const workflows = await prisma.workflow.findMany({
      where: { tenantId },
      include: {
        triggers: true,
        actions: true,
        executions: {
          select: { id: true, executedAt: true },
          orderBy: { executedAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      workflows: workflows.map((w) => formatWorkflow(w)),
      triggerEvents: TRIGGER_EVENTS,
    });
  } catch (error) {
    console.error('Error fetching workflows:', error);
    return NextResponse.json(
      { error: 'Failed to fetch workflows' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('workflows', 'manage');

  if (auth instanceof NextResponse) return auth;

  const session = auth.session;

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = parseWorkflowCreate(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { name, description, triggerEvent, triggerCondition, actions, status } =
      parsed.value;

    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const missingStageId = await verifyActionStageIds(actions, session.brokerageId);
    if (missingStageId) {
      return NextResponse.json({ error: 'Pipeline stage not found' }, { status: 404 });
    }

    const workflow = await prisma.workflow.create({
      data: {
        tenantId,
        name,
        description,
        isActive: status === 'active',
        triggers: {
          create: [
            {
              type: triggerEvent,
              ...(triggerCondition
                ? { config: triggerCondition as unknown as Prisma.InputJsonValue }
                : {}),
            },
          ],
        },
        actions: {
          create: actions.map((a) => {
            const { type, ...config } = a;
            return {
              type,
              config: config as unknown as Prisma.InputJsonValue,
            };
          }),
        },
      },
      include: { triggers: true, actions: true },
    });

    return NextResponse.json(
      { workflow: formatWorkflow({ ...workflow, executions: [] }) },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating workflow:', error);
    return NextResponse.json(
      { error: 'Failed to create workflow' },
      { status: 500 }
    );
  }
}

/**
 * Test a workflow against a sample payload (without persisting side effects).
 */
export async function PATCH(request: NextRequest) {
  const auth = await requirePermission('workflows', 'manage');

  if (auth instanceof NextResponse) return auth;

  const session = auth.session;

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = parseWorkflowTest(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { triggerEvent, contactId, leadId, data } = parsed.value;

    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (contactId) {
      const contact = await prisma.contact.findFirst({
        where: { id: contactId, tenantId },
        select: { id: true },
      });
      if (!contact) {
        return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
      }
    }

    if (leadId) {
      const lead = await prisma.lead.findFirst({
        where: {
          id: leadId,
          OR: [
            { contact: { tenantId } },
            { pipeline: { brokerageId: session.brokerageId } },
          ],
        },
        select: { id: true },
      });
      if (!lead) {
        return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
      }
    }

    // Only test with provided actions/condition — never persist
    const result = await triggerWorkflows({
      event: triggerEvent,
      brokerageId: session.brokerageId,
      contactId: contactId ?? undefined,
      leadId: leadId ?? undefined,
      data,
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error testing workflow:', error);
    return NextResponse.json(
      { error: 'Failed to test workflow' },
      { status: 500 }
    );
  }
}
