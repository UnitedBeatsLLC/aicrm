'use client';
// W2 — Branding settings: app name, logo URL, primary color per tenant.
// Pairs with BrandChrome, which reads the same endpoint to swap the shell chrome.

import { useCallback, useEffect, useState } from 'react';
import useSWR from 'swr';

const fetcher = async (url: string) => {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error((body as { error?: string })?.error || 'Failed to load branding settings');
  }
  return body;
};

const HEX_RE = /^#[0-9a-f]{6}$/i;
const DEFAULT_ACCENT = '#2563eb';

type Branding = {
  appName: string | null;
  logoUrl: string | null;
  primaryColor: string | null;
  tenantName?: string;
  defaultAppName?: string;
};

export default function BrandingSettingsCard() {
  const { data, mutate, error: loadError, isLoading } = useSWR<Branding>(
    '/api/settings/branding',
    fetcher
  );
  const brand: Branding = data ?? { appName: null, logoUrl: null, primaryColor: null };

  const [appName, setAppName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [primaryColor, setPrimaryColor] = useState(DEFAULT_ACCENT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setAppName(brand.appName ?? '');
    setLogoUrl(brand.logoUrl ?? '');
    setPrimaryColor(brand.primaryColor ?? DEFAULT_ACCENT);
    setSaved(false);
  }, [brand.appName, brand.logoUrl, brand.primaryColor]);

  const save = useCallback(async () => {
    setBusy(true);
    setError(null);
    setSaved(false);
    if (logoUrl.trim()) {
      try {
        const parsed = new URL(logoUrl.trim());
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          setError('Logo URL must use http or https');
          setBusy(false);
          return;
        }
      } catch {
        setError('Logo URL must be a valid http(s) URL');
        setBusy(false);
        return;
      }
    }
    if (primaryColor && !HEX_RE.test(primaryColor.trim())) {
      setError('Primary color must be a hex color like #2563eb');
      setBusy(false);
      return;
    }
    try {
      const res = await fetch('/api/settings/branding', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appName: appName.trim() || null,
          logoUrl: logoUrl.trim() || null,
          primaryColor: primaryColor.trim() || null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((json as { error?: string })?.error || 'Failed to save branding');
      setSaved(true);
      await mutate();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save branding');
    } finally {
      setBusy(false);
    }
  }, [appName, logoUrl, primaryColor, mutate]);

  const previewName = appName.trim() || brand.defaultAppName || 'AiCRM';
  const previewColor = HEX_RE.test(primaryColor.trim()) ? primaryColor.trim() : DEFAULT_ACCENT;

  return (
    <div>
      <p style={{ fontSize: 13, color: '#64748b', marginTop: 0 }}>
        Put your brokerage&apos;s name and colors on the app. The shell chrome swaps to match the
        tenant — logo, display name, and accent color.
      </p>

      {loadError && (
        <div
          role="alert"
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            padding: '8px 12px',
            borderRadius: 8,
            fontSize: 13,
            marginBottom: 12,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span>{(loadError as Error).message}</span>
          <button
            type="button"
            onClick={() => mutate()}
            style={{ ...smallRetryBtn }}
          >
            Retry
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '8px 12px', borderRadius: 8, fontSize: 13, marginBottom: 12 }}
        >
          {error}
        </div>
      )}
      {saved && (
        <div
          role="status"
          style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d', padding: '8px 12px', borderRadius: 8, fontSize: 13, marginBottom: 12 }}
        >
          Branding saved.
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, alignItems: 'start' }}>
        <fieldset style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 14, background: '#fff' }}>
          <legend style={{ fontSize: 12, fontWeight: 600, color: '#475569', padding: '0 6px' }}>Brand</legend>

          <label htmlFor="branding-app-name" style={{ fontSize: 12, color: '#475569', display: 'block', marginBottom: 10 }}>
            App name
            <input
              id="branding-app-name"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder={brand.defaultAppName || 'AiCRM'}
              style={inputStyle}
            />
          </label>

          <label htmlFor="branding-logo-url" style={{ fontSize: 12, color: '#475569', display: 'block', marginBottom: 10 }}>
            Logo URL
            <input
              id="branding-logo-url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://example.com/logo.png"
              style={inputStyle}
            />
          </label>

          <div style={{ fontSize: 12, color: '#475569', marginBottom: 10 }}>
            <label htmlFor="branding-primary-hex">Primary color</label>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <input
                type="color"
                aria-label="Pick primary brand color"
                value={HEX_RE.test(primaryColor.trim()) ? primaryColor.trim() : DEFAULT_ACCENT}
                onChange={(e) => setPrimaryColor(e.target.value)}
                style={{ width: 44, height: 34, padding: 2, border: '1px solid #cbd5e1', borderRadius: 6, background: '#fff', cursor: 'pointer' }}
              />
              <input
                id="branding-primary-hex"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                placeholder="#2563eb"
                style={{ ...inputStyle, marginTop: 0, flex: 1 }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={save}
            disabled={busy || isLoading}
            style={{ ...primaryBtn, opacity: busy || isLoading ? 0.6 : 1 }}
          >
            {busy ? 'Saving...' : 'Save branding'}
          </button>
          {isLoading && <span style={{ fontSize: 11, color: '#64748b', marginLeft: 8 }}>Loading...</span>}
        </fieldset>

        <fieldset style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 14, background: '#f8fafc' }}>
          <legend style={{ fontSize: 12, fontWeight: 600, color: '#475569', padding: '0 6px' }}>Preview</legend>
          <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden', background: '#fff' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                borderBottom: '1px solid #e2e8f0',
              }}
            >
              {logoUrl.trim() ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl.trim()}
                  alt=""
                  style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'contain' }}
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 6,
                    background: previewColor,
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  {previewName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <strong style={{ fontSize: 14, color: '#0f172a' }}>{previewName}</strong>
            </div>
            <div style={{ padding: 12, display: 'flex', gap: 8, alignItems: 'center' }}>
              <span
                style={{
                  background: previewColor,
                  color: '#fff',
                  border: 'none',
                  borderRadius: 6,
                  padding: '6px 12px',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                Accent button
              </span>
              <span style={{ fontSize: 12, color: '#64748b' }}>Shell accent preview</span>
            </div>
          </div>
          <p style={{ fontSize: 11, color: '#64748b', margin: '10px 0 0' }}>
            This is how the top bar and primary actions will look once saved.
          </p>
        </fieldset>
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  marginTop: 4,
  padding: '7px 9px',
  border: '1px solid #cbd5e1',
  borderRadius: 6,
  fontSize: 13,
};

const primaryBtn: React.CSSProperties = {
  marginTop: 4,
  padding: '8px 16px',
  background: '#2563eb',
  color: '#fff',
  border: 'none',
  borderRadius: 6,
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
};

const smallRetryBtn: React.CSSProperties = {
  padding: '4px 10px',
  background: '#fff',
  color: '#b91c1c',
  border: '1px solid #fca5a5',
  borderRadius: 6,
  fontSize: 12,
  fontWeight: 500,
  cursor: 'pointer',
};
