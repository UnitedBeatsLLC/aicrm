'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { Phone, Mail, RefreshCw, AlertCircle, X, Plus } from 'lucide-react';
import { can } from '@/lib/auth/permissions';
import { DEFAULT_PIPELINE_STAGES } from '@/lib/crm/validate';

interface KanbanLead {
  id: string;
  status: string;
  score: number;
  budgetMin: number | null;
  budgetMax: number | null;
  timeline: string | null;
  contact: {
    id: string;
    firstName: string;
    lastName: string | null;
    email: string | null;
    phone: string | null;
  };
}

interface KanbanStage {
  id: string;
  name: string;
  color: string | null;
  order: number;
  leads: KanbanLead[];
}

interface PipelineSummary {
  id: string;
  name: string;
  isDefault: boolean;
}

interface KanbanResponse {
  pipeline: { id: string; name: string } | null;
  pipelines?: PipelineSummary[];
  stages: KanbanStage[];
}

interface AuthMeResponse {
  role?: string;
}

async function readError(res: Response, fallback: string): Promise<string> {
  const body = await res.json().catch(() => null);
  return (body && typeof body.error === 'string' && body.error) || fallback;
}

const fetcher = async (url: string): Promise<KanbanResponse> => {
  const res = await fetch(url);
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      (body && typeof body.error === 'string' && body.error) ||
        `Failed to load pipeline board (${res.status})`
    );
  }
  return body as KanbanResponse;
};

const authFetcher = async (url: string): Promise<AuthMeResponse> => {
  const res = await fetch(url);
  if (!res.ok) return {};
  return (await res.json().catch(() => ({}))) as AuthMeResponse;
};

function formatContactName(contact: KanbanLead['contact']): string {
  return [contact.firstName, contact.lastName].filter(Boolean).join(' ') || contact.email || 'Unnamed lead';
}

export default function PipelineBoard() {
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>('');
  const boardUrl = selectedPipelineId
    ? `/api/pipelines/board?pipelineId=${encodeURIComponent(selectedPipelineId)}`
    : '/api/pipelines/board';

  const { data, error, isLoading, mutate } = useSWR<KanbanResponse>(
    boardUrl,
    fetcher,
    { refreshInterval: 30000 }
  );

  const { data: me } = useSWR<AuthMeResponse>('/api/auth/me', authFetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });

  const role = me?.role;
  const canCreatePipeline = role ? can(role, 'pipeline', 'create') : false;
  const canMoveLeads = role ? can(role, 'leads', 'update') : true;

  const [draggedLead, setDraggedLead] = useState<string | null>(null);
  const [movingLeadId, setMovingLeadId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newPipelineName, setNewPipelineName] = useState('Default Pipeline');
  const [creatingPipeline, setCreatingPipeline] = useState(false);

  const loadError =
    error instanceof Error ? error.message : error ? 'Failed to load pipeline board' : null;

  const moveLead = async (leadId: string, currentStageId: string, targetStageId: string) => {
    setDraggedLead(null);
    if (!targetStageId || targetStageId === currentStageId || movingLeadId) return;
    if (!canMoveLeads) {
      setActionError('Your role does not have permission to update leads.');
      return;
    }

    setMovingLeadId(leadId);
    setActionError(null);
    try {
      const res = await fetch(`/api/leads/${encodeURIComponent(leadId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stageId: targetStageId }),
      });
      if (!res.ok) {
        setActionError(await readError(res, `Failed to move lead (${res.status})`));
        return;
      }
      await mutate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Network error while moving lead');
    } finally {
      setMovingLeadId(null);
    }
  };

  const handleCreatePipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPipelineName.trim();
    if (!trimmed || creatingPipeline) return;

    setCreatingPipeline(true);
    setActionError(null);
    try {
      const res = await fetch('/api/pipelines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmed,
          stages: DEFAULT_PIPELINE_STAGES,
        }),
      });
      if (!res.ok) {
        setActionError(await readError(res, `Failed to create pipeline (${res.status})`));
        return;
      }
      const payload = (await res.json()) as { pipeline?: { id: string } };
      setShowCreateForm(false);
      setNewPipelineName('Default Pipeline');
      if (payload.pipeline?.id) {
        setSelectedPipelineId(payload.pipeline.id);
      } else {
        await mutate();
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Network error while creating pipeline');
    } finally {
      setCreatingPipeline(false);
    }
  };

  if (isLoading && !data) {
    return (
      <div className="bg-surface rounded-xl border border-gray-200 p-12 text-center text-gray-400">
        Loading pipeline...
      </div>
    );
  }

  if (loadError && !data) {
    return (
      <div className="bg-surface rounded-xl border border-red-200 p-8 text-center">
        <div
          role="alert"
          className="inline-flex flex-col items-center gap-2 text-sm text-red-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {loadError}
          </span>
          <button
            type="button"
            onClick={() => mutate()}
            title="Retry loading pipeline board"
            className="px-3 py-1.5 rounded-lg border border-red-300 bg-white text-red-700 hover:bg-red-50 font-medium"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const stages = data?.stages ?? [];
  const pipeline = data?.pipeline ?? null;
  const pipelines = data?.pipelines ?? [];

  if (!pipeline || stages.length === 0) {
    return (
      <div className="space-y-4">
        {actionError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" /> {actionError}
            </span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              title="Dismiss error"
              aria-label="Dismiss error"
              className="text-red-600 hover:text-red-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="bg-surface rounded-xl border border-gray-200 p-8 text-center space-y-4">
          <p className="text-sm text-gray-600">
            {canCreatePipeline
              ? 'No pipeline configured yet. Create your brokerage pipeline to track leads across stages.'
              : 'No pipeline configured yet. Ask a brokerage administrator to create a pipeline.'}
          </p>

          {canCreatePipeline && !showCreateForm && (
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setShowCreateForm(true);
              }}
              title="Create a default real estate pipeline"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" /> Create Default Pipeline
            </button>
          )}

          {canCreatePipeline && showCreateForm && (
            <form
              onSubmit={handleCreatePipeline}
              className="max-w-md mx-auto text-left bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3"
            >
              <div>
                <label
                  htmlFor="pipeline-name"
                  className="block text-xs font-medium text-gray-700 mb-1"
                >
                  Pipeline Name
                </label>
                <input
                  id="pipeline-name"
                  type="text"
                  required
                  value={newPipelineName}
                  onChange={(e) => setNewPipelineName(e.target.value)}
                  placeholder="e.g. Residential Sales Pipeline"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                />
              </div>
              <p className="text-xs text-gray-500">
                Creates 7 standard stages: {DEFAULT_PIPELINE_STAGES.map((s) => s.name).join(', ')}.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  disabled={creatingPipeline}
                  className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingPipeline || !newPipelineName.trim()}
                  title={
                    !newPipelineName.trim()
                      ? 'Enter a pipeline name'
                      : creatingPipeline
                        ? 'Creating pipeline...'
                        : 'Create pipeline'
                  }
                  className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
                >
                  {creatingPipeline ? 'Creating...' : 'Create Pipeline'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold text-gray-900">
            {pipeline.name}
          </h2>
          {pipelines.length > 1 && (
            <select
              aria-label="Select pipeline"
              value={pipeline.id}
              onChange={(e) => {
                setActionError(null);
                setSelectedPipelineId(e.target.value);
              }}
              className="px-2.5 py-1 text-sm border border-gray-300 rounded-lg bg-white text-gray-700"
            >
              {pipelines.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>
        <button
          type="button"
          onClick={() => mutate()}
          title="Refresh pipeline board"
          className="flex items-center gap-1 px-3 py-1.5 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
        >
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {loadError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          {loadError}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {actionError}
          </span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            title="Dismiss error"
            aria-label="Dismiss error"
            className="text-red-600 hover:text-red-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex gap-4 overflow-x-auto pb-4">
        {stages.map((stage) => (
          <div
            key={stage.id}
            className="flex-shrink-0 w-72 bg-gray-50 rounded-xl border border-gray-200"
            onDragOver={(e) => {
              if (canMoveLeads) e.preventDefault();
            }}
            onDrop={() => {
              if (draggedLead) {
                const currentStageId =
                  stages.find((s) => s.leads.some((l) => l.id === draggedLead))?.id ?? '';
                void moveLead(draggedLead, currentStageId, stage.id);
              }
            }}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: stage.color || '#2563eb' }}
                />
                <span className="font-semibold text-sm text-gray-800">
                  {stage.name}
                </span>
              </div>
              <span className="text-xs text-gray-400 font-medium">
                {stage.leads.length}
              </span>
            </div>

            <div className="p-2 space-y-2 min-h-[200px]">
              {stage.leads.length === 0 ? (
                <div className="text-center text-xs text-gray-400 py-6">
                  No leads in {stage.name}
                </div>
              ) : (
                stage.leads.map((lead) => (
                  <div
                    key={lead.id}
                    draggable={canMoveLeads && movingLeadId !== lead.id}
                    onDragStart={() => {
                      if (canMoveLeads) setDraggedLead(lead.id);
                    }}
                    onDragEnd={() => setDraggedLead(null)}
                    className={`bg-surface rounded-lg border border-gray-200 p-3 shadow-sm transition ${
                      canMoveLeads ? 'cursor-grab hover:shadow-md' : ''
                    } ${
                      draggedLead === lead.id || movingLeadId === lead.id ? 'opacity-50' : ''
                    }`}
                  >
                    <p className="font-medium text-sm text-gray-900">
                      {formatContactName(lead.contact)}
                    </p>
                    <div className="mt-1.5 space-y-0.5 text-xs text-gray-500">
                      {lead.contact.email && (
                        <div className="flex items-center gap-1 truncate">
                          <Mail className="w-3 h-3 flex-shrink-0" />
                          <span className="truncate">{lead.contact.email}</span>
                        </div>
                      )}
                      {lead.contact.phone && (
                        <div className="flex items-center gap-1">
                          <Phone className="w-3 h-3 flex-shrink-0" />
                          {lead.contact.phone}
                        </div>
                      )}
                    </div>
                    {(lead.budgetMin != null || lead.budgetMax != null) && (
                      <div className="mt-2 text-xs font-medium text-green-700">
                        {lead.budgetMin != null && `$${lead.budgetMin.toLocaleString()}`}
                        {lead.budgetMin != null && lead.budgetMax != null && ' – '}
                        {lead.budgetMax != null && `$${lead.budgetMax.toLocaleString()}`}
                      </div>
                    )}
                    {lead.timeline && (
                      <div className="mt-1 text-xs text-blue-600">
                        {lead.timeline}
                      </div>
                    )}
                    {canMoveLeads && (
                      <div className="mt-2 pt-2 border-t border-gray-100">
                        <select
                          aria-label={`Move ${formatContactName(lead.contact)} to stage`}
                          title={
                            movingLeadId === lead.id
                              ? 'Updating stage...'
                              : `Move ${formatContactName(lead.contact)} to another stage`
                          }
                          value={stage.id}
                          disabled={movingLeadId === lead.id}
                          onChange={(e) => void moveLead(lead.id, stage.id, e.target.value)}
                          className="w-full px-2 py-1 text-xs border border-gray-200 rounded bg-white text-gray-700 disabled:opacity-50"
                        >
                          {stages.map((optStage) => (
                            <option key={optStage.id} value={optStage.id}>
                              Stage: {optStage.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-gray-400">
        {canMoveLeads
          ? 'Drag and drop leads between stages or use the stage menu on any card.'
          : 'Read-only view. Updating lead stages requires lead update permission.'}
      </p>
    </div>
  );
}
