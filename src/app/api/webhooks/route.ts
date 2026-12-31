import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requirePermission } from "@/lib/auth/session-guard";
import { sessionTenantId } from "@/lib/auth/tenant";

export async function POST(req: Request) {
  const auth = await requirePermission("workflows", "update");
  if (auth instanceof NextResponse) return auth;

  const activeTenantId = await sessionTenantId();
  if (!activeTenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    let parsed: unknown;
    try {
      parsed = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Request body must be a JSON object" }, { status: 400 });
    }
    const { tenantId: requestedTenant, eventType, payload } = parsed as {
      tenantId?: unknown;
      eventType?: unknown;
      payload?: unknown;
    };

    if (requestedTenant !== undefined && (typeof requestedTenant !== "string" || !requestedTenant.trim())) {
      return NextResponse.json({ error: "tenantId must be a non-empty string" }, { status: 400 });
    }
    if (typeof requestedTenant === "string" && requestedTenant.trim() !== activeTenantId) {
      return NextResponse.json({ error: "Forbidden: tenantId does not match your session" }, { status: 403 });
    }
    const tenantId = activeTenantId;

    if (typeof eventType !== "string" || !eventType.trim()) {
      return NextResponse.json({ error: "eventType is required" }, { status: 400 });
    }
    const cleanEventType = eventType.trim();
    const payloadObj =
      payload && typeof payload === "object" && !Array.isArray(payload)
        ? (payload as Record<string, unknown>)
        : {};

    // Find active workflows listening for this event type
    const activeWorkflows = await prisma.workflow.findMany({
      where: {
        tenantId,
        isActive: true,
        triggers: {
          some: {
            type: cleanEventType,
          },
        },
      },
      include: {
        actions: true,
      },
    });

    console.log(`Found ${activeWorkflows.length} active workflows for event: ${cleanEventType}`);

    // In a real application, you would queue these actions in a job worker (e.g., Redis/BullMQ)
    // For now, we simulate executing the actions sequentially.
    for (const workflow of activeWorkflows) {
      console.log(`Executing workflow: ${workflow.name}`);
      for (const action of workflow.actions) {
        console.log(` -> Executing action: ${action.type}`, action.config);

        // Example logic for UPDATE_STAGE — scoped strictly to this tenant.
        if (action.type === "UPDATE_STAGE" && typeof payloadObj.contactId === "string" && payloadObj.contactId.trim()) {
          const config = action.config as { stage?: unknown } | null;
          if (config && typeof config.stage === "string" && config.stage.trim() && config.stage.trim().length <= 100) {
            const contactId = payloadObj.contactId.trim();
            const contact = await prisma.contact.findFirst({
              where: { id: contactId, tenantId },
              select: { id: true },
            });
            if (contact) {
              await prisma.contact.update({
                where: { id: contact.id },
                data: { stage: config.stage.trim() },
              });
              console.log(`   Contact ${contact.id} updated to stage ${config.stage.trim()}`);
            }
          }
        }
      }
    }

    return NextResponse.json({ success: true, executedWorkflows: activeWorkflows.length });
  } catch (error) {
    console.error("Webhook processing error:", error);
    return NextResponse.json({ error: "Failed to process webhook" }, { status: 500 });
  }
}
