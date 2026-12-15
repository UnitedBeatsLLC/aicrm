import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';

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

  const link = await prisma.triggerLink.findUnique({ where: { id } });
  if (!link) {
    return NextResponse.json({ error: 'Link not found' }, { status: 404 });
  }

  await prisma.triggerLink.update({
    where: { id },
    data: { clickCount: { increment: 1 } },
  });

  return NextResponse.redirect(link.url, 302);
}
