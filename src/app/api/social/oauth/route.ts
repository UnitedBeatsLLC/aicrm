import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { tenantForRequest, tenantErrorStatus } from "@/lib/auth/tenant";
import { requirePermission } from "@/lib/auth/session-guard";
import { parseSocialOAuthCreate } from "@/lib/crm/validate";
import { encrypt } from "@/lib/encryption";

const SAFE_ACCOUNT_SELECT = {
  id: true,
  platform: true,
  profileName: true,
  agentId: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function POST(req: Request) {
  try {
    const guard = await requirePermission("campaigns", "manage");
    if (guard instanceof NextResponse) return guard;

    let parsed: unknown;
    try {
      parsed = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const body = parseSocialOAuthCreate(parsed);
    if (!body.ok) {
      return NextResponse.json({ error: body.error }, { status: 400 });
    }
    const rawTenant = (parsed as Record<string, unknown>).tenantId;
    const requestedTenant = typeof rawTenant === 'string' ? rawTenant : undefined;
    const { platform } = body.value;

    // SECURITY: this used to create a social account under any tenantId the caller
    // named — a cross-tenant write. The tenant is now derived from the verified
    // session; a mismatched client-supplied tenant is a 403.
    const auth = await tenantForRequest(requestedTenant);
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error === 'forbidden' ? 'tenantId does not match your session' : 'Unauthorized' },
        { status: tenantErrorStatus(auth.error) }
      );
    }
    const tenantId = auth.tenantId;

    // Mock OAuth flow completion - in reality this would validate an authorization code
    const account = await prisma.socialAccount.create({
      data: {
        tenantId,
        agentId: guard.session.agentId ?? null,
        platform,
        accessToken: encrypt("mock_access_token_123"),
        profileName: `Agent ${platform} Page`,
      },
      select: SAFE_ACCOUNT_SELECT,
    });

    return NextResponse.json({ success: true, account });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
        return NextResponse.json({ error: 'A record with this unique field already exists' }, { status: 409 });
      }
    console.error("OAuth completion failed:", error);
    return NextResponse.json({ error: "Failed to connect social account" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const guard = await requirePermission("campaigns", "read");
    if (guard instanceof NextResponse) return guard;

    const { searchParams } = new URL(req.url);
    // SECURITY: was `searchParams.get("tenantId")` (cross-tenant read of connected
    // social accounts). Session-derived now.
    const auth = await tenantForRequest(searchParams.get("tenantId"));
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error === 'forbidden' ? 'tenantId does not match your session' : 'Unauthorized' },
        { status: tenantErrorStatus(auth.error) }
      );
    }
    const tenantId = auth.tenantId;

    const accounts = await prisma.socialAccount.findMany({
      where: { tenantId },
      select: SAFE_ACCOUNT_SELECT,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, accounts });
  } catch (error) {
    console.error("Failed to fetch social accounts:", error);
    return NextResponse.json({ error: "Failed to fetch social accounts" }, { status: 500 });
  }
}
