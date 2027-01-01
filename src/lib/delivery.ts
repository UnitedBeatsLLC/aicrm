/**
 * Unified delivery transport — SMS + email.
 *
 * Delegates to the real provider clients in `./delivery/{twilio,resend}` so
 * there is exactly one send implementation per channel. Those modules resolve
 * credentials from env **or** the encrypted vault, and fall back to a loud
 * console-mock when neither is configured.
 *
 * Credential env names (values live in .env or the Vault UI, never in the repo):
 *   SMS:   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER
 *   Email: RESEND_API_KEY (from defaults to EMAIL_FROM)
 */

import { sendSms } from './delivery/twilio';
import { sendEmail } from './delivery/resend';

export interface DeliveryMessage {
  to: string;
  body: string;
  subject?: string;
}

export interface DeliveryResult {
  success: boolean;
  channel: 'sms' | 'email';
  provider: string;
  messageId?: string;
  error?: string;
}

export async function sendMessage(
  msg: DeliveryMessage,
  channel: 'sms' | 'email'
): Promise<DeliveryResult> {
  if (channel === 'sms') {
    const r = await sendSms(msg.to, msg.body);
    return { success: r.success, channel: 'sms', provider: r.provider, messageId: r.messageId, error: r.error };
  }
  const r = await sendEmail(msg.to, msg.subject || 'Message from AiCRM', msg.body);
  return { success: r.success, channel: 'email', provider: r.provider, messageId: r.messageId, error: r.error };
}

/**
 * Resolve a contact's destination (phone for SMS, email for email).
 * When `tenantId` is supplied, enforces tenant ownership so background
 * automation cannot read another tenant's contact details.
 */
export async function resolveDestination(
  contactId: string,
  channel: 'sms' | 'email',
  tenantId?: string
): Promise<string | null> {
  const { default: prisma } = await import('@/lib/db/prisma');
  const contact = tenantId
    ? await prisma.contact.findFirst({
        where: { id: contactId, tenantId },
        select: { phone: true, email: true },
      })
    : await prisma.contact.findUnique({
        where: { id: contactId },
        select: { phone: true, email: true },
      });
  if (!contact) return null;
  return channel === 'sms' ? contact.phone : contact.email;
}
