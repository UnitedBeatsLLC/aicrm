'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * W4 permission matrix — "different people see different things".
 *
 * Renders the (module × action) capability grid for each built-in role. This is
 * the READ-ONLY half of W4: the parity spec's "role editor with capability
 * matrix" also wants grant/restrict, which needs a `rolePermissions Json?`
 * field on `Tenant` the schema does not carry yet. The card says so rather than
 * shipping a fake toggle.
 *
 * The computation is pure and unit-tested (`src/lib/auth/permissions.ts`);
 * this component only fetches and renders it.
 */

type RoleGrants = Record<string, string[]>;

type RolesPayload = {
  modules: string[];
  actions: string[];
  roles: Array<{ role: string; grants: RoleGrants }>;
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

function cellState(
  grants: RoleGrants | undefined,
  module: string,
  action: string,
  appendOnly: Array<{ module: string; action: string }>
): 'granted' | 'denied' | 'append' {
  const isAppend = appendOnly.some((x) => x.module === module && x.action === action);
  const has = grants?.[module]?.includes(action);
  if (has) return 'granted';
  if (isAppend) return 'append';
  return 'denied';
}

export default function PermissionMatrix({}: Props) {
  const [data, setData] = useState<RolesPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/team/roles', { credentials: 'include' });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      setData(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load permission matrix');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return <div className="p-4 text-sm text-gray-500">Loading permission matrix…</div>;
  }

  if (error) {
    return (
      <div className="p-4">
        <p className="text-sm text-red-600">{error}</p>
        <button
          type="button"
          onClick={() => void load()}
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
      <div>
        <h3 className="text-sm font-medium text-gray-700">Role capability matrix</h3>
        <p className="text-xs text-gray-500">
          What each built-in role may do. Read-only — the grant/restrict editor
          needs a per-tenant permission column the schema does not carry yet.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-xs">
          <thead>
            <tr className="border-b text-left text-gray-500">
              <th className="py-1.5 pr-2 font-medium">Module</th>
              <th className="py-1.5 pr-2 font-medium">Action</th>
              {data.roles.map((r) => (
                <th key={r.role} className="py-1.5 pr-2 font-medium text-center">
                  {roleLabel(r.role)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.modules.map((mod) =>
              data.actions.map((action) => {
                const isAppend = data.appendOnly.some(
                  (x) => x.module === mod && x.action === action
                );
                return (
                  <tr key={`${mod}.${action}`} className="border-b border-gray-50">
                    <td className="py-1 pr-2 text-gray-600">{mod}</td>
                    <td className="py-1 pr-2 text-gray-600">{action}</td>
                    {data.roles.map((r) => {
                      const state = cellState(r.grants, mod, action, data.appendOnly);
                      return (
                        <td key={r.role} className="py-1 pr-2 text-center">
                          {state === 'granted' ? (
                            <span className="text-green-600 font-medium" title="Granted">
                              ●
                            </span>
                          ) : state === 'append' ? (
                            <span
                              className="text-gray-300"
                              title="Append-only — the system writes audit rows, users do not"
                            >
                              ○
                            </span>
                          ) : (
                            <span className="text-gray-300" title="Not granted">
                              —
                            </span>
                          )}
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
      </div>

      <p className="text-[10px] text-gray-400">
        Role is a free string on the User row — an unknown role gets NO grants
        (fail-closed). This matrix is capability-based, not row-level: tenant
        scoping stays in each route's own query. Audit is append-only; users
        read it, the system writes it.
      </p>
    </div>
  );
}
