import { describe, expect, it } from 'vitest';
import {
  buildAuthUrl,
  normalizeEmail,
  parseForgotPasswordInput,
  parseLoginInput,
  parseRegisterInput,
  parseResetPasswordInput,
  parseVerifyEmailInput,
  safeRedirectPath,
  slugifyBrokerageName,
} from './validate';

describe('auth validation helpers', () => {
  it('normalizes valid emails and rejects malformed inputs', () => {
    expect(normalizeEmail('  Agent@Example.COM ')).toBe('agent@example.com');
    expect(normalizeEmail('not-an-email')).toBeNull();
    expect(normalizeEmail('')).toBeNull();
    expect(normalizeEmail(123)).toBeNull();
    expect(normalizeEmail(`${'a'.repeat(250)}@x.com`)).toBeNull();
  });

  it('validates login inputs strictly', () => {
    expect(parseLoginInput(null)).toEqual({ ok: false, error: 'Invalid JSON body' });
    expect(parseLoginInput([])).toEqual({ ok: false, error: 'Invalid JSON body' });
    expect(parseLoginInput({ email: 'bad', password: 'secret' }).ok).toBe(false);
    expect(parseLoginInput({ email: 'a@b.com', password: '' }).ok).toBe(false);
    expect(parseLoginInput({ email: '  User@Example.com ', password: 'pw' })).toEqual({
      ok: true,
      data: { email: 'user@example.com', password: 'pw' },
    });
  });

  it('validates registration inputs including optional brokerage name and invite token', () => {
    expect(parseRegisterInput('bad').ok).toBe(false);
    expect(
      parseRegisterInput({ name: '   ', email: 'a@b.com', password: 'password123' }).ok
    ).toBe(false);
    expect(
      parseRegisterInput({ name: 'Jane', email: 'invalid', password: 'password123' }).ok
    ).toBe(false);
    expect(
      parseRegisterInput({ name: 'Jane', email: 'jane@realty.com', password: 'short' }).ok
    ).toBe(false);
    expect(
      parseRegisterInput({ name: 'Jane', email: 'jane@realty.com', password: 'password123', inviteToken: 123 }).ok
    ).toBe(false);
    expect(
      parseRegisterInput({ name: 'Jane', email: 'jane@realty.com', password: 'password123', inviteToken: 'x'.repeat(257) }).ok
    ).toBe(false);
    expect(
      parseRegisterInput({
        name: '  Jane Doe ',
        email: ' Jane@Realty.com ',
        password: 'password123',
        brokerageName: '   ',
      })
    ).toEqual({
      ok: true,
      data: {
        name: 'Jane Doe',
        email: 'jane@realty.com',
        password: 'password123',
        brokerageName: null,
        inviteToken: null,
      },
    });
    expect(
      parseRegisterInput({
        name: 'Jane Doe',
        email: 'jane@realty.com',
        password: 'password123',
        brokerageName: '  Excel Realty  ',
        inviteToken: '  inv-token-123  ',
      })
    ).toEqual({
      ok: true,
      data: {
        name: 'Jane Doe',
        email: 'jane@realty.com',
        password: 'password123',
        brokerageName: 'Excel Realty',
        inviteToken: 'inv-token-123',
      },
    });
  });

  it('validates forgot-password and verify-email inputs', () => {
    expect(parseForgotPasswordInput(null).ok).toBe(false);
    expect(parseForgotPasswordInput({ email: 'not-email' }).ok).toBe(false);
    expect(parseForgotPasswordInput({ email: ' Owner@Brokerage.io ' })).toEqual({
      ok: true,
      data: { email: 'owner@brokerage.io' },
    });
    expect(parseVerifyEmailInput({ email: 42 }).ok).toBe(false);
    expect(parseVerifyEmailInput({ email: ' Verify@Brokerage.io ' })).toEqual({
      ok: true,
      data: { email: 'verify@brokerage.io' },
    });
  });

  it('validates reset-password inputs', () => {
    expect(parseResetPasswordInput(null).ok).toBe(false);
    expect(parseResetPasswordInput({ token: '   ', password: 'password123' }).ok).toBe(false);
    expect(parseResetPasswordInput({ token: 'abc', password: 'short' }).ok).toBe(false);
    expect(parseResetPasswordInput({ token: '  tok123  ', password: 'newpassword1' })).toEqual({
      ok: true,
      data: { token: 'tok123', password: 'newpassword1' },
    });
  });

  it('blocks open redirects and strips duplicate /aicrm prefix', () => {
    expect(safeRedirectPath('/contacts')).toBe('/contacts');
    expect(safeRedirectPath('/contacts?status=active')).toBe('/contacts?status=active');
    expect(safeRedirectPath('/aicrm/contacts')).toBe('/contacts');
    expect(safeRedirectPath('/aicrm')).toBe('/');
    expect(safeRedirectPath('https://evil.example/phish')).toBe('/');
    expect(safeRedirectPath('//evil.example/phish')).toBe('/');
    expect(safeRedirectPath('/\\evil.example')).toBe('/');
    expect(safeRedirectPath('/contacts\r\nSet-Cookie: x=1')).toBe('/');
    expect(safeRedirectPath(null)).toBe('/');
  });

  it('produces clean URL-safe brokerage slugs', () => {
    expect(slugifyBrokerageName('Excel Legacy Realty Group')).toBe('excel-legacy-realty-group');
    expect(slugifyBrokerageName('!!!')).toBe('brokerage');
    expect(slugifyBrokerageName('   ---   ')).toBe('brokerage');
    expect(slugifyBrokerageName('O’Connor & Co.')).toBe('o-connor-co');
  });

  it('builds auth URLs with /aicrm basePath without double-prefixing', () => {
    expect(buildAuthUrl('/reset-password?token=abc', 'https://crm.example.com')).toBe(
      'https://crm.example.com/aicrm/reset-password?token=abc'
    );
    expect(buildAuthUrl('/reset-password?token=abc', 'https://crm.example.com/aicrm/')).toBe(
      'https://crm.example.com/aicrm/reset-password?token=abc'
    );
  });
});
