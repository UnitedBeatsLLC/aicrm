import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

/**
 * R6 saved reports — update / delete a single saved report.
 *
 * Ownership is `SavedReport.agentId === session.agentId`. We never accept an
 * agentId from the client; the session is the only source of ownership.
 */

async function loadOwnedReport(id: string, agentId: string) {
  return prisma.savedReport.findFirst({
    where: { id, agentId },
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('reports', 'update');
  if (auth instanceof NextResponse) return auth;

  const agentId = auth.session.agentId;
  if (!agentId) {
    return NextResponse.json({ error: 'No agent profile' }, { status: 400 });
  }

  const { id } = await params;
  const existing = await loadOwnedReport(id, agentId);
  if (!existing) {
    return NextResponse.json({ error: 'Report not found' }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { name, config } = (body ?? {}) as { name?: string; config?: unknown };

  const data: Record<string, unknown> = {};
  if (name !== undefined) {
    if (typeof name !== 'string' || name.trim().length === 0) {
      return NextResponse.json({ error: 'name must be a non-empty string' }, { status: 400 });
    }
    data.name = name.trim();
  }
  if (config !== undefined) {
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      return NextResponse.json({ error: 'config must be an object' }, { status: 400 });
    }
    data.config = config;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
  }

  const report = await prisma.savedReport.update({
    where: { id },
    data,
    select: {
      id: true,
      name: true,
      config: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({ report });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('reports', 'delete');
  if (auth instanceof NextResponse) return auth;

  const agentId = auth.session.agentId;
  if (!agentId) {
    return NextResponse.json({ error: 'No agent profile' }, { status: 400 });
  }

  const { id } = await params;
  const existing = await loadOwnedReport(id, agentId);
  if (!existing) {
    return NextResponse.json({ error: 'Report not found' }, { status: 404 });
  }

  await prisma.savedReport.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
