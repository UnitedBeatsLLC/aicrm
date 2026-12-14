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
        const stageFilter = url.searchParams.get('stage');
        const tagFilter = url.searchParams.get('tag');
        // C1 saved-view tabs: owner (mine|unassigned) + priority (Lead hot or
        // immediate) + free-text search. `mine` needs the session's agentId —
        // it is never inferred from a client-supplied value.
        const ownerFilter = url.searchParams.get('owner');
        const priorityFilter = url.searchParams.get('priority');
        const searchFilter = url.searchParams.get('search');

        // Smart Filter Segment Logic
        const queryOptions: import("@prisma/client").Prisma.ContactFindManyArgs = {
            where: {
                tenantId // Strict data isolation: the session's tenant only
            },
            include: {
                tags: {
                    include: {
                        tag: true
                    }
                },
                mlsData: true,
                // C10: Lead Score + trend on the contacts list. Schema relation is
                // `leads Lead[]` (0..1 in practice — Lead.contactId is @unique).
                // computeLeadScore only runs when a Lead row exists.
                leads: true
            },
            orderBy: {
                createdAt: 'desc'
            }
        };

        if (stageFilter) {
            queryOptions.where = { ...queryOptions.where, stage: stageFilter };
        }

        if (tagFilter) {
            queryOptions.where = {
                ...queryOptions.where,
                tags: {
                    some: {
                        tag: {
                            name: tagFilter
                        }
                    }
                }
            };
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
                queryOptions.where = { ...queryOptions.where, agentId: session.agentId };
            } else {
                queryOptions.where = { ...queryOptions.where, agentId: null };
            }
        }

        // C1: Priority = real Lead columns (status hot OR timeline immediate).
        // Schema-backed and exact server-side — not the C10 computed score.
        if (priorityFilter === 'true') {
            queryOptions.where = {
                ...queryOptions.where,
                leads: {
                    some: {
                        OR: [{ status: 'hot' }, { timeline: 'immediate' }]
                    }
                }
            };
        }

        // C1: free-text substring over the columns Contact actually has.
        // name / email / phone. `city` is NOT a Contact column (the list UI reads
        // it from a join/enrichment that this query does not have) — do not
        // invent a where-clause field the schema does not record.
        if (searchFilter && searchFilter.trim() !== '') {
            const s = searchFilter.trim();
            queryOptions.where = {
                ...queryOptions.where,
                OR: [
                    { firstName: { contains: s } },
                    { lastName: { contains: s } },
                    { email: { contains: s } },
                    { phone: { contains: s } }
                ]
            };
        }

        const contacts = await prisma.contact.findMany(queryOptions);

        // C10: attach the computed score/trend so the list column has one source
        // of truth (the pure lib) instead of the legacy manual `Lead.score` int.
        const withScores = contacts.map((c) => {
            const leads = (c as { leads?: Array<{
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
                // `isLead` is not a schema column — the list UI has always keyed the
                // Lead badge (and the C10 score chip) on it. Derive it from the
                // included `leads` relation so the column actually renders.
                isLead: lead != null,
                leadScore,
            };
        });

        return NextResponse.json({ contacts: withScores });
    } catch (error) {
        console.error('Error fetching contacts:', error);
        return NextResponse.json({ error: 'Failed to fetch contacts' }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const auth = await requirePermission('contacts', 'create');
        if (auth instanceof NextResponse) return auth;
        let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
        const { firstName, lastName, email, phone, source, initialTags } = body;

        if (!firstName) {
            return NextResponse.json({ error: 'First name is required' }, { status: 400 });
        }

        // Tenant comes from the authenticated session (see sessionTenantId).
        // The old code upserted a hardcoded mock tenant here — every caller
        // shared one zero-GUID tenant, which is the opposite of isolation.
        const tenantId = await sessionTenantId();
        if (!tenantId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Prepare the tag connections if any exist
        let tagConnections = {};

        if (initialTags && Array.isArray(initialTags) && initialTags.length > 0) {
            tagConnections = {
                create: initialTags.map(tagName => ({
                    tag: {
                        connectOrCreate: {
                            where: {
                                tenantId_name: {
                                    tenantId,
                                    name: tagName
                                }
                            },
                            create: {
                                tenantId,
                                name: tagName,
                                color: '#3B82F6' // Default blue
                            }
                        }
                    }
                }))
            };
        }

        const newContact = await prisma.contact.create({
            data: {
                tenantId, // the session's tenant — strict isolation
                firstName,
                lastName,
                email,
                phone,
                source,
                tags: tagConnections
            },
            include: {
                tags: {
                    include: { tag: true }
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
