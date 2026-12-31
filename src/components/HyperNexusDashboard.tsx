'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { LayoutDashboard, ExternalLink, Server, RefreshCw, AlertCircle } from 'lucide-react';

const DEFAULT_DASHBOARD_URL = 'http://127.0.0.1:7779';

function resolveSafeUrl(raw: string | undefined): string {
  if (!raw) return DEFAULT_DASHBOARD_URL;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return DEFAULT_DASHBOARD_URL;
  }
  return DEFAULT_DASHBOARD_URL;
}

const fetcher = async (
  url: string
): Promise<{
  connected?: boolean;
  url?: string;
  health?: { version?: string; uptimeSec?: number };
}> => {
  const res = await fetch(url);
  const body = (await res.json().catch(() => null)) as {
    connected?: boolean;
    url?: string;
    health?: { version?: string; uptimeSec?: number };
    error?: string;
  } | null;
  if (!res.ok) {
    throw new Error(
      body?.error ||
        (res.status === 403
          ? 'You do not have permission to view HyperNexus kernel status.'
          : `Failed to load kernel status (${res.status})`)
    );
  }
  return body ?? {};
};

/**
 * Embeds the HyperNexus web dashboard (apps/web) via iframe.
 * The dashboard runs on its own port (default 7779); if it's not running,
 * we show a fallback with the kernel status and instructions.
 */
export default function HyperNexusDashboard() {
  const dashboardUrl = resolveSafeUrl(process.env.NEXT_PUBLIC_HYPERNEXUS_DASHBOARD_URL);

  const { data: kernel, error: kernelError, mutate } = useSWR<{
    connected?: boolean;
    url?: string;
    health?: { version?: string; uptimeSec?: number };
  }>('/api/hypernexus/kernel', fetcher, { refreshInterval: 15000, shouldRetryOnError: false });

  const [iframeFailed, setIframeFailed] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <LayoutDashboard className="w-5 h-5 text-blue-500" />
          <h3 className="font-semibold text-gray-900">HyperNexus Dashboard</h3>
        </div>
        <div className="flex items-center gap-2">
          {kernelError ? (
            <span role="alert" className="flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-red-100 text-red-700">
              <AlertCircle className="w-3 h-3" />
              Kernel status unavailable
            </span>
          ) : kernel?.connected ? (
            <span className="flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-green-100 text-green-700">
              <Server className="w-3 h-3" />
              Kernel v{kernel.health?.version || '?'}
            </span>
          ) : null}
          <a
            href={dashboardUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-blue-600 hover:underline"
          >
            <ExternalLink className="w-3 h-3" /> Open in new tab
          </a>
          <button
            type="button"
            onClick={() => {
              setIframeFailed(false);
              setIframeKey((k) => k + 1);
              void mutate();
            }}
            className="p-1 text-gray-400 hover:text-gray-600 cursor-pointer"
            title="Reload"
            aria-label="Reload HyperNexus dashboard"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {kernelError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-center justify-between gap-3 text-sm text-red-700"
        >
          <span className="flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {kernelError instanceof Error ? kernelError.message : 'Failed to check kernel status.'}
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

      {iframeFailed ? (
        <div className="bg-surface border border-gray-200 rounded-xl p-8 text-center">
          <Server className="w-8 h-8 text-gray-400 mx-auto mb-2" />
          <p className="text-gray-600 font-medium">Dashboard not reachable</p>
          <p className="text-sm text-gray-500 mt-1">
            The HyperNexus web dashboard runs on{' '}
            <code className="bg-gray-100 px-1 rounded">{dashboardUrl}</code>.
          </p>
          <div className="mt-4 text-left bg-zinc-900 rounded-lg p-4 font-mono text-xs text-zinc-200 max-w-md mx-auto">
            <p className="text-zinc-500"># Start the dashboard (in the HyperNexus submodule)</p>
            <p>cd workspace/HyperNexus</p>
            <p>pnpm install</p>
            <p>pnpm dev:web</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setIframeFailed(false);
              setIframeKey((k) => k + 1);
              void mutate();
            }}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="bg-surface border border-gray-200 rounded-xl overflow-hidden">
          <iframe
            key={iframeKey}
            src={dashboardUrl}
            title="HyperNexus Dashboard"
            className="w-full h-[70vh]"
            onError={() => setIframeFailed(true)}
          />
        </div>
      )}

      <p className="text-xs text-gray-400">
        Note: the dashboard is the HyperNexus submodule&apos;s Next.js app (apps/web).
        If it isn&apos;t running, the kernel status above still works independently.
      </p>
    </div>
  );
}
