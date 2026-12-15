import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

// M6 — direct mail templates. Ownership is `agentId` (same as ReminderRule/SavedReport).
// `session.agentId` is optional; guarded explicitly so Prisma never drops the filter.

export async function GET() {
  const auth = await requirePermission('campaigns', 'read');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  if (!session.agentId) {
    return NextResponse.json({ error: 'A session with an agent is required' }, { status: 401 });
  }

  try {
    const templates = await prisma.mailTemplate.findMany({
      where: { agentId: session.agentId },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ templates });
  } catch (error) {
    console.error('Error fetching mail templates:', error);
    return NextResponse.json({ error: 'Failed to fetch templates' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('campaigns', 'create');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  if (!session.agentId) {
    return NextResponse.json({ error: 'A session with an agent is required' }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { name, kind, subject, body: mailBody } = body as {
    name?: string;
    kind?: string;
    subject?: string | null;
    body?: string;
  };

  if (!name || typeof name !== 'string' || !name.trim()) {
    return NextResponse.json({ error: 'name is required' }, { status: 400 });
  }
  if (!mailBody || typeof mailBody !== 'string' || !mailBody.trim()) {
    return NextResponse.json({ error: 'body is required' }, { status: 400 });
  }
  if (kind !== undefined && !['letter', 'postcard'].includes(kind)) {
    return NextResponse.json({ error: 'kind must be letter or postcard' }, { status: 400 });
  }

  try {
    const template = await prisma.mailTemplate.create({
      data: {
        agentId: session.agentId,
        name: name.trim(),
        kind: kind ?? 'letter',
        subject: subject?.trim() || null,
        body: mailBody.trim(),
      },
    });
    return NextResponse.json({ template }, { status: 201 });
  } catch (error) {
    console.error('Error creating mail template:', error);
    return NextResponse.json({ error: 'Failed to create template' }, { status: 500 });
  }
}
