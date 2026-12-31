import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/jwt';
import { getAIEngine } from '@/lib/ai/engine';
import { CHAT_SUGGESTIONS, findHelpAnswer, HELP_TOPICS } from '@/lib/help';
import { rateLimit, getClientIp } from '@/lib/rate-limit';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const SYSTEM_PROMPT = `You are "Nexus", the friendly in-app support assistant for AiCRM — an agentic real-estate CRM.
Be concise, warm, and genuinely helpful. When a user asks how to do something, give clear step-by-step instructions.
Use ONLY the knowledge below; if you don't know, say so and suggest contacting the team.
Never invent features. Keep answers under ~120 words unless steps are needed.

AI CRM KNOWLEDGE:
${HELP_TOPICS.map(
  (t) =>
    `Q: ${t.question}\nA: ${t.answer}${t.steps ? `\nSteps: ${t.steps.join(' → ')}` : ''}`
).join('\n\n')}`;

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = rateLimit({
      limit: 30,
      windowMs: 60 * 1000,
      identifier: `help:${session.agentId ?? getClientIp(request)}`,
    });
    if (!rl.success) {
      return NextResponse.json(
        { error: 'Too many help requests. Please wait a moment and try again.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
      );
    }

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

    const message: string = typeof payload.message === 'string' ? payload.message.trim() : '';
    const history: ChatMessage[] = Array.isArray(payload.history)
      ? payload.history
          .filter(
            (m): m is ChatMessage =>
              Boolean(m) &&
              typeof m === 'object' &&
              ((m as ChatMessage).role === 'user' || (m as ChatMessage).role === 'assistant') &&
              typeof (m as ChatMessage).content === 'string'
          )
          .slice(-12)
          .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }))
      : [];

    if (!message) {
      return NextResponse.json({ error: 'message required' }, { status: 400 });
    }
    if (message.length > 2000) {
      return NextResponse.json({ error: 'message must be 2000 characters or fewer' }, { status: 400 });
    }

    // 1) Rule-based match against the knowledge base (instant, no LLM cost).
    const topic = findHelpAnswer(message);
    if (topic) {
      return NextResponse.json({
        reply: topic.answer,
        topicId: topic.id,
        steps: topic.steps || [],
        suggestions: CHAT_SUGGESTIONS,
      });
    }

    // 2) Special UI actions.
    const lower = message.toLowerCase();
    if (/(show me around|guided tour|walkthrough|take.*tour|start.*tour|onboard)/.test(lower)) {
      return NextResponse.json({
        reply:
          'Absolutely — let me open the guided tour for you. It walks through contacts, HyperNexus, workflows, the AI Assistant, and personalization in a few quick popups.',
        action: 'start-tour',
        suggestions: CHAT_SUGGESTIONS,
      });
    }
    if (/(help center|videos|faq|documentation|docs|watch.*video)/.test(lower)) {
      return NextResponse.json({
        reply:
          'I can open the Help Center, which has searchable FAQs and step-by-step guides. Opening it now…',
        action: 'open-help',
        suggestions: CHAT_SUGGESTIONS,
      });
    }

    // 3) Fall back to the configured AI engine (native / control-plane / hybrid).
    try {
      const recent = history.slice(-6).map((m) => `${m.role}: ${m.content}`).join('\n');
      const prompt = recent
        ? `Conversation so far:\n${recent}\n\nUser's latest question: ${message}`
        : `User's question: ${message}`;

      const ai = await getAIEngine().complete(prompt, SYSTEM_PROMPT);
      if (ai) {
        return NextResponse.json({
          reply: ai.trim(),
          suggestions: CHAT_SUGGESTIONS,
        });
      }
    } catch (error) {
      console.error('Help chat AI error:', error);
    }

    return NextResponse.json({
      reply:
        'I could not reach an AI provider right now. Please try again in a moment, or open the Help Center for searchable FAQs and step-by-step guides.',
      action: 'open-help',
      suggestions: CHAT_SUGGESTIONS,
    });
  } catch (error) {
    console.error('Help route error:', error);
    return NextResponse.json({ error: 'Failed to process help request' }, { status: 500 });
  }
}
