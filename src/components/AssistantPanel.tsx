'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import {
  Sparkles, Bell, HeartPulse, Link2, FileText, Search, RefreshCw, AlertCircle,
} from 'lucide-react';

const fetcher = async (url: string): Promise<Record<string, unknown>> => {
  const res = await fetch(url);
  const body = (await res.json().catch(() => null)) as (Record<string, unknown> & { error?: string }) | null;
  if (!res.ok) {
    throw new Error(body?.error || `Request failed (${res.status})`);
  }
  return body ?? {};
};

function Section({
  icon,
  title,
  children,
  onRefresh,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  onRefresh?: () => void;
}) {
  return (
    <div className="bg-surface border border-gray-200 rounded-xl p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          {icon}
          {title}
        </h3>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            title={`Refresh ${title}`}
            aria-label={`Refresh ${title}`}
            className="text-gray-400 hover:text-gray-600 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function InlineError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Could not load data.';
  return (
    <div role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5 flex items-center justify-between gap-2">
      <span className="flex items-center gap-1.5">
        <AlertCircle className="w-4 h-4 shrink-0" />
        {message}
      </span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded border border-red-300 bg-white px-2 py-0.5 text-xs font-medium hover:bg-red-100 cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export default function AssistantPanel() {
  const { data: digest, error: digestErr, isLoading: digestLoading, mutate: mDigest } = useSWR<{
    digest?: { date?: string; headline?: string; stats?: { leadCount?: number; hotLeads?: number; pendingTasks?: number; contactCount?: number } };
  }>('/api/assistant?action=digest', fetcher, { refreshInterval: 60000 });
  const { data: nextBest, error: nextErr, isLoading: nextLoading, mutate: mNext } = useSWR<{
    recommendations?: { name: string; action: string; urgency: string }[];
  }>('/api/assistant?action=next-best', fetcher);
  const { data: nudges, error: nudgesErr, isLoading: nudgesLoading, mutate: mNudges } = useSWR<{
    nudges?: { message: string; urgency: string }[];
  }>('/api/assistant?action=nudges', fetcher, { refreshInterval: 60000 });
  const { data: health, error: healthErr, isLoading: healthLoading, mutate: mHealth } = useSWR<{
    atRisk?: { name: string; reason: string }[];
  }>('/api/assistant?action=health', fetcher);
  const { data: matches, error: matchesErr, isLoading: matchesLoading, mutate: mMatches } = useSWR<{
    matches?: { lead: string; property: string; reason: string }[];
  }>('/api/assistant?action=match', fetcher);

  const [cmaPropertyId, setCmaPropertyId] = useState('');
  const [cmaResult, setCmaResult] = useState('');
  const [cmaError, setCmaError] = useState<string | null>(null);
  const [enrichContactId, setEnrichContactId] = useState('');
  const [enrichResult, setEnrichResult] = useState('');
  const [enrichError, setEnrichError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const d = digest?.digest;

  const runCMA = async () => {
    const id = cmaPropertyId.trim();
    if (!id) return;
    setBusy(true);
    setCmaError(null);
    setCmaResult('');
    try {
      const res = await fetch(`/api/assistant?action=cma`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ propertyId: id }),
      });
      const body = (await res.json().catch(() => null)) as { result?: { cma?: string }; error?: string } | null;
      if (!res.ok) {
        setCmaError(body?.error || `CMA generation failed (${res.status})`);
        return;
      }
      setCmaResult(body?.result?.cma || 'No CMA data returned.');
    } catch {
      setCmaError('Network error while generating CMA.');
    } finally {
      setBusy(false);
    }
  };

  const runEnrich = async () => {
    const id = enrichContactId.trim();
    if (!id) return;
    setBusy(true);
    setEnrichError(null);
    setEnrichResult('');
    try {
      const res = await fetch(`/api/assistant?action=enrich`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactId: id }),
      });
      const body = (await res.json().catch(() => null)) as { result?: { enrichment?: string }; error?: string } | null;
      if (!res.ok) {
        setEnrichError(body?.error || `Lead enrichment failed (${res.status})`);
        return;
      }
      setEnrichResult(body?.result?.enrichment || 'No enrichment data returned.');
    } catch {
      setEnrichError('Network error while enriching lead.');
    } finally {
      setBusy(false);
    }
  };

  const recommendations = Array.isArray(nextBest?.recommendations) ? nextBest.recommendations : [];
  const nudgeList = Array.isArray(nudges?.nudges) ? nudges.nudges : [];
  const atRiskList = Array.isArray(health?.atRisk) ? health.atRisk : [];
  const matchList = Array.isArray(matches?.matches) ? matches.matches : [];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Sparkles className="w-6 h-6 text-purple-600" />
        <div>
          <h2 className="text-lg font-semibold text-gray-900">AI Assistant</h2>
          <p className="text-sm text-gray-500">Your CRM&apos;s proactive intelligence layer</p>
        </div>
      </div>

      {digestErr && <InlineError error={digestErr} onRetry={() => void mDigest()} />}
      {digestLoading && !d && !digestErr && (
        <p className="text-sm text-gray-500">Loading daily digest…</p>
      )}

      {/* Daily digest headline */}
      {d && (
        <div className="bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl p-5">
          <p className="text-sm text-purple-100 mb-1">Today&apos;s digest — {typeof d.date === 'string' && d.date ? d.date : 'Today'}</p>
          <p className="text-lg font-semibold">{d.headline}</p>
          <div className="flex flex-wrap gap-4 mt-3 text-sm">
            <span>{d.stats?.leadCount ?? 0} leads</span>
            <span>{d.stats?.hotLeads ?? 0} hot</span>
            <span>{d.stats?.pendingTasks ?? 0} tasks</span>
            <span>{d.stats?.contactCount ?? 0} contacts</span>
          </div>
        </div>
      )}

      {/* Next best actions */}
      <Section icon={<Sparkles className="w-4 h-4 text-purple-500" />} title="Next Best Actions" onRefresh={() => void mNext()}>
        {nextErr ? (
          <InlineError error={nextErr} onRetry={() => void mNext()} />
        ) : nextLoading && !nextBest ? (
          <p className="text-sm text-gray-400">Loading recommendations…</p>
        ) : recommendations.length > 0 ? (
          <ul className="space-y-2">
            {recommendations.slice(0, 8).map((r, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span className={`mt-1 w-2 h-2 rounded-full flex-shrink-0 ${
                  r.urgency === 'high' ? 'bg-red-500' : r.urgency === 'medium' ? 'bg-amber-500' : 'bg-gray-300'
                }`} />
                <span>
                  <strong className="text-gray-900">{r.name}</strong>
                  <span className="text-gray-600"> — {r.action}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-400">No recommendations yet.</p>
        )}
      </Section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Nudges */}
        <Section icon={<Bell className="w-4 h-4 text-amber-500" />} title="Nudges & Reminders" onRefresh={() => void mNudges()}>
          {nudgesErr ? (
            <InlineError error={nudgesErr} onRetry={() => void mNudges()} />
          ) : nudgesLoading && !nudges ? (
            <p className="text-sm text-gray-400">Loading nudges…</p>
          ) : nudgeList.length > 0 ? (
            <ul className="space-y-2">
              {nudgeList.map((n, i) => (
                <li key={i} className={`text-sm p-2 rounded ${n.urgency === 'high' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                  {n.message}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-400">All caught up — no nudges needed.</p>
          )}
        </Section>

        {/* At-risk leads */}
        <Section icon={<HeartPulse className="w-4 h-4 text-red-500" />} title="Leads Going Cold" onRefresh={() => void mHealth()}>
          {healthErr ? (
            <InlineError error={healthErr} onRetry={() => void mHealth()} />
          ) : healthLoading && !health ? (
            <p className="text-sm text-gray-400">Checking lead health…</p>
          ) : atRiskList.length > 0 ? (
            <ul className="space-y-2">
              {atRiskList.map((r, i) => (
                <li key={i} className="text-sm p-2 bg-red-50 rounded">
                  <strong className="text-red-800">{r.name}</strong>
                  <span className="text-red-600"> — {r.reason}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-400">No leads at risk. Great job.</p>
          )}
        </Section>
      </div>

      {/* Property matches */}
      <Section icon={<Link2 className="w-4 h-4 text-blue-500" />} title="Lead ↔ Property Matches" onRefresh={() => void mMatches()}>
        {matchesErr ? (
          <InlineError error={matchesErr} onRetry={() => void mMatches()} />
        ) : matchesLoading && !matches ? (
          <p className="text-sm text-gray-400">Checking property matches…</p>
        ) : matchList.length > 0 ? (
          <ul className="space-y-2">
            {matchList.slice(0, 10).map((m, i) => (
              <li key={i} className="text-sm">
                <strong className="text-gray-900">{m.lead}</strong>
                <span className="text-gray-500"> → </span>
                <span className="text-blue-700">{m.property}</span>
                <span className="text-xs text-gray-400"> ({m.reason})</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-400">No matches found yet. Add leads with budget/property-type and active listings.</p>
        )}
      </Section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* CMA generator */}
        <Section icon={<FileText className="w-4 h-4 text-green-500" />} title="CMA Generator">
          <div className="flex gap-2">
            <input
              type="text"
              aria-label="Property ID for CMA"
              placeholder="Property ID"
              value={cmaPropertyId}
              onChange={(e) => setCmaPropertyId(e.target.value)}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
            <button
              type="button"
              onClick={() => void runCMA()}
              disabled={busy || !cmaPropertyId.trim()}
              title={!cmaPropertyId.trim() ? 'Enter a property ID' : 'Generate CMA summary'}
              className="px-3 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50 cursor-pointer"
            >
              Generate
            </button>
          </div>
          {cmaError && <div role="alert" className="mt-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">{cmaError}</div>}
          {cmaResult && <pre role="status" className="mt-3 text-xs text-gray-700 whitespace-pre-wrap bg-gray-50 p-3 rounded-lg">{cmaResult}</pre>}
        </Section>

        {/* Lead enrichment */}
        <Section icon={<Search className="w-4 h-4 text-indigo-500" />} title="AI Lead Enrichment">
          <div className="flex gap-2">
            <input
              type="text"
              aria-label="Contact ID for lead enrichment"
              placeholder="Contact ID"
              value={enrichContactId}
              onChange={(e) => setEnrichContactId(e.target.value)}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
            <button
              type="button"
              onClick={() => void runEnrich()}
              disabled={busy || !enrichContactId.trim()}
              title={!enrichContactId.trim() ? 'Enter a contact ID' : 'Enrich contact profile'}
              className="px-3 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              Enrich
            </button>
          </div>
          {enrichError && <div role="alert" className="mt-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">{enrichError}</div>}
          {enrichResult && <pre role="status" className="mt-3 text-xs text-gray-700 whitespace-pre-wrap bg-gray-50 p-3 rounded-lg">{enrichResult}</pre>}
        </Section>
      </div>
    </div>
  );
}
