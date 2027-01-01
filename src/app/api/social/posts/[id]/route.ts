import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { tenantForRequest, tenantErrorStatus } from "@/lib/auth/tenant";
import { requirePermission } from "@/lib/auth/session-guard";
import { isValidRouteId, parseSocialPostPatch } from "@/lib/crm/validate";

const SAFE_SOCIAL_ACCOUNT_SELECT = {
  id: true,
  platform: true,
  profileName: true,
} as const;

// M3 social planner — update a post's content, schedule it, or change its status.
// Tenant-scoped through socialAccount.tenantId (SocialPost has no tenantId of its own).
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guard = await requirePermission("campaigns", "update");
    if (guard instanceof NextResponse) return guard;

    const auth = await tenantForRequest(undefined);
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error === "forbidden" ? "tenant mismatch" : "Unauthorized" },
        { status: tenantErrorStatus(auth.error) }
      );
    }
    const tenantId = auth.tenantId;

    const { id } = await params;
    if (!isValidRouteId(id)) {
      return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = parseSocialPostPatch(rawBody);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { content, scheduledAt, status } = parsed.value;

    const existing = await prisma.socialPost.findFirst({
      where: { id, socialAccount: { tenantId } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const data: {
      content?: string;
      scheduledAt?: Date | null;
      status?: string;
      publishedAt?: Date;
    } = {};

    if (content !== undefined) {
      data.content = content;
    }

    if (scheduledAt !== undefined) {
      data.scheduledAt = scheduledAt;
    }

    if (status !== undefined) {
      data.status = status;
      if (status === "PUBLISHED" && existing.publishedAt == null) {
        data.publishedAt = new Date();
      }
    } else if (scheduledAt !== undefined && scheduledAt !== null) {
      // Scheduling a post promotes it to SCHEDULED unless a status was given explicitly.
      data.status = "SCHEDULED";
    } else if (scheduledAt === null && existing.status === "SCHEDULED") {
      data.status = "DRAFT";
    }

    const post = await prisma.socialPost.update({
      where: { id },
      data,
      include: { socialAccount: { select: SAFE_SOCIAL_ACCOUNT_SELECT } },
    });
    return NextResponse.json({ success: true, post });
  } catch (error) {
    console.error("Failed to update social post:", error);
    return NextResponse.json({ error: "Failed to update post" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guard = await requirePermission("campaigns", "delete");
    if (guard instanceof NextResponse) return guard;

    const auth = await tenantForRequest(undefined);
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error === "forbidden" ? "tenant mismatch" : "Unauthorized" },
        { status: tenantErrorStatus(auth.error) }
      );
    }
    const tenantId = auth.tenantId;

    const { id } = await params;
    if (!isValidRouteId(id)) {
      return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
    }

    const existing = await prisma.socialPost.findFirst({
      where: { id, socialAccount: { tenantId } },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    await prisma.socialPost.delete({ where: { id: existing.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete social post:", error);
    return NextResponse.json({ error: "Failed to delete post" }, { status: 500 });
  }
}
