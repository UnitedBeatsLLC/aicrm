'use client';

import React, { useState } from 'react';
import { Search, Wrench, ExternalLink, Loader2 } from 'lucide-react';

interface ToolResult {
  name?: string;
  description?: string;
  server?: string;
  [key: string]: unknown;
}

export default function ToolCatalog() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ToolResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');
  const [isRequestError, setIsRequestError] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError('');
    setIsRequestError(false);
    setSearched(true);

    try {
      const res = await fetch(
        `/api/hypernexus/tools?query=${encodeURIComponent(query.trim())}&limit=30`
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResults([]);
        setIsRequestError(true);
        setError(
          typeof data?.error === 'string' && data.error.trim()
            ? data.error
            : `Tool catalog request failed (${res.status}).`
        );
        return;
      }
      const rawHits = data.results ?? data.data ?? data.tools ?? [];
      const hits = Array.isArray(rawHits) ? (rawHits as ToolResult[]) : [];
      setResults(hits);
      if (hits.length === 0) {
        setError(
          'No tools found. The full catalog (26,000+ tools) requires the HyperNexus backend to be running and populated.'
        );
      }
    } catch {
      setResults([]);
      setIsRequestError(true);
      setError('Failed to query the HyperNexus tool catalog.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Wrench className="w-5 h-5 text-blue-500" />
        <h3 className="font-semibold text-gray-900">HyperNexus Tool Catalog</h3>
      </div>

      <p className="text-sm text-gray-600">
        Search the HyperNexus control plane&apos;s MCP tool catalog. When the full
        backend is running, this exposes 26,000+ tools across 38+ AI clients.
      </p>

      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search HyperNexus tool catalog"
            placeholder="Search tools (e.g., email, browser, memory, code)..."
            className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !query.trim()}
          title={!query.trim() ? 'Enter a search term first' : 'Search tool catalog'}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50 inline-flex items-center gap-1.5"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Searching…
            </>
          ) : (
            'Search'
          )}
        </button>
      </form>

      {error && (
        <div
          role={isRequestError ? 'alert' : 'status'}
          className={`p-3 rounded-lg border text-sm flex flex-wrap items-center justify-between gap-2 ${
            isRequestError
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-amber-50 border-amber-200 text-amber-700'
          }`}
        >
          <span>{error}</span>
          {isRequestError && query.trim() && (
            <button
              type="button"
              onClick={(e) => void handleSearch(e)}
              disabled={loading}
              className="px-2.5 py-1 text-xs font-medium border border-red-300 bg-white text-red-700 rounded hover:bg-red-100 disabled:opacity-50"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {searched && results.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {results.map((tool, i) => (
            <div
              key={tool.name ? `${tool.server ?? 'tool'}-${tool.name}-${i}` : i}
              className="bg-surface border border-gray-200 rounded-lg p-3 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="font-medium text-sm text-gray-900">
                  {tool.name || tool.server || 'unnamed'}
                </p>
                {tool.server && (
                  <span className="text-xs text-gray-400">{tool.server}</span>
                )}
              </div>
              {tool.description && (
                <p className="mt-1 text-xs text-gray-600 line-clamp-2">
                  {tool.description}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-gray-400 flex items-center gap-1">
        <ExternalLink className="w-3 h-3" />
        Catalog source: HyperNexus kernel via /api/hypernexus/tools
      </p>
    </div>
  );
}
