'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2, ExternalLink } from 'lucide-react';
import { fmtDateTime } from '@/lib/format-display';
import { saveCyberBackgroundChecksAction, enrichLeadBackgroundCheckAction } from '@/lib/actions/integrations';

interface Props {
  initialData: {
    isActive?: boolean;
    searchMode?: string;
    lastRunAt?: Date | null;
    lastRunCount?: number;
  } | null;
  workspaceId: string;
  leadId?: string;
}

export function CyberBackgroundChecksSettingsForm({ initialData, workspaceId, leadId }: Props) {
  const [isActive, setIsActive] = useState(initialData?.isActive ?? true);
  const [searchMode, setSearchMode] = useState(initialData?.searchMode ?? 'name');
  const [isSaving, setIsSaving] = useState(false);
  const [isEnriching, setIsEnriching] = useState(false);

  async function handleSave() {
    setIsSaving(true);
    try {
      await saveCyberBackgroundChecksAction({ isActive, searchMode, workspaceId });
      toast.success('CyberBackgroundChecks settings saved!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save settings.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleEnrich() {
    if (!leadId) {
      toast.error('No lead selected for enrichment.');
      return;
    }
    setIsEnriching(true);
    const t = toast.loading('Running background check enrichmentâ€¦');
    try {
      const res = await enrichLeadBackgroundCheckAction(leadId);
      toast.dismiss(t);
      const blocked = res?.result?.blocked;
      if (blocked) {
        toast('cyberbackgroundchecks.com has no public API (bot-protected). Deep links were logged on the lead for manual lookup.', { icon: 'ðŸ”', duration: 6000 });
      } else {
        toast.success('Background check enrichment complete!');
      }
    } catch (err: any) {
      toast.dismiss(t);
      toast.error(err.message || 'Enrichment failed.');
    } finally {
      setIsEnriching(false);
    }
  }

  return (
    <div className="bg-background border border-border rounded-2xl p-6 shadow-sm space-y-5">
      <div className="flex items-center gap-2 border-b border-border/60 pb-3">
        <h3 className="font-extrabold text-base flex items-center gap-2">
          ðŸ•µï¸ CyberBackgroundChecks.com People Search
        </h3>
        <span className="text-[10px] bg-indigo-500/10 text-indigo-500 border border-indigo-500/20 px-2 py-0.5 rounded font-bold uppercase tracking-wide">
          Enrichment
        </span>
      </div>

      <p className="text-xs text-muted-foreground leading-relaxed">
        Enrich leads with public-records people search. The source site exposes no official API, so lookups are
        surfaced as one-click deep links (name, address, phone, email) on each lead â€” plus a best-effort automated
        fetch that reports its status honestly (never fabricated).
      </p>

      {/* Active Toggle */}
      <label className="flex items-center justify-between cursor-pointer select-none">
        <div>
          <p className="text-sm font-semibold text-foreground">Enable Background Check Enrichment</p>
          <p className="text-xs text-muted-foreground">Allow scheduled and on-demand lead enrichment.</p>
        </div>
        <button
          type="button"
          onClick={() => setIsActive(!isActive)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
            isActive ? 'bg-primary' : 'bg-muted'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-card shadow transition-transform ${
              isActive ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </label>

      {/* Search mode */}
      <div className="space-y-1">
        <label className="font-bold text-muted-foreground uppercase text-[10px]">Preferred Search Mode</label>
        <select
          value={searchMode}
          onChange={(e) => setSearchMode(e.target.value)}
          className="w-full bg-muted/20 border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="name">Name</option>
          <option value="address">Address</option>
          <option value="phone">Phone</option>
          <option value="email">Email</option>
        </select>
      </div>

      {initialData?.lastRunAt && (
        <p className="text-xs text-muted-foreground">
          âœ… Last run: <strong>{fmtDateTime(initialData.lastRunAt)}</strong>{' '}
          ({initialData.lastRunCount ?? 0} lead(s) processed)
        </p>
      )}

      <div className="text-[10px] text-muted-foreground flex items-center gap-1">
        <ExternalLink className="h-3 w-3" />
        <a
          href="https://www.cyberbackgroundchecks.com"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-foreground"
        >
          cyberbackgroundchecks.com
        </a>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between pt-2 border-t border-border/60">
        {leadId ? (
          <button
            type="button"
            onClick={handleEnrich}
            disabled={isEnriching}
            className="flex items-center gap-2 px-4 py-2 border border-border rounded-xl text-xs font-bold hover:bg-muted/30 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {isEnriching && <Loader2 className="h-3 w-3 animate-spin" />}
            Enrich Lead Now
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:bg-primary/90 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {isSaving && <Loader2 className="h-3 w-3 animate-spin" />}
          Save Configuration
        </button>
      </div>
    </div>
  );
}
