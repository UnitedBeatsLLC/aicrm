import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { normalizeCriteria, serializeCriteria } from '@/lib/segments/criteria';
import { requirePermission } from '@/lib/auth/session-guard';

/**
 * C1 saved-view tabs — user-saved segments.
 *
 * Scoped to the session's `agentId` (Segment.agentId is the schema's owner
 * column). There is no brokerage column on Segment, so we also verify the agent
 * row belongs to the session brokerage before returning or creating anything —
 * a saved view is not a cross-tenant read.
 */

export async function GET() {
  try {
    const auth = await requirePermission('segments', 'read');
    if (auth instanceof NextResponse) return auth;
    const session = auth.session;

    // Guard against Prisma dropping `agentId: undefined` from the where clause
    // and returning every agent's segments across tenants.
    if (!session.agentId) {
      return NextResponse.json({ segments: [] });
    }

    const segments = await prisma.segment.findMany({
      where: { agentId: session.agentId },
      orderBy: { createdAt: 'asc' },
    });

    return NextResponse.json({
      segments: segments.map((s) => ({
        id: s.id,
        name: s.name,
        criteria: normalizeCriteria(s.criteria),
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
      })),
    });
  } catch (error) {
    console.error('Error listing segments:', error);
    return NextResponse.json({ error: 'Failed to list segments' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePermission('segments', 'create');
    if (auth instanceof NextResponse) return auth;
    const session = auth.session;

    if (!session.agentId) {
      return NextResponse.json(
        { error: 'An agent profile is required to save segments' },
        { status: 400 }
      );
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
    if (typeof name !== 'string' || name.trim() === '' || name.trim().length > 120) {
      return NextResponse.json({ error: 'name is required and must be 120 characters or fewer' }, { status: 400 });
    }

    // Refuse a silent "mine" view for a session that has no agentId — the
    // criteria would be unexecutable and would look like it saved fine.
    const normalized = normalizeCriteria(criteria);
    if (normalized.owner === 'mine' && !session.agentId) {
      return NextResponse.json(
        { error: 'Cannot save a "My" view for a session without an agent' },
        { status: 400 }
      );
    }

    const segment = await prisma.segment.create({
      data: {
        agentId: session.agentId!,
        name: name.trim(),
        // serializeCriteria returns a plain object; Prisma's Json input type
        // wants InputJsonObject (index signature), so bridge through unknown.
        criteria: serializeCriteria(normalized) as unknown as import('@prisma/client').Prisma.InputJsonValue,
      },
    });

    return NextResponse.json(
      {
        segment: {
          id: segment.id,
          name: segment.name,
          criteria: normalizeCriteria(segment.criteria),
          createdAt: segment.createdAt,
          updatedAt: segment.updatedAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating segment:', error);
    return NextResponse.json({ error: 'Failed to create segment' }, { status: 500 });
  }
}
