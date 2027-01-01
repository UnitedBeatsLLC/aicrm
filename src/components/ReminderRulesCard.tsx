'use client';
// A6 — Reminder rules: per-stage follow-up thresholds with missed counts.
// A contact "misses" a rule when its follow-up is overdue, its last contact is
// older than the rule's day threshold, or it was never contacted.

import React, { useState } from 'react';
import useSWR from 'swr';
import { Bell, Plus, Trash2, Loader2 } from 'lucide-react';

interface ReminderRule {
  id: string;
  name: string;
  stage: string | null;
  days: number;
  missedCount: number;
  missedContactIds: string[];
  createdAt: string;
}

const fetcher = async (url: string) => {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error(
      typeof body?.error === 'string' && body.error.trim()
        ? body.error
        : 'Failed to load reminder rules.',
    );
  }
  return body;
};

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body?.error === 'string' && body.error.trim()) return body.error;
  } catch {
    // Non-JSON error response
  }
  return fallback;
}

const STAGE_OPTIONS = ['Hot', 'New Lead', 'Nurturing', 'Closed'];

export default function ReminderRulesCard() {
  const { data, error, mutate } = useSWR<{ rules: ReminderRule[] }>('/api/reminders', fetcher);
  const [name, setName] = useState('');
  const [stage, setStage] = useState('');
  const [days, setDays] = useState('3');
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const rules = data?.rules ?? [];
  const totalMissed = rules.reduce((sum, r) => sum + (r.missedCount ?? 0), 0);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const parsedDays = Math.floor(Number(days));
    if (!Number.isFinite(parsedDays) || parsedDays < 1) {
      setActionError('Stale after must be a whole number of at least 1 day.');
      return;
    }
    setCreating(true);
    setActionError(null);
    try {
      const res = await fetch('/api/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          stage: stage || null,
          days: parsedDays,
        }),
      });
      if (res.ok) {
        setName('');
        setStage('');
        setDays('3');
        mutate();
      } else {
        setActionError(await readError(res, 'Failed to create reminder rule.'));
      }
    } catch {
      setActionError('Network error while creating reminder rule.');
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    setDeletingId(id);
    setActionError(null);
    try {
      const res = await fetch(`/api/reminders/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        setConfirmDeleteId(null);
        mutate();
      } else {
        setActionError(await readError(res, 'Failed to delete reminder rule.'));
      }
    } catch {
      setActionError('Network error while deleting reminder rule.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Bell className="w-5 h-5" /> Reminder Rules
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            Follow-up thresholds per stage. Missed = overdue follow-up, stale contact, or never contacted.
          </p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-semibold">{totalMissed}</div>
          <div className="text-xs text-muted-foreground">missed reminders</div>
        </div>
      </div>

      <form onSubmit={handleCreate} className="rounded-lg border p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block text-sm">
            <span className="text-muted-foreground">Rule name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Hot lead follow-up"
              required
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-sm">
            <span className="text-muted-foreground">Stage (blank = any)</span>
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">Any stage</option>
              {STAGE_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="text-muted-foreground">Stale after (days)</span>
            <input
              type="number"
              min="1"
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={creating || !name.trim()}
          title={!name.trim() ? 'Enter a rule name first' : 'Add reminder rule'}
          className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" /> {creating ? 'Adding…' : 'Add Rule'}
        </button>
      </form>

      {actionError && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      {error ? (
        <div role="alert" className="flex items-center gap-3 text-sm text-red-600">
          <span>{error instanceof Error ? error.message : 'Failed to load reminder rules.'}</span>
          <button
            type="button"
            onClick={() => mutate()}
            className="px-2.5 py-1 rounded border border-red-200 text-xs font-medium hover:bg-red-50"
          >
            Retry
          </button>
        </div>
      ) : !data ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading rules…
        </div>
      ) : rules.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4">
          No reminder rules yet. Add one to start surfacing missed follow-ups.
        </p>
      ) : (
        <div className="space-y-2">
          {rules.map((r) => (
            <div key={r.id} className="flex items-center gap-4 rounded-lg border p-4">
              <div className="flex-1 min-w-0">
                <div className="font-medium">{r.name}</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {r.stage ? `Stage: ${r.stage}` : 'Any stage'} · stale after {r.days} day{r.days === 1 ? '' : 's'}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div
                  className="text-lg font-semibold"
                  style={{ color: (r.missedCount ?? 0) > 0 ? '#d97706' : '#059669' }}
                >
                  {r.missedCount ?? 0}
                </div>
                <div className="text-xs text-muted-foreground">missed</div>
              </div>
              {confirmDeleteId === r.id ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDelete(r.id)}
                    disabled={deletingId === r.id}
                    className="px-2.5 py-1 rounded bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-50"
                  >
                    {deletingId === r.id ? 'Deleting…' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    disabled={deletingId === r.id}
                    className="px-2.5 py-1 rounded border text-xs text-muted-foreground hover:bg-muted disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleDelete(r.id)}
                  disabled={deletingId === r.id}
                  className="p-2 text-muted-foreground hover:text-destructive disabled:opacity-50"
                  title={deletingId === r.id ? 'Deleting rule…' : 'Delete rule'}
                  aria-label={`Delete rule ${r.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
