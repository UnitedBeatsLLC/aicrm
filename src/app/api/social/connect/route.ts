import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/session-guard';
import { buildAuthUrl, createOAuthState, isSupportedOAuthPlatform } from '@/lib/social/oauth';

export async function GET(request: NextRequest) {
  const guard = await requirePermission('campaigns', 'read');
  if (guard instanceof NextResponse) return guard;
  const session = guard.session;
  if (!session.agentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let platform: string | null;
  try {
    platform = new URL(request.url).searchParams.get('platform');
  } catch {
    return NextResponse.json({ error: 'Invalid request URL' }, { status: 400 });
  }

  if (!platform) {
    return NextResponse.json({ error: 'Platform is required' }, { status: 400 });
  }

  if (!isSupportedOAuthPlatform(platform)) {
    return NextResponse.json(
      { error: `Unsupported platform: ${platform}` },
      { status: 400 }
    );
  }

  try {
    const baseUrl = process.env.APP_URL || request.nextUrl.origin;
    const redirectUri = `${baseUrl}/api/social/callback/${platform}`;
    const state = createOAuthState(session.agentId, platform);

    const authUrl = buildAuthUrl(platform, redirectUri, state);

    return NextResponse.json({ authUrl, platform });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'OAuth not configured for this platform',
      },
      { status: 400 }
    );
  }
}
