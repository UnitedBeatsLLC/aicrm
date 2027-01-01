import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { hashPassword } from '@/lib/auth/password';
import { createSessionToken, setSessionCookie, SessionPayload } from '@/lib/auth/jwt';
import { parseRegisterInput, slugifyBrokerageName } from '@/lib/auth/validate';
import { parseInviteIdentifier } from '@/lib/auth/invite-token';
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

    const { email, password, name, brokerageName, inviteToken } = parsed.data;

    // Check if user already exists
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: 'A user with this email already exists' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    // Invited signup path: join the inviting brokerage as an agent (single-use token)
    if (inviteToken) {
      const record = await prisma.verificationToken.findUnique({
        where: { token: inviteToken },
      });
      if (!record) {
        return NextResponse.json(
          { error: 'Invalid or expired invitation link' },
          { status: 400 }
        );
      }
      if (record.expires < new Date()) {
        await prisma.verificationToken.deleteMany({ where: { token: inviteToken } }).catch(() => {});
        return NextResponse.json(
          { error: 'Invitation link has expired. Ask your brokerage admin to send a new invite.' },
          { status: 400 }
        );
      }

      const parsedInvite = parseInviteIdentifier(record.identifier);
      if (!parsedInvite || !parsedInvite.brokerageId) {
        return NextResponse.json(
          { error: 'Invalid invitation token' },
          { status: 400 }
        );
      }
      if (parsedInvite.email !== email) {
        return NextResponse.json(
          { error: 'This invitation was issued for a different email address' },
          { status: 400 }
        );
      }

      const brokerage = await prisma.brokerage.findUnique({
        where: { id: parsedInvite.brokerageId },
        select: { id: true },
      });
      if (!brokerage) {
        await prisma.verificationToken.deleteMany({ where: { token: inviteToken } }).catch(() => {});
        return NextResponse.json(
          { error: 'Invited brokerage no longer exists' },
          { status: 400 }
        );
      }

      let verifiedTeamId: string | null = null;
      if (parsedInvite.teamId) {
        const team = await prisma.team.findFirst({
          where: { id: parsedInvite.teamId, brokerageId: brokerage.id },
          select: { id: true },
        });
        verifiedTeamId = team?.id ?? null;
      }

      const { user, agent } = await prisma.$transaction(async (tx) => {
        const freshToken = await tx.verificationToken.findUnique({
          where: { token: inviteToken },
        });
        if (!freshToken || freshToken.expires < new Date()) {
          throw Object.assign(new Error('Invitation link is invalid or expired'), { statusCode: 400 });
        }

        const createdUser = await tx.user.create({
          data: {
            email,
            passwordHash,
            name,
            role: 'agent',
          },
        });

        const createdAgent = await tx.agent.create({
          data: {
            userId: createdUser.id,
            brokerageId: brokerage.id,
            teamId: verifiedTeamId,
            title: 'Agent',
          },
        });

        await tx.verificationToken.delete({ where: { token: inviteToken } });

        return { user: createdUser, agent: createdAgent };
      });

      const payload: SessionPayload = {
        userId: user.id,
        email: user.email,
        role: user.role,
        brokerageId: brokerage.id,
        agentId: agent.id,
      };

      const token = await createSessionToken(payload);
      await setSessionCookie(token);

      return NextResponse.json(
        {
          success: true,
          invited: true,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            agentProfile: agent,
            brokerageId: brokerage.id,
          },
        },
        { status: 201 }
      );
    }

    const effectiveBrokerageName = brokerageName || `${name}'s Brokerage`;

    // Atomic signup transaction: Tenant -> Brokerage -> Pipeline -> Stages -> User -> Agent.
    // Brokerage requires a parent Tenant (tenantId is NOT NULL in the schema);
    // wrapping all writes prevents orphaned tenant/brokerage rows on email races.
    const { user, agent, brokerageId } = await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: { name: effectiveBrokerageName },
      });

      const brokerage = await tx.brokerage.create({
        data: {
          tenantId: tenant.id,
          name: effectiveBrokerageName,
          slug: `${slugifyBrokerageName(effectiveBrokerageName)}-${Date.now()}`,
        },
      });

      const pipeline = await tx.pipeline.create({
        data: {
          name: 'Default Pipeline',
          brokerageId: brokerage.id,
          isDefault: true,
        },
      });

      await tx.pipelineStage.createMany({
        data: DEFAULT_STAGES.map((s) => ({ ...s, pipelineId: pipeline.id })),
      });

      const createdUser = await tx.user.create({
        data: {
          email,
          passwordHash,
          name,
          role: 'admin',
        },
      });

      const createdAgent = await tx.agent.create({
        data: {
          userId: createdUser.id,
          brokerageId: brokerage.id,
          title: 'Agent',
        },
      });

      return { user: createdUser, agent: createdAgent, brokerageId: brokerage.id };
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
      if ((error as { statusCode?: number })?.statusCode === 400) {
        return NextResponse.json({ error: (error as Error).message }, { status: 400 });
      }
    console.error('Registration error:', error);
    return NextResponse.json(
      { error: 'Registration failed' },
      { status: 500 }
    );
  }
}
