import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/session-guard';
import {
  nextBestAction,
  getNudges,
  leadHealth,
  matchProperties,
  generateCMA,
  enrichLead,
  dailyDigest,
} from '@/lib/assistant';

/**
 * AI Assistant endpoint.
 * GET /api/assistant?action=digest|nudges|health|match|next-best
 * POST /api/assistant?action=cma|enrich
 */
export async function GET(request: NextRequest) {
  const auth = await requirePermission('contacts', 'read');

  if (auth instanceof NextResponse) return auth;

  const session = auth.session; // narrowed: brokerageId is a non-empty string

  const brokerageId = session.brokerageId;

  try {
    // Parsed inside `try`, not before it. `new URL()` throws on a malformed input, and
    // a throw outside the guard would surface as an unhandled 500 instead of this
    // handler's clean error envelope. `request.url` is a valid URL in practice — the
    // point is that the failure mode is a 400, not a crash, if that ever stops holding.
    const action = new URL(request.url).searchParams.get('action') || 'digest';

    switch (action) {
      case 'digest':
        return NextResponse.json({ digest: await dailyDigest(brokerageId) });
      case 'nudges':
        return NextResponse.json({ nudges: await getNudges(brokerageId) });
      case 'health':
        return NextResponse.json({ atRisk: await leadHealth(brokerageId) });
      case 'match':
        return NextResponse.json({ matches: await matchProperties(brokerageId) });
      case 'next-best':
        return NextResponse.json({ ...(await nextBestAction(brokerageId)) });
      default:
        return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    }
  } catch (error) {
    console.error('Assistant error:', error);
    return NextResponse.json(
      { error: 'Assistant failed' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('contacts', 'read');

  if (auth instanceof NextResponse) return auth;

  const brokerageId = auth.session.brokerageId;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Request body must be a JSON object' }, { status: 400 });
  }
  const payload = body as Record<string, unknown>;

  try {
    const action = new URL(request.url).searchParams.get('action') || 'cma';

    switch (action) {
      case 'cma': {
        const propertyId = typeof payload.propertyId === 'string' ? payload.propertyId.trim() : '';
        if (!propertyId) {
          return NextResponse.json({ error: 'propertyId required' }, { status: 400 });
        }
        const result = await generateCMA(propertyId, brokerageId);
        if (!result) {
          return NextResponse.json({ error: 'Property not found' }, { status: 404 });
        }
        return NextResponse.json({ result });
      }
      case 'enrich': {
        const contactId = typeof payload.contactId === 'string' ? payload.contactId.trim() : '';
        if (!contactId) {
          return NextResponse.json({ error: 'contactId required' }, { status: 400 });
        }
        const result = await enrichLead(contactId, brokerageId);
        if (!result) {
          return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
        }
        return NextResponse.json({ result });
      }
      default:
        return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    }
  } catch (error) {
    console.error('Assistant error:', error);
    return NextResponse.json({ error: 'Assistant failed' }, { status: 500 });
  }
}
