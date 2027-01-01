'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Circle, RefreshCw } from 'lucide-react';
import type { SetupStep } from '@/lib/onboarding/checklist';

/**
 * HubSpot-style "get set up" checklist (parity S8).
 *
 * Render-only: every `done` flag is computed server-side from real rows
 * (`src/lib/onboarding/checklist.ts`). Clicking an incomplete step navigates
 * to the DashboardShell tab that completes it — there is no second, hidden
 * setup flow. Fits the One UI rule: the checklist organizes the path to first
 * value; it does not hide anything behind a mode.
 */

type ChecklistPayload = {
  steps: SetupStep[];
  completed: number;
  total: number;
  complete: boolean;
};

type Props = {
  /** DashboardShell passes this so a step can switch tabs. */
  onNavigate?: (tabId: string) => void;
  tenantId?: string;
};

export default function SetupChecklistCard({ onNavigate }: Props) {
  const [data, setData] = useState<ChecklistPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/onboarding/checklist', { cache: 'no-store' });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const serverErr =
          body && typeof body === 'object' && typeof (body as { error?: unknown }).error === 'string'
            ? (body as { error: string }).error
            : null;
        throw new Error(serverErr || `Request failed (${res.status})`);
      }
      setData(body as ChecklistPayload);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const pct = data && data.total > 0 ? Math.round((data.completed / data.total) * 100) : 0;

  return (
    <section
      className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm"
      aria-labelledby="setup-checklist-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="setup-checklist-heading" className="text-lg font-semibold text-gray-900">
            Get set up
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Five steps to first value. Each one is checked against your real data — finish
            it in the product and the step marks itself.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          title="Reload setup checklist"
          className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 inline mr-1 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          <span>Could not load the checklist: {error}</span>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}

      {!error && !data && loading && (
        <p className="mt-4 text-sm text-gray-500" aria-live="polite">Loading your setup status…</p>
      )}

      {data && (
        <>
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>
                {data.completed} of {data.total} complete
              </span>
              <span>{pct}%</span>
            </div>
            <div
              className="mt-1 h-2 w-full rounded-full bg-gray-100"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={data.total}
              aria-valuenow={data.completed}
              aria-label={`Setup progress ${data.completed} of ${data.total}`}
            >
              <div
                className="h-2 rounded-full bg-green-500 transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <ol className="mt-5 space-y-3">
            {data.steps.map((step, i) => (
              <li key={step.id}>
                <button
                  type="button"
                  onClick={() => onNavigate?.(step.tab)}
                  title={step.done ? `${step.title} — done` : `Go to ${step.title}`}
                  className={`flex w-full items-start gap-3 rounded-md border p-3 text-left transition ${
                    step.done
                      ? 'border-green-200 bg-green-50'
                      : 'border-gray-200 bg-white hover:border-blue-300 hover:bg-blue-50'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                      step.done ? 'bg-green-500 text-white' : 'border border-gray-300 text-gray-400'
                    }`}
                    aria-hidden="true"
                  >
                    {step.done ? <Check className="h-3 w-3" /> : <Circle className="h-2.5 w-2.5" />}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-baseline gap-2">
                      <span className="text-xs font-medium text-gray-400">{i + 1}.</span>
                      <span
                        className={`text-sm font-medium ${
                          step.done ? 'text-green-900 line-through decoration-green-400' : 'text-gray-900'
                        }`}
                      >
                        {step.title}
                      </span>
                      {step.done && (
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-green-600">
                          Done
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs text-gray-600">{step.description}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>

          {data.complete && (
            <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
              All set. Your workspace is ready — keep building from the CRM Core tabs.
            </p>
          )}
        </>
      )}
    </section>
  );
}
