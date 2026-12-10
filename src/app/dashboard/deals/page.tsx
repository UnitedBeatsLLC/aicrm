import { getServerSession } from 'next-auth/next';
import prisma from '@/lib/prisma';
import AddDealModal from '@/components/AddDealModal';
import Link from 'next/link';
import { authOptions } from '@/lib/auth';
import { dealSchema } from '@/lib/validations/deal';
import { requireWorkspaceAccess } from '@/lib/workspace-access';
import { DEAL_STAGES, weightedPipelineValue } from '@/lib/deal-stages';
import {
  DealGrabProvider,
  DraggableDealCard,
  DroppableStageColumn,
} from '@/components/dashboard/DealBoardDnd';
import { syncDealToVectorStore } from '@/lib/rag';
// Deterministic SSR-safe date display (see src/lib/format-display.ts why bare toLocale*() is banned).
import { fmtDate } from '@/lib/format-display';

import { AppRole, isAtLeastRole } from '@/lib/permissions';
import { setStageProbabilitiesAction } from '@/lib/actions/deal-actions';

// Form-action adapter: the stage-probability action returns a result object
// (useful for tests/callers), but <form action> requires a void-returning fn.
// Failures still land loud in the server log; the form revalidates on success.
async function saveStageProbabilities(formData: FormData) {
  'use server';
  const result = await setStageProbabilitiesAction(formData);
  if (result?.error) console.error('Stage probability save failed:', result.error);
}

async function addDeal(formData: FormData) {
  'use server';

  const session = await getServerSession(authOptions);
  const access = await requireWorkspaceAccess(session);
  const workspaceId = access.workspaceId;

  if (!isAtLeastRole(access.workspaceRole, AppRole.REALTOR_AGENT)) {
    return { error: 'Insufficient permissions to add deals.' };
  }

  const rawData = {
    title: formData.get('title'),
    value: formData.get('value'),
    stage: formData.get('stage'),
    workspaceId, // Override client value
    contactId: formData.get('contactId'),
  };

  const validatedData = dealSchema.safeParse(rawData);

  if (!validatedData.success) {
    return { error: validatedData.error.issues[0].message };
  }

  const { title, value, stage, contactId } = validatedData.data;

  try {
    // Verify contact belongs to workspace
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, workspaceId },
      select: { firstName: true, lastName: true, email: true },
    });

    if (!contact) {
      return { error: 'Contact not found in this workspace.' };
    }

    const deal = await prisma.deal.create({
      data: {
        title,
        value: value ? Number(value) : null,
        stage,
        workspaceId,
        contactId,
      },
    });

    await syncDealToVectorStore(deal, contact);
  } catch (error) {
    console.error('Failed to add deal:', error);
    return { error: 'An unexpected error occurred while saving.' };
  }
}

export default async function DealsPage() {
  const session = await getServerSession(authOptions);
  const access = await requireWorkspaceAccess(session);
  const workspaceId = access.workspaceId;

  const deals = await prisma.deal.findMany({
    where: { workspaceId },
    include: {
      contact: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  // Stage probabilities for weighted pipeline projection (parity element
  // "stage probability settings"). A missing row means "no forecast weight"
  // (0%) rather than a default guess — see the model docs.
  const probabilityRows = await prisma.dealStageProbability.findMany({
    where: { workspaceId },
    select: { stageId: true, probability: true },
  });
  const probabilityByStage = new Map(probabilityRows.map((r) => [r.stageId, r.probability]));

  const workspaces = await prisma.workspace.findMany({
    where: {
      members: {
        some: { userId: access.userId },
      },
    },
  });
  const contacts = await prisma.contact.findMany({
    where: { workspaceId },
    orderBy: { firstName: 'asc' },
  });

  const stages = DEAL_STAGES.map((s) => ({ id: s.id, label: s.label, open: s.open }));

  return (
    <div className="space-y-6 h-[calc(100vh-6rem)] flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 flex-shrink-0">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Deals Pipeline{' '}
            <span
              title="Track deals through your pipeline stages from initial offer to closing. Manage deal requirements, stakeholders, and timelines."
              aria-label="About this section: Track deals through your pipeline stages from initial offer to closing. Manage deal requirements, stakeholders, and timelines."
              className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-border text-[9px] text-muted-foreground cursor-help ml-2 align-middle"
            >
              ?
            </span>
          </h1>
          <p className="text-muted-foreground">Track and manage your active transactions.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/export?entity=deals"
            download
            title="Download all deals in this workspace as an Excel-ready RFC-4180 CSV file"
            className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
          >
            Export CSV
          </a>
          <AddDealModal addDealAction={addDeal} workspaces={workspaces} contacts={contacts} />
        </div>
      </div>

      {/* Stage probability settings (parity element: "% per stage, editable by
          admin"). Server-action form — zero client JS; the board footers show
          the weighted projection these values drive. */}
      {isAtLeastRole(access.workspaceRole, AppRole.ADMIN) && (
        <details className="rounded-xl border border-border bg-muted/10 p-4">
          <summary className="cursor-pointer text-sm font-semibold">
            Stage probabilities (forecast weighting)
          </summary>
          <p className="mt-2 text-xs text-muted-foreground">
            Set how likely each stage is to close. The board column footers project weighted revenue
            (stage total x probability). Whole percentages, 0-100.
          </p>
          <form action={saveStageProbabilities} className="mt-3 flex flex-wrap items-end gap-3">
            {DEAL_STAGES.map((s) => (
              <label key={s.id} className="flex flex-col gap-1 text-xs font-medium">
                <span>{s.label}</span>
                <span className="flex items-center gap-1">
                  <input
                    type="number"
                    name={`prob_${s.id}`}
                    min={0}
                    max={100}
                    step={1}
                    defaultValue={probabilityByStage.get(s.id) ?? 0}
                    className="w-20 rounded-lg border border-border bg-background px-2 py-1.5 text-sm"
                  />
                  %
                </span>
              </label>
            ))}
            <button
              type="submit"
              className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:opacity-90"
            >
              Save probabilities
            </button>
          </form>
        </details>
      )}

      <div className="flex-1 overflow-x-auto pb-4">
        <DealGrabProvider>
          <div className="flex gap-4 h-full min-w-max">
            {stages.map((stage) => {
              const stageDeals = deals.filter((d) => d.stage === stage.id);
              const stageTotal = stageDeals.reduce((sum, d) => sum + (d.value || 0), 0);

              return (
                <DroppableStageColumn key={stage.id} stageId={stage.id}>
                  <div className="p-4 border-b border-border flex justify-between items-center bg-muted/20 rounded-t-xl">
                    <h3 className="font-semibold">{stage.label}</h3>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium bg-background px-2 py-1 rounded-full border border-border">
                        {stageDeals.length}
                      </span>
                    </div>
                  </div>

                  <div className="p-2 flex-1 overflow-y-auto space-y-2">
                    {stageDeals.map((deal) => (
                      <DraggableDealCard key={deal.id} dealId={deal.id} fromStage={stage.id}>
                        <div className="flex justify-between items-start mb-2">
                          <Link
                            href={`/dashboard/deals/${deal.id}`}
                            className="font-medium text-sm group-hover:text-primary transition-colors"
                          >
                            {deal.title}
                          </Link>
                        </div>
                        <div className="text-xs text-muted-foreground mb-3">
                          {deal.contact.firstName} {deal.contact.lastName}
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-semibold text-foreground">
                            {deal.value
                              ? new Intl.NumberFormat('en-US', {
                                  style: 'currency',
                                  currency: 'USD',
                                  maximumFractionDigits: 0,
                                }).format(deal.value)
                              : '--'}
                          </span>
                          <span className="text-muted-foreground">{fmtDate(deal.createdAt)}</span>
                        </div>
                      </DraggableDealCard>
                    ))}

                    {stageDeals.length === 0 && (
                      <div className="h-24 border-2 border-dashed border-border rounded-lg flex items-center justify-center text-xs text-muted-foreground">
                        No deals
                      </div>
                    )}
                  </div>

                  <div className="p-3 border-t border-border text-xs text-muted-foreground flex justify-between bg-muted/5 rounded-b-xl">
                    <span>Total Value:</span>
                    <span className="font-medium">
                      {new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: 'USD',
                        maximumFractionDigits: 0,
                      }).format(stageTotal)}
                    </span>
                    {probabilityByStage.get(stage.id) ? (
                      <span
                        className="font-medium text-primary"
                        title="Projected value: stage total x close probability (set in Stage probabilities)"
                      >
                        Weighted:{' '}
                        {new Intl.NumberFormat('en-US', {
                          style: 'currency',
                          currency: 'USD',
                          maximumFractionDigits: 0,
                        }).format(
                          weightedPipelineValue(stageTotal, probabilityByStage.get(stage.id) ?? 0),
                        )}
                      </span>
                    ) : null}
                  </div>
                </DroppableStageColumn>
              );
            })}
          </div>
        </DealGrabProvider>
      </div>
    </div>
  );
}
