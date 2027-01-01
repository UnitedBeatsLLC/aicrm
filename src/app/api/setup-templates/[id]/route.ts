import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { parseBundle, summarizeBundle } from '@/lib/provisioning/bundle';
import { isValidRouteId } from '@/lib/crm/validate';

/** GET /api/setup-templates/[id] — one template with its full bundle. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requirePermission('settings', 'read');
  if (guard instanceof NextResponse) return guard;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid template ID' }, { status: 400 });
  }

  try {
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const template = await prisma.setupTemplate.findFirst({
      where: { id, tenantId },
      select: { id: true, name: true, description: true, payload: true, createdAt: true, updatedAt: true },
    });
    if (!template) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }

    const parsed = parseBundle(template.payload);
    return NextResponse.json({
      template: {
        id: template.id,
        name: template.name,
        description: template.description,
        createdAt: template.createdAt,
        updatedAt: template.updatedAt,
        summary: parsed.ok ? summarizeBundle(parsed.bundle) : null,
        invalid: parsed.ok ? null : parsed.error,
        payload: template.payload,
      },
    });
  } catch (error) {
    console.error('Error fetching setup template:', error);
    return NextResponse.json({ error: 'Failed to load template' }, { status: 500 });
  }
}

/** DELETE /api/setup-templates/[id] — remove a saved bundle. */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requirePermission('settings', 'delete');
  if (guard instanceof NextResponse) return guard;

  const { id } = await params;
  if (!isValidRouteId(id)) {
    return NextResponse.json({ error: 'Invalid template ID' }, { status: 400 });
  }

  try {
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const existing = await prisma.setupTemplate.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }

    await prisma.setupTemplate.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error deleting setup template:', error);
    return NextResponse.json({ error: 'Failed to delete template' }, { status: 500 });
  }
}
