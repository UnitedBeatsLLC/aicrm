import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { triggerWorkflows } from '@/lib/hypernexus/workflows';
import { isValidRouteId, parseLeadPatch } from '@/lib/crm/validate';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('leads', 'update');
  if (auth instanceof NextResponse) return auth;
  const { session } = auth;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid lead id' }, { status: 400 });
  }

  try {
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = parseLeadPatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const patch = parsed.value;

    const lead = await prisma.lead.findUnique({
      where: { id },
      include: {
        contact: { select: { tenantId: true, id: true } },
        stage: { select: { id: true, pipelineId: true } },
      },
    });

    if (!lead || lead.contact.tenantId !== tenantId) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    const updateData: Record<string, unknown> = {};
    let resolvedStagePipelineId: string | null = null;

    if (patch.stageId !== undefined) {
      if (patch.stageId === null) {
        updateData.stageId = null;
      } else {
        const stage = await prisma.pipelineStage.findUnique({
          where: { id: patch.stageId },
          include: { pipeline: { select: { id: true, brokerageId: true } } },
        });
        if (!stage || stage.pipeline.brokerageId !== session.brokerageId) {
          return NextResponse.json(
            { error: 'Pipeline stage not found in your brokerage' },
            { status: 400 }
          );
        }
        updateData.stageId = stage.id;
        resolvedStagePipelineId = stage.pipelineId;
      }
    }

    if (patch.pipelineId !== undefined) {
      if (patch.pipelineId === null) {
        if (resolvedStagePipelineId !== null) {
          return NextResponse.json(
            { error: 'Cannot assign a stage without a pipeline' },
            { status: 400 }
          );
        }
        updateData.pipelineId = null;
        if (patch.stageId === undefined) {
          updateData.stageId = null;
        }
      } else {
        const pipeline = await prisma.pipeline.findUnique({
          where: { id: patch.pipelineId },
          select: { id: true, brokerageId: true },
        });
        if (!pipeline || pipeline.brokerageId !== session.brokerageId) {
          return NextResponse.json(
            { error: 'Pipeline not found in your brokerage' },
            { status: 400 }
          );
        }
        if (resolvedStagePipelineId !== null && resolvedStagePipelineId !== pipeline.id) {
          return NextResponse.json(
            { error: 'Selected stage does not belong to the specified pipeline' },
            { status: 400 }
          );
        }
        updateData.pipelineId = pipeline.id;
        if (patch.stageId === undefined && lead.stage && lead.stage.pipelineId !== pipeline.id) {
          updateData.stageId = null;
        }
      }
    } else if (resolvedStagePipelineId !== null) {
      updateData.pipelineId = resolvedStagePipelineId;
    }

    if (patch.status !== undefined) updateData.status = patch.status;
    if (patch.score !== undefined) updateData.score = patch.score;
    if (patch.status !== undefined || patch.stageId !== undefined) {
      updateData.lastContacted = new Date();
    }

    const updated = await prisma.lead.update({
      where: { id },
      data: updateData,
      include: {
        stage: true,
        pipeline: true,
      },
    });

    const changes = Object.keys(updateData)
      .filter((k) => k !== 'lastContacted')
      .join(', ');
    const description = changes
      ? `Lead updated: ${changes}${patch.notes ? ` - ${patch.notes}` : ''}`
      : `Lead note: ${patch.notes}`;

    try {
      await prisma.activity.create({
        data: {
          contactId: lead.contact.id,
          type: changes ? 'status_change' : 'note',
          description,
        },
      });
    } catch (activityErr) {
      console.error('Failed to log lead activity:', activityErr);
    }

    try {
      await triggerWorkflows({
        event: 'lead_updated',
        brokerageId: session.brokerageId,
        contactId: lead.contact.id,
        leadId: id,
        data: { status: updated.status, stageId: updated.stageId || '' },
      });
    } catch (wfErr) {
      console.error('Failed to trigger workflows for lead update:', wfErr);
    }

    return NextResponse.json({ lead: updated });
  } catch (error) {
    console.error('Error updating lead:', error);
    return NextResponse.json(
      { error: 'Failed to update lead' },
      { status: 500 }
    );
  }
}
