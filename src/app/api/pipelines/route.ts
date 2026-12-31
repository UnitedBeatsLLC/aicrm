import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { parsePipelineCreate } from '@/lib/crm/validate';

export async function GET() {
  const auth = await requirePermission('pipeline', 'read');

  if (auth instanceof NextResponse) return auth;

  const session = auth.session;

  try {
    const pipelines = await prisma.pipeline.findMany({
      where: { brokerageId: session.brokerageId },
      include: {
        stages: { orderBy: { order: 'asc' } },
      },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });

    return NextResponse.json({ pipelines });
  } catch (error) {
    console.error('Error fetching pipelines:', error);
    return NextResponse.json(
      { error: 'Failed to fetch pipelines' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('pipeline', 'create');

  if (auth instanceof NextResponse) return auth;

  const session = auth.session;

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = parsePipelineCreate(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { name, stages } = parsed.value;

    const existing = await prisma.pipeline.findFirst({
      where: { brokerageId: session.brokerageId, name },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: 'A pipeline with this name already exists' },
        { status: 409 }
      );
    }

    const existingCount = await prisma.pipeline.count({
      where: { brokerageId: session.brokerageId },
    });

    const pipeline = await prisma.pipeline.create({
      data: {
        name,
        brokerageId: session.brokerageId,
        isDefault: existingCount === 0,
        stages: {
          create: stages.map((s, i) => ({
            name: s.name,
            color: s.color,
            order: i,
          })),
        },
      },
      include: { stages: { orderBy: { order: 'asc' } } },
    });

    return NextResponse.json({ pipeline }, { status: 201 });
  } catch (error) {
    console.error('Error creating pipeline:', error);
    return NextResponse.json(
      { error: 'Failed to create pipeline' },
      { status: 500 }
    );
  }
}
