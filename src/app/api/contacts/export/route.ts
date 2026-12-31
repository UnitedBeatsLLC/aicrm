import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { sessionTenantId } from '@/lib/auth/tenant';
import { requirePermission } from '@/lib/auth/session-guard';
import { parseLeadStatus } from '@/lib/contacts/query';
import { escapeCsvCell } from '@/lib/crm/validate';

export async function GET(request: NextRequest) {
  const auth = await requirePermission('contacts', 'read');
  if (auth instanceof NextResponse) return auth;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get('search')?.trim() || '';
  const statusRaw = searchParams.get('status');

  let statusFilter: string | null = null;
  if (statusRaw !== null && statusRaw.trim() !== '') {
    const parsedStatus = parseLeadStatus(statusRaw);
    if (!parsedStatus) {
      return NextResponse.json({ error: 'Invalid lead status filter' }, { status: 400 });
    }
    statusFilter = parsedStatus;
  }

  try {
    const where: import('@prisma/client').Prisma.ContactWhereInput = {
      tenantId,
      ...(search
        ? {
            OR: [
              { firstName: { contains: search } },
              { lastName: { contains: search } },
              { email: { contains: search } },
              { phone: { contains: search } },
            ],
          }
        : {}),
      ...(statusFilter
        ? {
            leads: {
              some: { status: statusFilter },
            },
          }
        : {}),
    };

    const contacts = await prisma.contact.findMany({
      where,
      include: { leads: true, tags: { include: { tag: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const headers = [
      'First Name',
      'Last Name',
      'Email',
      'Phone',
      'Stage',
      'Source',
      'Tags',
      'Lead Status',
      'Property Type',
      'Budget Min',
      'Budget Max',
      'Created At',
    ];

    const rows = contacts.map((c) => {
      const lead = c.leads?.[0];
      return [
        escapeCsvCell(c.firstName),
        escapeCsvCell(c.lastName),
        escapeCsvCell(c.email),
        escapeCsvCell(c.phone),
        escapeCsvCell(c.stage),
        escapeCsvCell(c.source),
        escapeCsvCell((c.tags || []).map((t) => t.tag?.name ?? '').filter(Boolean).join('|')),
        escapeCsvCell(lead?.status),
        escapeCsvCell(lead?.propertyType),
        lead?.budgetMin != null ? String(lead.budgetMin) : '',
        lead?.budgetMax != null ? String(lead.budgetMax) : '',
        c.createdAt.toISOString(),
      ];
    });

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="aicrm-contacts-export-${new Date().toISOString().split('T')[0]}.csv"`,
      },
    });
  } catch (error) {
    console.error('CSV export error:', error);
    return NextResponse.json(
      { error: 'Failed to export contacts' },
      { status: 500 }
    );
  }
}
