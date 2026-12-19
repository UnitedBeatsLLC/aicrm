/**
 * Delivery credential resolution — env first, then the encrypted ApiKey vault.
 *
 * WHY NOT ENV-ONLY: the operator surface for provider keys is the Vault UI
 * (`/api/vault`, AES-256-GCM at rest). If send paths only read `process.env`,
 * a key stored through the UI is silently ignored and every send falls back
 * to console-mock while looking configured. Resolve env first so an explicit
 * server environment still wins, then fall back to the vault.
 *
 * VALUES ARE NEVER LOGGED. Callers get the secret or `null` and nothing else.
 */

import { decrypt } from '@/lib/encryption';

/** Env var name → ApiKey.provider column. Keep these stable; they are data keys. */
const VAULT_PROVIDER_BY_ENV: Record<string, string> = {
  RESEND_API_KEY: 'resend',
  TWILIO_ACCOUNT_SID: 'twilio_sid',
  TWILIO_AUTH_TOKEN: 'twilio_auth',
  TWILIO_FROM_NUMBER: 'twilio_from',
};

export type DeliveryEnvName = keyof typeof VAULT_PROVIDER_BY_ENV;

/**
 * Resolve one delivery credential. Never throws on vault/decrypt failure —
 * a broken vault must degrade to console-mock, not crash a send.
 */
export async function resolveDeliveryCredential(
  name: DeliveryEnvName,
  env: Record<string, string | undefined> = process.env as Record<string, string | undefined>
): Promise<string | null> {
  const fromEnv = env[name];
  if (fromEnv && fromEnv.trim() !== '') return fromEnv.trim();

  const provider = VAULT_PROVIDER_BY_ENV[name];
  try {
    const { default: prisma } = await import('@/lib/db/prisma');
    const row = await prisma.apiKey.findUnique({ where: { provider } });
    if (!row?.key) return null;
    const value = decrypt(row.key);
    return value.trim() === '' ? null : value.trim();
  } catch {
    // Vault unreachable or decrypt failed (wrong ENCRYPTION_SECRET): treat as unset.
    return null;
  }
}

/** All four SMS credentials present (env or vault). */
export async function resolveTwilioConfig(
  env: Record<string, string | undefined> = process.env as Record<string, string | undefined>
): Promise<{ accountSid: string; authToken: string; from: string } | null> {
  const accountSid = await resolveDeliveryCredential('TWILIO_ACCOUNT_SID', env);
  const authToken = await resolveDeliveryCredential('TWILIO_AUTH_TOKEN', env);
  const from = await resolveDeliveryCredential('TWILIO_FROM_NUMBER', env);
  if (!accountSid || !authToken || !from) return null;
  return { accountSid, authToken, from };
}

/** Resend API key (env or vault), or null when sending must fall back. */
export async function resolveResendApiKey(
  env: Record<string, string | undefined> = process.env as Record<string, string | undefined>
): Promise<string | null> {
  return resolveDeliveryCredential('RESEND_API_KEY', env);
}

/**
 * True when BOTH channels can reach a real provider. Used by campaign
 * diagnosis so a vault-only key does not raise a false DELIVERY_MOCK warning.
 */
export async function hasLiveDelivery(
  env: Record<string, string | undefined> = process.env as Record<string, string | undefined>
): Promise<{ emailLive: boolean; smsLive: boolean; mock: boolean }> {
  const emailLive = Boolean(await resolveResendApiKey(env));
  const smsLive = Boolean(await resolveTwilioConfig(env));
  return { emailLive, smsLive, mock: !emailLive || !smsLive };
}
