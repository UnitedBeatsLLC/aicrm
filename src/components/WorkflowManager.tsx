"use client";

import { useCallback, useEffect, useState } from "react";
import useSWR from "swr";
import {
  Activity,
  ChevronDown,
  ChevronRight,
  Pause,
  Play,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { can } from "@/lib/auth/permissions";
import { describeWorkflowDiagnosis } from "@/lib/workflows/parse-prompt";

type Workflow = {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  triggers: { id: string; type: string; config: unknown }[];
  actions: { id: string; type: string; config: unknown }[];
};

type WorkflowExecution = {
  id: string;
  actionType: string;
  status: string;
  error: string | null;
  detail: string | null;
  executedAt: string;
};

type WorkflowExecutionsResponse = {
  workflow: {
    id: string;
    name: string;
    isActive: boolean;
    triggerTypes: string[];
    actionTypes: string[];
  };
  executions: WorkflowExecution[];
  diagnosis: {
    reasons: string[];
    allClear: boolean;
  };
};

type SessionUser = {
  role?: string;
};

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body?.error === "string" && body.error.trim()) return body.error;
  } catch {
    // Non-JSON error response
  }
  return fallback;
}

const sessionFetcher = async (url: string): Promise<SessionUser> => {
  const res = await fetch(url);
  if (!res.ok) return {};
  return (await res.json().catch(() => ({}))) as SessionUser;
};

export default function WorkflowManager({
  tenantId,
  onNavigate,
}: {
  tenantId: string;
  onNavigate?: (tabId: string) => void;
}) {
  const { data: user } = useSWR<SessionUser>("/api/auth/me", sessionFetcher, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  });
  const role = user?.role;
  const canCreate = !role || can(role, "workflows", "create");
  const canUpdate = !role || can(role, "workflows", "update");
  const canDelete = !role || can(role, "workflows", "delete");

  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [prompt, setPrompt] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [diagnosisRefreshTick, setDiagnosisRefreshTick] = useState(0);

  const loadWorkflows = useCallback(
    async (isMounted: () => boolean = () => true) => {
      try {
        setIsLoading(true);
        setLoadError(null);
        const res = await fetch(`/api/workflows?tenantId=${encodeURIComponent(tenantId)}`);
        if (!res.ok) {
          const msg = await readError(res, "Failed to load workflows.");
          if (isMounted()) setLoadError(msg);
          return;
        }
        const data = await res.json();
        if (isMounted()) {
          setWorkflows(Array.isArray(data.workflows) ? data.workflows : []);
        }
      } catch (error) {
        console.error(error);
        if (isMounted()) setLoadError("Network error while loading workflows.");
      } finally {
        if (isMounted()) setIsLoading(false);
      }
    },
    [tenantId]
  );

  useEffect(() => {
    let mounted = true;
    void loadWorkflows(() => mounted);
    return () => {
      mounted = false;
    };
  }, [loadWorkflows, reloadTick]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setIsLoading(true);
    setActionError(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId, prompt }),
      });

      if (!res.ok) {
        setActionError(await readError(res, "Failed to generate workflow. Please try again."));
        return;
      }

      const created = await res.json().catch(() => null);
      const createdName =
        typeof created?.workflow?.name === "string" ? created.workflow.name : "Workflow";
      setPrompt("");
      setStatusMessage(`Created "${createdName}".`);
      setReloadTick((t) => t + 1);
    } catch (error) {
      console.error(error);
      setActionError("Network error while generating workflow. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleActive = async (wf: Workflow) => {
    setActionError(null);
    setStatusMessage(null);
    setBusyId(wf.id);
    try {
      const nextActive = !wf.isActive;
      const res = await fetch(`/api/workflows/${encodeURIComponent(wf.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      if (!res.ok) {
        setActionError(await readError(res, "Failed to update workflow status."));
        return;
      }
      setWorkflows((prev) =>
        prev.map((item) => (item.id === wf.id ? { ...item, isActive: nextActive } : item))
      );
      setStatusMessage(
        nextActive ? `Activated "${wf.name}".` : `Paused "${wf.name}".`
      );
      setDiagnosisRefreshTick((t) => t + 1);
    } catch (error) {
      console.error(error);
      setActionError("Network error while updating workflow status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (wf: Workflow) => {
    setActionError(null);
    setStatusMessage(null);
    setBusyId(wf.id);
    try {
      const res = await fetch(`/api/workflows/${encodeURIComponent(wf.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setActionError(await readError(res, "Failed to delete workflow."));
        return;
      }
      // Compute removal synchronously before updating state (React 19 safe).
      setWorkflows((prev) => prev.filter((item) => item.id !== wf.id));
      if (expandedId === wf.id) setExpandedId(null);
      setConfirmDeleteId(null);
      setStatusMessage(`Deleted "${wf.name}".`);
    } catch (error) {
      console.error(error);
      setActionError("Network error while deleting workflow.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="p-6 bg-white rounded-xl border border-gray-200 shadow-sm">
      <h2 className="text-xl font-semibold mb-2">Agentic Automation Engine</h2>
      <p className="text-sm text-gray-600 mb-6">
        Describe the automation you want in plain English, and HyperNexus will build it.
      </p>

      {canCreate ? (
        <form onSubmit={handleGenerate} className="mb-6">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder='e.g., "If a lead replies yes, mark them hot and create a follow-up task"'
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-sm"
              disabled={isLoading}
              maxLength={2000}
              aria-label="Workflow description"
            />
            <button
              type="submit"
              disabled={isLoading || !prompt.trim()}
              title={!prompt.trim() ? "Describe the workflow you want first" : "Generate workflow"}
              className="px-6 py-2 bg-black text-white rounded-lg text-sm font-medium hover:bg-gray-800 disabled:opacity-50"
            >
              {isLoading ? "Generating..." : "Generate Workflow"}
            </button>
          </div>
        </form>
      ) : (
        <p className="mb-6 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-600">
          You have read-only access to workflows. Ask an admin or brokerage admin to create, pause, or delete automations.
        </p>
      )}

      {actionError && (
        <p role="alert" className="mb-4 text-sm text-red-600">
          {actionError}
        </p>
      )}
      {statusMessage && (
        <p role="status" className="mb-4 text-sm text-green-700">
          {statusMessage}
        </p>
      )}

      {loadError && (
        <div role="alert" className="mb-4 flex items-center gap-3">
          <p className="text-sm text-red-600">{loadError}</p>
          <button
            type="button"
            onClick={() => setReloadTick((t) => t + 1)}
            className="px-3 py-1 text-xs font-medium border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Retry
          </button>
        </div>
      )}

      <div className="space-y-4">
        <h3 className="font-medium text-gray-900">Saved Workflows</h3>
        {isLoading && workflows.length === 0 ? (
          <p className="text-sm text-gray-500" aria-live="polite">Loading workflows...</p>
        ) : loadError && workflows.length === 0 ? null : workflows.length === 0 ? (
          <p className="text-sm text-gray-500 italic">
            No workflows created yet. Describe an automation above to get started.
          </p>
        ) : (
          workflows.map((wf) => {
            const isExpanded = expandedId === wf.id;
            const isBusy = busyId === wf.id;
            return (
              <div key={wf.id} className="p-4 border border-gray-200 rounded-lg bg-gray-50">
                <div className="flex flex-wrap justify-between items-start gap-2 mb-2">
                  <div>
                    <h4 className="font-medium text-gray-900">{wf.name}</h4>
                    {wf.description && (
                      <p className="text-xs text-gray-500 mt-1">{wf.description}</p>
                    )}
                  </div>
                  <span
                    className={`text-xs px-2 py-1 rounded-full ${
                      wf.isActive ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-600"
                    }`}
                  >
                    {wf.isActive ? "Active" : "Paused"}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <h5 className="text-xs font-semibold text-gray-500 uppercase mb-1">Triggers</h5>
                    {(wf.triggers ?? []).length === 0 ? (
                      <p className="text-xs text-amber-700">No triggers configured.</p>
                    ) : (
                      <ul className="text-sm space-y-1">
                        {wf.triggers.map((t) => (
                          <li
                            key={t.id}
                            className="bg-white px-2 py-1 rounded border border-gray-200 shadow-sm text-xs"
                          >
                            <span className="font-medium text-gray-800">{t.type}</span>{" "}
                            {t.config ? (
                              <span className="text-gray-500">({JSON.stringify(t.config)})</span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div>
                    <h5 className="text-xs font-semibold text-gray-500 uppercase mb-1">Actions</h5>
                    {(wf.actions ?? []).length === 0 ? (
                      <p className="text-xs text-amber-700">No actions configured.</p>
                    ) : (
                      <ul className="text-sm space-y-1">
                        {wf.actions.map((a) => (
                          <li
                            key={a.id}
                            className="bg-white px-2 py-1 rounded border border-gray-200 shadow-sm text-xs"
                          >
                            <span className="font-medium text-gray-800">{a.type}</span>{" "}
                            {a.config ? (
                              <span className="text-gray-500">({JSON.stringify(a.config)})</span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : wf.id)}
                    aria-expanded={isExpanded}
                    aria-controls={`workflow-history-${wf.id}`}
                    title="View execution history and diagnosis"
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border border-gray-300 rounded-lg bg-white hover:bg-gray-50"
                  >
                    <Activity className="w-3.5 h-3.5 text-gray-600" aria-hidden="true" />
                    {isExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    Run History
                  </button>

                  {canUpdate && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleActive(wf)}
                      title={wf.isActive ? "Pause this workflow" : "Activate this workflow"}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border border-gray-300 rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50"
                    >
                      {wf.isActive ? (
                        <>
                          <Pause className="w-3.5 h-3.5" aria-hidden="true" /> Pause
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" aria-hidden="true" /> Activate
                        </>
                      )}
                    </button>
                  )}

                  {canDelete &&
                    (confirmDeleteId === wf.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(wf)}
                          className="px-2.5 py-1.5 text-xs font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
                        >
                          {isBusy ? "Deleting..." : "Confirm delete"}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg bg-white hover:bg-gray-50"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setActionError(null);
                          setStatusMessage(null);
                          setConfirmDeleteId(wf.id);
                        }}
                        title={`Delete ${wf.name}`}
                        aria-label={`Delete ${wf.name}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-red-600 border border-red-200 rounded-lg bg-white hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Delete
                      </button>
                    ))}
                </div>

                {isExpanded && (
                  <WorkflowExecutionsPanel
                    workflowId={wf.id}
                    workflowName={wf.name}
                    refreshSignal={diagnosisRefreshTick}
                    onNavigate={onNavigate}
                  />
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

function WorkflowExecutionsPanel({
  workflowId,
  workflowName,
  refreshSignal,
  onNavigate,
}: {
  workflowId: string;
  workflowName: string;
  refreshSignal: number;
  onNavigate?: (tabId: string) => void;
}) {
  const [data, setData] = useState<WorkflowExecutionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/workflows/${encodeURIComponent(workflowId)}/executions`, {
          cache: "no-store",
        });
        if (!res.ok) {
          const msg = await readError(res, "Failed to load workflow execution history.");
          if (mounted) setError(msg);
          return;
        }
        const payload = (await res.json()) as WorkflowExecutionsResponse;
        if (mounted) setData(payload);
      } catch (err) {
        console.error(err);
        if (mounted) setError("Network error while loading execution history.");
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, [workflowId, refreshSignal, tick]);

  const executions = Array.isArray(data?.executions) ? data.executions : [];
  const reasons = Array.isArray(data?.diagnosis?.reasons) ? data.diagnosis.reasons : [];
  const allClear = Boolean(data?.diagnosis?.allClear);

  const severityClasses = {
    blocker: "border-red-200 bg-red-50 text-red-800",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    info: "border-blue-200 bg-blue-50 text-blue-900",
    ok: "border-green-200 bg-green-50 text-green-800",
  } as const;

  return (
    <div
      id={`workflow-history-${workflowId}`}
      className="mt-4 border-t border-gray-200 pt-4 space-y-3"
      aria-label={`Execution history for ${workflowName}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h5 className="text-xs font-semibold uppercase tracking-wide text-gray-600">
          Execution History &amp; Diagnosis
        </h5>
        <button
          type="button"
          onClick={() => setTick((t) => t + 1)}
          disabled={loading}
          title="Refresh execution history"
          aria-label={`Refresh execution history for ${workflowName}`}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-gray-300 rounded-md bg-white hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          Refresh
        </button>
      </div>

      {loading && !data ? (
        <p className="text-xs text-gray-500" aria-live="polite">Loading execution history…</p>
      ) : error ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-xs text-red-600">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setTick((t) => t + 1)}
            className="px-2 py-0.5 border border-red-300 rounded bg-white font-medium hover:bg-red-50"
          >
            Retry
          </button>
        </div>
      ) : data ? (
        <>
          <div className="space-y-2">
            {allClear ? (
              <div
                role="status"
                className={`rounded-lg border px-3 py-2 text-xs ${severityClasses.ok}`}
              >
                <p className="font-medium">{describeWorkflowDiagnosis("ALL_CLEAR").title}</p>
                <p className="mt-0.5">{describeWorkflowDiagnosis("ALL_CLEAR").message}</p>
              </div>
            ) : (
              reasons.map((code) => {
                const copy = describeWorkflowDiagnosis(code);
                return (
                  <div
                    key={code}
                    className={`rounded-lg border px-3 py-2 text-xs ${severityClasses[copy.severity]}`}
                  >
                    <p className="font-medium">{copy.title}</p>
                    <p className="mt-0.5">{copy.message}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span>{copy.remedy}</span>
                      {onNavigate && (code === "NO_ACTIONS" || code === "NO_TRIGGERS") && (
                        <button
                          type="button"
                          onClick={() => onNavigate("workflow-builder")}
                          className="underline font-medium hover:no-underline"
                        >
                          Open Workflow Builder
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {executions.length === 0 ? (
            <p className="text-xs text-gray-500 italic">
              No executions recorded yet. Matching CRM events will appear here once triggered.
            </p>
          ) : (
            <ul className="divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white">
              {executions.map((ex) => (
                <li key={ex.id} className="px-3 py-2 text-xs flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-900">{ex.actionType}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[11px] font-medium ${
                          ex.status === "completed"
                            ? "bg-green-100 text-green-700"
                            : ex.status === "failed"
                              ? "bg-red-100 text-red-700"
                              : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {ex.status}
                      </span>
                    </div>
                    {ex.detail && <p className="text-gray-600 break-words">{ex.detail}</p>}
                    {ex.error && (
                      <p role="alert" className="text-red-600 break-words">
                        Error: {ex.error}
                      </p>
                    )}
                  </div>
                  <time className="text-[11px] text-gray-400 shrink-0">
                    {ex.executedAt ? new Date(ex.executedAt).toLocaleString() : ""}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </div>
  );
}
