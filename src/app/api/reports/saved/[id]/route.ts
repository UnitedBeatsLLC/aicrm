import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { isValidRouteId, parseSavedReportPatch } from '@/lib/crm/validate';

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
    return NextResponse.json({ error: 'No agent profile' }, { status: 401 });
  }

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid report ID' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = parseSavedReportPatch(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const existing = await loadOwnedReport(id, agentId);
    if (!existing) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }

    const data: Prisma.SavedReportUpdateInput = {};
    if (parsed.value.name !== undefined) data.name = parsed.value.name;
    if (parsed.value.config !== undefined) {
      data.config = parsed.value.config as unknown as Prisma.InputJsonValue;
    }

    const report = await prisma.savedReport.update({
      where: { id: existing.id },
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
  } catch (error) {
    console.error('Error updating saved report:', error);
    return NextResponse.json({ error: 'Failed to update report' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('reports', 'delete');
  if (auth instanceof NextResponse) return auth;

  const agentId = auth.session.agentId;
  if (!agentId) {
    return NextResponse.json({ error: 'No agent profile' }, { status: 401 });
  }

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid report ID' }, { status: 400 });
  }
  try {
    const existing = await loadOwnedReport(id, agentId);
    if (!existing) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }

    await prisma.savedReport.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error deleting saved report:', error);
    return NextResponse.json({ error: 'Failed to delete report' }, { status: 500 });
  }
}
