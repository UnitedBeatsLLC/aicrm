/**
 * Mailer abstraction for transactional email (verify, reset, team invite).
 *
 * Console by default so development never needs a provider. When
 * `EMAIL_PROVIDER=resend` (or RESEND_API_KEY is set and provider is left at
 * console), mail goes through the same Resend transport the campaign
 * scheduler uses — one send path per channel, credentials from env or vault.
 *
 * SMTP remains unimplemented; it returns success:false rather than pretending.
 */

import { sendEmail as sendViaResend } from './delivery/resend';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export async function sendEmail(message: EmailMessage): Promise<{ success: boolean; provider: string }> {
  const provider = process.env.EMAIL_PROVIDER || 'console';

  // Explicit resend, or console-with-a-key: keys present means the operator
  // expects real mail. Console is the fallback only when nothing is configured.
  const wantsResend = provider === 'resend' || (provider === 'console' && Boolean(process.env.RESEND_API_KEY));

  if (wantsResend || provider === 'sendgrid') {
    if (provider === 'sendgrid') {
      // Not wired yet — fail honestly instead of dropping the mail silently.
      console.warn('SendGrid provider not yet configured — email not sent:', message.to);
      return { success: false, provider: 'sendgrid' };
    }
    const r = await sendViaResend(message.to, message.subject, message.html ?? `<p>${message.text}</p>`, {
      text: message.text,
    });
    return { success: r.success, provider: r.provider };
  }

  if (provider === 'smtp') {
    console.warn('SMTP provider not yet configured — email not sent:', message.to);
    return { success: false, provider: 'smtp' };
  }

  // Development: log to console with a prominent "EMAIL" banner
  console.log('\n📧 ─────────── EMAIL (dev console) ───────────');
  console.log(`To:      ${message.to}`);
  console.log(`Subject: ${message.subject}`);
  console.log('Body:');
  console.log(message.text);
  console.log('──────────────────────────────────────────────\n');
  return { success: true, provider: 'console' };
}
