import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { hashPassword } from '@/lib/auth/password';
import { createSessionToken, setSessionCookie, SessionPayload } from '@/lib/auth/jwt';
import { parseRegisterInput, slugifyBrokerageName } from '@/lib/auth/validate';
import { rateLimit, getClientIp } from '@/lib/rate-limit';

const DEFAULT_STAGES = [
  { name: 'New Lead', order: 0, color: '#6b7280' },
  { name: 'Contacted', order: 1, color: '#3b82f6' },
  { name: 'Showing Scheduled', order: 2, color: '#8b5cf6' },
  { name: 'Offer Made', order: 3, color: '#f59e0b' },
  { name: 'Negotiation', order: 4, color: '#ef4444' },
  { name: 'Closed Won', order: 5, color: '#10b981' },
  { name: 'Closed Lost', order: 6, color: '#6b7280' },
];

export async function POST(request: NextRequest) {
  const rl = rateLimit({
    limit: 5,
    windowMs: 60 * 60 * 1000,
    identifier: `register:${getClientIp(request)}`,
  });

  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many registration attempts. Try again later.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  try {
    let __body: unknown;
    try {
      __body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = parseRegisterInput(__body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { email, password, name, brokerageName } = parsed.data;

    // Check if user already exists
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: 'A user with this email already exists' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const effectiveBrokerageName = brokerageName || `${name}'s Brokerage`;

    // Brokerage requires a parent Tenant (tenantId is NOT NULL in the
    // schema); create it first or brokerage.create throws
    // "Argument `tenant` is missing" and every signup 500s.
    const tenant = await prisma.tenant.create({
      data: { name: effectiveBrokerageName },
    });

    const brokerage = await prisma.brokerage.create({
      data: {
        tenantId: tenant.id,
        name: effectiveBrokerageName,
        slug: `${slugifyBrokerageName(effectiveBrokerageName)}-${Date.now()}`,
      },
    });
    const brokerageId = brokerage.id;

    const pipeline = await prisma.pipeline.create({
      data: {
        name: 'Default Pipeline',
        brokerageId,
        isDefault: true,
      },
    });

    await prisma.pipelineStage.createMany({
      data: DEFAULT_STAGES.map((s) => ({ ...s, pipelineId: pipeline.id })),
    });

    // Create the user
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        role: 'admin',
      },
    });

    // Create the agent profile
    const agent = await prisma.agent.create({
      data: {
        userId: user.id,
        brokerageId,
        title: 'Agent',
      },
    });

    const payload: SessionPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      brokerageId,
      agentId: agent.id,
    };

    const token = await createSessionToken(payload);
    await setSessionCookie(token);

    return NextResponse.json(
      {
        success: true,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          agentProfile: agent,
          brokerageId,
        },
      },
      { status: 201 }
    );
  } catch (error) {
      if ((error as { code?: string })?.code === 'P2002') {
        return NextResponse.json({ error: 'A user with this email already exists' }, { status: 409 });
      }
    console.error('Registration error:', error);
    return NextResponse.json(
      { error: 'Registration failed' },
      { status: 500 }
    );
  }
}
