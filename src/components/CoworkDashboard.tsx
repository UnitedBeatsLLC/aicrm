'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Send,
  RefreshCw,
  X,
  AlertCircle,
  CheckCircle2,
  Clock,
  ArrowRight,
} from 'lucide-react';
import ApprovalQueue from './ApprovalQueue';

interface CoworkDashboardProps {
  tenantId?: string;
  onNavigate?: (tabId: string) => void;
}

interface AuthMe {
  id: string;
  name: string | null;
  email: string;
  role: string;
  agentProfile?: {
    id: string;
    brokerage?: { id: string; name: string } | null;
  } | null;
}

interface ApprovalRecord {
  id: string;
  actionType: string;
  payload: string;
  status: string;
  createdAt: string;
}

interface NudgeItem {
  message: string;
  urgency: string;
}

interface AtRiskItem {
  name: string;
  reason: string;
}

interface DigestPayload {
  date: string;
  stats: {
    contactCount: number;
    leadCount: number;
    hotLeads: number;
    pendingTasks: number;
  };
  headline: string;
}

interface TaskRecord {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate: string | null;
  contact?: { id: string; firstName: string; lastName: string | null } | null;
}

interface PipelineStage {
  id: string;
  name: string;
  color: string | null;
  order: number;
  leads: {
    id: string;
    status: string;
    score: number;
    budgetMin: number | null;
    budgetMax: number | null;
  }[];
}

interface TransactionRecord {
  id: string;
  status: string;
  salePrice: number | null;
  commissionAmount: number | null;
  closeDate: string | null;
  property?: { id: string; address: string; city: string; state: string } | null;
  contact?: { id: string; firstName: string; lastName: string | null } | null;
}

interface AgentAccountabilityRow {
  agentId: string;
  name: string | null;
  email: string | null;
  pending: number;
  inProgress: number;
  open: number;
  completed: number;
  overdue: number;
  dueToday: number;
  completionRate: number | null;
}

interface AccountabilityPayload {
  agents: AgentAccountabilityRow[];
  totals: {
    open: number;
    completed: number;
    overdue: number;
    dueToday: number;
    completionRate: number | null;
  };
  followUp: {
    onTime: number;
    late: number;
    completedWithDue: number;
    onTimeRate: number | null;
  };
}

interface CommandReply {
  id: string;
  prompt: string;
  message: string;
  success: boolean;
  intent?: string;
}

type ActionFilter = 'all' | 'approvals' | 'followups' | 'leads';
type MetricsTab = 'overview' | 'business' | 'production';

type SafeFetchResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string };

async function fetchSafe<T>(url: string): Promise<SafeFetchResult<T>> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      return {
        ok: false,
        status: res.status,
        error: body?.error || `Request failed (${res.status})`,
      };
    }
    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch (e) {
    return {
      ok: false,
      status: 0,
      error: e instanceof Error ? e.message : 'Network error',
    };
  }
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPercent(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || !Number.isFinite(rate)) return '—';
  return `${Math.round(rate * 100)}%`;
}

export default function CoworkDashboard({ onNavigate }: CoworkDashboardProps) {
  const [brandName, setBrandName] = useState('AiCRM');
  const [me, setMe] = useState<AuthMe | null>(null);
  const [greetingText, setGreetingText] = useState('Welcome');
  const [todayLabel, setTodayLabel] = useState('');

  // Core live data
  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);
  const [approvalsForbidden, setApprovalsForbidden] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [decidingIds, setDecidingIds] = useState<Set<string>>(new Set());

  const [nudges, setNudges] = useState<NudgeItem[]>([]);
  const [atRisk, setAtRisk] = useState<AtRiskItem[]>([]);
  const [digest, setDigest] = useState<DigestPayload | null>(null);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [pipelineStages, setPipelineStages] = useState<PipelineStage[]>([]);
  const [pipelineName, setPipelineName] = useState<string | null>(null);
  const [pipelineForbidden, setPipelineForbidden] = useState(false);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [transactionsForbidden, setTransactionsForbidden] = useState(false);
  const [accountability, setAccountability] = useState<AccountabilityPayload | null>(null);
  const [accountabilityForbidden, setAccountabilityForbidden] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Interactive controls
  const [commandInput, setCommandInput] = useState('');
  const [commandLoading, setCommandLoading] = useState(false);
  const [commandForbidden, setCommandForbidden] = useState(false);
  const [commandReply, setCommandReply] = useState<CommandReply | null>(null);

  const [actionFilter, setActionFilter] = useState<ActionFilter>('all');
  const [metricsTab, setMetricsTab] = useState<MetricsTab>('overview');

  useEffect(() => {
    const now = new Date();
    const hour = now.getHours();
    if (hour < 12) setGreetingText('Good morning');
    else if (hour < 17) setGreetingText('Good afternoon');
    else setGreetingText('Good evening');

    setTodayLabel(
      new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      }).format(now)
    );
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setApprovalError(null);

    const [
      brandRes,
      meRes,
      approvalsRes,
      nudgesRes,
      healthRes,
      digestRes,
      tasksRes,
      pipelineRes,
      txRes,
      acctRes,
    ] = await Promise.all([
      fetchSafe<{ appName?: string | null; defaultAppName?: string }>('/api/settings/branding'),
      fetchSafe<AuthMe>('/api/auth/me'),
      fetchSafe<{ items?: ApprovalRecord[] }>('/api/approvals'),
      fetchSafe<{ nudges?: NudgeItem[] }>('/api/assistant?action=nudges'),
      fetchSafe<{ atRisk?: AtRiskItem[] }>('/api/assistant?action=health'),
      fetchSafe<{ digest?: DigestPayload }>('/api/assistant?action=digest'),
      fetchSafe<{ tasks?: TaskRecord[] }>('/api/tasks'),
      fetchSafe<{ pipeline?: { name: string } | null; stages?: PipelineStage[] }>('/api/pipelines/board'),
      fetchSafe<{ transactions?: TransactionRecord[] }>('/api/transactions?limit=100'),
      fetchSafe<AccountabilityPayload>('/api/insights/accountability?days=30'),
    ]);

    // Branding & HyperNexus commands both require settings.read (403 for agent role).
    if (brandRes.ok) {
      setBrandName(brandRes.data.appName?.trim() || brandRes.data.defaultAppName || 'AiCRM');
      setCommandForbidden(false);
    } else if (brandRes.status === 403) {
      setBrandName('AiCRM');
      setCommandForbidden(true);
    }

    if (meRes.ok) {
      setMe(meRes.data);
    } else {
      setLoadError(meRes.error);
    }

    if (approvalsRes.ok) {
      setApprovals((approvalsRes.data.items ?? []).filter((i) => i.status === 'pending'));
      setApprovalsForbidden(false);
    } else if (approvalsRes.status === 403) {
      setApprovals([]);
      setApprovalsForbidden(true);
    } else {
      setApprovalError(approvalsRes.error);
    }

    if (nudgesRes.ok) setNudges(nudgesRes.data.nudges ?? []);
    if (healthRes.ok) setAtRisk(healthRes.data.atRisk ?? []);
    if (digestRes.ok) setDigest(digestRes.data.digest ?? null);
    if (tasksRes.ok) {
      setTasks((tasksRes.data.tasks ?? []).filter((t) => t.status !== 'completed' && t.status !== 'cancelled'));
    }
    if (pipelineRes.ok) {
      setPipelineStages(pipelineRes.data.stages ?? []);
      setPipelineName(pipelineRes.data.pipeline?.name ?? null);
      setPipelineForbidden(false);
    } else if (pipelineRes.status === 403) {
      setPipelineStages([]);
      setPipelineName(null);
      setPipelineForbidden(true);
    }

    if (txRes.ok) {
      setTransactions(txRes.data.transactions ?? []);
      setTransactionsForbidden(false);
    } else if (txRes.status === 403) {
      setTransactions([]);
      setTransactionsForbidden(true);
    }

    if (acctRes.ok) {
      setAccountability(acctRes.data);
      setAccountabilityForbidden(false);
    } else if (acctRes.status === 403) {
      setAccountability(null);
      setAccountabilityForbidden(true);
    }

    if (!meRes.ok && !digestRes.ok && !pipelineRes.ok) {
      setLoadError(meRes.ok ? null : meRes.error || 'Failed to load cowork dashboard');
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (active) await loadAll();
    })();
    return () => {
      active = false;
    };
  }, [loadAll]);

  const decideApproval = useCallback(
    async (id: string, status: 'approved' | 'rejected') => {
      if (decidingIds.has(id)) return;
      setApprovalError(null);
      setDecidingIds((prev) => new Set(prev).add(id));

      let removed: ApprovalRecord | undefined;
      setApprovals((prev) => {
        removed = prev.find((a) => a.id === id);
        return prev.filter((a) => a.id !== id);
      });

      try {
        const res = await fetch('/api/approvals', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, status }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(body?.error || `Failed to ${status} action (${res.status})`);
        }
      } catch (e) {
        if (removed) {
          const restore = removed;
          setApprovals((prev) => [restore, ...prev]);
        }
        setApprovalError(e instanceof Error ? e.message : 'Could not save decision');
      } finally {
        setDecidingIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }
    },
    [decidingIds]
  );

  const runCommand = async (rawCommand: string) => {
    const cmd = rawCommand.trim();
    if (!cmd || commandLoading) return;
    setCommandInput('');
    setCommandLoading(true);

    try {
      const res = await fetch('/api/hypernexus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: cmd }),
      });
      const body = (await res.json().catch(() => null)) as
        | { success?: boolean; intent?: string; message?: string; error?: string }
        | null;

      if (res.status === 403) {
        setCommandForbidden(true);
        setCommandReply({
          id: `cmd-${Date.now()}`,
          prompt: cmd,
          success: false,
          message:
            body?.error ||
            'Role does not have permission to run HyperNexus commands. Ask in Help Chat or switch to an admin role.',
        });
        return;
      }

      if (!res.ok) {
        setCommandReply({
          id: `cmd-${Date.now()}`,
          prompt: cmd,
          success: false,
          message: body?.error || `Command failed (${res.status})`,
        });
        return;
      }

      setCommandReply({
        id: `cmd-${Date.now()}`,
        prompt: cmd,
        success: body?.success !== false,
        intent: body?.intent,
        message: body?.message || 'Command processed.',
      });
    } catch (e) {
      setCommandReply({
        id: `cmd-${Date.now()}`,
        prompt: cmd,
        success: false,
        message: e instanceof Error ? e.message : 'Failed to reach HyperNexus command engine.',
      });
    } finally {
      setCommandLoading(false);
    }
  };

  // Derived real metrics (never hardcoded placeholders)
  const metrics = useMemo(() => {
    const activeLeads = pipelineStages
      .filter((s) => s.name.trim().toLowerCase() !== 'closed')
      .flatMap((s) => s.leads)
      .filter((l) => !l.status.startsWith('closed'));
    const pipelineValue = activeLeads.reduce(
      (sum, l) => sum + (l.budgetMax ?? l.budgetMin ?? 0),
      0
    );
    const closedDeals = transactions.filter((t) => t.status === 'closed');
    const underContractDeals = transactions.filter((t) => t.status === 'under_contract');
    const closedVolume = closedDeals.reduce((sum, t) => sum + (t.salePrice ?? 0), 0);
    const closedGci = closedDeals.reduce((sum, t) => sum + (t.commissionAmount ?? 0), 0);
    const overdueTasks = tasks.filter((t) => t.dueDate && new Date(t.dueDate).getTime() < Date.now());

    return {
      activeLeadCount: activeLeads.length,
      pipelineValue,
      closedDeals,
      underContractDeals,
      closedVolume,
      closedGci,
      openTaskCount: tasks.length,
      overdueTaskCount: overdueTasks.length,
    };
  }, [pipelineStages, transactions, tasks]);

  const myAccountability = useMemo(() => {
    const myAgentId = me?.agentProfile?.id;
    if (!myAgentId || !accountability) return null;
    return accountability.agents.find((a) => a.agentId === myAgentId) ?? null;
  }, [accountability, me]);

  const totalAttentionCount = approvals.length + tasks.length + nudges.length + atRisk.length;
  const displayName = me?.name?.trim() || '';
  const brokerageName = me?.agentProfile?.brokerage?.name || 'My workspace';

  const quickCommands = [
    'Summarize my brokerage',
    'List my tasks',
    'List contacts',
  ];

  return (
    <div className="space-y-8 text-gray-800">
      {/* Top Section: Greeting & Live Command Bar */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              {greetingText}
              {displayName ? `, ${displayName}` : ''} <Sparkles className="w-5 h-5 text-blue-500" />
            </h3>
            <p className="text-gray-500 text-sm mt-1">
              {todayLabel ? `${todayLabel} · ` : ''}
              {brandName} · {brokerageName}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            title="Refresh cowork workspace"
            aria-label="Refresh cowork workspace"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runCommand(commandInput);
          }}
          className="space-y-2"
        >
          <div className="relative">
            <input
              type="text"
              aria-label="Ask assistant or enter a CRM command"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder={
                commandForbidden
                  ? `Ask ${brandName} in Help Chat or enter a command…`
                  : `Ask ${brandName} anything (e.g. "summarize my brokerage", "list tasks")`
              }
              className="w-full pl-4 pr-12 py-3.5 rounded-xl border border-gray-200 bg-white shadow-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-base"
            />
            <div className="absolute inset-y-0 right-0 pr-2 flex items-center">
              <button
                type="submit"
                disabled={commandLoading || !commandInput.trim()}
                title={commandLoading ? 'Running command…' : 'Send command'}
                aria-label={commandLoading ? 'Running command' : 'Send command'}
                className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
            <span>Quick commands:</span>
            {quickCommands.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void runCommand(q)}
                disabled={commandLoading}
                className="px-2.5 py-1 rounded-full border border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </form>

        {commandReply && (
          <div
            className={`rounded-xl border p-4 text-sm ${
              commandReply.success
                ? 'border-blue-200 bg-blue-50/70 text-gray-800'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                    <span className="font-medium text-gray-700">You:</span>
                    <span>{commandReply.prompt}</span>
                    {commandReply.intent && (
                      <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-gray-600 border border-gray-200">
                        {commandReply.intent}
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap mt-1">{commandReply.message}</p>
                </div>
                {!commandReply.success && commandForbidden && onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('help-center')}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                  >
                    Open Help Center <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setCommandReply(null)}
                title="Dismiss command response"
                aria-label="Dismiss command response"
                className="p-1 text-gray-400 hover:text-gray-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {loadError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p className="font-medium">Could not load workspace data: {loadError}</p>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="mt-2 rounded-md bg-red-600 px-3 py-1.5 text-white hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        )}
      </section>

      {/* Middle Section: Proactive Agent Actions & What Needs You Now */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-lg font-bold text-gray-900">What Needs You Now</h4>
          {digest?.headline && (
            <span className="text-xs text-gray-500">{digest.headline}</span>
          )}
        </div>

        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-3 border-b border-gray-200 bg-gray-50 flex flex-wrap gap-2 text-sm">
            {(
              [
                { id: 'all', label: `All (${totalAttentionCount})` },
                { id: 'approvals', label: `Approvals (${approvals.length})` },
                { id: 'followups', label: `Follow-ups (${tasks.length + nudges.length})` },
                { id: 'leads', label: `At-Risk Leads (${atRisk.length})` },
              ] as const
            ).map((pill) => {
              const active = actionFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setActionFilter(pill.id)}
                  aria-pressed={active}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    active
                      ? 'bg-gray-900 text-white'
                      : 'text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          <div className="p-4 space-y-4">
            {approvalError && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                {approvalError}
              </div>
            )}

            {loading ? (
              <p className="text-sm text-gray-500 py-2">Loading actions and reminders…</p>
            ) : (
              <>
                {/* Pending Approvals */}
                {(actionFilter === 'all' || actionFilter === 'approvals') && (
                  <div className="space-y-2">
                    {approvalsForbidden ? (
                      <p className="text-xs text-gray-500">
                        Approval queue requires admin or brokerage admin access.
                      </p>
                    ) : approvals.length > 0 ? (
                      <ApprovalQueue
                        items={approvals}
                        onApprove={(id) => void decideApproval(id, 'approved')}
                        onReject={(id) => void decideApproval(id, 'rejected')}
                      />
                    ) : actionFilter === 'approvals' ? (
                      <p className="text-sm text-gray-500">
                        No pending approvals right now. Agent proposals appear here before they execute.
                      </p>
                    ) : null}
                  </div>
                )}

                {/* Follow-ups: Open Tasks + Assistant Nudges */}
                {(actionFilter === 'all' || actionFilter === 'followups') && (
                  <div className="space-y-3">
                    {tasks.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Open Follow-up Tasks ({tasks.length})
                          </span>
                          {onNavigate && (
                            <button
                              type="button"
                              onClick={() => onNavigate('tasks')}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                            >
                              Manage Tasks <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg">
                          {tasks.slice(0, 6).map((t) => {
                            const overdue = t.dueDate && new Date(t.dueDate).getTime() < Date.now();
                            return (
                              <li key={t.id} className="px-3 py-2 flex items-center justify-between gap-2 text-sm">
                                <div className="flex items-center gap-2 min-w-0">
                                  <Clock className={`w-4 h-4 shrink-0 ${overdue ? 'text-red-500' : 'text-gray-400'}`} />
                                  <span className="font-medium text-gray-900 truncate">{t.title}</span>
                                  {t.contact && (
                                    <span className="text-xs text-gray-500 truncate">
                                      — {t.contact.firstName} {t.contact.lastName ?? ''}
                                    </span>
                                  )}
                                </div>
                                <span className={`text-xs shrink-0 ${overdue ? 'text-red-600 font-medium' : 'text-gray-500'}`}>
                                  {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : t.priority}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}

                    {nudges.length > 0 && (
                      <div className="space-y-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                          Proactive Nudges ({nudges.length})
                        </span>
                        <ul className="space-y-1.5">
                          {nudges.slice(0, 6).map((n, i) => (
                            <li
                              key={i}
                              className={`text-sm px-3 py-2 rounded-md ${
                                n.urgency === 'high'
                                  ? 'bg-red-50 text-red-700 border border-red-100'
                                  : 'bg-amber-50 text-amber-800 border border-amber-100'
                              }`}
                            >
                              {n.message}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {tasks.length === 0 && nudges.length === 0 && actionFilter === 'followups' && (
                      <p className="text-sm text-gray-500">
                        No open follow-ups or nudges right now. Tasks and lead reminders will appear here.
                      </p>
                    )}
                  </div>
                )}

                {/* At-Risk Leads */}
                {(actionFilter === 'all' || actionFilter === 'leads') && (
                  <div className="space-y-2">
                    {atRisk.length > 0 ? (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Cooling / At-Risk Leads ({atRisk.length})
                          </span>
                          {onNavigate && (
                            <button
                              type="button"
                              onClick={() => onNavigate('contacts')}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                            >
                              Review Contacts <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <ul className="space-y-1.5">
                          {atRisk.map((item, i) => (
                            <li
                              key={i}
                              className="flex items-start gap-2 text-sm px-3 py-2 rounded-md bg-amber-50/70 border border-amber-100"
                            >
                              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                              <span>
                                <strong className="text-gray-900">{item.name}</strong>
                                <span className="text-gray-600"> — {item.reason}</span>
                              </span>
                            </li>
                          ))}
                        </ul>
                      </>
                    ) : actionFilter === 'leads' ? (
                      <p className="text-sm text-gray-500">
                        No at-risk leads detected. Active leads that go quiet will surface here.
                      </p>
                    ) : null}
                  </div>
                )}

                {actionFilter === 'all' && totalAttentionCount === 0 && (
                  <div className="py-4 flex items-center gap-2 text-sm text-gray-600">
                    <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                    <span>
                      Nothing needs immediate attention right now. Approvals, overdue tasks, and cooling leads will appear here automatically.
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Section: Real Business Metrics */}
      <section className="space-y-4">
        <div role="tablist" aria-label="Business metrics views" className="flex flex-wrap gap-4 border-b border-gray-200">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'business', label: 'My Business' },
              { id: 'production', label: 'My Production' },
            ] as const
          ).map((tab) => {
            const active = metricsTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMetricsTab(tab.id)}
                className={`pb-2 text-sm font-medium transition-colors ${
                  active
                    ? 'border-b-2 border-gray-900 font-semibold text-gray-900'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {metricsTab === 'overview' && (
          <div className="space-y-4">
            <h4 className="text-lg font-bold text-gray-900">Workspace Overview</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Pipeline Value */}
              <div className="p-5 bg-white border border-gray-200 rounded-xl shadow-sm flex flex-col justify-between">
                <div>
                  <p className="text-gray-500 text-xs font-medium uppercase tracking-wide">Pipeline Value</p>
                  {pipelineForbidden ? (
                    <p className="text-sm text-gray-500 mt-2">
                      Pipeline access requires pipeline read permission.
                    </p>
                  ) : metrics.activeLeadCount > 0 && metrics.pipelineValue > 0 ? (
                    <>
                      <p className="text-2xl font-bold mt-2 text-gray-900">
                        {formatCurrency(metrics.pipelineValue)}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {metrics.activeLeadCount} active {metrics.activeLeadCount === 1 ? 'lead' : 'leads'}
                        {pipelineName ? ` · ${pipelineName}` : ''}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-gray-500 mt-2">
                      No active lead budgets in pipeline yet. Add leads in the Pipeline tab.
                    </p>
                  )}
                </div>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('pipeline')}
                    className="mt-4 inline-flex items-center justify-center gap-1 px-3 py-1.5 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Open Pipeline <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Closings & Closed Volume */}
              <div className="p-5 bg-white border border-gray-200 rounded-xl shadow-sm flex flex-col justify-between">
                <div>
                  <p className="text-gray-500 text-xs font-medium uppercase tracking-wide">Closings</p>
                  {transactionsForbidden ? (
                    <p className="text-sm text-gray-500 mt-2">
                      Transactions access requires leads read permission.
                    </p>
                  ) : metrics.closedDeals.length > 0 ? (
                    <>
                      <p className="text-2xl font-bold mt-2 text-gray-900">
                        {formatCurrency(metrics.closedVolume)}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {metrics.closedDeals.length} closed · {metrics.underContractDeals.length} under contract
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-gray-500 mt-2">
                      No closings yet. {metrics.underContractDeals.length > 0
                        ? `${metrics.underContractDeals.length} under contract.`
                        : 'Track deals from contract to close in Transactions.'}
                    </p>
                  )}
                </div>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('transactions')}
                    className="mt-4 inline-flex items-center justify-center gap-1 px-3 py-1.5 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Open Transactions <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Closed GCI */}
              <div className="p-5 bg-white border border-gray-200 rounded-xl shadow-sm flex flex-col justify-between">
                <div>
                  <p className="text-gray-500 text-xs font-medium uppercase tracking-wide">Closed GCI</p>
                  {transactionsForbidden ? (
                    <p className="text-sm text-gray-500 mt-2">
                      Transactions access requires leads read permission.
                    </p>
                  ) : metrics.closedGci > 0 ? (
                    <>
                      <p className="text-2xl font-bold mt-2 text-gray-900">
                        {formatCurrency(metrics.closedGci)}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        Recorded commission on closed deals
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-gray-500 mt-2">
                      No closed commission recorded yet. Add commission amounts in Transactions to track GCI.
                    </p>
                  )}
                </div>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('transactions')}
                    className="mt-4 inline-flex items-center justify-center gap-1 px-3 py-1.5 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    View Deals <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Follow-up Compliance & Tasks (real DB metrics) */}
              <div className="p-5 bg-white border border-gray-200 rounded-xl shadow-sm flex flex-col justify-between">
                <div>
                  <p className="text-gray-500 text-xs font-medium uppercase tracking-wide">Follow-up Compliance</p>
                  {accountability ? (
                    <>
                      <p className="text-2xl font-bold mt-2 text-gray-900">
                        {formatPercent(accountability.followUp.onTimeRate)}
                      </p>
                      <p className={`text-xs mt-1 ${accountability.totals.overdue > 0 ? 'text-red-600 font-medium' : 'text-gray-500'}`}>
                        {accountability.totals.open} open · {accountability.totals.overdue} overdue · {accountability.totals.dueToday} due today
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-gray-500 mt-2">
                      {metrics.openTaskCount} open {metrics.openTaskCount === 1 ? 'task' : 'tasks'}
                      {metrics.overdueTaskCount > 0 ? ` · ${metrics.overdueTaskCount} overdue` : ''}.
                    </p>
                  )}
                </div>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('accountability')}
                    className="mt-4 inline-flex items-center justify-center gap-1 px-3 py-1.5 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Open Accountability <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {metricsTab === 'business' && (
          <div className="space-y-6">
            <h4 className="text-lg font-bold text-gray-900">Brokerage Operations</h4>

            {/* Stage Breakdown */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h5 className="font-semibold text-gray-900">
                  Pipeline by Stage{pipelineName ? ` — ${pipelineName}` : ''}
                </h5>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('pipeline')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                  >
                    Open Pipeline <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
              {pipelineStages.length === 0 ? (
                <p className="text-sm text-gray-500">
                  No default pipeline configured yet. Create pipeline stages in the Pipeline tab.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {pipelineStages.map((st) => (
                    <div key={st.id} className="rounded-lg border border-gray-200 p-3">
                      <p className="text-xs text-gray-500 truncate">{st.name}</p>
                      <p className="text-xl font-bold text-gray-900 mt-1">{st.leads.length}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Agent Accountability Table */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h5 className="font-semibold text-gray-900">Team Task Accountability (30d window)</h5>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('accountability')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                  >
                    Full Report <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
              {accountabilityForbidden ? (
                <p className="text-sm text-gray-500">
                  Team accountability report requires report read permission.
                </p>
              ) : !accountability || accountability.agents.length === 0 ? (
                <p className="text-sm text-gray-500">
                  No agent task activity recorded yet. Assign tasks in the Tasks tab to populate accountability metrics.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-gray-200 text-xs text-gray-500">
                      <tr>
                        <th className="py-2 pr-4 font-medium">Agent</th>
                        <th className="py-2 px-3 font-medium">Open</th>
                        <th className="py-2 px-3 font-medium">Overdue</th>
                        <th className="py-2 px-3 font-medium">Due Today</th>
                        <th className="py-2 px-3 font-medium">Completed</th>
                        <th className="py-2 pl-3 font-medium">Completion</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {accountability.agents.map((a) => (
                        <tr key={a.agentId}>
                          <td className="py-2 pr-4 font-medium text-gray-900">
                            {a.name || a.email || 'Unnamed agent'}
                          </td>
                          <td className="py-2 px-3">{a.open}</td>
                          <td className={`py-2 px-3 ${a.overdue > 0 ? 'text-red-600 font-medium' : ''}`}>
                            {a.overdue}
                          </td>
                          <td className="py-2 px-3">{a.dueToday}</td>
                          <td className="py-2 px-3">{a.completed}</td>
                          <td className="py-2 pl-3">{formatPercent(a.completionRate)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {metricsTab === 'production' && (
          <div className="space-y-6">
            <h4 className="text-lg font-bold text-gray-900">My Production</h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-5 bg-white border border-gray-200 rounded-xl">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Closed Deals</p>
                <p className="text-2xl font-bold mt-2 text-gray-900">{metrics.closedDeals.length}</p>
                <p className="text-xs text-gray-500 mt-1">{formatCurrency(metrics.closedVolume)} volume</p>
              </div>
              <div className="p-5 bg-white border border-gray-200 rounded-xl">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Closed GCI</p>
                <p className="text-2xl font-bold mt-2 text-gray-900">{formatCurrency(metrics.closedGci)}</p>
                <p className="text-xs text-gray-500 mt-1">Total recorded commission</p>
              </div>
              <div className="p-5 bg-white border border-gray-200 rounded-xl">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">My Task Completion</p>
                <p className="text-2xl font-bold mt-2 text-gray-900">
                  {myAccountability
                    ? formatPercent(myAccountability.completionRate)
                    : accountability
                      ? formatPercent(accountability.totals.completionRate)
                      : '—'}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {accountabilityForbidden
                    ? 'Accountability report requires report read permission'
                    : myAccountability
                      ? `${myAccountability.completed} completed · ${myAccountability.open} open`
                      : 'Workspace completion across open + completed tasks'}
                </p>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h5 className="font-semibold text-gray-900">Recent Transactions</h5>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('transactions')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                  >
                    Manage Transactions <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
              {transactions.length === 0 ? (
                <p className="text-sm text-gray-500">
                  No transactions recorded yet. Add your first deal in the Transactions tab to track closings and commissions.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-gray-200 text-xs text-gray-500">
                      <tr>
                        <th className="py-2 pr-4 font-medium">Property / Contact</th>
                        <th className="py-2 px-3 font-medium">Status</th>
                        <th className="py-2 px-3 font-medium">Sale Price</th>
                        <th className="py-2 pl-3 font-medium">Commission</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {transactions.slice(0, 8).map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-2 pr-4">
                            <div className="font-medium text-gray-900">
                              {tx.property ? `${tx.property.address}, ${tx.property.city}` : 'Unlinked property'}
                            </div>
                            {tx.contact && (
                              <div className="text-xs text-gray-500">
                                {tx.contact.firstName} {tx.contact.lastName ?? ''}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-3">
                            <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                              {tx.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-2 px-3">
                            {tx.salePrice != null ? formatCurrency(tx.salePrice) : '—'}
                          </td>
                          <td className="py-2 pl-3">
                            {tx.commissionAmount != null ? formatCurrency(tx.commissionAmount) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
