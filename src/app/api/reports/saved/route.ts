import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { parseSavedReportCreate } from '@/lib/crm/validate';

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

  try {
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
  } catch (error) {
    console.error('Error fetching saved reports:', error);
    return NextResponse.json({ error: 'Failed to fetch saved reports' }, { status: 500 });
  }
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

  const parsed = parseSavedReportCreate(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const report = await prisma.savedReport.create({
      data: {
        agentId,
        name: parsed.value.name,
        config: parsed.value.config as unknown as Prisma.InputJsonValue,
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
  } catch (error) {
    console.error('Error creating saved report:', error);
    return NextResponse.json({ error: 'Failed to save report' }, { status: 500 });
  }
}
