import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

/**
 * R6 saved reports — server-side persistence for custom-report configs.
 *
 * Scoped to the session's `agentId` (SavedReport.agentId is the owner column).
 * The `config` JSON holds `{ dimension, metric, days }` — the same shape the
 * CustomReportBuilder already produces.
 *
 * Auth: `requirePermission('reports', ...)` — read for GET, create for POST.
 */

export async function GET() {
  const auth = await requirePermission('reports', 'read');
  if (auth instanceof NextResponse) return auth;

  const agentId = auth.session.agentId;
  if (!agentId) {
    return NextResponse.json({ error: 'No agent profile' }, { status: 400 });
  }

  const reports = await prisma.savedReport.findMany({
    where: { agentId },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      name: true,
      config: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({ reports });
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('reports', 'create');
  if (auth instanceof NextResponse) return auth;

  const agentId = auth.session.agentId;
  if (!agentId) {
    return NextResponse.json({ error: 'No agent profile' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { name, config } = (body ?? {}) as { name?: string; config?: unknown };

  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return NextResponse.json({ error: 'name is required' }, { status: 400 });
  }
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    return NextResponse.json({ error: 'config must be an object' }, { status: 400 });
  }

  // Validate config shape: { dimension, metric, days }
  const { dimension, metric, days } = config as Record<string, unknown>;
  if (typeof dimension !== 'string' || typeof metric !== 'string') {
    return NextResponse.json({ error: 'config.dimension and config.metric must be strings' }, { status: 400 });
  }

  const cleanConfig = {
    dimension,
    metric,
    days: typeof days === 'number' && days > 0 ? days : 30,
  };

  const report = await prisma.savedReport.create({
    data: {
      agentId,
      name: name.trim(),
      config: cleanConfig as object,
    },
    select: {
      id: true,
      name: true,
      config: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({ report }, { status: 201 });
}
