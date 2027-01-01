import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sendEmail } from '@/lib/mailer';
import { buildAuthUrl, isPlainObject, normalizeEmail } from '@/lib/auth/validate';
import { formatInviteIdentifier } from '@/lib/auth/invite-token';
import crypto from 'crypto';

/**
 * Team invite flow:
 * 1. Admin submits email (+ optional team)
 * 2. Generates a secure invite token
 * 3. Sends email with registration link containing the token (including BASE_PATH)
 * 4. User registers via /aicrm/register?invite=TOKEN
 */
export async function POST(request: NextRequest) {
  // requirePermission (team.manage): only roles with team management can invite.
  // Also narrows brokerageId to a non-optional string via BrokerageSession —
  // Prisma DROPS an undefined filter, so a missing value would silently widen
  // the query to every tenant. The guard's narrowed type prevents it.
  const auth = await requirePermission('team', 'manage');
  if (auth instanceof NextResponse) return auth;
  // session is now a BrokerageSession: brokerageId is a non-optional string here.
  const { session } = auth;

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    if (!isPlainObject(body)) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const email = normalizeEmail(body.email);
    if (!email) {
      return NextResponse.json(
        { error: 'A valid email address is required' },
        { status: 400 }
      );
    }

    if (body.teamId !== undefined && body.teamId !== null && body.teamId !== '') {
      if (typeof body.teamId !== 'string') {
        return NextResponse.json({ error: 'Invalid teamId' }, { status: 400 });
      }
      const team = await prisma.team.findFirst({
        where: { id: body.teamId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!team) {
        return NextResponse.json({ error: 'Team not found' }, { status: 404 });
      }
    }

    // Check if already a member
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: 'This email is already registered' },
        { status: 409 }
      );
    }

    const requestedTeamId =
      typeof body.teamId === 'string' && body.teamId.trim() ? body.teamId.trim() : null;

    // Generate invite token (24h expiry) scoped to brokerage + optional team
    const token = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const identifier = formatInviteIdentifier(session.brokerageId, requestedTeamId, email);

    await prisma.verificationToken.create({
      data: {
        identifier,
        token,
        expires,
      },
    });

    const inviteLink = buildAuthUrl(`/register?invite=${token}&email=${encodeURIComponent(email)}`);

    const broker = await prisma.brokerage.findUnique({
      where: { id: session.brokerageId },
      select: { name: true },
    });

    const sent = await sendEmail({
      to: email,
      subject: `You're invited to join ${broker?.name || 'our brokerage'} on AiCRM`,
      text: `You've been invited to join ${broker?.name || 'our brokerage'} on AiCRM.\n\nClick the link below to create your account:\n${inviteLink}\n\nThis invite expires in 24 hours.`,
    });

    if (!sent.success) {
      await prisma.verificationToken.deleteMany({ where: { identifier, token } });
      return NextResponse.json(
        { error: 'Failed to send invitation email' },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: `Invitation sent to ${email}`,
        ...(process.env.NODE_ENV !== 'production' ? { token } : {}),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error sending invite:', error);
    return NextResponse.json(
      { error: 'Failed to send invitation' },
      { status: 500 }
    );
  }
}
