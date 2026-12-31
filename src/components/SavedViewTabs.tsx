'use client';
// C1 — Saved-view tabs above the contacts list.
// Horizontal tab row: All / Company / My / Priority / Unassigned + custom saved
// segments. "+ Add View" saves the current search/filters as a named Segment.

import React, { useEffect, useState } from 'react';
import { Plus, Loader2, X } from 'lucide-react';
import {
  BUILTIN_VIEWS,
  normalizeCriteria,
  type BuiltinView,
  type BuiltinViewId,
  type SegmentCriteria,
  type SavedView,
} from '@/lib/segments/criteria';

export interface SavedViewTabsProps {
  /** Currently applied view (controlled). */
  activeId: string;
  onSelect: (view: SavedView) => void;
  /**
   * Current list search string — captured into the criteria when the user
   * clicks "+ Add View" ("save this slice").
   */
  currentSearch?: string;
  className?: string;
}

interface SegmentRow {
  id: string;
  name: string;
  criteria: SegmentCriteria;
}

function toSavedView(v: BuiltinView): SavedView {
  return { id: v.id, name: v.name, criteria: v.criteria, builtin: true };
}

export function SavedViewTabs({
  activeId,
  onSelect,
  currentSearch = '',
  className,
}: SavedViewTabsProps) {
  const [custom, setCustom] = useState<SavedView[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch('/api/segments');
        if (!r.ok) throw new Error('load failed');
        const body = (await r.json()) as { segments?: SegmentRow[] };
        if (cancelled) return;
        setCustom(
          (body.segments ?? []).map((s) => ({
            id: s.id,
            name: s.name,
            criteria: normalizeCriteria(s.criteria),
            builtin: false,
          }))
        );
      } catch {
        if (!cancelled) setError('Could not load saved views');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSave() {
    const name = newName.trim();
    if (!name || saving) return;
    setSaving(true);
    setError(null);
    try {
      // "Save this slice": whatever the tab filters are today, plus the current
      // search text. Stage/tag/owner/priority are captured by the active view.
      const active = [...BUILTIN_VIEWS.map(toSavedView), ...custom].find(
        (v) => v.id === activeId
      );
      const base = active?.criteria ?? {};
      const criteria: SegmentCriteria = {
        ...base,
        search: currentSearch.trim() !== '' ? currentSearch.trim() : base.search,
      };

      const r = await fetch('/api/segments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, criteria }),
      });
      if (!r.ok) {
        const body = (await r.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error || 'save failed');
      }
      const body = (await r.json()) as { segment: SegmentRow };
      const view: SavedView = {
        id: body.segment.id,
        name: body.segment.name,
        criteria: normalizeCriteria(body.segment.criteria),
        builtin: false,
      };
      setCustom((prev) => [...prev, view]);
      setNewName('');
      setAdding(false);
      onSelect(view);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'save failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    try {
      const r = await fetch(`/api/segments/${id}`, { method: 'DELETE' });
      if (!r.ok) throw new Error('delete failed');
      setCustom((prev) => prev.filter((v) => v.id !== id));
      if (activeId === id) {
        onSelect(toSavedView(BUILTIN_VIEWS[0]));
      }
    } catch {
      setError('Could not delete view');
    }
  }

  const tabs = [...BUILTIN_VIEWS.map(toSavedView), ...custom];

  return (
    <div className={className}>
      <div className="flex items-center gap-1.5 flex-wrap">
        {tabs.map((v) => {
          const active = v.id === activeId;
          return (
            <span
              key={v.id}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                active
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background text-foreground border-border hover:bg-muted'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect(v)}
                className="cursor-pointer"
                aria-pressed={active}
              >
                {v.name}
              </button>
              {!v.builtin && (
                <button
                  type="button"
                  title={`Delete saved view ${v.name}`}
                  aria-label={`Delete saved view ${v.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(v.id);
                  }}
                  className="opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </span>
          );
        })}

        {loading ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground px-2">
            <Loader2 className="w-3 h-3 animate-spin" /> views…
          </span>
        ) : adding ? (
          <span className="inline-flex items-center gap-1.5">
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleSave();
                if (e.key === 'Escape') {
                  setAdding(false);
                  setNewName('');
                }
              }}
              placeholder="View name"
              className="w-36 rounded-md border px-2 py-1 text-xs"
            />
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || newName.trim() === ''}
              className="rounded-md bg-primary text-primary-foreground px-2 py-1 text-xs font-medium disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => {
                setAdding(false);
                setNewName('');
              }}
              className="rounded-md border px-2 py-1 text-xs"
            >
              Cancel
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1 rounded-md border border-dashed px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground hover:border-solid cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Add View
          </button>
        )}
      </div>

      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}

export default SavedViewTabs;

export { BUILTIN_VIEWS };
export type { SavedView, BuiltinViewId };
