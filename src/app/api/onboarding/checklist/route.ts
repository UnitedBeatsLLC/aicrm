import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requireBrokerageSession } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { computeSetupChecklist } from '@/lib/onboarding/checklist';
import { resolveResendApiKey } from '@/lib/delivery/credentials';

/**
 * GET /api/onboarding/checklist — HubSpot-style setup checklist (parity S8).
 *
 * WHY THIS EXISTS: the shell had a feature tour (`OnboardingTour`) but nothing
 * that told a new account what to actually do first. S8 in the parity matrix
 * was "absent entirely". The computation is pure and unit-tested in
 * `src/lib/onboarding/checklist.ts`; this route only gathers the five facts
 * from the tenant's real rows and returns the derived view.
 *
 * Scoping (same discipline as `/api/insights/automation`): Contact/Workflow/
 * Campaign hang off `tenantId`, Task off `agent.brokerageId`, Property off
 * `brokerageId`. Never take a tenant id from the client.
 */
export async function GET() {
  const auth = await requireBrokerageSession();
  if (auth instanceof NextResponse) return auth;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const [contactCount, taskCount, propertyCount, workflowCount, campaignCount, emailKey] =
      await Promise.all([
        prisma.contact.count({ where: { tenantId } }),
        prisma.task.count({ where: { agent: { brokerageId: auth.session.brokerageId } } }),
        prisma.property.count({ where: { brokerageId: auth.session.brokerageId } }),
        prisma.workflow.count({ where: { tenantId } }),
        prisma.campaign.count({ where: { tenantId } }),
        // Presence-only. A configured key does not prove a send works — the
        // checklist copy says so. See `credentials.ts` for the env-then-vault rule.
        resolveResendApiKey(),
      ]);

    const result = computeSetupChecklist({
      contactCount,
      taskCount,
      propertyCount,
      automationCount: workflowCount + campaignCount,
      hasEmailKey: Boolean(emailKey),
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('Setup checklist error:', error);
    return NextResponse.json({ error: 'Failed to compute setup checklist' }, { status: 500 });
  }
}
