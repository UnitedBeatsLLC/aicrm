import { NextRequest, NextResponse } from 'next/server';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

const UPLOAD_ROOT = path.join(process.cwd(), 'uploads');
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB — local dev-scale cap

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('leads', 'update');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;
  const { id } = await params;

  try {
    const existing = await prisma.document.findFirst({
      where: { id, brokerageId: session.brokerageId },
      select: { id: true },
    });
    if (!existing) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

    const formData = await request.formData();
    const file = formData.get('file');
    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'file field is required' }, { status: 400 });
    }

    const blob = file as File;
    if (blob.size === 0) {
      return NextResponse.json({ error: 'file is empty' }, { status: 400 });
    }
    if (blob.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'file exceeds 20 MB limit' }, { status: 400 });
    }

    const bytes = Buffer.from(await blob.arrayBuffer());
    // Random prefix avoids collisions and path traversal via the original name.
    const safeName = (blob.name || 'upload').replace(/[^\w.\-]+/g, '_').slice(0, 120);
    const storedName = crypto.randomBytes(12).toString('hex') + '_' + safeName;

    await mkdir(UPLOAD_ROOT, { recursive: true });
    await writeFile(path.join(UPLOAD_ROOT, storedName), bytes);

    const fileUrl = '/api/documents/' + id + '/file';
    const document = await prisma.document.update({
      where: { id },
      data: {
        fileUrl,
        fileName: blob.name || safeName,
        fileKey: storedName,
        fileSize: blob.size,
      },
      include: {
        property: { select: { id: true, address: true, city: true, state: true } },
        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        transaction: { select: { id: true, status: true, salePrice: true } },
        agent: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return NextResponse.json({ document });
  } catch (error) {
    console.error('Error uploading document file:', error);
    return NextResponse.json({ error: 'Failed to upload file' }, { status: 500 });
  }
}
