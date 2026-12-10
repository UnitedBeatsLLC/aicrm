'use server';

import prisma from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { requireWorkspaceAccess } from '@/lib/workspace-access';

export async function saveMyPlusLeadsCredentialsAction(data: {
  email: string;
  passwordRaw: string;
  isActive: boolean;
  workspaceId: string;
}) {
  const session = await getServerSession(authOptions);
  // Credentials are per-workspace secrets: resolve the caller's workspace
  // server-side and ignore the client-supplied workspaceId (any signed-in
  // user could otherwise overwrite another workspace's credentials).
  const access = await requireWorkspaceAccess(session);
  data = { ...data, workspaceId: access.workspaceId };

  // Determine if it exists (unique constraint is workspaceId_email, so query by workspaceId via findFirst)
  const existing = await prisma.myPlusLeadsIntegration.findFirst({
    where: { workspaceId: data.workspaceId },
  });

  if (existing) {
    await prisma.myPlusLeadsIntegration.update({
      where: { id: existing.id },
      data: {
        email: data.email,
        password: data.passwordRaw, // We store raw here, and myplusleads.ts hashes it before sending
        isActive: data.isActive,
      },
    });
  } else {
    await prisma.myPlusLeadsIntegration.create({
      data: {
        workspaceId: data.workspaceId,
        email: data.email,
        password: data.passwordRaw,
        isActive: data.isActive,
      },
    });
  }

  revalidatePath('/dashboard/settings/integrations');
  return { success: true };
}

export async function manualSyncMyPlusLeadsAction() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    throw new Error('Unauthorized');
  }

  // To manually trigger the sync, we can just call our own API route locally.
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const res = await fetch(`${appUrl}/api/cron/myplusleads`);

  if (!res.ok) {
    throw new Error('Manual sync failed');
  }

  revalidatePath('/dashboard/leads');
  revalidatePath('/dashboard/settings/integrations');
  return await res.json();
}

// ─── CyberBackgroundChecks ───────────────────────────────────────────────────
// Per-workspace operator preferences + enrichment triggers. The site itself has
// no public API (Cloudflare bot wall), so enrichment is deep links + honest
// blocked status — never fabricated records.

export async function saveCyberBackgroundChecksAction(data: {
  isActive: boolean;
  searchMode: string;
  workspaceId: string;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    throw new Error('Unauthorized');
  }
  // Per-workspace settings: resolve the caller's workspace server-side and
  // ignore the client-supplied workspaceId (same rule as MyPlusLeads).
  const access = await requireWorkspaceAccess(session);
  const workspaceId = access.workspaceId;

  const existing = await prisma.cyberBackgroundChecksIntegration.findUnique({
    where: { workspaceId },
  });

  if (existing) {
    await prisma.cyberBackgroundChecksIntegration.update({
      where: { id: existing.id },
      data: {
        isActive: data.isActive,
        searchMode: data.searchMode,
      },
    });
  } else {
    await prisma.cyberBackgroundChecksIntegration.create({
      data: {
        workspaceId,
        isActive: data.isActive,
        searchMode: data.searchMode,
      },
    });
  }

  revalidatePath('/dashboard/settings/integrations');
  return { success: true };
}

export async function enrichLeadBackgroundCheckAction(leadId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    throw new Error('Unauthorized');
  }
  // Membership check before we trigger enrichment against a lead.
  await requireWorkspaceAccess(session);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const res = await fetch(`${appUrl}/api/integrations/background-check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ leadId }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Background check enrichment failed');
  }

  revalidatePath('/dashboard/leads');
  revalidatePath(`/dashboard/leads/${leadId}`);
  return await res.json();
}

/**
 * Paste-back enrichment: store findings the operator gathered by hand from a
 * people-search site (or any source) onto the lead + contact. No scraping —
 * the operator looked it up in their own browser and pastes the result here.
 */
export async function saveBackgroundCheckFindingsAction(leadId: string, findings: {
  notes?: string;
  phones?: string[];
  emails?: string[];
  addresses?: string[];
  relatives?: string[];
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    throw new Error('Unauthorized');
  }
  await requireWorkspaceAccess(session);

  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: { contact: true },
  });
  if (!lead) {
    throw new Error('Lead not found');
  }

  const phones = (findings.phones || []).map((p) => p.trim()).filter(Boolean);
  const emails = (findings.emails || []).map((e) => e.trim()).filter(Boolean);
  const addresses = (findings.addresses || []).map((a) => a.trim()).filter(Boolean);
  const relatives = (findings.relatives || []).map((r) => r.trim()).filter(Boolean);

  // Fill empty contact fields with the first discovered value.
  const contactUpdates: Record<string, unknown> = {};
  if (!lead.contact.phone && phones[0]) contactUpdates.phone = phones[0];
  if (!lead.contact.email && emails[0]) contactUpdates.email = emails[0];
  if (!lead.contact.address && addresses[0]) contactUpdates.address = addresses[0];
  if (Object.keys(contactUpdates).length > 0) {
    await prisma.contact.update({ where: { id: lead.contactId }, data: contactUpdates });
  }

  // Merge into the lead's publicRecords (preserving existing data).
  let existing: Record<string, unknown> = {};
  if (lead.publicRecords) {
    try {
      existing = JSON.parse(lead.publicRecords);
      if (!existing || typeof existing !== 'object' || Array.isArray(existing)) existing = {};
    } catch {
      existing = {};
    }
  }

  const merged = {
    ...existing,
    backgroundCheck: {
      source: 'manual-paste',
      searchedAt: new Date().toISOString(),
      addresses,
      phones,
      emails,
      relatives,
      notes: findings.notes || undefined,
    },
  };

  await prisma.lead.update({
    where: { id: leadId },
    data: {
      publicRecords: JSON.stringify(merged),
      lastEnrichedAt: new Date(),
    },
  });

  const noteLines = [
    'Background check findings (manual paste)',
    ...(phones.length ? [`Phones: ${phones.join(', ')}`] : []),
    ...(emails.length ? [`Emails: ${emails.join(', ')}`] : []),
    ...(addresses.length ? [`Addresses: ${addresses.join(', ')}`] : []),
    ...(relatives.length ? [`Relatives: ${relatives.join(', ')}`] : []),
    ...(findings.notes ? [`Notes: ${findings.notes}`] : []),
  ];

  await prisma.activity.create({
    data: {
      type: 'NOTE',
      content: noteLines.join('\n'),
      workspaceId: lead.workspaceId,
      leadId: lead.id,
      contactId: lead.contactId,
      metadata: JSON.stringify({ source: 'background-check-manual' }),
    },
  });

  revalidatePath('/dashboard/leads');
  revalidatePath(`/dashboard/leads/${leadId}`);
  return { success: true, phones, emails, addresses, relatives };
}
