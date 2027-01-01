import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requireBrokerageSession, requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { isPlainObject } from '@/lib/auth/validate';
import { resolveRoleGrants, type PermissionModule, type PermissionAction, type RoleGrants } from '@/lib/auth/permissions';
import {
  BUILTIN_ROLE_GRANTS,
  capabilityMatrix,
  effectivePermissions,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
} from '@/lib/auth/permissions';

/**
 * GET /api/team/roles — W4 role capability matrix.
 *
 * Returns the full (module × action) grid plus the effective grant set for each
 * role. When the tenant has `rolePermissions` overrides stored, those REPLACE
 * the built-in defaults for the roles that have an entry (see
 * `effectivePermissions` replace semantics — the editor can grant AND revoke).
 *
 * Auth: any authenticated brokerage session can READ the matrix (it describes
 * roles, not users). The PUT requires `team.manage`.
 */
export async function GET() {
  const auth = await requireBrokerageSession();
  if (auth instanceof NextResponse) return auth;

  try {
    const tenantId = await sessionTenantId();
    if (!tenantId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { rolePermissions: true },
    });

    const stored = tenant?.rolePermissions ?? null;

    const roles = Object.keys(BUILTIN_ROLE_GRANTS).map((role) => ({
      role,
      grants: effectivePermissions(role, resolveRoleGrants(stored, role)),
      isCustom: resolveRoleGrants(stored, role) != null,
    }));

    return NextResponse.json({
      modules: PERMISSION_MODULES,
      actions: PERMISSION_ACTIONS,
      matrix: capabilityMatrix(),
      roles,
      appendOnly: [
        { module: 'audit', action: 'create' },
        { module: 'audit', action: 'update' },
        { module: 'audit', action: 'delete' },
      ],
    });
  } catch (error) {
    console.error('Error fetching role permissions:', error);
    return NextResponse.json({ error: 'Failed to load role permissions' }, { status: 500 });
  }
}

/**
 * PUT /api/team/roles — W4 grant/restrict editor.
 *
 * Body: `{ [role]: { [module]: actions[] } }` — the FULL grant set per role
 * being edited (replace semantics, not a diff). Roles not named in the body
 * keep their current grants (stored override or built-in default).
 *
 * Requires `team.manage` (brokerage_admin by default). Validates every module
 * and action against the capability matrix before writing — a malformed entry
 * is a 400, never a silent write of an unknown capability.
 */
export async function PUT(request: NextRequest) {
  const auth = await requirePermission('team', 'manage');
  if (auth instanceof NextResponse) return auth;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!isPlainObject(body) || Object.keys(body).length === 0) {
    return NextResponse.json(
      { error: 'Body must be a non-empty object of role grants' },
      { status: 400 }
    );
  }

  // Validate every entry against the capability matrix.
  const validated: Record<string, RoleGrants> = {};
  for (const [role, grants] of Object.entries(body)) {
    if (!Object.prototype.hasOwnProperty.call(BUILTIN_ROLE_GRANTS, role)) {
      return NextResponse.json({ error: `Unknown role: ${role}` }, { status: 400 });
    }
    if (!isPlainObject(grants)) {
      return NextResponse.json({ error: `Grants for '${role}' must be an object` }, { status: 400 });
    }

    const clean: RoleGrants = {};
    for (const [mod, actions] of Object.entries(grants)) {
      if (!(PERMISSION_MODULES as string[]).includes(mod)) {
        return NextResponse.json({ error: `Unknown module: ${mod}` }, { status: 400 });
      }
      if (!Array.isArray(actions)) {
        return NextResponse.json({ error: `Actions for '${mod}' must be an array` }, { status: 400 });
      }
      for (const a of actions) {
        if (typeof a !== 'string' || !(PERMISSION_ACTIONS as string[]).includes(a)) {
          return NextResponse.json(
            { error: `Invalid action '${String(a)}' for module '${mod}'` },
            { status: 400 }
          );
        }
      }
      clean[mod as PermissionModule] = [...new Set(actions as PermissionAction[])];
    }
    validated[role] = clean;
  }

  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { rolePermissions: true },
    });
    const existing = isPlainObject(tenant?.rolePermissions)
      ? (tenant.rolePermissions as Record<string, RoleGrants>)
      : {};
    const merged: Record<string, RoleGrants> = { ...existing, ...validated };

    await prisma.tenant.update({
      where: { id: tenantId },
      data: { rolePermissions: merged as object },
    });

    return NextResponse.json({ ok: true, roles: merged });
  } catch (error) {
    console.error('Error updating role permissions:', error);
    return NextResponse.json({ error: 'Failed to update role permissions' }, { status: 500 });
  }
}
