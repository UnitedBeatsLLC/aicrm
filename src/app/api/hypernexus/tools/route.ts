import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/session-guard';
import { searchTools, callTool, listCatalog } from '@/lib/hypernexus/tools';
import { isPlainObject } from '@/lib/crm/validate';

/**
 * HyperNexus tool catalog proxy.
 * GET  /api/hypernexus/tools?query=  → search the catalog
 * GET  /api/hypernexus/tools?catalog=1 → list catalog
 * POST /api/hypernexus/tools          → call a tool
 */
export async function GET(request: NextRequest) {
  const guard = await requirePermission('settings', 'read');
  if (guard instanceof NextResponse) return guard;

  try {
    const url = new URL(request.url);
    if (url.searchParams.get('catalog') === '1') {
      const res = await listCatalog();
      return NextResponse.json(res.data, { status: res.ok ? 200 : 502 });
    }

    const query = url.searchParams.get('query');
    if (!query || !query.trim()) {
      return NextResponse.json({ error: 'query param required' }, { status: 400 });
    }

    const rawLimit = parseInt(url.searchParams.get('limit') || '20', 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 50) : 20;
    const res = await searchTools(query.trim().slice(0, 200), limit);
    return NextResponse.json(res.data, { status: res.ok ? 200 : 502 });
  } catch (error) {
    console.error('HyperNexus tools GET error:', error);
    return NextResponse.json({ error: 'Failed to query tools' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const guard = await requirePermission('settings', 'read');
  if (guard instanceof NextResponse) return guard;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  if (!isPlainObject(body)) {
    return NextResponse.json({ error: 'Request body must be a JSON object' }, { status: 400 });
  }
  if (typeof body.name !== 'string' || !body.name.trim()) {
    return NextResponse.json({ error: 'Tool name required' }, { status: 400 });
  }
  let args: Record<string, unknown> = {};
  if (body.arguments !== undefined && body.arguments !== null) {
    if (!isPlainObject(body.arguments)) {
      return NextResponse.json({ error: 'arguments must be a JSON object' }, { status: 400 });
    }
    args = body.arguments;
  }

  try {
    const res = await callTool(body.name.trim().slice(0, 200), args);
    return NextResponse.json(res.data, { status: res.ok ? 200 : 502 });
  } catch (error) {
    console.error('HyperNexus tool call error:', error);
    return NextResponse.json({ error: 'Tool call failed' }, { status: 500 });
  }
}
