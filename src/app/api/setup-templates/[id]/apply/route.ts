import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { parseBundle, summarizeBundle, type SetupBundle } from '@/lib/provisioning/bundle';
import { isValidRouteId, parseBrandingSettingsStrict } from '@/lib/crm/validate';

type ApplyCounts = {
  settingsApplied: boolean;
  pipelinesCreated: number;
  pipelinesSkipped: number;
  workflowsCreated: number;
  workflowsSkipped: number;
  funnelsCreated: number;
  funnelsSkipped: number;
  pagesCreated: number;
};

/**
 * POST /api/setup-templates/[id]/apply — copy the bundle into the SESSION's
 * own tenant/brokerage. Creates new records; same-named pipelines/workflows/
 * funnels are skipped rather than duplicated, so re-applying is safe.
 *
 * Cross-tenant apply is intentionally not offered: there is no platform-admin
 * role in the W4 matrix to authorize a write into another client's account.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requirePermission('settings', 'manage');
  if (guard instanceof NextResponse) return guard;
  const session = guard.session;

  // Pipelines are brokerage-scoped. `brokerageId` is OPTIONAL on the session —
  // without this guard Prisma would drop the filter and write to the wrong scope.
  if (!session.brokerageId) {
    return NextResponse.json({ error: 'Brokerage session required' }, { status: 401 });
  }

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
      select: { id: true, payload: true },
    });
    if (!template) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }

    const parsed = parseBundle(template.payload);
    if (!parsed.ok) {
      return NextResponse.json({ error: 'Stored bundle is invalid: ' + parsed.error }, { status: 422 });
    }
    const bundle: SetupBundle = parsed.bundle;
    const summary = summarizeBundle(bundle);

    const counts: ApplyCounts = {
      settingsApplied: false,
      pipelinesCreated: 0,
      pipelinesSkipped: 0,
      workflowsCreated: 0,
      workflowsSkipped: 0,
      funnelsCreated: 0,
      funnelsSkipped: 0,
      pagesCreated: 0,
    };

    // --- Settings (branding only). Domain is @unique and rolePermissions are
    // security-sensitive — neither is ever written by an apply.
    if (summary.hasSettings) {
      const strictSettings = parseBrandingSettingsStrict(bundle.settings);
      if (!strictSettings.ok) {
        return NextResponse.json(
          { error: `Stored bundle settings are invalid: ${strictSettings.error}` },
          { status: 422 }
        );
      }
      await prisma.tenant.update({
        where: { id: tenantId },
        data: {
          appName: strictSettings.value.appName,
          logoUrl: strictSettings.value.logoUrl,
          primaryColor: strictSettings.value.primaryColor,
        },
      });
      counts.settingsApplied = true;
    }

    // --- Pipelines + stages (brokerage-scoped).
    for (const p of bundle.pipelines) {
      const existing = await prisma.pipeline.findFirst({
        where: { brokerageId: session.brokerageId, name: p.name },
        select: { id: true },
      });
      if (existing) {
        counts.pipelinesSkipped += 1;
        continue;
      }
      await prisma.pipeline.create({
        data: {
          brokerageId: session.brokerageId,
          name: p.name,
          isDefault: false, // never override the target's default pipeline
          stages: {
            create: p.stages.map((s, i) => ({
              name: s.name,
              order: s.order ?? i,
              color: s.color,
            })),
          },
        },
      });
      counts.pipelinesCreated += 1;
    }

    // --- Workflows + triggers + actions (tenant-scoped).
    for (const w of bundle.workflows) {
      const existing = await prisma.workflow.findFirst({
        where: { tenantId, name: w.name },
        select: { id: true },
      });
      if (existing) {
        counts.workflowsSkipped += 1;
        continue;
      }
      await prisma.workflow.create({
        data: {
          tenantId,
          name: w.name,
          description: w.description,
          isActive: false, // copy is inert until the operator turns it on
          triggers: {
            create: w.triggers.map((t) => ({
              type: t.type,
              config: (t.config ?? undefined) as Prisma.InputJsonValue | undefined,
            })),
          },
          actions: {
            create: w.actions.map((a) => ({
              type: a.type,
              config: (a.config ?? undefined) as Prisma.InputJsonValue | undefined,
            })),
          },
        },
      });
      counts.workflowsCreated += 1;
    }

    // --- Funnels + pages (tenant-scoped). `Funnel.domain` is @unique — never
    // copied, so two tenants can never collide on a funnel domain via a template.
    for (const f of bundle.funnels) {
      const existing = await prisma.funnel.findFirst({
        where: { tenantId, name: f.name },
        select: { id: true },
      });
      if (existing) {
        counts.funnelsSkipped += 1;
        continue;
      }
      await prisma.funnel.create({
        data: {
          tenantId,
          name: f.name,
          pages: {
            create: f.pages.map((p) => ({
              name: p.name,
              slug: p.slug,
              content: (p.content ?? undefined) as Prisma.InputJsonValue | undefined,
              published: false, // copy stays unpublished until reviewed
            })),
          },
        },
      });
      counts.funnelsCreated += 1;
      counts.pagesCreated += f.pages.length;
    }

    return NextResponse.json({ applied: true, summary, counts });
  } catch (error) {
    console.error('Error applying setup template:', error);
    return NextResponse.json({ error: 'Failed to apply template' }, { status: 500 });
  }
}
