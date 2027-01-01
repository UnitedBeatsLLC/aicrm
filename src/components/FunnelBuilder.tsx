"use client";

import { useState, useEffect, useCallback } from "react";

type LandingPage = {
  id: string;
  name: string;
  slug: string;
  published: boolean;
};

type Funnel = {
  id: string;
  name: string;
  domain: string | null;
  pages: LandingPage[];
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

export default function FunnelBuilder({ tenantId }: { tenantId: string }) {
  const [funnels, setFunnels] = useState<Funnel[]>([]);
  const [newFunnelName, setNewFunnelName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchFunnels = useCallback(async () => {
    try {
      setLoadError(null);
      const res = await fetch(`/api/funnels?tenantId=${encodeURIComponent(tenantId)}`);
      if (!res.ok) {
        setLoadError(await readError(res, "Failed to load funnels."));
        return;
      }
      const data = await res.json().catch(() => ({}));
      setFunnels(Array.isArray(data?.funnels) ? data.funnels : []);
    } catch (error) {
      console.error(error);
      setLoadError("Network error while loading funnels.");
    }
  }, [tenantId]);

  useEffect(() => {
    let isMounted = true;
    const loadData = async () => {
      try {
        setLoadError(null);
        const res = await fetch(`/api/funnels?tenantId=${encodeURIComponent(tenantId)}`);
        if (!res.ok) {
          const msg = await readError(res, "Failed to load funnels.");
          if (isMounted) setLoadError(msg);
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (isMounted) setFunnels(Array.isArray(data?.funnels) ? data.funnels : []);
      } catch (error) {
        console.error(error);
        if (isMounted) setLoadError("Network error while loading funnels.");
      }
    };
    loadData();
    return () => { isMounted = false; };
  }, [tenantId]);

  const handleCreateFunnel = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newFunnelName.trim();
    if (!trimmedName) return;

    setIsLoading(true);
    setActionError(null);
    try {
      const res = await fetch("/api/funnels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId, name: trimmedName }),
      });

      if (!res.ok) {
        setActionError(await readError(res, "Failed to create funnel."));
        return;
      }
      setNewFunnelName("");
      fetchFunnels();
    } catch (error) {
      console.error(error);
      setActionError("Network error while creating funnel.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-6 bg-white rounded-xl border border-gray-200 shadow-sm">
      <h2 className="text-xl font-semibold mb-2">Funnel & Landing Page Builder</h2>
      <p className="text-sm text-gray-600 mb-6">
        Create custom single-property sites and lead capture funnels.
      </p>

      <form onSubmit={handleCreateFunnel} className="mb-6">
        <div className="flex gap-2">
          <input
            type="text"
            value={newFunnelName}
            onChange={(e) => setNewFunnelName(e.target.value)}
            placeholder="e.g., 123 Main St Open House"
            aria-label="Funnel name"
            className="flex-1 px-4 py-2 border rounded-lg text-sm"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={isLoading || !newFunnelName.trim()}
            title={!newFunnelName.trim() ? "Enter a funnel name first" : "Create funnel"}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {isLoading ? "Creating..." : "Create Funnel"}
          </button>
        </div>
        {actionError && (
          <p role="alert" className="mt-2 text-sm text-red-600">{actionError}</p>
        )}
      </form>

      {loadError && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => fetchFunnels()}
            className="shrink-0 rounded border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}

      <div className="space-y-4">
        {loadError ? null : funnels.length === 0 ? (
          <p className="text-sm text-gray-500 italic">No funnels created yet. Enter a name above to create your first funnel.</p>
        ) : (
          funnels.map((funnel) => (
            <div key={funnel.id} className="p-4 border border-gray-100 rounded-lg bg-gray-50 flex flex-col gap-3">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold text-gray-900">{funnel.name}</h3>
                {funnel.domain && <span className="text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded">{funnel.domain}</span>}
              </div>
              <div className="pl-4 border-l-2 border-gray-200 space-y-2">
                {(funnel.pages ?? []).map((page) => (
                  <div key={page.id} className="flex items-center justify-between bg-white p-2 rounded shadow-sm border border-gray-100">
                    <span className="text-sm font-medium text-gray-700">{page.name} <span className="text-gray-400 font-normal">({page.slug})</span></span>
                    <span className={`text-xs px-2 py-1 rounded-full ${page.published ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                      {page.published ? 'Published' : 'Draft'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
