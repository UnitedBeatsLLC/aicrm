import prisma from '@/lib/db/prisma';
import { getAIEngine } from '@/lib/ai/engine';

/** Call the configured AI engine (native by default, or control-plane/hybrid). */
async function callLLM(prompt: string, system?: string): Promise<string | null> {
  return getAIEngine().complete(prompt, system);
}

// ─── 2. Next Best Action ────────────────────────────────────────
async function resolveTenantId(brokerageId: string): Promise<string | null> {
  if (!brokerageId) return null;
  const b = await prisma.brokerage.findUnique({ where: { id: brokerageId }, select: { tenantId: true } });
  return b?.tenantId ?? null;
}

function formatContactName(firstName: string, lastName: string | null | undefined): string {
  return [firstName, lastName].filter((part) => typeof part === 'string' && part.trim()).join(' ').trim() || 'Contact';
}

export async function nextBestAction(brokerageId: string) {
  const tid = await resolveTenantId(brokerageId);
  if (!tid) return { recommendations: [], summary: 'No active leads yet.' };
  const leads = await prisma.lead.findMany({
    where: {
      contact: { tenantId: tid },
      status: { in: ['new', 'active', 'hot', 'cold'] },
    },
    include: {
      contact: { select: { id: true, firstName: true, lastName: true } },
      stage: { select: { name: true } },
    },
    orderBy: [{ status: 'asc' }, { lastContacted: 'asc' }],
    take: 15,
  });

  if (leads.length === 0) return { recommendations: [], summary: 'No active leads yet.' };

  const prompt = `You are a real estate CRM assistant. Given these leads, recommend the single best next action for EACH, prioritized by urgency. Be specific and actionable (e.g., "call today", "send comps", "nudge about pre-approval").\n\nLeads:\n${JSON.stringify(
    leads.map((l) => ({
      name: formatContactName(l.contact.firstName, l.contact.lastName),
      status: l.status,
      stage: l.stage?.name,
      lastContacted: l.lastContacted,
    })),
    null,
    2
  )}\n\nRespond as a JSON array: [{"name":"...","action":"...","urgency":"high|medium|low"}]`;

  const raw = await callLLM(prompt);
  let recommendations: { name: string; action: string; urgency: string }[] = [];
  try {
    const parsed = JSON.parse(raw || '[]');
    if (Array.isArray(parsed)) recommendations = parsed;
  } catch {
    recommendations = leads.map((l) => ({
      name: formatContactName(l.contact.firstName, l.contact.lastName),
      action: `Follow up (${l.status})`,
      urgency: l.status === 'hot' ? 'high' : 'medium',
    }));
  }

  const summary = `${recommendations.length} leads prioritized. Top: ${recommendations[0]?.name || 'n/a'}.`;
  return { recommendations, summary };
}

// ─── 3. Smart Nudges (reminders) ────────────────────────────────
export async function getNudges(brokerageId: string) {
  const tid = await resolveTenantId(brokerageId);
  if (!tid) return [];
  const now = new Date();
  const leads = await prisma.lead.findMany({
    where: {
      contact: { tenantId: tid },
      status: { in: ['new', 'active', 'hot'] },
    },
    include: { contact: { select: { firstName: true, lastName: true } } },
  });

  const nudges: { message: string; urgency: string }[] = [];

  for (const lead of leads) {
    const last = lead.lastContacted || lead.createdAt;
    const days = Math.floor((now.getTime() - last.getTime()) / 86400000);
    const fullName = formatContactName(lead.contact.firstName, lead.contact.lastName);

    if (lead.status === 'hot' && days >= 2) {
      nudges.push({
        message: `${fullName} is HOT but you haven't contacted them in ${days} days.`,
        urgency: 'high',
      });
    } else if (lead.status === 'active' && days >= 5) {
      nudges.push({
        message: `${fullName} has been quiet for ${days} days — re-engage.`,
        urgency: 'medium',
      });
    } else if (lead.status === 'new' && days >= 3) {
      nudges.push({
        message: `New lead ${fullName} hasn't been contacted in ${days} days.`,
        urgency: 'medium',
      });
    }
  }

  nudges.sort((a, b) => (a.urgency === 'high' ? -1 : b.urgency === 'high' ? 1 : 0));
  return nudges.slice(0, 10);
}

// ─── 8. Lead Going-Cold Detector ────────────────────────────────
export async function leadHealth(brokerageId: string) {
  const tid = await resolveTenantId(brokerageId);
  if (!tid) return [];
  const leads = await prisma.lead.findMany({
    where: {
      contact: { tenantId: tid },
      status: { in: ['hot', 'active'] },
    },
    include: {
      contact: {
        select: {
          firstName: true,
          lastName: true,
          communications: { orderBy: { sentAt: 'desc' }, take: 3 },
        },
      },
    },
  });

  const now = new Date();
  const atRisk: { name: string; reason: string }[] = [];

  for (const lead of leads) {
    const last = lead.lastContacted || lead.createdAt;
    const days = Math.floor((now.getTime() - last.getTime()) / 86400000);
    const lastComms = lead.contact.communications;
    const lastDirection = lastComms[0]?.direction;
    const fullName = formatContactName(lead.contact.firstName, lead.contact.lastName);

    if (lead.status === 'hot' && days >= 3) {
      atRisk.push({
        name: fullName,
        reason: `Was hot but no contact in ${days} days — cooling risk.`,
      });
    } else if (days >= 7) {
      atRisk.push({
        name: fullName,
        reason: `${days} days since last touch — likely going cold.`,
      });
    } else if (lastDirection === 'outbound' && days >= 3) {
      atRisk.push({
        name: fullName,
        reason: 'Last message was from you with no reply yet.',
      });
    }
  }

  return atRisk;
}

// ─── 6. Property ↔ Lead Matching ────────────────────────────────
export async function matchProperties(brokerageId: string) {
  const tid = await resolveTenantId(brokerageId);
  if (!tid) return [];
  const [leads, properties] = await Promise.all([
    prisma.lead.findMany({
      where: {
        contact: { tenantId: tid },
        status: { in: ['new', 'active', 'hot'] },
      },
      include: { contact: { select: { firstName: true, lastName: true } } },
    }),
    prisma.property.findMany({
      where: { brokerageId, status: 'active' },
      take: 50,
    }),
  ]);

  const matches: { lead: string; property: string; score: number; reason: string }[] = [];

  for (const lead of leads) {
    for (const prop of properties) {
      let score = 0;
      const reasons: string[] = [];
      if (lead.propertyType && lead.propertyType === prop.propertyType) {
        score += 3;
        reasons.push('property type');
      }
      if (lead.budgetMax && prop.listPrice && prop.listPrice <= lead.budgetMax) {
        score += 2;
        reasons.push('within budget');
      }
      if (score >= 4) {
        matches.push({
          lead: formatContactName(lead.contact.firstName, lead.contact.lastName),
          property: `${prop.address}, ${prop.city}`,
          score,
          reason: reasons.join(', '),
        });
      }
    }
  }

  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, 20);
}

// ─── 7. CMA Generator ───────────────────────────────────────────
export async function generateCMA(propertyId: string, brokerageId: string) {
  if (!propertyId || !brokerageId) return null;
  const property = await prisma.property.findFirst({
    where: { id: propertyId, brokerageId },
  });
  if (!property) return null;

  const prompt = `Generate a Comparative Market Analysis (CMA) for this property:\n${JSON.stringify(property, null, 2)}\n\nInclude: estimated market value, suggested list price, comparable reasoning, and a short marketing summary. Be professional and realistic.`;
  const cma = await callLLM(prompt);
  return { property: property.address, cma };
}

// ─── 5. AI Lead Enrichment ──────────────────────────────────────
export async function enrichLead(contactId: string, brokerageId: string) {
  if (!contactId || !brokerageId) return null;
  const tid = await resolveTenantId(brokerageId);
  if (!tid) return null;
  const contact = await prisma.contact.findFirst({
    where: { id: contactId, tenantId: tid },
    include: { leads: true }, // Contact -> Lead is one-to-many since the split
  });
  if (!contact) return null;

  const fullName = formatContactName(contact.firstName, contact.lastName);
  // Payload tracks the current shape (contact lost city/state/notes when Lead
  // split out; lead facts live on leads[] now).
  const prompt = `Based on this partial lead profile, infer likely details and provide enrichment suggestions (budget range, likely property type, timeline, ideal next steps). Be honest that these are estimates.\n\n${JSON.stringify({ name: fullName, source: contact.source, stage: contact.stage, leads: contact.leads }, null, 2)}`;

  const enrichment = await callLLM(prompt);
  return { contactId, name: fullName, enrichment };
}

// ─── 11. Daily Digest ───────────────────────────────────────────
export async function dailyDigest(brokerageId: string) {
  const tid = await resolveTenantId(brokerageId);
  if (!tid) {
    return {
      date: new Date().toISOString().split('T')[0],
      stats: { contactCount: 0, leadCount: 0, hotLeads: 0, pendingTasks: 0 },
      atRisk: [],
      nudges: [],
      headline: '0 hot leads · 0 pending tasks · 0 at-risk leads need attention today.',
    };
  }
  const [contactCount, leadCount, hotLeads, pendingTasks, atRisk, nudges] =
    await Promise.all([
      prisma.contact.count({ where: { tenantId: tid } }),
      prisma.lead.count({ where: { contact: { tenantId: tid } } }),
      prisma.lead.count({ where: { contact: { tenantId: tid }, status: 'hot' } }),
      prisma.task.count({ where: { agent: { brokerageId }, status: 'pending' } }),
      leadHealth(brokerageId),
      getNudges(brokerageId),
    ]);

  return {
    date: new Date().toISOString().split('T')[0],
    stats: { contactCount, leadCount, hotLeads, pendingTasks },
    atRisk: atRisk.slice(0, 5),
    nudges: nudges.slice(0, 5),
    headline: `${hotLeads} hot leads · ${pendingTasks} pending tasks · ${atRisk.length} at-risk leads need attention today.`,
  };
}
