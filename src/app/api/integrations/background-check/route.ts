import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { enrichLeadWithBackgroundCheck } from '@/lib/cyberbackgroundchecks-sync';
import { buildAllSearchUrls } from '@/lib/cyberbackgroundchecks';

/**
 * CyberBackgroundChecks enrichment endpoint.
 *
 * POST /api/integrations/background-check
 *   { leadId }                    → run enrichment for one lead
 *   { leadId, preview: true }     → return deep links without persisting
 *
 * GET /api/integrations/background-check?leadId=...
 *   → return deep links for operator-assisted lookup
 */
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { leadId, preview } = body;
  if (!leadId) {
    return NextResponse.json({ error: 'leadId is required' }, { status: 400 });
  }

  if (preview) {
    // Lightweight: just build deep links without touching the source site.
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      include: { contact: true },
    });
    if (!lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 });

    return NextResponse.json({
      success: true,
      preview: true,
      searchUrls: buildAllSearchUrls({
        firstName: lead.contact.firstName,
        lastName: lead.contact.lastName || undefined,
        address: lead.contact.address || undefined,
        phone: lead.contact.phone || undefined,
        email: lead.contact.email || undefined,
      }),
    });
  }

  try {
    const result = await enrichLeadWithBackgroundCheck(leadId);
    return NextResponse.json({ success: true, result });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || 'Enrichment failed' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const leadId = searchParams.get('leadId');
  if (!leadId) {
    return NextResponse.json({ error: 'leadId query param is required' }, { status: 400 });
  }

  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: { contact: true },
  });
  if (!lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 });

  return NextResponse.json({
    success: true,
    searchUrls: buildAllSearchUrls({
      firstName: lead.contact.firstName,
      lastName: lead.contact.lastName || undefined,
      address: lead.contact.address || undefined,
      phone: lead.contact.phone || undefined,
      email: lead.contact.email || undefined,
    }),
  });
}
