import { NextRequest, NextResponse } from 'next/server';
import { mkdir, unlink, writeFile } from 'fs/promises';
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
  if (typeof id !== 'string' || !id.trim() || id.length > 128) {
    return NextResponse.json({ error: 'Invalid document id' }, { status: 400 });
  }

  let writtenPath: string | null = null;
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
    const sanitizedFileName =
      (blob.name || '').replace(/[\r\n\x00-\x1f\x7f"]/g, '').trim().slice(0, 255) || safeName;
    const storedName = crypto.randomBytes(12).toString('hex') + '_' + safeName;

    await mkdir(UPLOAD_ROOT, { recursive: true });
    writtenPath = path.join(UPLOAD_ROOT, storedName);
    await writeFile(writtenPath, bytes);

    const fileUrl = '/api/documents/' + id + '/file';
    const document = await prisma.document.update({
      where: { id },
      data: {
        fileUrl,
        fileName: sanitizedFileName,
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
    writtenPath = null;

    return NextResponse.json({ document });
  } catch (error) {
    if (writtenPath) {
      await unlink(writtenPath).catch(() => {});
    }
    console.error('Error uploading document file:', error);
    return NextResponse.json({ error: 'Failed to upload file' }, { status: 500 });
  }
}
