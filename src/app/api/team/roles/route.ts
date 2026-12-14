import { NextResponse } from 'next/server';
import { requireBrokerageSession } from '@/lib/auth/session-guard';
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
 * built-in role. Read-only: the "grant/restrict" editor in the parity spec
 * needs a `rolePermissions Json?` field on `Tenant` that the schema does not
 * carry yet (see `permissions.ts` caveat 2). This endpoint tells the truth
 * about what exists rather than pretending the editor is there.
 *
 * Auth: any authenticated brokerage session can READ the matrix (it is not
 * sensitive — it describes roles, not users). The EDITOR will need
 * `requirePermission('team', 'manage')` when it lands.
 */
export async function GET() {
  const auth = await requireBrokerageSession();
  if (auth instanceof NextResponse) return auth;

  const roles = Object.keys(BUILTIN_ROLE_GRANTS).map((role) => ({
    role,
    grants: effectivePermissions(role),
  }));

  return NextResponse.json({
    modules: PERMISSION_MODULES,
    actions: PERMISSION_ACTIONS,
    matrix: capabilityMatrix(),
    roles,
    /**
     * Cells that appear in the matrix but no role grants: audit is
     * append-only, users read it but do not create/update/delete rows.
     */
    appendOnly: [
      { module: 'audit', action: 'create' },
      { module: 'audit', action: 'update' },
      { module: 'audit', action: 'delete' },
    ],
  });
}
