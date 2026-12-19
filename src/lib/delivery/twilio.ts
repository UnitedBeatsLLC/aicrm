/**
 * Twilio SMS transport.
 *
 * Same contract as resend.ts: live send when all three credentials resolve
 * (env or vault), console-mock otherwise. Credentials come from
 * `resolveTwilioConfig` so the vault UI can activate SMS without a restart
 * touching `.env`.
 */

import { resolveTwilioConfig } from './credentials';

export interface SmsSendResult {
  success: boolean;
  provider: 'twilio' | 'console';
  messageId?: string;
  error?: string;
}

export async function sendSms(
  to: string,
  body: string,
  opts: { env?: Record<string, string | undefined> } = {}
): Promise<SmsSendResult> {
  const config = await resolveTwilioConfig(opts.env);

  if (!config) {
    console.log(`\n📱 SMS (console-mock): to=${to}\n${body}\n`);
    return { success: true, provider: 'console' };
  }

  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        To: to,
        From: config.from,
        Body: body,
      }),
    }
  );

  const data = (await res.json().catch(() => ({}))) as { sid?: string; message?: string };
  if (!res.ok) {
    return {
      success: false,
      provider: 'twilio',
      error: data.message || `HTTP ${res.status}`,
    };
  }
  return { success: true, provider: 'twilio', messageId: data.sid };
}
