import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { parseSafeHttpUrl } from '@/lib/crm/validate';

/**
 * GET /api/links/[id]/redirect — public click-tracking redirect.
 * Increments clickCount then 302s to the target URL.
 * No auth: this endpoint is hit by end users clicking links in emails/SMS.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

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
