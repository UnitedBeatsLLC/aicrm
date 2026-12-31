'use client';

import React from 'react';
import useSWR from 'swr';
import { Cpu, Zap, Globe, AlertCircle } from 'lucide-react';

const fetcher = async (
  url: string
): Promise<{
  active?: string;
  activeVersion?: string;
  engines?: EngineInfo[];
}> => {
  const res = await fetch(url);
  const body = (await res.json().catch(() => null)) as {
    active?: string;
    activeVersion?: string;
    engines?: EngineInfo[];
    error?: string;
  } | null;
  if (!res.ok) {
    throw new Error(
      body?.error ||
        (res.status === 403
          ? 'You do not have permission to view AI engine settings.'
          : `Failed to load AI engines (${res.status})`)
    );
  }
  return body ?? {};
};

interface EngineInfo {
  name: string;
  version: string;
  description: string;
  capabilities: string[];
}

export default function EngineSelector() {
  const { data, error, isLoading, mutate } = useSWR<{
    active?: string;
    activeVersion?: string;
    engines?: EngineInfo[];
  }>('/api/ai/engines', fetcher, { shouldRetryOnError: false });

  const engines = Array.isArray(data?.engines) ? data.engines : [];

  return (
    <div className="p-4 border border-gray-200 rounded-lg">
      <h3 className="font-medium text-gray-900 mb-3">AI Engine (two brains, one interface)</h3>
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-center justify-between gap-3 text-sm text-red-700"
        >
          <span className="flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error instanceof Error ? error.message : 'Failed to load AI engines.'}
          </span>
          <button
            type="button"
            onClick={() => void mutate()}
            className="rounded border border-red-300 bg-white px-2.5 py-1 text-xs font-medium hover:bg-red-100 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : isLoading || !data ? (
        <p className="text-sm text-gray-400">Loading engines...</p>
      ) : (
        <div className="space-y-3">
          {engines.map((e) => (
            <div
              key={e.name}
              className={`p-3 rounded-lg border ${
                data.active === e.name
                  ? 'border-purple-500 bg-purple-50'
                  : 'border-gray-200 bg-gray-50'
              }`}
            >
              <div className="flex items-center gap-2">
                {e.name === 'native' ? (
                  <Zap className="w-4 h-4 text-amber-500" />
                ) : e.name === 'controlplane' ? (
                  <Globe className="w-4 h-4 text-blue-500" />
                ) : (
                  <Cpu className="w-4 h-4 text-purple-500" />
                )}
                <span className="font-medium text-sm text-gray-900 capitalize">
                  {e.name}
                </span>
                <span className="text-xs text-gray-500">({e.version})</span>
                {data.active === e.name && (
                  <span className="text-xs bg-purple-600 text-white px-2 py-0.5 rounded-full">
                    active
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-600 mt-1">{e.description}</p>
              <p className="text-xs text-gray-400 mt-1">
                Capabilities: {(Array.isArray(e.capabilities) ? e.capabilities : []).join(', ')}
              </p>
            </div>
          ))}
          <p className="text-xs text-gray-400">
            Switch the default by setting <code>AI_ENGINE=native|controlplane|hybrid</code> in{' '}
            <code>.env</code> — no code changes needed. This is the gradual path from the built-in
            brain to the external HyperNexus control plane.
          </p>
        </div>
      )}
    </div>
  );
}
