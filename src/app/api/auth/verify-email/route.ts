import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { sendEmail } from '@/lib/mailer';
import { buildAuthUrl, parseVerifyEmailInput } from '@/lib/auth/validate';
import { rateLimit, getClientIp } from '@/lib/rate-limit';
import crypto from 'crypto';

/**
 * Request email verification (resend flow).
 * A verification token is created and sent via configured mailer.
 */
export async function POST(request: NextRequest) {
  const rl = rateLimit({
    limit: 5,
    windowMs: 60 * 60 * 1000,
    identifier: `verify:${getClientIp(request)}`,
  });

  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many verification requests. Try again later.' },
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

    const parsed = parseVerifyEmailInput(__body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { email } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      // Don't reveal whether the email exists
      return NextResponse.json({ success: true, message: 'If the email exists, a verification link has been sent.' });
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await prisma.verificationToken.create({
      data: {
        identifier: `verify:${email}`,
        token,
        expires,
      },
    });

    const verifyLink = buildAuthUrl(`/api/auth/verify-email?token=${token}`);

    const mailResult = await sendEmail({
      to: email,
      subject: 'Verify your AiCRM email',
      text: `Click this link to verify your email:\n${verifyLink}\n\nThis link expires in 24 hours.`,
    });

    if (!mailResult.success) {
      await prisma.verificationToken.deleteMany({ where: { token } }).catch(() => {});
      console.error('Verification email delivery failed via provider:', mailResult.provider);
      return NextResponse.json(
        { error: 'Unable to send verification email right now. Please try again later.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true, message: 'Verification link sent.' });
  } catch (error) {
    console.error('Verify email error:', error);
    return NextResponse.json({ error: 'Failed to send verification' }, { status: 500 });
  }
}

/**
 * Confirm email verification via token.
 */
export async function GET(request: NextRequest) {
  const token = new URL(request.url).searchParams.get('token');

  if (!token || token.length > 256) {
    return NextResponse.json({ error: 'Invalid verification token' }, { status: 400 });
  }

  try {
    const record = await prisma.verificationToken.findUnique({
      where: { token },
    });

    if (!record) {
      return NextResponse.json(
        { error: 'Invalid or expired verification token' },
        { status: 400 }
      );
    }

    if (record.expires < new Date()) {
      await prisma.verificationToken.deleteMany({ where: { token } }).catch(() => {});
      return NextResponse.json(
        { error: 'Invalid or expired verification token' },
        { status: 400 }
      );
    }

    if (!record.identifier.startsWith('verify:')) {
      return NextResponse.json(
        { error: 'Invalid verification token type' },
        { status: 400 }
      );
    }

    const email = record.identifier.slice('verify:'.length);
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    await prisma.verificationToken.delete({ where: { token } });

    return NextResponse.json({
      success: true,
      message: 'Email verified successfully',
    });
  } catch (error) {
    console.error('Verify email confirm error:', error);
    return NextResponse.json(
      { error: 'Failed to verify email' },
      { status: 500 }
    );
  }
}
