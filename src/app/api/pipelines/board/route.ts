import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';

/**
 * Returns leads organized by pipeline stage for the kanban board.
 *
 * Supports optional `?pipelineId=` selection (strictly brokerage-scoped).
 * When omitted, prefers the brokerage's default pipeline and falls back to
 * the oldest pipeline in the brokerage so non-default pipelines created via
 * /api/pipelines or setup templates still render on the board.
 */
export async function GET(request: NextRequest) {
  const auth = await requirePermission('pipeline', 'read');
  if (auth instanceof NextResponse) return auth;
  const { session } = auth;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const requestedPipelineId = searchParams.get('pipelineId')?.trim() || null;

  try {
    const brokeragePipelines = await prisma.pipeline.findMany({
      where: { brokerageId: session.brokerageId },
      select: { id: true, name: true, isDefault: true },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });

    let targetPipelineId: string | null = null;
    if (requestedPipelineId) {
      const match = brokeragePipelines.find((p) => p.id === requestedPipelineId);
      if (!match) {
        return NextResponse.json({ error: 'Pipeline not found' }, { status: 404 });
      }
      targetPipelineId = match.id;
    } else if (brokeragePipelines.length > 0) {
      targetPipelineId = brokeragePipelines[0].id;
    }

    if (!targetPipelineId) {
      return NextResponse.json({ stages: [], pipeline: null, pipelines: [] });
    }

    const pipeline = await prisma.pipeline.findFirst({
      where: { id: targetPipelineId, brokerageId: session.brokerageId },
      include: {
        stages: {
          orderBy: { order: 'asc' },
          include: {
            leads: {
              where: { contact: { tenantId } },
              include: {
                contact: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                    phone: true,
                  },
                },
              },
              orderBy: { updatedAt: 'desc' },
            },
          },
        },
      },
    });

    if (!pipeline) {
      return NextResponse.json({ stages: [], pipeline: null, pipelines: brokeragePipelines });
    }

    return NextResponse.json({
      pipeline: { id: pipeline.id, name: pipeline.name },
      pipelines: brokeragePipelines,
      stages: pipeline.stages.map((stage) => ({
        id: stage.id,
        name: stage.name,
        color: stage.color,
        order: stage.order,
        leads: stage.leads.map((lead) => ({
          id: lead.id,
          status: lead.status,
          score: lead.score,
          budgetMin: lead.budgetMin,
          budgetMax: lead.budgetMax,
          timeline: lead.timeline,
          contact: lead.contact,
        })),
      })),
    });
  } catch (error) {
    console.error('Error fetching kanban board:', error);
    return NextResponse.json(
      { error: 'Failed to fetch kanban board' },
      { status: 500 }
    );
  }
}
