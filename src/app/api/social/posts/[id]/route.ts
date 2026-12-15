import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { tenantForRequest, tenantErrorStatus } from "@/lib/auth/tenant";
import { requirePermission } from "@/lib/auth/session-guard";

// M3 social planner — update a post's content, schedule it, or change its status.
// Tenant-scoped through socialAccount.tenantId (SocialPost has no tenantId of its own).
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requirePermission("campaigns", "create");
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

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { content, scheduledAt, status } = body as {
    content?: string;
    scheduledAt?: string | null;
    status?: string;
  };

  const VALID_STATUS = ["DRAFT", "SCHEDULED", "PUBLISHED", "FAILED"];
  if (status !== undefined && !VALID_STATUS.includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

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
    if (typeof content !== "string" || !content.trim()) {
      return NextResponse.json({ error: "content must be a non-empty string" }, { status: 400 });
    }
    data.content = content.trim();
  }

  if (scheduledAt !== undefined) {
    if (scheduledAt === null) {
      data.scheduledAt = null;
    } else {
      const when = new Date(scheduledAt);
      if (Number.isNaN(when.getTime())) {
        return NextResponse.json({ error: "Invalid scheduledAt" }, { status: 400 });
      }
      data.scheduledAt = when;
    }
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

  try {
    const post = await prisma.socialPost.update({
      where: { id },
      data,
      include: { socialAccount: true },
    });
    return NextResponse.json({ success: true, post });
  } catch (error) {
    console.error("Failed to update social post:", error);
    return NextResponse.json({ error: "Failed to update post" }, { status: 500 });
  }
}
