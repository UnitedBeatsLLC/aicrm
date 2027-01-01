import { NextResponse } from "next/server";
import { generateAgenticContent } from "@/lib/agents/contentCreator";
import prisma from "@/lib/db/prisma";
import { tenantForRequest, tenantErrorStatus } from "@/lib/auth/tenant";
import { requirePermission } from "@/lib/auth/session-guard";
import { parseSocialPostCreate } from "@/lib/crm/validate";

const SAFE_SOCIAL_ACCOUNT_SELECT = {
  id: true,
  platform: true,
  profileName: true,
} as const;

export async function POST(req: Request) {
  try {
    const guard = await requirePermission("campaigns", "create");
    if (guard instanceof NextResponse) return guard;

    let parsed: unknown;
    try {
      parsed = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const body = parseSocialPostCreate(parsed);
    if (!body.ok) {
      return NextResponse.json({ error: body.error }, { status: 400 });
    }
    const rawTenant = (parsed as Record<string, unknown>).tenantId;
    const requestedTenant = typeof rawTenant === 'string' ? rawTenant : undefined;
    const { platforms, topic, content, scheduledAt: scheduledWhen } = body.value;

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

    const connectedAccounts = await prisma.socialAccount.findMany({
      where: { tenantId, platform: { in: platforms } },
      select: { id: true, platform: true },
    });
    const accountByPlatform = new Map(connectedAccounts.map((a) => [a.platform, a.id]));
    const matchedPlatforms = platforms.filter((p) => accountByPlatform.has(p));

    if (matchedPlatforms.length === 0) {
      return NextResponse.json(
        {
          error:
            "No connected social accounts match the selected platforms. Connect an account in Accounts & Channels first.",
        },
        { status: 400 }
      );
    }

    // Direct compose path: caller supplied the content. Optional scheduledAt
    // files the post as SCHEDULED instead of DRAFT.
    let postContent: string;
    if (content) {
      postContent = content;
    } else {
      // Call the Agentic Content Creator loop only after confirming at least one matching account
      postContent = await generateAgenticContent(topic!);
    }

    const posts = [];
    for (const platform of matchedPlatforms) {
      const accountId = accountByPlatform.get(platform)!;

      // Create the post draft (or scheduled post)
      const post = await prisma.socialPost.create({
        data: {
          socialAccountId: accountId,
          content: postContent,
          scheduledAt: scheduledWhen,
          status: scheduledWhen ? "SCHEDULED" : "DRAFT",
        },
        include: {
          socialAccount: { select: SAFE_SOCIAL_ACCOUNT_SELECT },
        },
      });
      posts.push(post);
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
        socialAccount: { select: SAFE_SOCIAL_ACCOUNT_SELECT },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, posts });
  } catch (error) {
    console.error("Failed to fetch posts:", error);
    return NextResponse.json({ error: "Failed to fetch posts" }, { status: 500 });
  }
}
