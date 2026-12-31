import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/session-guard';
import { hypernexusMemoryAdd, hypernexusMemorySearch } from '@/lib/hypernexus/client';
import { isPlainObject } from '@/lib/crm/validate';

/**
 * HyperNexus Kernel bridge — memory.
 * GET  /api/hypernexus/kernel/memory?query=  → search
 * POST /api/hypernexus/kernel/memory          → add
 */
export async function GET(request: NextRequest) {
  const guard = await requirePermission('settings', 'read');
  if (guard instanceof NextResponse) return guard;

  let query: string | null = null;
  try {
    query = new URL(request.url).searchParams.get('query');
  } catch {
    return NextResponse.json({ error: 'Invalid request URL' }, { status: 400 });
  }
  if (!query || !query.trim()) {
    return NextResponse.json({ error: 'query param required' }, { status: 400 });
  }

  try {
    const res = await hypernexusMemorySearch(query.trim().slice(0, 500));
    return NextResponse.json(res.data, { status: res.ok ? 200 : 502 });
  } catch (error) {
    console.error('HyperNexus memory search error:', error);
    return NextResponse.json({ error: 'Memory search failed' }, { status: 500 });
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
  if (typeof body.content !== 'string' || !body.content.trim()) {
    return NextResponse.json({ error: 'content is required' }, { status: 400 });
  }
  const content = body.content.trim();
  if (content.length > 10000) {
    return NextResponse.json({ error: 'content must be 10000 characters or fewer' }, { status: 400 });
  }
  const namespace = typeof body.namespace === 'string' && body.namespace.trim() ? body.namespace.trim().slice(0, 100) : 'aicrm';
  const type = typeof body.type === 'string' && body.type.trim() ? body.type.trim().slice(0, 60) : 'working';
  const tags = Array.isArray(body.tags)
    ? body.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map((t) => t.trim().slice(0, 60)).slice(0, 20)
    : [];

  try {
    const res = await hypernexusMemoryAdd({
      namespace,
      type,
      content,
      tags,
    });
    return NextResponse.json(res.data, { status: res.ok ? 200 : 502 });
  } catch (error) {
    console.error('HyperNexus memory add error:', error);
    return NextResponse.json({ error: 'Memory save failed' }, { status: 500 });
  }
}
