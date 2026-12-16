'use client';
// W2 — Brand chrome: logo + app name + accent swapped per tenant.
// Reads `/api/settings/branding` and falls back to platform defaults when the
// tenant has not customized anything. Rendered above the dashboard shell.

import useSWR from 'swr';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const DEFAULT_APP_NAME = 'AiCRM';
const DEFAULT_ACCENT = '#2563eb';

type Branding = {
  appName: string | null;
  logoUrl: string | null;
  primaryColor: string | null;
  defaultAppName?: string;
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
  const { data } = useSWR('/api/settings/branding', fetcher);
  const brand: Branding = data ?? { appName: null, logoUrl: null, primaryColor: null };

  const appName = brand.appName?.trim() || DEFAULT_APP_NAME;
  const accent = brand.primaryColor?.trim() || DEFAULT_ACCENT;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 16px',
        background: '#fff',
        borderBottom: '1px solid #e2e8f0',
      }}
    >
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
        <span style={{ fontSize: 11, color: '#94a3b8' }}>Agentic Real Estate CRM</span>
      </div>
    </div>
  );
}
