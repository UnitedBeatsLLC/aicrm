import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/session-guard';
import { hypernexusChat } from '@/lib/hypernexus/client';
import { isPlainObject } from '@/lib/crm/validate';

/**
 * HyperNexus Kernel bridge — agent chat.
 * POST /api/hypernexus/kernel/chat
 */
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
  const rawPrompt = body.prompt ?? body.message;
  if (typeof rawPrompt !== 'string' || !rawPrompt.trim()) {
    return NextResponse.json({ error: 'prompt is required' }, { status: 400 });
  }
  const prompt = rawPrompt.trim();
  if (prompt.length > 4000) {
    return NextResponse.json({ error: 'prompt must be 4000 characters or fewer' }, { status: 400 });
  }

  try {
    const res = await hypernexusChat(prompt);
    return NextResponse.json(res.data, { status: res.ok ? 200 : 502 });
  } catch (error) {
    console.error('HyperNexus kernel chat error:', error);
    return NextResponse.json({ error: 'Kernel chat request failed' }, { status: 500 });
  }
}
