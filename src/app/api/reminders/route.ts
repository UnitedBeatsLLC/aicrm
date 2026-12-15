import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { evaluateReminderRules, type ReminderContactLike } from '@/lib/reminders/rules';

// A6 — reminder rules CRUD + missed counts.
// Ownership is `agentId` (same as Segment/SavedReport). The contact slice is the
// session agent's own contacts (`Contact.agentId === session.agentId`) — same
// `mine` semantics as the C1 saved views. `session.agentId` is optional, so it is
// guarded explicitly: Prisma `where: { agentId: undefined }` would drop the filter.

export async function GET() {
  const auth = await requirePermission('tasks', 'read');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  if (!session.agentId) {
    return NextResponse.json(
      { error: 'A session with an agent is required' },
      { status: 401 },
    );
  }

  try {
    const [rules, contacts] = await Promise.all([
      prisma.reminderRule.findMany({
        where: { agentId: session.agentId },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.contact.findMany({
        where: { agentId: session.agentId },
        select: {
          id: true,
          stage: true,
          leads: { select: { lastContacted: true, nextFollowUp: true }, take: 1 },
        },
      }),
    ]);

    const contactsForCompute: ReminderContactLike[] = contacts.map((c) => ({
      id: c.id,
      stage: c.stage,
      lastContacted: c.leads[0]?.lastContacted ?? null,
      nextFollowUp: c.leads[0]?.nextFollowUp ?? null,
    }));

    const evaluated = evaluateReminderRules(
      rules.map((r) => ({ id: r.id, name: r.name, stage: r.stage, days: r.days })),
      contactsForCompute,
    );

    return NextResponse.json({
      rules: rules.map((r) => {
        const hit = evaluated.find((e) => e.ruleId === r.id);
        return {
          ...r,
          missedCount: hit?.missedCount ?? 0,
          missedContactIds: hit?.missedContactIds ?? [],
        };
      }),
    });
  } catch (error) {
    console.error('Error fetching reminder rules:', error);
    return NextResponse.json({ error: 'Failed to fetch reminder rules' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('tasks', 'create');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  if (!session.agentId) {
    return NextResponse.json(
      { error: 'A session with an agent is required' },
      { status: 401 },
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { name, stage, days } = body as {
    name?: string;
    stage?: string | null;
    days?: number;
  };

  if (!name || typeof name !== 'string' || !name.trim()) {
    return NextResponse.json({ error: 'name is required' }, { status: 400 });
  }
  if (days !== undefined && (!Number.isInteger(days) || days < 1)) {
    return NextResponse.json({ error: 'days must be a positive integer' }, { status: 400 });
  }

  try {
    const rule = await prisma.reminderRule.create({
      data: {
        agentId: session.agentId,
        name: name.trim(),
        stage: stage?.trim() || null,
        days: days ?? 3,
      },
    });
    return NextResponse.json({ rule }, { status: 201 });
  } catch (error) {
    console.error('Error creating reminder rule:', error);
    return NextResponse.json({ error: 'Failed to create reminder rule' }, { status: 500 });
  }
}
