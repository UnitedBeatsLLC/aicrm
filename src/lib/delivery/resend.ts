/**
 * Resend email transport.
 *
 * Real HTTP send when a key is present (env or vault); console-mock otherwise
 * so workflows still complete in development. The mock is loud on purpose —
 * a "sent" result that left nothing is the failure mode this project keeps
 * getting bitten by ("registered ≠ working").
 */

import { resolveResendApiKey } from './credentials';

export interface EmailSendResult {
  success: boolean;
  provider: 'resend' | 'console';
  messageId?: string;
  error?: string;
}

export async function sendEmail(
  to: string,
  subject: string,
  html: string,
  opts: { from?: string; text?: string; env?: Record<string, string | undefined> } = {}
): Promise<EmailSendResult> {
  const key = await resolveResendApiKey(opts.env);
  const from = opts.from || opts.env?.EMAIL_FROM || process.env.EMAIL_FROM || 'AiCRM <onboarding@resend.dev>';

  if (!key) {
    console.log(`\n📧 Email (console-mock): to=${to} subject=${subject}\n${html}\n`);
    return { success: true, provider: 'console' };
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html,
      text: opts.text ?? html.replace(/<[^>]+>/g, ' '),
    }),
  });

  const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok) {
    return {
      success: false,
      provider: 'resend',
      error: data.message || `HTTP ${res.status}`,
    };
  }
  return { success: true, provider: 'resend', messageId: data.id };
}
