import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { encrypt } from '@/lib/encryption';
import {
  SECRET_CATEGORY_VALUES,
  parseSecretCreate,
} from '@/lib/crm/validate';

const SECRET_CATEGORIES = [
  { value: 'api_key', label: 'API Keys', icon: 'key' },
  { value: 'oauth', label: 'OAuth Tokens', icon: 'link' },
  { value: 'password', label: 'Passwords', icon: 'lock' },
  { value: 'note', label: 'Notes & Important Info', icon: 'file' },
  { value: 'other', label: 'Other', icon: 'box' },
] as const;

function safeParseMetadata(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Secure Vault — stores encrypted secrets organized by category.
 * List responses NEVER include decrypted values — only labels + metadata.
 */
export async function GET(request: NextRequest) {
  const auth = await requirePermission('vault', 'read');

  if (auth instanceof NextResponse) return auth;

  const session = auth.session; // narrowed: brokerageId is a non-empty string

  const category = new URL(request.url).searchParams.get('category');
  if (category && category !== 'all' && !(SECRET_CATEGORY_VALUES as readonly string[]).includes(category)) {
    return NextResponse.json({ error: 'Invalid category filter' }, { status: 400 });
  }

  try {
    const secrets = await prisma.secret.findMany({
      where: {
        brokerageId: session.brokerageId,
        ...(category && category !== 'all' ? { category } : {}),
      },
      select: {
        id: true,
        category: true,
        label: true,
        metadata: true,
        createdAt: true,
        updatedAt: true,
        // value is NEVER returned in lists — only via single-item reveal
      },
      orderBy: [{ category: 'asc' }, { label: 'asc' }],
    });

    return NextResponse.json({
      secrets: secrets.map((s) => ({
        ...s,
        metadata: safeParseMetadata(s.metadata),
      })),
      categories: SECRET_CATEGORIES,
    });
  } catch (error) {
    console.error('Error fetching secrets:', error);
    return NextResponse.json(
      { error: 'Failed to fetch secrets' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('vault', 'create');

  if (auth instanceof NextResponse) return auth;

  const session = auth.session; // narrowed: brokerageId is a non-empty string

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = parseSecretCreate(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { category, label, value, metadata } = parsed.value;

    const secret = await prisma.secret.create({
      data: {
        brokerageId: session.brokerageId,
        category,
        label,
        value: encrypt(value),
        metadata: metadata ? JSON.stringify(metadata) : null,
      },
      select: {
        id: true,
        category: true,
        label: true,
        metadata: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(
      {
        secret: {
          ...secret,
          metadata: safeParseMetadata(secret.metadata),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating secret:', error);
    return NextResponse.json(
      { error: 'Failed to store secret' },
      { status: 500 }
    );
  }
}
