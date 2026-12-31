'use client';
// W2 — Brand chrome: logo + app name + accent swapped per tenant, plus
// signed-in session indicator and sign-out action.

import { useState } from 'react';
import useSWR from 'swr';
import { LogOut } from 'lucide-react';
import { BASE_PATH } from '@/lib/base-path';

const safeJsonFetcher = async (url: string) => {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error((body as { error?: string })?.error || 'Request failed') as Error & {
      status?: number;
    };
    err.status = r.status;
    throw err;
  }
  return body;
};

const DEFAULT_APP_NAME = 'AiCRM';
const DEFAULT_ACCENT = '#2563eb';

type Branding = {
  appName: string | null;
  logoUrl: string | null;
  primaryColor: string | null;
  defaultAppName?: string;
};

type SessionUser = {
  id: string;
  email: string;
  name: string | null;
  role: string;
};

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

export default function BrandChrome() {
  const { data: brandingData } = useSWR<Branding>('/api/settings/branding', safeJsonFetcher, {
    shouldRetryOnError: false,
  });
  const { data: user } = useSWR<SessionUser>('/api/auth/me', safeJsonFetcher, {
    shouldRetryOnError: false,
  });
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const brand: Branding = brandingData ?? {
    appName: null,
    logoUrl: null,
    primaryColor: null,
  };

  const appName = brand.appName?.trim() || DEFAULT_APP_NAME;
  const accent = brand.primaryColor?.trim() || DEFAULT_ACCENT;
  const displayUser = user?.name?.trim() || user?.email || '';

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(null);
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string })?.error || 'Failed to sign out');
      }
      window.location.assign(`${BASE_PATH}/login`);
    } catch (e) {
      setSignOutError(e instanceof Error ? e.message : 'Failed to sign out');
      setSigningOut(false);
    }
  };

  return (
    <div
      style={{
        background: '#fff',
        borderBottom: '1px solid #e2e8f0',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '10px 16px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {brand.logoUrl ? (
            // Tenant-supplied URL — rendered as an image only, never injected as markup.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={brand.logoUrl}
              alt={appName + ' logo'}
              style={{ width: 32, height: 32, borderRadius: 6, objectFit: 'contain' }}
            />
          ) : (
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 6,
                background: accent,
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 13,
                fontWeight: 700,
              }}
              aria-hidden
            >
              {initials(appName)}
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
            <strong style={{ fontSize: 15, color: '#0f172a' }}>{appName}</strong>
            <span style={{ fontSize: 11, color: '#64748b' }}>Agentic Real Estate CRM</span>
          </div>
        </div>

        {user && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', lineHeight: 1.2 }}>
              <span style={{ fontSize: 13, fontWeight: 500, color: '#0f172a' }}>{displayUser}</span>
              <span style={{ fontSize: 11, color: '#64748b', textTransform: 'capitalize' }}>
                {user.role.replace('_', ' ')}
              </span>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              title="Sign out of your account"
              aria-label="Sign out"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderRadius: 8,
                border: '1px solid #cbd5e1',
                background: '#fff',
                color: '#334155',
                fontSize: 12,
                fontWeight: 500,
                cursor: signingOut ? 'not-allowed' : 'pointer',
                opacity: signingOut ? 0.6 : 1,
              }}
            >
              <LogOut className="w-3.5 h-3.5" />
              {signingOut ? 'Signing out...' : 'Sign out'}
            </button>
          </div>
        )}
      </div>

      {signOutError && (
        <div
          role="alert"
          style={{
            padding: '8px 16px',
            background: '#fef2f2',
            borderTop: '1px solid #fecaca',
            color: '#b91c1c',
            fontSize: 12,
          }}
        >
          {signOutError}
        </div>
      )}
    </div>
  );
}
