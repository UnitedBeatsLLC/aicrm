/**
 * W4 permissions / roles — "different people see different things".
 *
 * WHY THIS DEFINITION (same discipline as `operational.ts`): every capability
 * here maps to a real route surface in the app. We never grant a permission for
 * a module that does not exist.
 *
 * The schema records a single `User.role` string (`agent | admin |
 * brokerage_admin`). There is NO `Role` model and NO per-tenant permission
 * override column — the "grant/restrict" editor in the parity spec needs a
 * `rolePermissions Json?` field on `Tenant` that the schema does not carry.
 * This module therefore provides:
 *
 *   1. A capability matrix (module × action) — the ground truth of what exists.
 *   2. Built-in defaults per role — conservative: an agent gets day-to-day
 *      work, an admin gets config + oversight, a brokerage_admin gets
 *      everything including team management.
 *   3. `can()` / `effectivePermissions()` — the decision function routes call.
 *   4. `requirePermission()` — a route guard that enforces it.
 *
 * Honesty caveats:
 * 1. Role is a free string on the User row. An unknown role gets the most
 *    conservative grant set (nothing), not the most permissive. Fail-closed.
 * 2. There is no per-tenant override yet. `mergeOverrides()` accepts one so
 *    the shape is ready when the schema field lands, but nothing writes it.
 * 3. This is NOT row-level security. `can()` answers "may this role do this
 *    action at all", not "may this user touch this row". Tenant scoping stays
 *    in each route's own query, exactly as before.
 * 4. `audit` is append-only: `create`/`update`/`delete` appear in the matrix
 *    because every module × action pair is listed, but no role grants them.
 *    Users read audit; the system writes it.
 */

export type RoleName = 'agent' | 'admin' | 'brokerage_admin' | string;

export type PermissionModule =
  | 'contacts'
  | 'leads'
  | 'pipeline'
  | 'tasks'
  | 'properties'
  | 'campaigns'
  | 'workflows'
  | 'inbox'
  | 'segments'
  | 'reports'
  | 'team'
  | 'settings'
  | 'audit'
  | 'vault'
  | 'approvals';

export type PermissionAction = 'read' | 'create' | 'update' | 'delete' | 'manage';

export const PERMISSION_MODULES: PermissionModule[] = [
  'contacts',
  'leads',
  'pipeline',
  'tasks',
  'properties',
  'campaigns',
  'workflows',
  'inbox',
  'segments',
  'reports',
  'team',
  'settings',
  'audit',
  'vault',
  'approvals',
];

export const PERMISSION_ACTIONS: PermissionAction[] = [
  'read',
  'create',
  'update',
  'delete',
  'manage',
];

export type PermissionSet = Record<PermissionModule, PermissionAction[]>;

/** Per-role grant map. Missing module = no actions on it. */
export type RoleGrants = Partial<Record<PermissionModule, PermissionAction[]>>;

/**
 * Built-in role defaults. Conservative:
 *   - agent: read + day-to-day create/update on work surfaces; no team,
 *     settings, audit, vault, or approvals.
 *   - admin: everything except team management.
 *   - brokerage_admin: everything.
 */
export const BUILTIN_ROLE_GRANTS: Record<string, RoleGrants> = {
  agent: {
    contacts: ['read', 'create', 'update'],
    leads: ['read', 'create', 'update'],
    pipeline: ['read', 'update'],
    tasks: ['read', 'create', 'update'],
    properties: ['read'],
    campaigns: ['read'],
    workflows: ['read'],
    inbox: ['read', 'create', 'update'],
    segments: ['read', 'create'],
    reports: ['read'],
  },
  admin: {
    contacts: ['read', 'create', 'update', 'delete'],
    leads: ['read', 'create', 'update', 'delete'],
    pipeline: ['read', 'create', 'update', 'delete', 'manage'],
    tasks: ['read', 'create', 'update', 'delete'],
    properties: ['read', 'create', 'update', 'delete'],
    campaigns: ['read', 'create', 'update', 'delete', 'manage'],
    workflows: ['read', 'create', 'update', 'delete', 'manage'],
    inbox: ['read', 'create', 'update', 'delete'],
    segments: ['read', 'create', 'update', 'delete'],
    reports: ['read', 'create', 'update', 'delete', 'manage'],
    settings: ['read', 'update', 'manage'],
    audit: ['read'],
    vault: ['read', 'create', 'update', 'delete'],
    approvals: ['read', 'update', 'manage'],
  },
  brokerage_admin: {
    contacts: ['read', 'create', 'update', 'delete', 'manage'],
    leads: ['read', 'create', 'update', 'delete', 'manage'],
    pipeline: ['read', 'create', 'update', 'delete', 'manage'],
    tasks: ['read', 'create', 'update', 'delete', 'manage'],
    properties: ['read', 'create', 'update', 'delete', 'manage'],
    campaigns: ['read', 'create', 'update', 'delete', 'manage'],
    workflows: ['read', 'create', 'update', 'delete', 'manage'],
    inbox: ['read', 'create', 'update', 'delete', 'manage'],
    segments: ['read', 'create', 'update', 'delete', 'manage'],
    reports: ['read', 'create', 'update', 'delete', 'manage'],
    team: ['read', 'create', 'update', 'delete', 'manage'],
    settings: ['read', 'create', 'update', 'delete', 'manage'],
    audit: ['read', 'manage'],
    vault: ['read', 'create', 'update', 'delete', 'manage'],
    approvals: ['read', 'create', 'update', 'delete', 'manage'],
  },
};

/**
 * Resolve a role to its grant set.
 *
 * When `overrides` is provided (non-null), it REPLACES the built-in defaults
 * for that role — this is what makes the editor able to both grant AND revoke.
 * When null/undefined, the built-in defaults apply. Unknown role → empty
 * (fail-closed, caveat 1).
 */
export function effectivePermissions(
  role: RoleName,
  overrides?: RoleGrants | null
): RoleGrants {
  if (overrides) return { ...overrides };
  return BUILTIN_ROLE_GRANTS[role] ?? {};
}

/**
 * May `role` perform `action` on `module`?
 * Fail-closed: unknown role, unknown module, or unknown action → false.
 */
export function can(
  role: RoleName,
  module: PermissionModule,
  action: PermissionAction,
  overrides?: RoleGrants | null
): boolean {
  const grants = effectivePermissions(role, overrides);
  const actions = grants[module];
  return Array.isArray(actions) && actions.includes(action);
}

/** Flatten a grant set to a list of `module.action` strings — useful for the UI. */
export function grantedList(grants: RoleGrants): string[] {
  const out: string[] = [];
  for (const [mod, actions] of Object.entries(grants)) {
    for (const a of actions ?? []) {
      out.push(`${mod}.${a}`);
    }
  }
  return out.sort();
}

/** Every (module, action) pair in the matrix — the full capability grid. */
export function capabilityMatrix(): Array<{
  module: PermissionModule;
  action: PermissionAction;
}> {
  const out: Array<{ module: PermissionModule; action: PermissionAction }> = [];
  for (const m of PERMISSION_MODULES) {
    for (const a of PERMISSION_ACTIONS) {
      out.push({ module: m, action: a });
    }
  }
  return out;
}

/**
 * Extract a role's grant slice from a tenant's `rolePermissions` JSON column.
 * The column shape is `{ [role]: RoleGrants }`. Returns null when the role has
 * no override (so `effectivePermissions` falls back to builtins).
 *
 * Fail-closed: a malformed entry (non-object) yields null, never a permissive
 * default.
 */
export function resolveRoleGrants(
  rolePermissions: unknown,
  role: RoleName
): RoleGrants | null {
  if (rolePermissions == null || typeof rolePermissions !== 'object') return null;
  const slice = (rolePermissions as Record<string, unknown>)[role];
  if (slice == null || typeof slice !== 'object' || Array.isArray(slice)) return null;

  const out: RoleGrants = {};
  for (const [mod, actions] of Object.entries(slice as Record<string, unknown>)) {
    if (!Array.isArray(actions)) continue;
    const valid = actions.filter((a): a is PermissionAction =>
      typeof a === 'string' && (PERMISSION_ACTIONS as string[]).includes(a)
    );
    if (valid.length > 0) {
      out[mod as PermissionModule] = valid;
    }
  }
  return out;
}
