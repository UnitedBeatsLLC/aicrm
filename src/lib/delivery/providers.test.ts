import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/delivery/credentials', () => ({
  resolveResendApiKey: vi.fn(),
  resolveTwilioConfig: vi.fn(),
}));

import { sendEmail } from './resend';
import { sendSms } from './twilio';
import { resolveResendApiKey, resolveTwilioConfig } from './credentials';

const resolveResend = resolveResendApiKey as unknown as ReturnType<typeof vi.fn>;
const resolveTwilio = resolveTwilioConfig as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  resolveResend.mockReset();
  resolveTwilio.mockReset();
  vi.unstubAllGlobals();
});

describe('sendEmail', () => {
  it('console-mocks and succeeds when no key resolves', async () => {
    resolveResend.mockResolvedValue(null);
    const r = await sendEmail('a@b.c', 'Hi', '<p>x</p>');
    expect(r).toEqual({ success: true, provider: 'console' });
  });

  it('POSTs to Resend when a key resolves', async () => {
    resolveResend.mockResolvedValue('re_live');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'email_1' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const r = await sendEmail('a@b.c', 'Hi', '<p>x</p>');
    expect(r).toEqual({ success: true, provider: 'resend', messageId: 'email_1' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('returns the provider error instead of a false success', async () => {
    resolveResend.mockResolvedValue('re_live');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => ({ message: 'invalid to' }),
      })
    );
    const r = await sendEmail('bad', 'Hi', '<p>x</p>');
    expect(r.success).toBe(false);
    expect(r.error).toBe('invalid to');
  });
});

describe('sendSms', () => {
  it('console-mocks and succeeds when Twilio config is incomplete', async () => {
    resolveTwilio.mockResolvedValue(null);
    const r = await sendSms('+15550001111', 'hello');
    expect(r).toEqual({ success: true, provider: 'console' });
  });

  it('POSTs to Twilio when config resolves', async () => {
    resolveTwilio.mockResolvedValue({
      accountSid: 'AC1',
      authToken: 'tok',
      from: '+15550002222',
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ sid: 'SM1' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const r = await sendSms('+15550001111', 'hello');
    expect(r).toEqual({ success: true, provider: 'twilio', messageId: 'SM1' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.twilio.com/2010-04-01/Accounts/AC1/Messages.json',
      expect.objectContaining({ method: 'POST' })
    );
  });
});
