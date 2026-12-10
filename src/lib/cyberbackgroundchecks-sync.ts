// ─── CyberBackgroundChecks Enrichment Pipeline ─────────────────────────────
//
// Enriches CRM contacts/leads using cyberbackgroundchecks.com. Because the
// source site has no public API (Cloudflare bot wall), enrichment is best
// understood as:
//   - generating deep links for operator-assisted lookup, and
//   - storing any findings returned by `lookupPerson` (or pasted back) as
//     structured public records + an activity note.
//
// Never fabricates records. If the lookup is blocked, the activity note says
// so explicitly and points the agent at the deep link.
// ───────────────────────────────────────────────────────────────────────────

import prisma from '@/lib/prisma';
import { lookupPerson, buildAllSearchUrls, normalizeFindings } from '@/lib/cyberbackgroundchecks';

export type EnrichLeadResult = {
  success: boolean;
  leadId: string;
  contactId: string;
  blocked: boolean;
  searchUrls: Record<string, string>;
  note: string;
  findings?: Record<string, unknown>;
};

/**
 * Enrich a single lead/contact. Prefers the richest available identifier in
 * order: email → phone → address → name.
 */
export async function enrichLeadWithBackgroundCheck(leadId: string): Promise<EnrichLeadResult> {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: { contact: true, workspace: true },
  });

  if (!lead) {
    throw new Error('Lead not found');
  }

  const c = lead.contact;
  const input = {
    firstName: c.firstName,
    lastName: c.lastName || undefined,
    address: c.address || undefined,
    phone: c.phone || undefined,
    email: c.email || undefined,
  };

  const searchUrls = buildAllSearchUrls(input);

  // Choose a search mode by richest available identifier.
  const mode = c.email ? 'email' : c.phone ? 'phone' : c.address ? 'address' : 'name';

  const result = await lookupPerson(input, mode as any);

  const findings = result.raw ? normalizeFindings(result.raw as Record<string, unknown>) : null;

  const note = result.blocked
    ? `CyberBackgroundChecks lookup blocked by bot protection (no public API). Open manually: ${result.searchUrl}`
    : result.note;

  // Persist what we found (or the blocked status) as public records.
  if (findings && (findings.addresses.length || findings.phones.length || findings.emails.length || findings.relatives.length)) {
    await prisma.lead.update({
      where: { id: leadId },
      data: {
        publicRecords: JSON.stringify({
          source: 'cyberbackgroundchecks',
          searchedAt: new Date().toISOString(),
          mode,
          ...findings,
        }),
        lastEnrichedAt: new Date(),
      },
    });
  }

  // Record the enrichment action in the activity timeline.
  await prisma.activity.create({
    data: {
      type: 'NOTE',
      content: `🔍 CyberBackgroundChecks enrichment\n${note}\nName: ${[input.firstName, input.lastName].filter(Boolean).join(' ')}\nSearch URLs:\n${Object.entries(searchUrls)
        .map(([k, url]) => `  - ${k}: ${url}`)
        .join('\n')}`,
      workspaceId: lead.workspaceId,
      leadId: lead.id,
      contactId: lead.contactId,
      metadata: JSON.stringify({ source: 'cyberbackgroundchecks', blocked: result.blocked, mode }),
    },
  });

  return {
    success: !result.blocked,
    leadId,
    contactId: lead.contactId,
    blocked: result.blocked,
    searchUrls,
    note,
    findings: findings
      ? {
          addresses: findings.addresses,
          phones: findings.phones,
          emails: findings.emails,
          relatives: findings.relatives,
        }
      : undefined,
  };
}

/**
 * Batch enrichment entry point (for the cron route). Finds leads in the
 * configured workspaces that have not been enriched and runs enrichment on a
 * bounded number of them.
 */
export async function runBackgroundCheckBatch(limit = 10): Promise<{
  processed: number;
  blocked: number;
  enriched: number;
  results: EnrichLeadResult[];
}> {
  const integrations = await prisma.cyberBackgroundChecksIntegration.findMany({
    where: { isActive: true },
  });

  if (integrations.length === 0) {
    return { processed: 0, blocked: 0, enriched: 0, results: [] };
  }

  const workspaceIds = integrations.map((i) => i.workspaceId);

  const leads = await prisma.lead.findMany({
    where: {
      workspaceId: { in: workspaceIds },
      lastEnrichedAt: null,
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });

  const results: EnrichLeadResult[] = [];
  let blocked = 0;
  let enriched = 0;

  for (const lead of leads) {
    try {
      const r = await enrichLeadWithBackgroundCheck(lead.id);
      if (r.blocked) blocked++;
      else enriched++;
      results.push(r);
    } catch (err) {
      console.error(`[CyberBG] Failed enriching lead ${lead.id}:`, err);
    }
  }

  for (const integration of integrations) {
    await prisma.cyberBackgroundChecksIntegration.update({
      where: { id: integration.id },
      data: { lastRunAt: new Date(), lastRunCount: leads.length },
    });
  }

  return { processed: leads.length, blocked, enriched, results };
}
