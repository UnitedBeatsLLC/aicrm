import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { tenantForRequest, tenantErrorStatus } from "@/lib/auth/tenant";
import { requirePermission } from "@/lib/auth/session-guard";
import { parseWorkflowPrompt } from "@/lib/workflows/parse-prompt";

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
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ error: 'Request body must be a JSON object' }, { status: 400 });
    }
    const { tenantId: requestedTenant, prompt } = parsed as {
      tenantId?: unknown;
      prompt?: unknown;
    };

    if (typeof prompt !== 'string' || !prompt.trim()) {
      return NextResponse.json(
        { error: 'prompt is required' },
        { status: 400 }
      );
    }
    const trimmedPrompt = prompt.trim();
    if (trimmedPrompt.length > 2000) {
      return NextResponse.json(
        { error: 'prompt must be 2000 characters or fewer' },
        { status: 400 }
      );
    }

    // SECURITY: the tenant comes from the verified session, never from the body.
    // This endpoint used to create a workflow under whatever tenantId the caller
    // supplied, which let any authenticated user write into another brokerage.
    // `tenantForRequest` also 403s if the client names a different tenant, so a
    // confused or probing caller gets a loud refusal rather than someone else's data.
    const auth = await tenantForRequest(
      typeof requestedTenant === 'string' ? requestedTenant : null
    );
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error === 'forbidden' ? 'tenantId does not match your session' : 'Unauthorized' },
        { status: tenantErrorStatus(auth.error) }
      );
    }
    const tenantId = auth.tenantId;

    // Parse the natural-language automation description onto the live runtime
    // TriggerEvent / WorkflowAction vocabulary executed by triggerWorkflows().
    const draft = parseWorkflowPrompt(trimmedPrompt);

    const workflow = await prisma.workflow.create({
      data: {
        tenantId,
        name: draft.name,
        description: draft.description,
        isActive: true,
        triggers: {
          create: {
            type: draft.triggerEvent,
            ...(draft.triggerCondition
              ? { config: draft.triggerCondition as unknown as Prisma.InputJsonValue }
              : {}),
          },
        },
        actions: {
          create: draft.actions.map((action) => {
            const { type, ...config } = action;
            return {
              type,
              config: config as unknown as Prisma.InputJsonValue,
            };
          }),
        },
      },
      include: {
        triggers: true,
        actions: true,
      },
    });

    return NextResponse.json({ success: true, workflow });
  } catch (error) {
    console.error("Failed to parse workflow:", error);
    return NextResponse.json(
      { error: "Failed to generate workflow from prompt" },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  try {
    const guard = await requirePermission("workflows", "read");
    if (guard instanceof NextResponse) return guard;

    const { searchParams } = new URL(req.url);
    // SECURITY: was `searchParams.get("tenantId")` — a textbook cross-tenant IDOR.
    // Any logged-in caller could list another brokerage's workflows by editing the
    // query string. Tenant now comes from the session only.
    const auth = await tenantForRequest(searchParams.get("tenantId"));
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error === 'forbidden' ? 'tenantId does not match your session' : 'Unauthorized' },
        { status: tenantErrorStatus(auth.error) }
      );
    }
    const tenantId = auth.tenantId;

    const workflows = await prisma.workflow.findMany({
      where: { tenantId },
      include: { triggers: true, actions: true },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, workflows });
  } catch (error) {
    console.error("Failed to fetch workflows:", error);
    return NextResponse.json({ error: "Failed to fetch workflows" }, { status: 500 });
  }
}
