import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { tenantForRequest, tenantErrorStatus } from "@/lib/auth/tenant";
import { requirePermission } from "@/lib/auth/session-guard";
import { parseFunnelCreate } from "@/lib/crm/validate";

export async function POST(req: Request) {
  try {
    const guard = await requirePermission("workflows", "create");
    if (guard instanceof NextResponse) return guard;

    let parsed: unknown;
    try {
      parsed = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const body = parseFunnelCreate(parsed);
    if (!body.ok) {
      return NextResponse.json({ error: body.error }, { status: 400 });
    }
    const rawTenant = (parsed as Record<string, unknown>).tenantId;
    const requestedTenant = typeof rawTenant === 'string' ? rawTenant : undefined;
    const { name, domain } = body.value;

    // SECURITY: tenant comes from the session, not the request body — this used to
    // create funnels in whichever tenant the caller named (cross-tenant write).
    const auth = await tenantForRequest(requestedTenant);
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error === 'forbidden' ? 'tenantId does not match your session' : 'Unauthorized' },
        { status: tenantErrorStatus(auth.error) }
      );
    }
    const tenantId = auth.tenantId;

    const funnel = await prisma.funnel.create({
      data: {
        tenantId,
        name,
        domain,
        pages: {
          create: [
            {
              name: "Home",
              slug: "/home",
              content: { blocks: [] }, // Initial empty state for the builder
            },
          ],
        },
      },
      include: {
        pages: true,
      },
    });

    return NextResponse.json({ success: true, funnel });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
        return NextResponse.json({ error: 'A record with this unique field already exists' }, { status: 409 });
      }
    console.error("Failed to create funnel:", error);
    return NextResponse.json(
      { error: "Failed to create funnel" },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  try {
    const guard = await requirePermission("workflows", "read");
    if (guard instanceof NextResponse) return guard;

    const { searchParams } = new URL(req.url);
    // SECURITY: was `searchParams.get("tenantId")` (cross-tenant read). Session-derived now.
    const auth = await tenantForRequest(searchParams.get("tenantId"));
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error === 'forbidden' ? 'tenantId does not match your session' : 'Unauthorized' },
        { status: tenantErrorStatus(auth.error) }
      );
    }
    const tenantId = auth.tenantId;

    const funnels = await prisma.funnel.findMany({
      where: { tenantId },
      include: { pages: true },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, funnels });
  } catch (error) {
    console.error("Failed to fetch funnels:", error);
    return NextResponse.json({ error: "Failed to fetch funnels" }, { status: 500 });
  }
}
