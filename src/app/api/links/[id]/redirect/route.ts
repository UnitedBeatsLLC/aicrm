import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { parseSafeHttpUrl } from '@/lib/crm/validate';
import { getClientIp, rateLimit } from '@/lib/rate-limit';

/**
 * GET /api/links/[id]/redirect — public click-tracking redirect.
 * Increments clickCount then 302s to the target URL.
 * No auth: this endpoint is hit by end users clicking links in emails/SMS.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rl = rateLimit({
    limit: 60,
    windowMs: 60 * 1000,
    identifier: `link-redirect:${getClientIp(req)}`,
  });
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many redirect requests. Try again later.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(rl.retryAfterSeconds),
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  const { id } = await params;
  if (typeof id !== 'string' || !id.trim() || id.length > 128) {
    return NextResponse.json({ error: 'Invalid link id' }, { status: 400 });
  }

  try {
    const link = await prisma.triggerLink.findUnique({ where: { id } });
    if (!link) {
      return NextResponse.json({ error: 'Link not found' }, { status: 404 });
    }

    const safeUrl = parseSafeHttpUrl(link.url);
    if (!safeUrl.ok) {
      return NextResponse.json({ error: 'Invalid redirect target URL' }, { status: 400 });
    }

    await prisma.triggerLink.update({
      where: { id },
      data: { clickCount: { increment: 1 } },
    });

    return NextResponse.redirect(safeUrl.value, {
      status: 302,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('Error redirecting trigger link:', error);
    return NextResponse.json({ error: 'Failed to redirect link' }, { status: 500 });
  }
}
