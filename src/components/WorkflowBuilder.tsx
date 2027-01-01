'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { Zap, Plus, Trash2, Play, Pause, ChevronDown, ChevronUp, Activity, RefreshCw } from 'lucide-react';
import { can } from '@/lib/auth/permissions';
import { describeWorkflowDiagnosis } from '@/lib/workflows/parse-prompt';

interface TriggerEvent {
  value: string;
  label: string;
  description: string;
}

interface Workflow {
  id: string;
  name: string;
  description: string | null;
  triggerEvent: string;
  triggerCondition: { field: string; operator: string; value?: string } | null;
  actions: {
    type: string;
    status?: string;
    title?: string;
    note?: string;
    channel?: string;
    body?: string;
    email?: string;
    subject?: string;
    prompt?: string;
    purpose?: string;
    recipientName?: string;
    propertyInfo?: string;
  }[];
  status: string;
  runCount: number;
  lastRunAt: string | null;
}

const fetcher = async (url: string) => {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error((body as { error?: string })?.error || 'Failed to load workflows');
  }
  return body;
};

const ACTION_TYPE_LABELS: Record<string, string> = {
  update_lead_stage: 'Update lead stage',
  create_task: 'Create task',
  add_activity: 'Log activity',
  notify: 'Send notification',
  create_communication: 'Send communication',
  ai_draft: 'AI — draft email/SMS',
  ai_analyze: 'AI — analyze',
  negotiation_advisor: 'AI — negotiation advisor',
};

const sessionFetcher = async (url: string): Promise<{ role?: string }> => {
  const res = await fetch(url);
  if (!res.ok) return {};
  return (await res.json().catch(() => ({}))) as { role?: string };
};

export default function WorkflowBuilder() {
  const { data: user } = useSWR<{ role?: string }>('/api/auth/me', sessionFetcher, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  });
  const role = user?.role;
  const canCreate = !role || can(role, 'workflows', 'create');
  const canUpdate = !role || can(role, 'workflows', 'update');
  const canDelete = !role || can(role, 'workflows', 'delete');
  const isReadOnly = Boolean(role && !canCreate && !canUpdate && !canDelete);

  const { data, error, isLoading, mutate } = useSWR<{
    workflows: Workflow[];
    triggerEvents: TriggerEvent[];
  }>('/api/hypernexus/workflows', fetcher);

  const [showForm, setShowForm] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [triggerEvent, setTriggerEvent] = useState('communication_received');
  const [conditionField, setConditionField] = useState('body');
  const [conditionOperator, setConditionOperator] = useState('contains');
  const [conditionValue, setConditionValue] = useState('yes');
  const [actions, setActions] = useState<Workflow['actions']>([
    { type: 'update_lead_stage', status: 'hot' },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const workflows = Array.isArray(data?.workflows) ? data.workflows : [];
  const triggerEvents = Array.isArray(data?.triggerEvents) ? data.triggerEvents : [];

  const updateAction = (index: number, patch: Partial<Workflow['actions'][number]>) => {
    setActions((prev) =>
      prev.map((a, i) => (i === index ? { ...a, ...patch } : a))
    );
  };

  const addAction = () => setActions((prev) => [...prev, { type: 'create_task', title: '' }]);
  const removeAction = (index: number) =>
    setActions((prev) => prev.filter((_, i) => i !== index));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setActionError(null);

    const triggerCondition =
      conditionOperator === 'exists'
        ? { field: conditionField.trim() || 'body', operator: conditionOperator }
        : conditionValue
          ? { field: conditionField.trim() || 'body', operator: conditionOperator, value: conditionValue }
          : null;

    try {
      const res = await fetch('/api/hypernexus/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description: description.trim() || null,
          triggerEvent,
          triggerCondition,
          actions,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError((body as { error?: string })?.error || 'Failed to create workflow.');
        return;
      }
      setShowForm(false);
      setName('');
      setDescription('');
      setTriggerEvent('communication_received');
      setConditionField('body');
      setConditionOperator('contains');
      setConditionValue('yes');
      setActions([{ type: 'update_lead_stage', status: 'hot' }]);
      mutate();
    } catch {
      setActionError('Network error while creating workflow.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (workflow: Workflow) => {
    setActionError(null);
    setBusyId(workflow.id);
    try {
      const res = await fetch(`/api/hypernexus/workflows/${encodeURIComponent(workflow.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: workflow.status === 'active' ? 'paused' : 'active',
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError((body as { error?: string })?.error || 'Failed to update workflow.');
        return;
      }
      mutate();
    } catch {
      setActionError('Network error while toggling workflow.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setActionError(null);
    setBusyId(id);
    try {
      const res = await fetch(`/api/hypernexus/workflows/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError((body as { error?: string })?.error || 'Failed to delete workflow.');
        return;
      }
      if (expanded === id) setExpanded(null);
      setConfirmDeleteId(null);
      mutate();
    } catch {
      setActionError('Network error while deleting workflow.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-purple-500" />
          <h3 className="font-semibold text-gray-900">Automation Workflows</h3>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => {
              setActionError(null);
              setShowForm(true);
            }}
            className="flex items-center gap-1 px-3 py-2 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700"
          >
            <Plus className="w-4 h-4" /> New Workflow
          </button>
        )}
      </div>

      {isReadOnly && (
        <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          You have read-only access to workflows. Contact a brokerage admin to create, toggle, or delete automations.
        </div>
      )}

      {actionError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs font-medium underline hover:no-underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {showForm && (
        <div className="bg-surface border border-purple-200 rounded-xl p-5 space-y-4">
          <h4 className="font-medium text-gray-900">Create Workflow</h4>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Workflow name (e.g., 'Hot lead on reply')"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                required
              />
              <select
                value={triggerEvent}
                onChange={(e) => setTriggerEvent(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              >
                {triggerEvents.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>

            {/* Condition */}
            <div className="bg-gray-50 rounded-lg p-3 space-y-2">
              <p className="text-xs font-medium text-gray-500">WHEN (condition)</p>
              <div className="flex gap-2 flex-wrap">
                <input
                  type="text"
                  placeholder="Field (e.g., body)"
                  value={conditionField}
                  onChange={(e) => setConditionField(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm flex-1 min-w-[100px]"
                />
                <select
                  value={conditionOperator}
                  onChange={(e) => setConditionOperator(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                >
                  <option value="contains">contains</option>
                  <option value="equals">equals</option>
                  <option value="not_contains">does not contain</option>
                  <option value="exists">exists</option>
                </select>
                <input
                  type="text"
                  placeholder="Value (e.g., yes)"
                  value={conditionValue}
                  onChange={(e) => setConditionValue(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm flex-1 min-w-[100px]"
                />
              </div>
              <p className="text-xs text-gray-400">
                Leave value blank to fire on every event.
              </p>
            </div>

            {/* Multi-step actions */}
            <div className="bg-purple-50 rounded-lg p-3 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-purple-600">
                  THEN (actions — run in order)
                </p>
                <button
                  type="button"
                  onClick={addAction}
                  className="text-xs text-purple-700 hover:underline font-medium"
                >
                  + Add step
                </button>
              </div>

              {actions.map((action, index) => (
                <div
                  key={index}
                  className="space-y-2 border-t border-purple-200 pt-3 first:border-0 first:pt-0"
                >
                  <div className="flex gap-2 items-center">
                    <span className="text-xs font-bold text-purple-400 w-14">Step {index + 1}</span>
                    <select
                      value={action.type}
                      onChange={(e) => updateAction(index, { type: e.target.value })}
                      className="px-3 py-2 border border-gray-300 rounded-lg text-sm flex-1"
                    >
                      <option value="update_lead_stage">Update lead stage</option>
                      <option value="create_task">Create task</option>
                      <option value="add_activity">Log activity</option>
                      <option value="create_communication">Send communication</option>
                      <option value="notify">Notify (email)</option>
                      <option value="ai_draft">AI — draft email/SMS</option>
                      <option value="ai_analyze">AI — analyze</option>
                      <option value="negotiation_advisor">AI — negotiation advisor</option>
                    </select>
                    {actions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeAction(index)}
                        className="px-2 text-red-400 hover:text-red-600 text-sm"
                        title="Remove step"
                        aria-label={`Remove step ${index + 1}`}
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {action.type === 'update_lead_stage' && (
                    <select
                      value={action.status || 'hot'}
                      onChange={(e) => updateAction(index, { status: e.target.value })}
                      className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    >
                      <option value="hot">Hot</option>
                      <option value="active">Active</option>
                      <option value="new">New</option>
                      <option value="cold">Cold</option>
                      <option value="closed_won">Closed Won</option>
                      <option value="closed_lost">Closed Lost</option>
                    </select>
                  )}

                  {action.type === 'create_task' && (
                    <input
                      type="text"
                      placeholder="Task title"
                      value={action.title || ''}
                      onChange={(e) => updateAction(index, { title: e.target.value })}
                      className="px-3 py-2 border border-gray-300 rounded-lg text-sm w-full"
                    />
                  )}

                  {action.type === 'add_activity' && (
                    <input
                      type="text"
                      placeholder="Activity note"
                      value={action.note || ''}
                      onChange={(e) => updateAction(index, { note: e.target.value })}
                      className="px-3 py-2 border border-gray-300 rounded-lg text-sm w-full"
                    />
                  )}

                  {(action.type === 'notify' || action.type === 'create_communication') && (
                    <div className="space-y-2">
                      {action.type === 'notify' && (
                        <input
                          type="email"
                          placeholder="Notify email"
                          value={action.email || ''}
                          onChange={(e) => updateAction(index, { email: e.target.value })}
                          className="px-3 py-2 border border-gray-300 rounded-lg text-sm w-full"
                        />
                      )}
                      <input
                        type="text"
                        placeholder="Message body"
                        value={action.body || ''}
                        onChange={(e) => updateAction(index, { body: e.target.value })}
                        className="px-3 py-2 border border-gray-300 rounded-lg text-sm w-full"
                      />
                    </div>
                  )}

                  {(action.type === 'ai_draft' ||
                    action.type === 'ai_analyze' ||
                    action.type === 'negotiation_advisor') && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        placeholder={
                          action.type === 'negotiation_advisor'
                            ? 'Advise on (e.g., counter at $450k or $460k?)'
                            : 'Purpose (e.g., follow up after showing)'
                        }
                        value={action.purpose || ''}
                        onChange={(e) => updateAction(index, { purpose: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Custom prompt (optional — overrides the default)"
                        value={action.prompt || ''}
                        onChange={(e) => updateAction(index, { prompt: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 disabled:opacity-50"
              >
                {submitting ? 'Creating...' : 'Create Workflow'}
              </button>
            </div>
          </form>
        </div>
      )}

      {isLoading ? (
        <div className="text-center text-gray-400 py-6">Loading workflows...</div>
      ) : error ? (
        <div role="alert" className="text-center py-6 space-y-2">
          <p className="text-red-600 text-sm">{(error as Error).message}</p>
          <button
            type="button"
            onClick={() => mutate()}
            className="px-3 py-1.5 text-xs font-medium border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Retry
          </button>
        </div>
      ) : workflows.length === 0 ? (
        <div className="bg-surface border border-gray-200 rounded-xl p-6 text-center text-gray-400 text-sm">
          No workflows yet. Create one to automate your CRM — e.g., &quot;when a lead
          replies &apos;yes&apos;, mark them Hot.&quot;
        </div>
      ) : (
        <div className="space-y-2">
          {workflows.map((workflow) => (
            <div key={workflow.id} className="bg-surface border border-gray-200 rounded-xl overflow-hidden">
              <div className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      workflow.status === 'active' ? 'bg-green-500' : 'bg-gray-300'
                    }`}
                  />
                  <div>
                    <p className="font-medium text-sm text-gray-900">{workflow.name}</p>
                    <p className="text-xs text-gray-500">
                      {workflow.triggerEvent || 'custom trigger'} · ran {workflow.runCount ?? 0}×
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setExpanded(expanded === workflow.id ? null : workflow.id)}
                    title={expanded === workflow.id ? 'Hide details' : 'Show details'}
                    aria-label={`${expanded === workflow.id ? 'Hide details for' : 'Show details for'} ${workflow.name}`}
                    aria-expanded={expanded === workflow.id}
                    className="p-1 text-gray-400 hover:text-gray-600"
                  >
                    {expanded === workflow.id ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                  {canUpdate && (
                    <button
                      type="button"
                      disabled={busyId === workflow.id}
                      onClick={() => handleToggle(workflow)}
                      className={`p-1 disabled:opacity-50 ${
                        workflow.status === 'active'
                          ? 'text-green-600'
                          : 'text-gray-400 hover:text-gray-600'
                      }`}
                      title={workflow.status === 'active' ? 'Pause' : 'Activate'}
                      aria-label={`${workflow.status === 'active' ? 'Pause' : 'Activate'} ${workflow.name}`}
                    >
                      {workflow.status === 'active' ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  {canDelete && (
                    confirmDeleteId === workflow.id ? (
                      <div className="inline-flex items-center gap-1 ml-1">
                        <button
                          type="button"
                          disabled={busyId === workflow.id}
                          onClick={() => handleDelete(workflow.id)}
                          className="px-2 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                        >
                          {busyId === workflow.id ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === workflow.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs border border-gray-300 rounded hover:bg-gray-50"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setActionError(null);
                          setConfirmDeleteId(workflow.id);
                        }}
                        title={`Delete ${workflow.name}`}
                        aria-label={`Delete ${workflow.name}`}
                        className="p-1 text-gray-400 hover:text-red-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )
                  )}
                </div>
              </div>

              {expanded === workflow.id && (
                <div className="px-4 pb-4 space-y-2 text-xs border-t border-gray-100 pt-3">
                  <div className="flex flex-wrap gap-2">
                    <div className="bg-gray-50 rounded p-2 flex-1 min-w-[12rem]">
                      <span className="text-gray-400">CONDITION: </span>
                      {workflow.triggerCondition
                        ? `${workflow.triggerCondition.field} ${workflow.triggerCondition.operator}${workflow.triggerCondition.value !== undefined ? ` "${workflow.triggerCondition.value}"` : ''}`
                        : 'always'}
                    </div>
                    <div className="bg-gray-50 rounded p-2">
                      <span className="text-gray-400">LAST RUN: </span>
                      <span className="text-gray-700">
                        {workflow.lastRunAt ? new Date(workflow.lastRunAt).toLocaleString() : 'Never'}
                      </span>
                    </div>
                  </div>
                  <div className="bg-purple-50 rounded p-2">
                    <span className="text-purple-500 font-medium">ACTIONS: </span>
                    {(workflow.actions ?? []).map((a, i) => (
                      <span key={i} className="block mt-1 text-gray-800">
                        {ACTION_TYPE_LABELS[a.type] || a.type}
                        {a.status && ` → ${a.status}`}
                        {a.title && ` → ${a.title}`}
                        {a.note && ` → ${a.note}`}
                      </span>
                    ))}
                  </div>
                  <BuilderRunHistory workflowId={workflow.id} workflowName={workflow.name} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface WorkflowExecPayload {
  executions: {
    id: string;
    actionType: string;
    status: string;
    error: string | null;
    detail: string | null;
    executedAt: string;
  }[];
  diagnosis: {
    reasons: string[];
    allClear: boolean;
  };
}

function BuilderRunHistory({
  workflowId,
  workflowName,
}: {
  workflowId: string;
  workflowName: string;
}) {
  const [showHistory, setShowHistory] = useState(false);

  return (
    <div className="pt-1">
      <button
        type="button"
        onClick={() => setShowHistory((prev) => !prev)}
        aria-expanded={showHistory}
        title={`Toggle run history for ${workflowName}`}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border border-gray-200 rounded-md hover:bg-gray-50 text-gray-700"
      >
        <Activity className="w-3.5 h-3.5 text-gray-500" aria-hidden="true" />
        {showHistory ? 'Hide Run History' : 'View Run History'}
      </button>
      {showHistory && <BuilderRunHistoryList workflowId={workflowId} workflowName={workflowName} />}
    </div>
  );
}

function BuilderRunHistoryList({
  workflowId,
  workflowName,
}: {
  workflowId: string;
  workflowName: string;
}) {
  const { data, error, isLoading, mutate } = useSWR<WorkflowExecPayload>(
    `/api/workflows/${encodeURIComponent(workflowId)}/executions`,
    fetcher
  );

  if (isLoading) {
    return <p className="mt-2 text-gray-500">Loading execution history…</p>;
  }

  if (error || !data) {
    return (
      <div role="alert" className="mt-2 flex items-center gap-2 text-red-600">
        <span>{error ? (error as Error).message : 'Could not load execution history.'}</span>
        <button
          type="button"
          onClick={() => mutate()}
          className="underline font-medium hover:no-underline"
        >
          Retry
        </button>
      </div>
    );
  }

  const executions = Array.isArray(data.executions) ? data.executions : [];
  const reasons = Array.isArray(data.diagnosis?.reasons) ? data.diagnosis.reasons : [];

  return (
    <div className="mt-2 space-y-2 bg-white border border-gray-200 rounded-lg p-3">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-gray-700">Recent Executions ({executions.length})</span>
        <button
          type="button"
          onClick={() => mutate()}
          title="Refresh execution history"
          aria-label={`Refresh execution history for ${workflowName}`}
          className="inline-flex items-center gap-1 px-2 py-0.5 border border-gray-200 rounded hover:bg-gray-50 text-gray-600"
        >
          <RefreshCw className="w-3 h-3" aria-hidden="true" /> Refresh
        </button>
      </div>

      {data.diagnosis?.allClear ? (
        <p className="text-green-700 bg-green-50 rounded px-2 py-1">
          {describeWorkflowDiagnosis('ALL_CLEAR').title} — {describeWorkflowDiagnosis('ALL_CLEAR').message}
        </p>
      ) : (
        reasons.map((code) => {
          const copy = describeWorkflowDiagnosis(code);
          return (
            <p key={code} className="text-amber-900 bg-amber-50 rounded px-2 py-1">
              <strong>{copy.title}:</strong> {copy.message}
            </p>
          );
        })
      )}

      {executions.length === 0 ? (
        <p className="text-gray-500 italic">No executions recorded yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {executions.slice(0, 10).map((ex) => (
            <li key={ex.id} className="py-1.5 flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="font-medium text-gray-800">{ex.actionType}</span>{' '}
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                    ex.status === 'completed'
                      ? 'bg-green-100 text-green-700'
                      : ex.status === 'failed'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {ex.status}
                </span>
                {ex.detail && <p className="text-gray-600 mt-0.5">{ex.detail}</p>}
                {ex.error && <p className="text-red-600 mt-0.5">Error: {ex.error}</p>}
              </div>
              <span className="text-[11px] text-gray-400 shrink-0">
                {ex.executedAt ? new Date(ex.executedAt).toLocaleString() : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
