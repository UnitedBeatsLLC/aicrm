'use client';
// C10 — Lead Score + trend column cell.
// Score with direction indicator + "last changed" (proxy; see lead-score.ts
// caveat). Click opens the scoring detail breakdown.

import React, { useState, useRef, useEffect } from 'react';
import { TrendingUp, TrendingDown, Minus, Clock } from 'lucide-react';
import {
  computeLeadScore,
  BAND_LABEL,
  TREND_LABEL,
  type LeadScoreInput,
  type LeadScoreResult,
  type ScoreBand,
  type ScoreTrend,
} from '@/lib/scoring/lead-score';

const BAND_CLASS: Record<ScoreBand, string> = {
  hot: 'bg-red-500/10 text-red-600 border-red-500/20',
  warm: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  cold: 'bg-sky-500/10 text-sky-600 border-sky-500/20',
};

const TREND_ICON: Record<ScoreTrend, React.ReactNode> = {
  up: <TrendingUp className="w-3 h-3 text-emerald-600" />,
  down: <TrendingDown className="w-3 h-3 text-rose-600" />,
  flat: <Minus className="w-3 h-3 text-muted-foreground" />,
};

function formatLastChanged(iso: string | null): string {
  if (!iso) return 'no change recorded';
  const d = new Date(iso);
  const diffMs = Date.now() - d.getTime();
  const days = Math.floor(diffMs / 86_400_000);
  if (days <= 0) return 'changed today';
  if (days === 1) return 'changed yesterday';
  if (days < 30) return `changed ${days}d ago`;
  return `changed ${d.toLocaleDateString()}`;
}

export interface LeadScoreBadgeProps {
  /** Raw Lead row fields. When omitted the badge renders "—". */
  lead?: LeadScoreInput | null;
  /** Precomputed result (e.g. from the API). When present, skips recompute. */
  leadScore?: LeadScoreResult | null;
  className?: string;
}

export function LeadScoreBadge({ lead, leadScore, className }: LeadScoreBadgeProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const result: LeadScoreResult | null = leadScore ?? (lead ? computeLeadScore(lead) : null);

  if (!result) {
    return <span className={`text-xs text-muted-foreground ${className ?? ''}`}>—</span>;
  }

  return (
    <div ref={ref} className={`relative inline-flex ${className ?? ''}`}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={`Lead score ${result.score}, ${BAND_LABEL[result.band]}, ${TREND_LABEL[result.trend]}`}
        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium ${BAND_CLASS[result.band]}`}
      >
        <span className="tabular-nums text-sm font-semibold">{result.score}</span>
        {TREND_ICON[result.trend]}
        <span className="text-[10px] uppercase tracking-wide opacity-80">{BAND_LABEL[result.band]}</span>
      </button>

      {open && (
        <div
          className="absolute left-0 top-full z-20 mt-1 w-64 rounded-lg border bg-popover p-3 shadow-md text-left"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold">
              Score {result.score} · {BAND_LABEL[result.band]}
            </p>
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              {TREND_ICON[result.trend]}
              {TREND_LABEL[result.trend]}
            </span>
          </div>

          <p className="flex items-center gap-1 text-[11px] text-muted-foreground mb-2">
            <Clock className="w-3 h-3" />
            {formatLastChanged(result.lastChanged)}
            <span title="lastChanged is the most recent score-moving signal (Lead has no scoreChangedAt column)">
              {' '}
              (proxy)
            </span>
          </p>

          <ul className="space-y-1">
            {result.factors.map((f) => (
              <li key={f.key} className="flex items-start justify-between gap-2 text-xs">
                <span className="text-muted-foreground">
                  <span className="font-medium text-foreground">{f.label}</span>
                  <span className="block text-[11px]">{f.detail}</span>
                </span>
                <span
                  className={`tabular-nums shrink-0 font-medium ${
                    f.points > 0 ? 'text-emerald-600' : f.points < 0 ? 'text-rose-600' : 'text-muted-foreground'
                  }`}
                >
                  {f.points > 0 ? `+${f.points}` : f.points}
                </span>
              </li>
            ))}
          </ul>

          <p className="mt-2 text-[10px] text-muted-foreground border-t pt-2">
            Trend is engagement momentum (fresh contact vs overdue follow-up), not a score-history delta.
          </p>
        </div>
      )}
    </div>
  );
}

export default LeadScoreBadge;
