import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/session-guard';
import {
  swarmStart,
  swarmDebate,
  swarmConsensus,
  swarmMissions,
} from '@/lib/hypernexus/swarm';
import { isPlainObject } from '@/lib/crm/validate';

/**
 * HyperNexus swarm orchestration proxy.
 * GET  /api/hypernexus/swarm           → list missions
 * POST /api/hypernexus/swarm?action=start|debate|consensus
 */
export async function GET() {
  const guard = await requirePermission('settings', 'read');
  if (guard instanceof NextResponse) return guard;

  try {
    const res = await swarmMissions();
    return NextResponse.json(res.data, { status: res.ok ? 200 : 502 });
  } catch (error) {
    console.error('HyperNexus swarm missions error:', error);
    return NextResponse.json({ error: 'Failed to load swarm missions' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const guard = await requirePermission('settings', 'read');
  if (guard instanceof NextResponse) return guard;

  let action: string;
  try {
    action = new URL(request.url).searchParams.get('action') || 'start';
  } catch {
    return NextResponse.json({ error: 'Invalid request URL' }, { status: 400 });
  }
  if (action !== 'start' && action !== 'debate' && action !== 'consensus') {
    return NextResponse.json(
      { error: 'Unsupported action. Expected one of: start, debate, consensus' },
      { status: 400 }
    );
  }

  let body: unknown = {};
  try {
    const text = await request.text();
    if (text.trim()) {
      body = JSON.parse(text);
    }
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  if (!isPlainObject(body)) {
    return NextResponse.json({ error: 'Request body must be a JSON object' }, { status: 400 });
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if ((action === 'debate' || action === 'consensus') && !prompt) {
    return NextResponse.json({ error: 'prompt is required for ' + action }, { status: 400 });
  }
  if (prompt.length > 4000) {
    return NextResponse.json({ error: 'prompt must be 4000 characters or fewer' }, { status: 400 });
  }
  const models = Array.isArray(body.models)
    ? body.models.filter((m): m is string => typeof m === 'string' && m.trim().length > 0).map((m) => m.trim().slice(0, 100)).slice(0, 10)
    : [];

  try {
    let res;
    switch (action) {
      case 'debate':
        res = await swarmDebate(prompt);
        break;
      case 'consensus':
        res = await swarmConsensus(prompt, models);
        break;
      case 'start':
        res = await swarmStart();
        break;
    }

    return NextResponse.json(res.data, { status: res.ok ? 200 : 502 });
  } catch (error) {
    console.error('HyperNexus swarm action error:', error);
    return NextResponse.json({ error: 'Swarm request failed' }, { status: 500 });
  }
}
