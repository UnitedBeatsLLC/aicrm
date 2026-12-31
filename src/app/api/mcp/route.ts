import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { requirePermission } from '@/lib/auth/session-guard';
import { handleMCPRequest } from '@/lib/mcp/server';
import { rateLimit, getClientIp } from '@/lib/rate-limit';
import { isPlainObject } from '@/lib/crm/validate';

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * HyperNexus MCP endpoint.
 *
 * Accepts JSON-RPC 2.0 requests over HTTP POST. Compatible with
 * MCP HTTP transport (https://modelcontextprotocol.io).
 *
 * Authentication:
 *   - Session cookie (browser / same-origin clients)
 *   - OR `Authorization: Bearer <MCP_TOKEN>` header (external agents)
 *     where MCP_TOKEN is set in your environment.
 */
export async function POST(request: NextRequest) {
  // JSON-RPC error envelope. MCP clients cannot parse a plain REST error body, so
  // every failure on this route must be shaped as a JSON-RPC error object.
  const rpcError = (code: number, message: string, status: number) =>
    NextResponse.json({ jsonrpc: '2.0', id: null, error: { code, message } }, { status });

  const rl = rateLimit({
    limit: 120,
    windowMs: 60 * 1000,
    identifier: `mcp:${getClientIp(request)}`,
  });

  if (!rl.success) {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32029, message: 'Rate limit exceeded' } },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  // Authenticate via session cookie OR bearer token. Both paths must resolve to a
  // BROKERAGE-BOUND principal, because every tool on this surface scopes its queries
  // by `brokerageId`.
  const authHeader = request.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length)
    : null;

  let session: { brokerageId: string; agentId?: string };

  try {
    if (bearerToken !== null) {
      const expected = process.env.MCP_TOKEN;
      if (!expected || !safeEqualString(bearerToken, expected)) {
        return rpcError(-32001, 'Invalid MCP token', 401);
      }
      // Token auth: resolve brokerage from token (single-brokerage dev mode)
      const firstAgent = await import('@/lib/db/prisma').then((m) =>
        m.default.agent.findFirst({ select: { id: true, brokerageId: true } })
      );
      if (!firstAgent) {
        return rpcError(-32001, 'No brokerage found', 404);
      }
      session = { brokerageId: firstAgent.brokerageId, agentId: firstAgent.id };
    } else {
      const auth = await requirePermission('settings', 'read', (message) => rpcError(-32001, message, 401));
      if (auth instanceof NextResponse) return auth;
      session = { brokerageId: auth.session.brokerageId, agentId: auth.session.agentId };
    }
  } catch (error) {
    console.error('MCP auth error:', error);
    return rpcError(-32603, 'Internal auth error', 500);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return rpcError(-32700, 'Parse error: invalid JSON', 400);
  }

  if (!isPlainObject(rawBody)) {
    return rpcError(-32600, 'Invalid Request: body must be a JSON object', 400);
  }

  const { method, params = {}, id = null } = rawBody;

  if (typeof method !== 'string' || !method.trim()) {
    return rpcError(-32600, 'Invalid Request: method required', 400);
  }
  if (!isPlainObject(params)) {
    return rpcError(-32602, 'Invalid params: must be a JSON object', 400);
  }
  if (id !== null && typeof id !== 'string' && typeof id !== 'number') {
    return rpcError(-32600, 'Invalid Request: id must be a string, number, or null', 400);
  }

  try {
    const response = await handleMCPRequest(method, params, id as string | number | null, session);
    return NextResponse.json(response);
  } catch (error) {
    console.error('MCP request error:', error);
    return rpcError(-32603, 'Internal error', 500);
  }
}
