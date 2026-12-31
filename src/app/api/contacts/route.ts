import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { triggerBackgroundEnrichment } from '@/lib/agents/enrichment';
import { computeLeadScore, type LeadScoreResult } from '@/lib/scoring/lead-score';
import { getSession } from '@/lib/auth/jwt';
// sessionTenantId comes from lib/auth/tenant.ts — the canonical implementation.
// This file previously carried a private byte-equivalent copy; two copies of a
// tenant-resolution routine is exactly how one of them drifts and reintroduces the
// cross-tenant read this helper exists to prevent.
import { requirePermission } from '@/lib/auth/session-guard';
import { sessionTenantId } from '@/lib/auth/tenant';
import {
    buildPaginationMeta,
    LEAD_STATUSES,
    parseContactCreate,
    parseContactsQuery,
} from '@/lib/contacts/query';

// Tenant scoping comes from the authenticated session (resolved through the
// session's brokerage -> tenant, same chain the HyperNexus engine uses). This
// replaces the old MOCK_TENANT_ID constant: the mock gave every caller the same
// zero-GUID tenant, so the UI and the NL engine disagreed on the same data
// ("5 contacts" in a command vs 10 rows on screen — caught rehearsing the Dec-4
// demo). Real isolation means the query tenant IS the session tenant.

export async function GET(request: NextRequest) {
    try {
        const auth = await requirePermission('contacts', 'read');
        if (auth instanceof NextResponse) return auth;
        const tenantId = await sessionTenantId();
        if (!tenantId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const url = new URL(request.url);
        const rawStatus = url.searchParams.get('status')?.trim() || '';
        const parsed = parseContactsQuery(url.searchParams);
        const { stage: stageFilter, tag: tagFilter, owner: ownerFilter, priority: priorityFilter, search: searchFilter, status: statusFilter } = parsed;

        if (rawStatus && !statusFilter) {
            return NextResponse.json(
                { error: `Invalid status '${rawStatus}'. Expected one of: ${LEAD_STATUSES.join(', ')}` },
                { status: 400 }
            );
        }

        // Smart Filter Segment Logic — composed in AND so stage+search+tag never clobber each other.
        const andClauses: import('@prisma/client').Prisma.ContactWhereInput[] = [{ tenantId }];

        if (stageFilter) {
            andClauses.push({
                OR: [
                    { stage: stageFilter },
                    { leads: { some: { stage: { name: stageFilter } } } },
                ],
            });
        }

        if (tagFilter) {
            andClauses.push({
                tags: {
                    some: {
                        tag: {
                            name: tagFilter,
                        },
                    },
                },
            });
        }

        // C1: ownership slice. `mine` resolves to the SESSION's agentId — a
        // client-supplied agentId would be an IDOR. `unassigned` is the null book.
        if (ownerFilter === 'mine' || ownerFilter === 'unassigned') {
            const session = await getSession();
            if (ownerFilter === 'mine') {
                if (!session?.agentId) {
                    return NextResponse.json(
                        { error: 'owner=mine requires a session with an agent' },
                        { status: 400 }
                    );
                }
                andClauses.push({ agentId: session.agentId });
            } else {
                andClauses.push({ agentId: null });
            }
        }

        // C1: Priority = real Lead columns (status hot OR timeline immediate), optionally
        // intersected with explicit Lead.status filter (new | active | hot | cold | closed_won | closed_lost).
        if (priorityFilter && statusFilter) {
            andClauses.push({
                leads: {
                    some: {
                        AND: [
                            { OR: [{ status: 'hot' }, { timeline: 'immediate' }] },
                            { status: statusFilter },
                        ],
                    },
                },
            });
        } else if (priorityFilter) {
            andClauses.push({
                leads: {
                    some: {
                        OR: [{ status: 'hot' }, { timeline: 'immediate' }],
                    },
                },
            });
        } else if (statusFilter) {
            andClauses.push({
                leads: {
                    some: {
                        status: statusFilter,
                    },
                },
            });
        }

        // C1: free-text substring over the columns Contact actually has.
        // name / email / phone. `city` is NOT a Contact column (the list UI reads
        // it from a join/enrichment that this query does not have) — do not
        // invent a where-clause field the schema does not record.
        if (searchFilter && searchFilter !== '') {
            const s = searchFilter;
            andClauses.push({
                OR: [
                    { firstName: { contains: s } },
                    { lastName: { contains: s } },
                    { email: { contains: s } },
                    { phone: { contains: s } },
                ],
            });
        }

        const queryOptions: import("@prisma/client").Prisma.ContactFindManyArgs = {
            where: {
                AND: andClauses,
            },
            include: {
                tags: {
                    include: {
                        tag: true,
                    },
                },
                mlsData: true,
                // C10: Lead Score + trend on the contacts list. Schema relation is
                // `leads Lead[]` (0..1 in practice — Lead.contactId is @unique).
                // computeLeadScore only runs when a Lead row exists.
                // Include stage so list views (ContactList) can render real stage pills.
                leads: {
                    include: {
                        stage: true,
                    },
                },
                agent: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                    },
                },
            },
            orderBy: {
                [parsed.sort]: parsed.order,
            },
        };

        // Pagination is opt-in: callers passing `page` or `limit` receive bounded rows
        // plus `pagination` metadata; callers omitting both (SegmentsPage, /contacts,
        // ContactManager) keep receiving the full matching tenant set.
        let contacts;
        let pagination: ReturnType<typeof buildPaginationMeta> | undefined;
        if (parsed.paginationRequested && parsed.limit != null) {
            const skip = (parsed.page - 1) * parsed.limit;
            const take = parsed.limit;
            const [total, rows] = await Promise.all([
                prisma.contact.count({ where: queryOptions.where }),
                prisma.contact.findMany({ ...queryOptions, skip, take }),
            ]);
            contacts = rows;
            pagination = buildPaginationMeta(total, parsed.page, parsed.limit);
        } else {
            contacts = await prisma.contact.findMany(queryOptions);
        }

        // C10: attach the computed score/trend so the list column has one source
        // of truth (the pure lib) instead of the legacy manual `Lead.score` int.
        const withScores = contacts.map((c) => {
            const leads = (c as { leads?: Array<{
                id: string;
                status: string;
                timeline: string | null;
                preApproved: boolean;
                budgetMax: number | null;
                lastContacted: Date | null;
                nextFollowUp: Date | null;
                updatedAt: Date;
            }> }).leads;
            const lead = leads && leads.length > 0 ? leads[0] : null;
            const leadScore: LeadScoreResult | null = lead
                ? computeLeadScore({
                      status: lead.status,
                      timeline: lead.timeline,
                      preApproved: lead.preApproved,
                      budgetMax: lead.budgetMax,
                      lastContacted: lead.lastContacted,
                      nextFollowUp: lead.nextFollowUp,
                      updatedAt: lead.updatedAt,
                  })
                : null;
            return {
                ...c,
                // `isLead` is not a schema column — derive it from the included `leads`
                // relation so list views render the Lead badge, stage pill, and score.
                isLead: lead != null,
                lead,
                leadScore,
            };
        });

        const effectivePagination =
            pagination ?? buildPaginationMeta(withScores.length, 1, Math.max(withScores.length, 1));
        return NextResponse.json({
            contacts: withScores,
            pagination: effectivePagination,
        });
    } catch (error) {
        console.error('Error fetching contacts:', error);
        return NextResponse.json({ error: 'Failed to fetch contacts' }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const auth = await requirePermission('contacts', 'create');
        if (auth instanceof NextResponse) return auth;
        const { session } = auth;
        let rawBody: unknown;
        try {
            rawBody = await request.json();
        } catch {
            return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
        }
        const parsedCreate = parseContactCreate(rawBody);
        if (!parsedCreate.ok) {
            return NextResponse.json({ error: parsedCreate.error }, { status: 400 });
        }
        const { firstName, lastName, email, phone, source, role, stage, initialTags, isLead } = parsedCreate.value;

        // Tenant comes from the authenticated session (see sessionTenantId).
        // The old code upserted a hardcoded mock tenant here — every caller
        // shared one zero-GUID tenant, which is the opposite of isolation.
        const tenantId = await sessionTenantId();
        if (!tenantId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Prepare the tag connections if any exist
        let tagConnections = {};

        if (initialTags.length > 0) {
            tagConnections = {
                create: initialTags.map((tagName) => ({
                    tag: {
                        connectOrCreate: {
                            where: {
                                tenantId_name: {
                                    tenantId,
                                    name: tagName,
                                },
                            },
                            create: {
                                tenantId,
                                name: tagName,
                                color: '#3B82F6', // Default blue
                            },
                        },
                    },
                })),
            };
        }

        const createAsLead = isLead === true;
        let defaultPipeline: { id: string; stages: Array<{ id: string }> } | null = null;
        if (createAsLead) {
            defaultPipeline =
                (await prisma.pipeline.findFirst({
                    where: { brokerageId: session.brokerageId, isDefault: true },
                    include: { stages: { orderBy: { order: 'asc' }, take: 1 } },
                })) ??
                (await prisma.pipeline.findFirst({
                    where: { brokerageId: session.brokerageId },
                    orderBy: { createdAt: 'asc' },
                    include: { stages: { orderBy: { order: 'asc' }, take: 1 } },
                }));
        }

        const newContact = await prisma.contact.create({
            data: {
                tenantId, // the session's tenant — strict isolation
                agentId: session.agentId ?? null,
                firstName,
                lastName,
                email,
                phone,
                source,
                ...(role ? { role } : {}),
                ...(stage ? { stage } : {}),
                tags: tagConnections,
                ...(createAsLead && {
                    leads: {
                        create: [{
                            status: 'new',
                            pipelineId: defaultPipeline?.id,
                            stageId: defaultPipeline?.stages[0]?.id,
                        }],
                    },
                }),
            },
            include: {
                tags: {
                    include: { tag: true }
                },
                leads: {
                    include: { stage: true }
                }
            }
        });

        // Trigger the background enrichment agent
        triggerBackgroundEnrichment(newContact.id, newContact.email);

        return NextResponse.json({ success: true, contact: newContact }, { status: 201 });

    } catch (error) {
        console.error('Error creating contact:', error);
        return NextResponse.json({ error: 'Failed to create contact' }, { status: 500 });
    }
}
