import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { normalizeCriteria, serializeCriteria } from '@/lib/segments/criteria';
import { isValidRouteId } from '@/lib/workflows/parse-prompt';

/**
 * C1 saved-view tabs — update / delete a user-saved segment.
 *
 * Ownership is `Segment.agentId === session.agentId`. We never accept an
 * agentId from the client; the session is the only source of ownership.
 */

async function loadOwnedSegment(id: string, agentId: string) {
  return prisma.segment.findFirst({
    where: { id, agentId },
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requirePermission('segments', 'update');
    if (auth instanceof NextResponse) return auth;
    const session = auth.session;
    if (!session.agentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;
    if (!isValidRouteId(id)) {
      return NextResponse.json({ error: 'Invalid segment id' }, { status: 400 });
    }

    const existing = await loadOwnedSegment(id, session.agentId);
    if (!existing) {
      return NextResponse.json({ error: 'Segment not found' }, { status: 404 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Request body must be a JSON object' }, { status: 400 });
    }
    const { name, criteria } = body as { name?: unknown; criteria?: unknown };

    const data: { name?: string; criteria?: import('@prisma/client').Prisma.InputJsonValue } = {};
    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim() === '' || name.trim().length > 120) {
        return NextResponse.json(
          { error: 'name must be a non-empty string (120 characters or fewer)' },
          { status: 400 }
        );
      }
      data.name = name.trim();
    }
    if (criteria !== undefined) {
      const normalized = normalizeCriteria(criteria);
      if (normalized.owner === 'mine' && !session.agentId) {
        return NextResponse.json(
          { error: 'Cannot save a "My" view for a session without an agent' },
          { status: 400 }
        );
      }
      data.criteria = serializeCriteria(normalized) as unknown as import('@prisma/client').Prisma.InputJsonValue;
    }

    const segment = await prisma.segment.update({ where: { id }, data });

    return NextResponse.json({
      segment: {
        id: segment.id,
        name: segment.name,
        criteria: normalizeCriteria(segment.criteria),
        createdAt: segment.createdAt,
        updatedAt: segment.updatedAt,
      },
    });
  } catch (error) {
    console.error('Error updating segment:', error);
    return NextResponse.json({ error: 'Failed to update segment' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requirePermission('segments', 'delete');
    if (auth instanceof NextResponse) return auth;
    const session = auth.session;
    if (!session.agentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;
    if (!isValidRouteId(id)) {
      return NextResponse.json({ error: 'Invalid segment id' }, { status: 400 });
    }

    const existing = await loadOwnedSegment(id, session.agentId);
    if (!existing) {
      return NextResponse.json({ error: 'Segment not found' }, { status: 404 });
    }

    await prisma.segment.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error deleting segment:', error);
    return NextResponse.json({ error: 'Failed to delete segment' }, { status: 500 });
  }
}
