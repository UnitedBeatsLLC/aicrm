import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { isPlainObject } from '@/lib/crm/validate';
import { getClientIp, rateLimit } from '@/lib/rate-limit';
import {
  buildFunnelLeadSource,
  isValidFunnelRouteParam,
  parsePublicLeadCapture,
  readStoredLandingPageContent,
  slugLookupCandidates,
} from '@/lib/funnels/landing-page';

const THANK_YOU_MESSAGE = 'Thank you! Your inquiry has been received.';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; slug: string }> }
) {
  const rl = rateLimit({
    limit: 15,
    windowMs: 60 * 1000,
    identifier: `funnel-lead:${getClientIp(req)}`,
  });
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many submissions. Please wait a moment and try again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(rl.retryAfterSeconds),
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  const { id, slug } = await params;
  if (!isValidFunnelRouteParam(id)) {
    return NextResponse.json({ error: 'Invalid funnel id' }, { status: 400 });
  }
  const slugCandidates = slugLookupCandidates(slug);
  if (slugCandidates.length === 0) {
    return NextResponse.json({ error: 'Invalid page slug' }, { status: 400 });
  }

  let parsed: unknown;
  try {
    parsed = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  // Honeypot field for basic spam bots — return success without writing a row.
  if (isPlainObject(parsed) && typeof parsed.companyFax === 'string' && parsed.companyFax.trim() !== '') {
    return NextResponse.json(
      { success: true, message: THANK_YOU_MESSAGE },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const input = parsePublicLeadCapture(parsed);
  if (!input.ok) {
    return NextResponse.json({ error: input.error }, { status: 400 });
  }

  try {
    const page = await prisma.landingPage.findFirst({
      where: {
        funnelId: id,
        slug: { in: slugCandidates },
        published: true,
      },
      include: {
        funnel: { select: { id: true, tenantId: true } },
      },
    });

    if (!page) {
      return NextResponse.json({ error: 'Landing page not found' }, { status: 404 });
    }

    const content = readStoredLandingPageContent(page.content);
    if (!content.leadCaptureEnabled) {
      return NextResponse.json({ error: 'Lead capture is not enabled on this page' }, { status: 403 });
    }

    const { funnel } = page;
    const leadSource = buildFunnelLeadSource(funnel.id, page.slug);

    // Deduplicate strictly inside the funnel's own tenant.
    const orClauses: Array<{ email?: string; phone?: string }> = [];
    if (input.value.email) orClauses.push({ email: input.value.email });
    if (input.value.phone) orClauses.push({ phone: input.value.phone });

    const existingContact =
      orClauses.length > 0
        ? await prisma.contact.findFirst({
            where: {
              tenantId: funnel.tenantId,
              OR: orClauses,
            },
          })
        : null;

    if (existingContact) {
      const updateData: { lastName?: string; email?: string; phone?: string; source?: string } = {};
      if (!existingContact.lastName && input.value.lastName) updateData.lastName = input.value.lastName;
      if (!existingContact.email && input.value.email) updateData.email = input.value.email;
      if (!existingContact.phone && input.value.phone) updateData.phone = input.value.phone;
      if (!existingContact.source) updateData.source = leadSource;

      if (Object.keys(updateData).length > 0) {
        await prisma.contact.update({
          where: { id: existingContact.id },
          data: updateData,
        });
      }

      const noteDesc = input.value.message
        ? `Landing page inquiry (${page.name}): ${input.value.message}`
        : `Submitted landing page inquiry (${page.name})`;
      await prisma.activity.create({
        data: {
          contactId: existingContact.id,
          type: 'note',
          description: noteDesc,
        },
      });

      return NextResponse.json(
        { success: true, message: THANK_YOU_MESSAGE },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const defaultPipeline = await prisma.pipeline.findFirst({
      where: {
        brokerage: { tenantId: funnel.tenantId },
      },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      include: {
        stages: { orderBy: { order: 'asc' }, take: 1 },
      },
    });

    const createdContact = await prisma.contact.create({
      data: {
        tenantId: funnel.tenantId,
        firstName: input.value.firstName,
        lastName: input.value.lastName,
        email: input.value.email,
        phone: input.value.phone,
        stage: 'New Lead',
        source: leadSource,
      },
    });

    await prisma.lead.create({
      data: {
        contactId: createdContact.id,
        pipelineId: defaultPipeline?.id ?? null,
        stageId: defaultPipeline?.stages[0]?.id ?? null,
        status: 'new',
      },
    });

    if (input.value.message) {
      await prisma.activity.create({
        data: {
          contactId: createdContact.id,
          type: 'note',
          description: `Landing page inquiry (${page.name}): ${input.value.message}`,
        },
      });
    }

    return NextResponse.json(
      { success: true, message: THANK_YOU_MESSAGE },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Failed to capture funnel lead:', error);
    return NextResponse.json({ error: 'Failed to submit your inquiry. Please try again.' }, { status: 500 });
  }
}
