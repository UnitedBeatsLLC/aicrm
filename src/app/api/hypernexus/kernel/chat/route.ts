import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/session-guard';
import { hypernexusChat } from '@/lib/hypernexus/client';

/**
 * HyperNexus Kernel bridge — agent chat.
 * POST /api/hypernexus/kernel/chat
 */
export async function POST(request: NextRequest) {
  const guard = await requirePermission('settings', 'read');
  if (guard instanceof NextResponse) return guard;

  let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
  const res = await hypernexusChat(body.prompt || body.message);
  return NextResponse.json(res.data, { status: res.ok ? 200 : 502 });
}
