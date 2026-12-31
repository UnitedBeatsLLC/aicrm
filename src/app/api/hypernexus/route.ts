import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/session-guard';
import { executeCommand } from '@/lib/hypernexus/engine';
import { rateLimit, getClientIp } from '@/lib/rate-limit';
import { isPlainObject } from '@/lib/crm/validate';

export async function POST(request: NextRequest) {
  const auth = await requirePermission('settings', 'read');

  if (auth instanceof NextResponse) return auth;

  const session = auth.session; // narrowed: brokerageId is a non-empty string

  const rl = rateLimit({
    limit: 30,
    windowMs: 60 * 1000,
    identifier: `hypernexus:${getClientIp(request)}`,
  });

  if (!rl.success) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Try again later.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    if (!isPlainObject(body)) {
      return NextResponse.json({ error: 'Request body must be a JSON object' }, { status: 400 });
    }
    const { command, useLLM } = body;

    if (typeof command !== 'string' || !command.trim()) {
      return NextResponse.json(
        { error: 'Command is required' },
        { status: 400 }
      );
    }
    const trimmedCommand = command.trim();
    if (trimmedCommand.length > 2000) {
      return NextResponse.json(
        { error: 'Command must be 2000 characters or fewer' },
        { status: 400 }
      );
    }

    const result = await executeCommand(
      trimmedCommand,
      {
        brokerageId: session.brokerageId,
        agentId: session.agentId,
      },
      { useLLMFallback: useLLM !== false }
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error('HyperNexus error:', error);
    return NextResponse.json(
      { error: 'Failed to process command' },
      { status: 500 }
    );
  }
}
