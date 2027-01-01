import { NextRequest, NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import path from 'path';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';

const UPLOAD_ROOT = path.join(process.cwd(), 'uploads');

const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  txt: 'text/plain; charset=utf-8',
  csv: 'text/csv; charset=utf-8',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission('leads', 'read');
  if (auth instanceof NextResponse) return auth;
  const session = auth.session;
  const { id } = await params;
  if (typeof id !== 'string' || !id.trim() || id.length > 128) {
    return NextResponse.json({ error: 'Invalid document id' }, { status: 400 });
  }

  try {
    const doc = await prisma.document.findFirst({
      where: { id, brokerageId: session.brokerageId },
      select: { id: true, fileKey: true, fileName: true },
    });
    if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    if (!doc.fileKey) return NextResponse.json({ error: 'No file attached' }, { status: 404 });

    // fileKey is generated server-side (hex + sanitized name) — never client input.
    // Resolve and confirm the result stays inside UPLOAD_ROOT before reading.
    const resolved = path.resolve(UPLOAD_ROOT, doc.fileKey);
    if (!resolved.startsWith(UPLOAD_ROOT + path.sep)) {
      return NextResponse.json({ error: 'Invalid file key' }, { status: 400 });
    }

    let bytes: Buffer;
    try {
      bytes = await readFile(resolved);
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
        return NextResponse.json({ error: 'Attached file not found on disk' }, { status: 404 });
      }
      throw err;
    }

    const ext = path.extname(doc.fileKey).slice(1).toLowerCase();
    const contentType = MIME_BY_EXT[ext] || 'application/octet-stream';
    const safeName =
      (doc.fileName || doc.fileKey)
        .replace(/[\r\n\x00-\x1f\x7f"\\]/g, '')
        .replace(/[^\x20-\x7e]+/g, '_')
        .trim()
        .slice(0, 200) || 'document';

    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(bytes.length),
        'Content-Disposition': 'attachment; filename="' + safeName + '"',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Error reading document file:', error);
    return NextResponse.json({ error: 'Failed to read file' }, { status: 500 });
  }
}
