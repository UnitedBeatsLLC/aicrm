import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/session-guard';
import { listEngines, getAIEngine } from '@/lib/ai/engine';

/**
 * AI Engine registry — lists the two "brains" (Native + Control Plane)
 * and which one is currently active.
 */
export async function GET() {
  const guard = await requirePermission('settings', 'read');
  if (guard instanceof NextResponse) return guard;

  try {
    const active = getAIEngine();
    return NextResponse.json({
      active: active.name,
      activeVersion: active.version,
      engines: listEngines(),
      note: 'Set AI_ENGINE=native|controlplane|hybrid in .env to change the default.',
    });
  } catch (error) {
    console.error('Error fetching AI engines:', error);
    return NextResponse.json({ error: 'Failed to load AI engines' }, { status: 500 });
  }
}
