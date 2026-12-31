import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { sendEmail } from '@/lib/mailer';
import { buildAuthUrl, parseForgotPasswordInput } from '@/lib/auth/validate';
import { rateLimit, getClientIp } from '@/lib/rate-limit';
import crypto from 'crypto';

const GENERIC_RESET_MESSAGE = 'If an account exists for that email, a password reset link has been sent.';

export async function POST(request: NextRequest) {
  const rl = rateLimit({
    limit: 5,
    windowMs: 60 * 60 * 1000,
    identifier: `forgot:${getClientIp(request)}`,
  });

  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many requests. Try again later.' },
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

    const parsed = parseForgotPasswordInput(__body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { email } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      // Don't reveal whether the email exists
      return NextResponse.json({
        success: true,
        message: GENERIC_RESET_MESSAGE,
      });
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await prisma.verificationToken.create({
      data: {
        identifier: `reset:${email}`,
        token,
        expires,
      },
    });

    const resetLink = buildAuthUrl(`/reset-password?token=${token}`);

    const mailResult = await sendEmail({
      to: email,
      subject: 'Reset your AiCRM password',
      text: `Click this link to reset your password:\n${resetLink}\n\nThis link expires in 1 hour. If you did not request this, you can safely ignore this email.`,
    });

    if (!mailResult.success) {
      await prisma.verificationToken.deleteMany({ where: { token } }).catch(() => {});
      console.error('Password reset email delivery failed via provider:', mailResult.provider);
      return NextResponse.json(
        { error: 'Unable to send password reset email right now. Please try again later.' },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: GENERIC_RESET_MESSAGE,
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    return NextResponse.json(
      { error: 'Failed to send reset link' },
      { status: 500 }
    );
  }
}
