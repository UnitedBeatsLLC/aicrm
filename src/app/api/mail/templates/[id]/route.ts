import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('campaigns', 'update');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  if (!session.agentId) {
    return NextResponse.json({ error: 'A session with an agent is required' }, { status: 401 });
  }

  const { id } = await params;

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

  if (name !== undefined && (!name || typeof name !== 'string' || !name.trim())) {
    return NextResponse.json({ error: 'name must be a non-empty string' }, { status: 400 });
  }
  if (kind !== undefined && !['letter', 'postcard'].includes(kind)) {
    return NextResponse.json({ error: 'kind must be letter or postcard' }, { status: 400 });
  }
  if (mailBody !== undefined && (!mailBody || typeof mailBody !== 'string' || !mailBody.trim())) {
    return NextResponse.json({ error: 'body must be a non-empty string' }, { status: 400 });
  }

  const existing = await prisma.mailTemplate.findFirst({
    where: { id, agentId: session.agentId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Template not found' }, { status: 404 });
  }

  const data: Record<string, unknown> = {};
  if (name !== undefined) data.name = name.trim();
  if (kind !== undefined) data.kind = kind;
  if (subject !== undefined) data.subject = subject?.trim() || null;
  if (mailBody !== undefined) data.body = mailBody.trim();

  try {
    const template = await prisma.mailTemplate.update({ where: { id }, data });
    return NextResponse.json({ template });
  } catch (error) {
    console.error('Error updating mail template:', error);
    return NextResponse.json({ error: 'Failed to update template' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('campaigns', 'delete');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;

  if (!session.agentId) {
    return NextResponse.json({ error: 'A session with an agent is required' }, { status: 401 });
  }

  const { id } = await params;

  const existing = await prisma.mailTemplate.findFirst({
    where: { id, agentId: session.agentId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Template not found' }, { status: 404 });
  }

  try {
    await prisma.mailTemplate.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting mail template:', error);
    return NextResponse.json({ error: 'Failed to delete template' }, { status: 500 });
  }
}
