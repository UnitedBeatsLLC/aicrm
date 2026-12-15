import { NextResponse } from "next/server";
import { generateAgenticContent } from "@/lib/agents/contentCreator";
import prisma from "@/lib/db/prisma";
import { tenantForRequest, tenantErrorStatus } from "@/lib/auth/tenant";
import { requirePermission } from "@/lib/auth/session-guard";

export async function POST(req: Request) {
  try {
    const guard = await requirePermission("campaigns", "create");
    if (guard instanceof NextResponse) return guard;

    let parsed;
    try {
      parsed = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const { tenantId: requestedTenant, topic, platforms, content, scheduledAt } = parsed;

    if (!platforms || platforms.length === 0) {
      return NextResponse.json({ error: "platforms are required" }, { status: 400 });
    }
    if (!topic && !content) {
      return NextResponse.json({ error: "topic or content is required" }, { status: 400 });
    }

    // SECURITY: this used to generate + file posts against any tenantId supplied in
    // the body (cross-tenant write). Tenant is session-derived now.
    const auth = await tenantForRequest(requestedTenant);
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error === 'forbidden' ? 'tenantId does not match your session' : 'Unauthorized' },
        { status: tenantErrorStatus(auth.error) }
      );
    }
    const tenantId = auth.tenantId;

    // Direct compose path: caller supplied the content. Optional scheduledAt
    // files the post as SCHEDULED instead of DRAFT.
    let postContent: string;
    if (content) {
      if (typeof content !== "string" || !content.trim()) {
        return NextResponse.json({ error: "content must be a non-empty string" }, { status: 400 });
      }
      postContent = content.trim();
    } else {
      // Call the Agentic Content Creator loop
      postContent = await generateAgenticContent(topic);
    }

    let scheduledWhen: Date | null = null;
    if (scheduledAt) {
      scheduledWhen = new Date(scheduledAt);
      if (Number.isNaN(scheduledWhen.getTime())) {
        return NextResponse.json({ error: "Invalid scheduledAt" }, { status: 400 });
      }
    }

    const posts = [];
    for (const platform of platforms) {
      // Find the account for this platform
      const account = await prisma.socialAccount.findFirst({
        where: { tenantId, platform },
      });

      if (account) {
        // Create the post draft (or scheduled post)
        const post = await prisma.socialPost.create({
          data: {
            socialAccountId: account.id,
            content: postContent,
            scheduledAt: scheduledWhen,
            status: scheduledWhen ? "SCHEDULED" : "DRAFT",
          },
        });
        posts.push(post);
      }
    }

    return NextResponse.json({ success: true, posts });
  } catch (error) {
    console.error("Failed to generate content:", error);
    return NextResponse.json({ error: "Failed to generate content" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const guard = await requirePermission("campaigns", "read");
    if (guard instanceof NextResponse) return guard;

    const { searchParams } = new URL(req.url);
    // SECURITY: was `searchParams.get("tenantId")` (cross-tenant read of generated
    // posts). Session-derived now.
    const auth = await tenantForRequest(searchParams.get("tenantId"));
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error === 'forbidden' ? 'tenantId does not match your session' : 'Unauthorized' },
        { status: tenantErrorStatus(auth.error) }
      );
    }
    const tenantId = auth.tenantId;

    const posts = await prisma.socialPost.findMany({
      where: {
        socialAccount: {
          tenantId: tenantId
        }
      },
      include: {
        socialAccount: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, posts });
  } catch (error) {
    console.error("Failed to fetch posts:", error);
    return NextResponse.json({ error: "Failed to fetch posts" }, { status: 500 });
  }
}
