import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { parseBundle, summarizeBundle, type SetupBundle } from '@/lib/provisioning/bundle';
import { parseSetupTemplateCreate } from '@/lib/crm/validate';

/** Capture the session tenant's current setup as a portable bundle. */
async function snapshotBundle(tenantId: string, brokerageId: string): Promise<SetupBundle> {
  const [tenant, pipelines, workflows, funnels] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { appName: true, logoUrl: true, primaryColor: true },
    }),
    prisma.pipeline.findMany({
      where: { brokerageId },
      include: { stages: { orderBy: { order: 'asc' } } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.workflow.findMany({
      where: { tenantId },
      include: { triggers: true, actions: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.funnel.findMany({
      where: { tenantId },
      include: { pages: true },
      orderBy: { createdAt: 'asc' },
    }),
  ]);

  return {
    settings: {
      appName: tenant?.appName ?? null,
      logoUrl: tenant?.logoUrl ?? null,
      primaryColor: tenant?.primaryColor ?? null,
    },
    pipelines: pipelines.map((p) => ({
      name: p.name,
      isDefault: p.isDefault,
      stages: p.stages.map((s) => ({ name: s.name, order: s.order, color: s.color })),
    })),
    workflows: workflows.map((w) => ({
      name: w.name,
      description: w.description,
      isActive: w.isActive,
      triggers: w.triggers.map((t) => ({ type: t.type, config: t.config })),
      actions: w.actions.map((a) => ({ type: a.type, config: a.config })),
    })),
    // Funnel.domain is @unique and tenant-specific — deliberately not captured.
    funnels: funnels.map((f) => ({
      name: f.name,
      pages: f.pages.map((p) => ({
        name: p.name,
        slug: p.slug,
        content: p.content,
        published: p.published,
      })),
    })),
  };
}

/** GET /api/setup-templates — list the session tenant's saved bundles. */
export async function GET() {
  const guard = await requirePermission('settings', 'read');
  if (guard instanceof NextResponse) return guard;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const templates = await prisma.setupTemplate.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        description: true,
        payload: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      templates: templates.map((t) => {
        const parsed = parseBundle(t.payload);
        return {
          id: t.id,
          name: t.name,
          description: t.description,
          createdAt: t.createdAt,
          updatedAt: t.updatedAt,
          summary: parsed.ok ? summarizeBundle(parsed.bundle) : null,
          invalid: parsed.ok ? null : parsed.error,
        };
      }),
    });
  } catch (error) {
    console.error('Error listing setup templates:', error);
    return NextResponse.json({ error: 'Failed to load setup templates' }, { status: 500 });
  }
}

/**
 * POST /api/setup-templates — save a template.
 * Body: { name, description?, mode: 'snapshot' } to capture the current setup,
 * or { name, description?, payload } to store an explicit bundle.
 */
export async function POST(request: NextRequest) {
  const guard = await requirePermission('settings', 'create');
  if (guard instanceof NextResponse) return guard;
  const session = guard.session;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsedBody = parseSetupTemplateCreate(body);
  if (!parsedBody.ok) {
    return NextResponse.json({ error: parsedBody.error }, { status: 400 });
  }
  const { name, description, mode, payload } = parsedBody.value;

  try {
    let bundle: SetupBundle;
    if (mode === 'snapshot') {
      bundle = await snapshotBundle(tenantId, session.brokerageId);
    } else {
      const parsed = parseBundle(payload);
      if (!parsed.ok) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      bundle = parsed.bundle;
    }

    const template = await prisma.setupTemplate.create({
      data: {
        tenantId,
        name,
        description,
        payload: bundle as unknown as Prisma.InputJsonValue,
      },
      select: { id: true, name: true, description: true, payload: true, createdAt: true, updatedAt: true },
    });

    return NextResponse.json(
      {
        template: {
          id: template.id,
          name: template.name,
          description: template.description,
          createdAt: template.createdAt,
          updatedAt: template.updatedAt,
          summary: summarizeBundle(bundle),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating setup template:', error);
    return NextResponse.json({ error: 'Failed to save setup template' }, { status: 500 });
  }
}
