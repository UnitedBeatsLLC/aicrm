import { describe, it, expect } from 'vitest';
import {
  can,
  capabilityMatrix,
  effectivePermissions,
  grantedList,
  resolveRoleGrants,
  BUILTIN_ROLE_GRANTS,
  PERMISSION_MODULES,
  PERMISSION_ACTIONS,
} from './permissions';

describe('effectivePermissions', () => {
  it('returns builtin grants for a known role', () => {
    const g = effectivePermissions('agent');
    expect(g.contacts).toContain('read');
    expect(g.team).toBeUndefined();
  });

  it('returns empty grants for an unknown role (fail-closed)', () => {
    const g = effectivePermissions('totally_bogus');
    expect(Object.keys(g)).toHaveLength(0);
  });

  it('overrides REPLACE the base set (editor can grant AND revoke)', () => {
    const g = effectivePermissions('agent', { team: ['read'] });
    expect(g.team).toEqual(['read']);
    // agent's builtin contacts grants are GONE — replace, not merge
    expect(g.contacts).toBeUndefined();
  });

  it('null overrides leave the base set untouched', () => {
    const g = effectivePermissions('admin', null);
    expect(g).toEqual(BUILTIN_ROLE_GRANTS.admin);
  });
});

describe('can', () => {
  it('agent can read contacts but cannot delete them', () => {
    expect(can('agent', 'contacts', 'read')).toBe(true);
    expect(can('agent', 'contacts', 'delete')).toBe(false);
  });

  it('agent cannot manage team', () => {
    expect(can('agent', 'team', 'manage')).toBe(false);
    expect(can('agent', 'team', 'read')).toBe(false);
  });

  it('admin can manage settings and read audit', () => {
    expect(can('admin', 'settings', 'manage')).toBe(true);
    expect(can('admin', 'audit', 'read')).toBe(true);
  });

  it('admin cannot manage team (that is brokerage_admin)', () => {
    expect(can('admin', 'team', 'manage')).toBe(false);
  });

  it('brokerage_admin can do everything except append-only audit CRUD', () => {
    // Audit rows are append-only: users do not create/update/delete them.
    // The matrix still lists those cells, but no role grants them.
    const appendOnly = new Set(['audit.create', 'audit.update', 'audit.delete']);
    for (const { module, action } of capabilityMatrix()) {
      const cell = `${module}.${action}`;
      if (appendOnly.has(cell)) {
        expect(can('brokerage_admin', module, action)).toBe(false);
      } else {
        expect(can('brokerage_admin', module, action)).toBe(true);
      }
    }
  });

  it('unknown role gets nothing (fail-closed)', () => {
    expect(can('bogus', 'contacts', 'read')).toBe(false);
    expect(can('bogus', 'settings', 'manage')).toBe(false);
  });

  it('overrides can grant a capability the base role lacks', () => {
    expect(can('agent', 'team', 'read')).toBe(false);
    expect(can('agent', 'team', 'read', { team: ['read'] })).toBe(true);
  });

  it('overrides can revoke a capability the base role has', () => {
    expect(can('agent', 'contacts', 'read')).toBe(true);
    expect(can('agent', 'contacts', 'read', { contacts: [] })).toBe(false);
  });

  it('unknown module/action returns false', () => {
    expect(can('brokerage_admin', 'nope' as never, 'read')).toBe(false);
    expect(can('brokerage_admin', 'contacts', 'nope' as never)).toBe(false);
  });
});

describe('grantedList', () => {
  it('flattens grants to sorted module.action strings', () => {
    const list = grantedList({ contacts: ['read', 'update'], tasks: ['read'] });
    expect(list).toEqual(['contacts.read', 'contacts.update', 'tasks.read']);
  });

  it('returns empty for empty grants', () => {
    expect(grantedList({})).toEqual([]);
  });
});

describe('capabilityMatrix', () => {
  it('covers every module × action pair', () => {
    const m = capabilityMatrix();
    expect(m).toHaveLength(PERMISSION_MODULES.length * PERMISSION_ACTIONS.length);
    // spot-check a known cell
    expect(m).toContainEqual({ module: 'contacts', action: 'read' });
  });
});

describe('resolveRoleGrants', () => {
  it('extracts a role slice from the tenant JSON column', () => {
    const stored = {
      agent: { contacts: ['read', 'update'], tasks: ['read'] },
      admin: { settings: ['manage'] },
    };
    expect(resolveRoleGrants(stored, 'agent')).toEqual({
      contacts: ['read', 'update'],
      tasks: ['read'],
    });
  });

  it('returns null when the role has no override', () => {
    expect(resolveRoleGrants({ admin: {} }, 'agent')).toBeNull();
    expect(resolveRoleGrants(null, 'agent')).toBeNull();
    expect(resolveRoleGrants(undefined, 'agent')).toBeNull();
  });

  it('filters out invalid action strings (fail-closed)', () => {
    const stored = { agent: { contacts: ['read', 'bogus', 42, null] } };
    expect(resolveRoleGrants(stored, 'agent')).toEqual({ contacts: ['read'] });
  });

  it('drops modules with no valid actions', () => {
    const stored = { agent: { contacts: ['bogus'] } };
    expect(resolveRoleGrants(stored, 'agent')).toEqual({});
  });

  it('returns null for malformed shapes (fail-closed)', () => {
    expect(resolveRoleGrants('not-an-object', 'agent')).toBeNull();
    expect(resolveRoleGrants([1, 2], 'agent')).toBeNull();
    expect(resolveRoleGrants({ agent: 'not-an-object' }, 'agent')).toBeNull();
    expect(resolveRoleGrants({ agent: [1, 2] }, 'agent')).toBeNull();
  });
});

describe('builtin role coverage', () => {
  it('every builtin role only names real modules', () => {
    for (const [, grants] of Object.entries(BUILTIN_ROLE_GRANTS)) {
      for (const mod of Object.keys(grants)) {
        expect(PERMISSION_MODULES).toContain(mod as never);
      }
    }
  });

  it('every builtin action is a real action', () => {
    for (const grants of Object.values(BUILTIN_ROLE_GRANTS)) {
      for (const actions of Object.values(grants)) {
        for (const a of actions ?? []) {
          expect(PERMISSION_ACTIONS).toContain(a as never);
        }
      }
    }
  });

  it('grants admin full CRUD on reports saved views', () => {
    expect(can('admin', 'reports', 'read')).toBe(true);
    expect(can('admin', 'reports', 'create')).toBe(true);
    expect(can('admin', 'reports', 'update')).toBe(true);
    expect(can('admin', 'reports', 'delete')).toBe(true);
    expect(can('agent', 'reports', 'create')).toBe(false);
  });
});
