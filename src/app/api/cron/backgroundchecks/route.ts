import { NextRequest, NextResponse } from 'next/server';
import { runBackgroundCheckBatch } from '@/lib/cyberbackgroundchecks-sync';

export const dynamic = 'force-dynamic';

/**
 * Scheduled CyberBackgroundChecks enrichment.
 * GET /api/cron/backgroundchecks
 *
 * Authorization mirrors the MyPlus cron route: an optional CRON_SECRET bearer
 * token when running in production.
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');
  if (cronSecret && authHeader !== `Bearer ${cronSecret}` && process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const batch = await runBackgroundCheckBatch(10);
    return NextResponse.json({
      message: 'CyberBackgroundChecks enrichment complete',
      ...batch,
    });
  } catch (err: any) {
    console.error('CyberBackgroundChecks cron error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
