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

  const health = await hypernexusHealth();
  return NextResponse.json({
    connected: health !== null,
    url: HYPERNEXUS_URL,
    health,
  });
}
