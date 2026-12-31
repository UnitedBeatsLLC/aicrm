import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import { parseLeadStatus } from '@/lib/contacts/query';
import {
  parseCsvLine,
  parseOptionalNonNegativeNumber,
  parseTagList,
  splitCsvLines,
} from '@/lib/crm/validate';

const CSV_HEADER_MAP: Record<string, string> = {
  'first name': 'firstName',
  'first_name': 'firstName',
  'firstname': 'firstName',
  'lastname': 'lastName',
  'last name': 'lastName',
  'last_name': 'lastName',
  'email': 'email',
  'phone': 'phone',
  'phone 2': 'phone2',
  'address': 'address',
  'city': 'city',
  'state': 'state',
  'zip': 'zip',
  'stage': 'stage',
  'source': 'source',
  'tags': 'tags',
  'notes': 'notes',
  'status': 'status',
  'lead status': 'status',
  'property type': 'propertyType',
  'budget min': 'budgetMin',
  'budget max': 'budgetMax',
  'timeline': 'timeline',
  'is lead': 'isLead',
};

export async function POST(request: NextRequest) {
  const auth = await requirePermission('contacts', 'create');
  if (auth instanceof NextResponse) return auth;
  const { session } = auth;

  // Resolve tenant once before processing rows; fail closed if missing.
  const tid = await sessionTenantId();
  if (!tid) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const contentType = request.headers.get('content-type') || '';
    let csvText: string;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      if (!file || typeof file !== 'object' || typeof (file as Blob).text !== 'function') {
        return NextResponse.json(
          { error: 'CSV file is required' },
          { status: 400 }
        );
      }
      csvText = await (file as Blob).text();
    } else {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
      }
      const candidate = (body as { csv?: unknown } | null)?.csv;
      if (typeof candidate !== 'string' || !candidate.trim()) {
        return NextResponse.json({ error: 'CSV data is required' }, { status: 400 });
      }
      csvText = candidate;
    }

    const lines = splitCsvLines(csvText);
    if (lines.length < 2) {
      return NextResponse.json(
        { error: 'CSV must have a header row and at least one data row' },
        { status: 400 }
      );
    }

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const mappedHeaders = headers.map((h) => CSV_HEADER_MAP[h] || h);

    const errors: { row: number; message: string }[] = [];
    let imported = 0;
    let skipped = 0;

    // Prefer the brokerage's default pipeline, falling back to the oldest pipeline.
    const defaultPipeline =
      (await prisma.pipeline.findFirst({
        where: { brokerageId: session.brokerageId, isDefault: true },
        include: { stages: { orderBy: { order: 'asc' }, take: 1 } },
      })) ??
      (await prisma.pipeline.findFirst({
        where: { brokerageId: session.brokerageId },
        orderBy: { createdAt: 'asc' },
        include: { stages: { orderBy: { order: 'asc' }, take: 1 } },
      }));

    for (let i = 1; i < lines.length; i++) {
      const values = parseCsvLine(lines[i]);
      const row: Record<string, string> = {};

      for (let j = 0; j < mappedHeaders.length; j++) {
        if (values[j] !== undefined) {
          row[mappedHeaders[j]] = values[j];
        }
      }

      const firstName = row['firstName']?.trim() || '';
      const lastName = row['lastName']?.trim() || '';

      if (!firstName) {
        skipped++;
        errors.push({ row: i + 1, message: 'Missing first name' });
        continue;
      }

      try {
        const isLeadRaw = row['isLead']?.trim().toLowerCase();
        const hasLeadFields = Boolean(
          row['status']?.trim() ||
            row['propertyType']?.trim() ||
            row['budgetMin']?.trim() ||
            row['budgetMax']?.trim() ||
            row['timeline']?.trim()
        );
        const isLead =
          isLeadRaw === 'true' || isLeadRaw === '1' || (isLeadRaw === undefined && hasLeadFields);

        const budgetMinParsed = parseOptionalNonNegativeNumber(row['budgetMin']);
        if (!budgetMinParsed.ok) {
          skipped++;
          errors.push({ row: i + 1, message: `Budget Min: ${budgetMinParsed.error}` });
          continue;
        }
        const budgetMaxParsed = parseOptionalNonNegativeNumber(row['budgetMax']);
        if (!budgetMaxParsed.ok) {
          skipped++;
          errors.push({ row: i + 1, message: `Budget Max: ${budgetMaxParsed.error}` });
          continue;
        }

        const leadStatus = parseLeadStatus(row['status'] ?? null) ?? 'new';
        const tagNames = parseTagList(row['tags']);
        const notesText = row['notes']?.trim() || '';

        await prisma.contact.create({
          data: {
            tenantId: tid,
            agentId: session.agentId ?? null,
            firstName,
            lastName: lastName || null,
            email: row['email']?.trim() || null,
            phone: row['phone']?.trim() || null,
            stage: row['stage']?.trim() || 'New Lead',
            source: row['source']?.trim() || null,
            ...(tagNames.length > 0 && {
              tags: {
                create: tagNames.map((tagName) => ({
                  tag: {
                    connectOrCreate: {
                      where: { tenantId_name: { tenantId: tid, name: tagName } },
                      create: { tenantId: tid, name: tagName, color: '#3B82F6' },
                    },
                  },
                })),
              },
            }),
            ...(notesText && {
              activities: {
                create: {
                  type: 'note',
                  description: notesText,
                },
              },
            }),
            ...(isLead && {
              leads: {
                create: [
                  {
                    status: leadStatus,
                    propertyType: row['propertyType']?.trim() || null,
                    budgetMin: budgetMinParsed.value,
                    budgetMax: budgetMaxParsed.value,
                    timeline: row['timeline']?.trim() || null,
                    pipelineId: defaultPipeline?.id,
                    stageId: defaultPipeline?.stages[0]?.id,
                  },
                ],
              },
            }),
          },
        });

        imported++;
      } catch (err) {
        skipped++;
        errors.push({
          row: i + 1,
          message: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    }

    return NextResponse.json({
      success: true,
      imported,
      skipped,
      total: lines.length - 1,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error('CSV import error:', error);
    return NextResponse.json(
      { error: 'Failed to process CSV import' },
      { status: 500 }
    );
  }
}
