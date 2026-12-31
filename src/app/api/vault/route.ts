import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { encrypt } from '@/lib/encryption';
import { requirePermission } from '@/lib/auth/session-guard';
import { isPlainObject } from '@/lib/crm/validate';

/**
 * API-key vault.
 *
 * SECURITY: every handler here touches encrypted provider credentials, so each one
 * calls `requirePermission()` directly instead of relying on the middleware gate alone.
 *
 * Note the response discipline: keys are never returned, only `exists: true` plus
 * metadata. That is intentional and must not be relaxed into returning the secret.
 */
export async function GET(request: NextRequest) {
  const auth = await requirePermission('vault', 'read');
  if (auth instanceof NextResponse) return auth;

  try {
    const url = new URL(request.url);
    const provider = url.searchParams.get('provider')?.trim();

    if (provider) {
      const apiKey = await prisma.apiKey.findUnique({
        where: { provider },
      });

      if (apiKey) {
        return NextResponse.json({
          provider: apiKey.provider,
          exists: true,
        });
      }
      return NextResponse.json({ exists: false }, { status: 404 });
    }

    const allKeys = await prisma.apiKey.findMany({
      select: {
        provider: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ configuredProviders: allKeys });
  } catch (error) {
    console.error('Error fetching API keys:', error);
    return NextResponse.json({ error: 'Failed to fetch API keys' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('vault', 'create');
  if (auth instanceof NextResponse) return auth;

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    if (!isPlainObject(body)) {
      return NextResponse.json({ error: 'Request body must be a JSON object' }, { status: 400 });
    }
    const { provider, key } = body;

    if (typeof provider !== 'string' || !provider.trim()) {
      return NextResponse.json({ error: 'Provider is required' }, { status: 400 });
    }
    if (typeof key !== 'string' || !key.trim()) {
      return NextResponse.json({ error: 'Key is required' }, { status: 400 });
    }
    const cleanProvider = provider.trim();
    const cleanKey = key.trim();
    if (cleanProvider.length > 120) {
      return NextResponse.json({ error: 'Provider must be 120 characters or fewer' }, { status: 400 });
    }
    if (cleanKey.length > 4096) {
      return NextResponse.json({ error: 'Key must be 4096 characters or fewer' }, { status: 400 });
    }

    const encryptedKey = encrypt(cleanKey);

    const savedKey = await prisma.apiKey.upsert({
      where: { provider: cleanProvider },
      update: {
        key: encryptedKey,
      },
      create: {
        provider: cleanProvider,
        key: encryptedKey,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: `Key for ${cleanProvider} securely stored`,
        provider: savedKey.provider,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error storing API key:', error);
    return NextResponse.json({ error: 'Failed to securely store API key' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requirePermission('vault', 'delete');
  if (auth instanceof NextResponse) return auth;

  try {
    const url = new URL(request.url);
    const provider = url.searchParams.get('provider')?.trim();

    if (!provider) {
      return NextResponse.json({ error: 'Provider is required for deletion' }, { status: 400 });
    }

    const existing = await prisma.apiKey.findUnique({
      where: { provider },
      select: { provider: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'API key not found' }, { status: 404 });
    }

    await prisma.apiKey.delete({
      where: { provider },
    });

    return NextResponse.json({ success: true, message: `Key for ${provider} removed` });
  } catch (error) {
    console.error('Error deleting API key:', error);
    return NextResponse.json({ error: 'Failed to delete API key' }, { status: 500 });
  }
}
