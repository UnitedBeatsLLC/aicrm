import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session-guard';
import {
  parsePropertyCreate,
  parsePropertyStatusStrict,
  parsePropertyTypeStrict,
} from '@/lib/crm/validate';

export async function GET(request: NextRequest) {
  const auth = await requirePermission('properties', 'read');

  if (auth instanceof NextResponse) return auth;

  const session = auth.session; // narrowed: brokerageId is a non-empty string

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const propertyType = searchParams.get('propertyType');
  const city = searchParams.get('city');
  const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '25') || 25));

  const where: Record<string, unknown> = {
    brokerageId: session.brokerageId,
  };
  if (status) {
    const parsedStatus = parsePropertyStatusStrict(status);
    if (!parsedStatus.ok) {
      return NextResponse.json({ error: parsedStatus.error }, { status: 400 });
    }
    where.status = parsedStatus.value;
  }
  if (propertyType) {
    const parsedType = parsePropertyTypeStrict(propertyType);
    if (!parsedType.ok) {
      return NextResponse.json({ error: parsedType.error }, { status: 400 });
    }
    where.propertyType = parsedType.value;
  }
  if (city && city.trim()) where.city = { contains: city.trim() };

  try {
    const [properties, total] = await Promise.all([
      prisma.property.findMany({
        where,
        include: {
          listingAgent: {
            select: {
              id: true,
              user: { select: { name: true, email: true } },
            },
          },
          images: { orderBy: { order: 'asc' } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.property.count({ where }),
    ]);

    return NextResponse.json({
      properties,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
        return NextResponse.json({ error: 'A record with this unique field already exists' }, { status: 409 });
      }
    console.error('Error fetching properties:', error);
    return NextResponse.json(
      { error: 'Failed to fetch properties' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('properties', 'create');

  if (auth instanceof NextResponse) return auth;

  const session = auth.session; // narrowed: brokerageId is a non-empty string

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = parsePropertyCreate(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const data = parsed.value;

    if (data.contactId) {
      const brokerage = await prisma.brokerage.findUnique({
        where: { id: session.brokerageId },
        select: { tenantId: true },
      });
      const contact = brokerage
        ? await prisma.contact.findFirst({
            where: { id: data.contactId, tenantId: brokerage.tenantId },
            select: { id: true },
          })
        : null;
      if (!contact) {
        return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
      }
    }

    let resolvedListingAgentId: string | null = null;
    if (data.listingAgentId) {
      const agent = await prisma.agent.findFirst({
        where: { id: data.listingAgentId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      if (!agent) {
        return NextResponse.json({ error: 'Listing agent not found' }, { status: 404 });
      }
      resolvedListingAgentId = agent.id;
    } else if (session.agentId) {
      const fallbackAgent = await prisma.agent.findFirst({
        where: { id: session.agentId, brokerageId: session.brokerageId },
        select: { id: true },
      });
      resolvedListingAgentId = fallbackAgent?.id ?? null;
    }

    const property = await prisma.property.create({
      data: {
        brokerageId: session.brokerageId,
        mlsNumber: data.mlsNumber,
        mlsProvider: data.mlsProvider,
        address: data.address,
        city: data.city,
        state: data.state,
        zip: data.zip,
        propertyType: data.propertyType,
        listPrice: data.listPrice,
        bedrooms: data.bedrooms,
        bathrooms: data.bathrooms,
        squareFeet: data.squareFeet,
        lotSize: data.lotSize,
        yearBuilt: data.yearBuilt,
        description: data.description,
        status: data.status,
        listingAgentId: resolvedListingAgentId,
        contactId: data.contactId,
        source: data.source,
        mlsStatus: data.mlsStatus,
        listedDate: data.listedDate,
        soldDate: data.soldDate,
        soldPrice: data.soldPrice,
      },
      include: { images: true },
    });

    return NextResponse.json({ property }, { status: 201 });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
      return NextResponse.json(
        { error: 'A property with this MLS number already exists' },
        { status: 409 }
      );
    }
    console.error('Error creating property:', error);
    return NextResponse.json(
      { error: 'Failed to create property' },
      { status: 500 }
    );
  }
}
