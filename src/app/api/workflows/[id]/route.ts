import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { isValidRouteId } from '@/lib/workflows/parse-prompt';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('workflows', 'update');
  if (auth instanceof NextResponse) return auth;

  try {
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    if (!isValidRouteId(id)) {
      return NextResponse.json({ error: 'Invalid workflow id' }, { status: 400 });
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

    const { name, isActive } = body as { name?: unknown; isActive?: unknown };
    const data: { name?: string; isActive?: boolean } = {};

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return NextResponse.json({ error: 'name must be a non-empty string' }, { status: 400 });
      }
      if (name.trim().length > 200) {
        return NextResponse.json({ error: 'name must be 200 characters or fewer' }, { status: 400 });
      }
      data.name = name.trim();
    }

    if (isActive !== undefined) {
      if (typeof isActive !== 'boolean') {
        return NextResponse.json({ error: 'isActive must be a boolean' }, { status: 400 });
      }
      data.isActive = isActive;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: 'Provide at least one field to update (name or isActive)' },
        { status: 400 }
      );
    }

    const existing = await prisma.workflow.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
    }

    const workflow = await prisma.workflow.update({
      where: { id },
      data,
      include: { triggers: true, actions: true },
    });

    return NextResponse.json({ success: true, workflow });
  } catch (error) {
    console.error('Error updating workflow:', error);
    return NextResponse.json({ error: 'Failed to update workflow' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('workflows', 'delete');
  if (auth instanceof NextResponse) return auth;

  try {
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    if (!isValidRouteId(id)) {
      return NextResponse.json({ error: 'Invalid workflow id' }, { status: 400 });
    }

    const existing = await prisma.workflow.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
    }

    await prisma.workflow.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting workflow:', error);
    return NextResponse.json({ error: 'Failed to delete workflow' }, { status: 500 });
  }
}
