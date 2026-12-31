import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/session-guard';
import { hypernexusHealth, HYPERNEXUS_URL } from '@/lib/hypernexus/client';

/**
 * HyperNexus Kernel bridge — status.
 * GET /api/hypernexus/kernel
 */
export async function GET() {
  const guard = await requirePermission('settings', 'read');
  if (guard instanceof NextResponse) return guard;

  try {
    const health = await hypernexusHealth();
    return NextResponse.json({
      connected: health !== null,
      url: HYPERNEXUS_URL,
      health,
    });
  } catch (error) {
    console.error('HyperNexus kernel health error:', error);
    return NextResponse.json({ error: 'Failed to check kernel health' }, { status: 500 });
  }
}
