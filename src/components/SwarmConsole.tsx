'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { Users, Play, Scale, MessageSquare, Loader2, AlertCircle } from 'lucide-react';

const fetcher = async (url: string): Promise<{ data?: { missionId?: string; status?: string }[] }> => {
  const res = await fetch(url);
  const body = (await res.json().catch(() => null)) as {
    data?: { missionId?: string; status?: string }[];
    error?: string;
  } | null;
  if (!res.ok) {
    throw new Error(
      body?.error ||
        (res.status === 403
          ? 'You do not have permission to view swarm missions.'
          : `Failed to load swarm missions (${res.status})`)
    );
  }
  return { data: Array.isArray(body?.data) ? body.data : [] };
};

export default function SwarmConsole() {
  const { data, error: loadError, mutate } = useSWR<{ data?: { missionId?: string; status?: string }[] }>(
    '/api/hypernexus/swarm',
    fetcher,
    { refreshInterval: 30000, shouldRetryOnError: false }
  );
  const [prompt, setPrompt] = useState('');
  const [action, setAction] = useState<'start' | 'debate' | 'consensus'>('start');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string>('');
  const [resultError, setResultError] = useState(false);

  const missions = Array.isArray(data?.data) ? data.data : [];
  const promptRequired = action !== 'start';
  const runDisabled = loading || (promptRequired && !prompt.trim());

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (runDisabled) return;
    setLoading(true);
    setResult('');
    setResultError(false);

    try {
      const trimmed = prompt.trim();
      const url =
        action === 'start'
          ? '/api/hypernexus/swarm?action=start'
          : `/api/hypernexus/swarm?action=${action}`;

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: trimmed }),
      });
      const payload = (await res.json().catch(() => null)) as { error?: string } | Record<string, unknown> | null;
      if (!res.ok) {
        const errMsg =
          payload && typeof (payload as { error?: unknown }).error === 'string'
            ? (payload as { error: string }).error
            : `Swarm request failed (${res.status})`;
        setResult(errMsg);
        setResultError(true);
        return;
      }
      if (!payload) {
        setResult(`Swarm server returned an unreadable response (${res.status}).`);
        setResultError(true);
        return;
      }
      setResult(JSON.stringify(payload, null, 2));
      setResultError(false);
      void mutate();
    } catch (err) {
      setResult(`Error: ${err instanceof Error ? err.message : 'failed to reach swarm service'}`);
      setResultError(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Users className="w-5 h-5 text-green-500" />
        <h3 className="font-semibold text-gray-900">HyperNexus Swarm Orchestration</h3>
      </div>

      <p className="text-sm text-gray-600">
        Run multi-agent operations through the HyperNexus control plane — start a
        swarm mission, execute a multi-agent debate, or seek consensus across models.
      </p>

      {loadError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-center justify-between gap-3 text-sm text-red-700"
        >
          <span className="flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {loadError instanceof Error ? loadError.message : 'Failed to load swarm missions.'}
          </span>
          <button
            type="button"
            onClick={() => void mutate()}
            className="rounded border border-red-300 bg-white px-2.5 py-1 text-xs font-medium hover:bg-red-100 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <form onSubmit={handleRun} className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={action === 'start'}
            onClick={() => setAction('start')}
            className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm border cursor-pointer ${
              action === 'start'
                ? 'bg-green-600 text-white border-green-600'
                : 'border-gray-300 text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Play className="w-4 h-4" /> Start Mission
          </button>
          <button
            type="button"
            aria-pressed={action === 'debate'}
            onClick={() => setAction('debate')}
            className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm border cursor-pointer ${
              action === 'debate'
                ? 'bg-green-600 text-white border-green-600'
                : 'border-gray-300 text-gray-600 hover:bg-gray-50'
            }`}
          >
            <MessageSquare className="w-4 h-4" /> Debate
          </button>
          <button
            type="button"
            aria-pressed={action === 'consensus'}
            onClick={() => setAction('consensus')}
            className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm border cursor-pointer ${
              action === 'consensus'
                ? 'bg-green-600 text-white border-green-600'
                : 'border-gray-300 text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Scale className="w-4 h-4" /> Consensus
          </button>
        </div>

        {action !== 'start' && (
          <textarea
            aria-label="Swarm prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Prompt for the swarm (e.g., 'Should we counter at $450k or $460k?')"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            rows={3}
            required
          />
        )}

        <button
          type="submit"
          disabled={runDisabled}
          title={
            loading
              ? 'Swarm request is running'
              : promptRequired && !prompt.trim()
                ? 'Enter a prompt before running'
                : `Run ${action}`
          }
          aria-label={loading ? 'Running swarm request' : `Run ${action}`}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50 cursor-pointer"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          {loading ? 'Running...' : `Run ${action}`}
        </button>
      </form>

      {result && (
        <div
          role={resultError ? 'alert' : 'status'}
          className={`rounded-lg p-3 font-mono text-xs overflow-auto max-h-64 whitespace-pre-wrap border ${
            resultError
              ? 'bg-red-950 text-red-200 border-red-800'
              : 'bg-zinc-900 text-green-300 border-zinc-800'
          }`}
        >
          {result}
        </div>
      )}

      {missions.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">
            Missions ({missions.length})
          </p>
          {missions.map((m, i) => (
            <div key={m.missionId ?? i} className="bg-surface border border-gray-200 rounded-lg p-3 text-sm">
              <span className="font-medium text-gray-900">{m.missionId ?? `Mission ${i + 1}`}</span>
              <span className="ml-2 text-xs text-gray-500">{m.status ?? 'unknown'}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
