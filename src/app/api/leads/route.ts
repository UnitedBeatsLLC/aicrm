import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { sessionTenantId } from '@/lib/auth/tenant';
import { requirePermission } from '@/lib/auth/session-guard';
import { parseLeadStatusStrict } from '@/lib/crm/validate';

/**
 * GET /api/leads - tenant-scoped lead list (id + contact + stage summary).
 *
 * Exists so campaign enrollment and lead pickers can offer real records
 * instead of asking the operator to paste a UUID. Scoped through
 * session -> brokerage -> tenant, same chain as /api/contacts.
 */
export async function GET(request: NextRequest) {
  const auth = await requirePermission('leads', 'read');
  if (auth instanceof NextResponse) return auth;

  const tenantId = await sessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get('status');
  const searchParam = searchParams.get('search')?.trim() || '';
  const limitParam = searchParams.get('limit');

  let limit = 200;
  if (limitParam !== null && limitParam.trim() !== '') {
    const parsedLimit = Number.parseInt(limitParam.trim(), 10);
    if (!Number.isFinite(parsedLimit) || parsedLimit < 1) {
      return NextResponse.json({ error: 'limit must be a positive integer' }, { status: 400 });
    }
    limit = Math.min(parsedLimit, 500);
  }

  let statusFilter: string | undefined;
  if (statusParam !== null && statusParam.trim() !== '') {
    const parsedStatus = parseLeadStatusStrict(statusParam);
    if (!parsedStatus.ok) {
      return NextResponse.json({ error: parsedStatus.error }, { status: 400 });
    }
    statusFilter = parsedStatus.value;
  }

  try {
    const where: import('@prisma/client').Prisma.LeadWhereInput = {
      contact: {
        tenantId,
        ...(searchParam
          ? {
              OR: [
                { firstName: { contains: searchParam } },
                { lastName: { contains: searchParam } },
                { email: { contains: searchParam } },
                { phone: { contains: searchParam } },
              ],
            }
          : {}),
      },
      ...(statusFilter ? { status: statusFilter } : {}),
    };

    const leads = await prisma.lead.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        stage: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
        pipeline: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return NextResponse.json({
      leads: leads.map((l) => ({
        id: l.id,
        status: l.status,
        score: l.score,
        contact: l.contact,
        stage: l.stage,
        pipeline: l.pipeline,
        label: `${l.contact.firstName} ${l.contact.lastName ?? ''}`.trim() || l.contact.email || l.id,
      })),
    });
  } catch (error) {
    console.error('Error fetching leads:', error);
    return NextResponse.json({ error: 'Failed to fetch leads' }, { status: 500 });
  }
}
