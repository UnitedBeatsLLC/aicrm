import { BASE_PATH } from '@/lib/base-path';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ValidationError {
  ok: false;
  error: string;
}

export type AuthValidationResult<T> = { ok: true; data: T } | ValidationError;

export interface ParsedLoginInput {
  email: string;
  password: string;
}

export interface ParsedRegisterInput {
  email: string;
  password: string;
  name: string;
  brokerageName: string | null;
  inviteToken: string | null;
}

export interface ParsedEmailInput {
  email: string;
}

export interface ParsedResetPasswordInput {
  token: string;
  password: string;
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  if (!normalized || normalized.length > 254 || !EMAIL_RE.test(normalized)) {
    return null;
  }
  return normalized;
}

export function parseLoginInput(body: unknown): AuthValidationResult<ParsedLoginInput> {
  if (!isPlainObject(body)) {
    return { ok: false, error: 'Invalid JSON body' };
  }

  const email = normalizeEmail(body.email);
  const password = body.password;

  if (!email || typeof password !== 'string' || password.length === 0) {
    return { ok: false, error: 'Email and password are required' };
  }

  if (password.length > 1024) {
    return { ok: false, error: 'Password is too long' };
  }

  return { ok: true, data: { email, password } };
}

export function parseRegisterInput(body: unknown): AuthValidationResult<ParsedRegisterInput> {
  if (!isPlainObject(body)) {
    return { ok: false, error: 'Invalid JSON body' };
  }

  const email = normalizeEmail(body.email);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const password = body.password;
  const rawBrokerage = body.brokerageName;

  if (!email || !name || typeof password !== 'string' || password.length === 0) {
    return { ok: false, error: 'Email, password, and name are required' };
  }

  if (name.length > 120) {
    return { ok: false, error: 'Name must be 120 characters or fewer' };
  }

  if (password.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters' };
  }

  if (password.length > 128) {
    return { ok: false, error: 'Password must be 128 characters or fewer' };
  }

  let brokerageName: string | null = null;
  if (rawBrokerage !== undefined && rawBrokerage !== null) {
    if (typeof rawBrokerage !== 'string') {
      return { ok: false, error: 'Brokerage name must be a string' };
    }
    const trimmed = rawBrokerage.trim();
    if (trimmed.length > 120) {
      return { ok: false, error: 'Brokerage name must be 120 characters or fewer' };
    }
    brokerageName = trimmed || null;
  }

  let inviteToken: string | null = null;
  if (body.inviteToken !== undefined && body.inviteToken !== null) {
    if (typeof body.inviteToken !== 'string') {
      return { ok: false, error: 'Invitation token must be a string' };
    }
    const trimmedInvite = body.inviteToken.trim();
    if (trimmedInvite.length > 256) {
      return { ok: false, error: 'Invalid invitation token' };
    }
    inviteToken = trimmedInvite || null;
  }

  return {
    ok: true,
    data: { email, password, name, brokerageName, inviteToken },
  };
}

export function parseForgotPasswordInput(body: unknown): AuthValidationResult<ParsedEmailInput> {
  if (!isPlainObject(body)) {
    return { ok: false, error: 'Invalid JSON body' };
  }
  const email = normalizeEmail(body.email);
  if (!email) {
    return { ok: false, error: 'A valid email address is required' };
  }
  return { ok: true, data: { email } };
}

export function parseVerifyEmailInput(body: unknown): AuthValidationResult<ParsedEmailInput> {
  if (!isPlainObject(body)) {
    return { ok: false, error: 'Invalid JSON body' };
  }
  const email = normalizeEmail(body.email);
  if (!email) {
    return { ok: false, error: 'A valid email address is required' };
  }
  return { ok: true, data: { email } };
}

export function parseResetPasswordInput(body: unknown): AuthValidationResult<ParsedResetPasswordInput> {
  if (!isPlainObject(body)) {
    return { ok: false, error: 'Invalid JSON body' };
  }

  const token = typeof body.token === 'string' ? body.token.trim() : '';
  const password = body.password;

  if (!token || typeof password !== 'string' || password.length === 0) {
    return { ok: false, error: 'Token and password are required' };
  }

  if (token.length > 256) {
    return { ok: false, error: 'Invalid reset token' };
  }

  if (password.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters' };
  }

  if (password.length > 128) {
    return { ok: false, error: 'Password must be 128 characters or fewer' };
  }

  return { ok: true, data: { token, password } };
}

/**
 * Validate a post-login redirect target so login cannot become an open redirect
 * and never double-prefixes Next's basePath (`/aicrm`).
 */
export function safeRedirectPath(raw: string | null | undefined, fallback = '/'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  // Must be a root-relative path, never protocol-relative (`//evil.com`) or backslash-smuggled (`/\evil.com`).
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  if (/[\r\n]/.test(trimmed)) {
    return fallback;
  }

  // Next's router.push() prepends basePath automatically, so strip an explicit prefix if present.
  if (trimmed === BASE_PATH || trimmed === `${BASE_PATH}/`) {
    return '/';
  }
  if (trimmed.startsWith(`${BASE_PATH}/`)) {
    return trimmed.slice(BASE_PATH.length);
  }
  return trimmed;
}

export function slugifyBrokerageName(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug || 'brokerage';
}

/**
 * Build an absolute link into the mounted app (respecting BASE_PATH `/aicrm`
 * without double-prefixing when APP_URL already ends with `/aicrm`).
 */
export function buildAuthUrl(path: string, appUrl?: string): string {
  const base = (appUrl ?? process.env.APP_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (base.endsWith(BASE_PATH) || base.endsWith(`${BASE_PATH}/`)) {
    return `${base}${normalizedPath}`;
  }
  return `${base}${BASE_PATH}${normalizedPath}`;
}
