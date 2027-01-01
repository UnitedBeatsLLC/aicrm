'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

/**
 * W4 permission matrix — "different people see different things".
 *
 * Renders the (module × action) capability grid for each built-in role and lets
 * a `team.manage` user grant/restrict per cell. Saves via `PUT /api/team/roles`
 * with replace semantics (the body carries the FULL grant set per edited role).
 *
 * Append-only cells (audit.create/update/delete) stay non-interactive — users
 * read audit; the system writes it.
 *
 * The computation is pure and unit-tested (`src/lib/auth/permissions.ts`);
 * this component only fetches, edits, and saves.
 */

type RoleGrants = Record<string, string[]>;

type RolesPayload = {
  modules: string[];
  actions: string[];
  roles: Array<{ role: string; grants: RoleGrants; isCustom?: boolean }>;
  appendOnly: Array<{ module: string; action: string }>;
};

type Props = {
  /** Present so the card satisfies DashboardShell's `PanelProps`. Unused — the API derives tenant from the session. */
  tenantId?: string;
};

function roleLabel(role: string): string {
  switch (role) {
    case 'agent':
      return 'Agent';
    case 'admin':
      return 'Admin';
    case 'brokerage_admin':
      return 'Brokerage admin';
    default:
      return role;
  }
}

function isAppendOnly(
  appendOnly: Array<{ module: string; action: string }>,
  module: string,
  action: string
): boolean {
  return appendOnly.some((x) => x.module === module && x.action === action);
}

function hasAction(grants: RoleGrants | undefined, module: string, action: string): boolean {
  return grants?.[module]?.includes(action) ?? false;
}

function toggleAction(
  grants: RoleGrants,
  module: string,
  action: string
): RoleGrants {
  const current = grants[module] ?? [];
  const next = current.includes(action)
    ? current.filter((a) => a !== action)
    : [...current, action];
  return { ...grants, [module]: next };
}

function grantsEqual(a: RoleGrants, b: RoleGrants): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    const aa = [...(a[k] ?? [])].sort();
    const bb = [...(b[k] ?? [])].sort();
    if (aa.length !== bb.length) return false;
    for (let i = 0; i < aa.length; i++) if (aa[i] !== bb[i]) return false;
  }
  return true;
}

export default function PermissionMatrix({}: Props) {
  const [data, setData] = useState<RolesPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Record<string, RoleGrants>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveOk, setSaveOk] = useState(false);

  const load = useCallback(async (preserveStatus = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/team/roles', { credentials: 'include' });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      const payload: RolesPayload = await res.json();
      setData(payload);
      const initial: Record<string, RoleGrants> = {};
      for (const r of payload.roles) initial[r.role] = { ...r.grants };
      setDraft(initial);
      if (!preserveStatus) {
        setSaveOk(false);
        setSaveError(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load permission matrix');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  const dirtyRoles = useMemo(() => {
    if (!data) return [];
    return data.roles
      .filter((r) => !grantsEqual(draft[r.role] ?? {}, r.grants))
      .map((r) => r.role);
  }, [data, draft]);

  const toggle = useCallback((role: string, module: string, action: string) => {
    setSaveOk(false);
    setSaveError(null);
    setDraft((prev) => ({
      ...prev,
      [role]: toggleAction(prev[role] ?? {}, module, action),
    }));
  }, []);

  const save = useCallback(async () => {
    if (!data || dirtyRoles.length === 0) return;
    setSaving(true);
    setSaveError(null);
    setSaveOk(false);
    try {
      const body: Record<string, RoleGrants> = {};
      for (const role of dirtyRoles) body[role] = draft[role] ?? {};
      const res = await fetch('/api/team/roles', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? `Save failed (${res.status})`);
      }
      setSaveOk(true);
      await load(true);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Failed to save permissions');
    } finally {
      setSaving(false);
    }
  }, [data, dirtyRoles, draft, load]);

  const reset = useCallback(() => {
    if (!data) return;
    const initial: Record<string, RoleGrants> = {};
    for (const r of data.roles) initial[r.role] = { ...r.grants };
    setDraft(initial);
    setSaveOk(false);
    setSaveError(null);
  }, [data]);

  if (loading) {
    return <div className="p-4 text-sm text-gray-500">Loading permission matrix…</div>;
  }

  if (error) {
    return (
      <div className="p-4">
        <p role="alert" className="text-sm text-red-600">{error}</p>
        <button
          type="button"
          onClick={() => void load(false)}
          className="mt-2 text-sm text-blue-600 hover:underline"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-medium text-gray-700">Role capability matrix</h3>
          <p className="text-xs text-gray-500">
            Click a cell to grant or restrict. Append-only cells (○) are locked —
            the system writes audit rows, users do not. Saving replaces the full
            grant set for each edited role.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {dirtyRoles.length > 0 && (
            <button
              type="button"
              onClick={reset}
              className="rounded border border-gray-200 px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-50"
            >
              Discard
            </button>
          )}
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || dirtyRoles.length === 0}
            title={dirtyRoles.length === 0 ? 'No unsaved permission changes' : 'Save updated role permissions'}
            className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40"
          >
            {saving ? 'Saving…' : dirtyRoles.length > 0 ? `Save ${dirtyRoles.length} role${dirtyRoles.length > 1 ? 's' : ''}` : 'Save'}
          </button>
        </div>
      </div>

      {saveError && <p role="alert" className="text-xs text-red-600">{saveError}</p>}
      {saveOk && <p role="status" className="text-xs text-green-600">Permissions saved.</p>}

      <div className="overflow-x-auto">
        <table className="min-w-full text-xs">
          <thead>
            <tr className="border-b text-left text-gray-500">
              <th className="py-1.5 pr-2 font-medium">Module</th>
              <th className="py-1.5 pr-2 font-medium">Action</th>
              {data.roles.map((r) => (
                <th key={r.role} className="py-1.5 pr-2 font-medium text-center">
                  {roleLabel(r.role)}
                  {r.isCustom ? (
                    <span className="ml-1 text-[9px] font-normal text-blue-500" title="Has tenant overrides">
                      ★
                    </span>
                  ) : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.modules.map((mod) =>
              data.actions.map((action) => {
                const append = isAppendOnly(data.appendOnly, mod, action);
                return (
                  <tr key={`${mod}.${action}`} className="border-b border-gray-50">
                    <td className="py-1 pr-2 text-gray-600">{mod}</td>
                    <td className="py-1 pr-2 text-gray-600">{action}</td>
                    {data.roles.map((r) => {
                      if (append) {
                        return (
                          <td key={r.role} className="py-1 pr-2 text-center">
                            <span
                              className="text-gray-300"
                              title="Append-only — the system writes audit rows, users do not"
                            >
                              ○
                            </span>
                          </td>
                        );
                      }
                      const on = hasAction(draft[r.role], mod, action);
                      return (
                        <td key={r.role} className="py-1 pr-2 text-center">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={on}
                            aria-label={`${roleLabel(r.role)} ${mod} ${action}`}
                            title={on ? 'Granted — click to revoke' : 'Not granted — click to grant'}
                            onClick={() => toggle(r.role, mod, action)}
                            className={`inline-flex h-5 w-5 items-center justify-center rounded border text-[11px] leading-none transition-colors ${
                              on
                                ? 'border-green-500 bg-green-50 text-green-700'
                                : 'border-gray-200 bg-white text-gray-300 hover:border-gray-300'
                            }`}
                          >
                            {on ? '●' : '—'}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-4 text-[10px] text-gray-400">
        <span>
          <span className="text-green-600 font-medium">●</span> granted
        </span>
        <span>
          <span className="text-gray-300">○</span> append-only (no role grants)
        </span>
        <span>
          <span className="text-gray-300">—</span> not granted
        </span>
        <span>
          <span className="text-blue-500">★</span> tenant override active
        </span>
      </div>

      <p className="text-[10px] text-gray-400">
        Role is a free string on the User row — an unknown role gets NO grants
        (fail-closed). This matrix is capability-based, not row-level: tenant
        scoping stays in each route&apos;s own query. Audit is append-only; users
        read it, the system writes it. Saves require <code>team.manage</code>.
      </p>
    </div>
  );
}
