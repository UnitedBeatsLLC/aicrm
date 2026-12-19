import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the db and encryption so vault lookup is testable without a live schema.
vi.mock('@/lib/db/prisma', () => ({
  default: {
    apiKey: {
      findUnique: vi.fn(),
    },
  },
}));
vi.mock('@/lib/encryption', () => ({
  decrypt: vi.fn(),
}));

import { resolveDeliveryCredential, resolveTwilioConfig, hasLiveDelivery } from './credentials';
import { default as prisma } from '@/lib/db/prisma';
import { decrypt } from '@/lib/encryption';

const findUnique = prisma.apiKey.findUnique as unknown as ReturnType<typeof vi.fn>;
const decryptMock = decrypt as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  findUnique.mockReset();
  decryptMock.mockReset();
});

describe('resolveDeliveryCredential', () => {
  it('prefers env over vault', async () => {
    const value = await resolveDeliveryCredential('RESEND_API_KEY', { RESEND_API_KEY: 're_env' });
    expect(value).toBe('re_env');
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('ignores blank env and falls through to vault', async () => {
    findUnique.mockResolvedValue({ key: 'enc' });
    decryptMock.mockReturnValue('re_vault');
    const value = await resolveDeliveryCredential('RESEND_API_KEY', { RESEND_API_KEY: '   ' });
    expect(value).toBe('re_vault');
    expect(findUnique).toHaveBeenCalledWith({ where: { provider: 'resend' } });
    expect(decryptMock).toHaveBeenCalledWith('enc');
  });

  it('returns null when neither env nor vault has the key', async () => {
    findUnique.mockResolvedValue(null);
    const value = await resolveDeliveryCredential('TWILIO_FROM_NUMBER', {});
    expect(value).toBeNull();
  });

  it('returns null (does not throw) when vault decrypt fails', async () => {
    findUnique.mockResolvedValue({ key: 'enc' });
    decryptMock.mockImplementation(() => {
      throw new Error('Decryption failed');
    });
    const value = await resolveDeliveryCredential('TWILIO_AUTH_TOKEN', {});
    expect(value).toBeNull();
  });
});

describe('resolveTwilioConfig', () => {
  it('returns null unless all three credentials resolve', async () => {
    findUnique.mockResolvedValue(null);
    expect(await resolveTwilioConfig({ TWILIO_ACCOUNT_SID: 'AC1' })).toBeNull();
    expect(
      await resolveTwilioConfig({
        TWILIO_ACCOUNT_SID: 'AC1',
        TWILIO_AUTH_TOKEN: 'tok',
      })
    ).toBeNull();
  });

  it('returns the full config when all three are present', async () => {
    const cfg = await resolveTwilioConfig({
      TWILIO_ACCOUNT_SID: 'AC1',
      TWILIO_AUTH_TOKEN: 'tok',
      TWILIO_FROM_NUMBER: '+15550001111',
    });
    expect(cfg).toEqual({
      accountSid: 'AC1',
      authToken: 'tok',
      from: '+15550001111',
    });
    expect(findUnique).not.toHaveBeenCalled();
  });
});

describe('hasLiveDelivery', () => {
  it('is mock when either channel is unconfigured', async () => {
    findUnique.mockResolvedValue(null);
    const r = await hasLiveDelivery({ RESEND_API_KEY: 're_x' });
    expect(r).toEqual({ emailLive: true, smsLive: false, mock: true });
  });

  it('is live when both channels resolve from env', async () => {
    const r = await hasLiveDelivery({
      RESEND_API_KEY: 're_x',
      TWILIO_ACCOUNT_SID: 'AC1',
      TWILIO_AUTH_TOKEN: 'tok',
      TWILIO_FROM_NUMBER: '+15550001111',
    });
    expect(r).toEqual({ emailLive: true, smsLive: true, mock: false });
    expect(findUnique).not.toHaveBeenCalled();
  });
});
