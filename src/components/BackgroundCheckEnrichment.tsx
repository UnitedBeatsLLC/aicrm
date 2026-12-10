'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { ExternalLink, Loader2, Search, Save, ClipboardPaste } from 'lucide-react';
import { saveBackgroundCheckFindingsAction, enrichLeadBackgroundCheckAction } from '@/lib/actions/integrations';

interface Props {
  leadId: string;
  contact: {
    firstName: string;
    lastName?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
  };
}

const CYBER_BG_BASE = 'https://www.cyberbackgroundchecks.com';

function buildLink(mode: 'name' | 'address' | 'phone' | 'email', c: Props['contact']): string {
  const p = new URLSearchParams();
  if (mode === 'name') {
    if (c.firstName) p.set('firstName', c.firstName);
    if (c.lastName) p.set('lastName', c.lastName);
  } else if (mode === 'address') {
    if (c.address) p.set('street', c.address);
  } else if (mode === 'phone') {
    if (c.phone) p.set('phone', c.phone);
  } else if (mode === 'email') {
    if (c.email) p.set('email', c.email);
  }
  const qs = p.toString();
  return qs ? `${CYBER_BG_BASE}/${mode}?${qs}` : `${CYBER_BG_BASE}/${mode}`;
}

export function BackgroundCheckEnrichment({ leadId, contact }: Props) {
  const [notes, setNotes] = useState('');
  const [phones, setPhones] = useState('');
  const [emails, setEmails] = useState('');
  const [addresses, setAddresses] = useState('');
  const [relatives, setRelatives] = useState('');
  const [saving, setSaving] = useState(false);
  const [enriching, setEnriching] = useState(false);

  const split = (s: string) => s.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean);

  async function handleSave() {
    setSaving(true);
    try {
      const res = await saveBackgroundCheckFindingsAction(leadId, {
        notes,
        phones: split(phones),
        emails: split(emails),
        addresses: split(addresses),
        relatives: split(relatives),
      });
      toast.success(`Saved ${(res.phones?.length ?? 0) + (res.emails?.length ?? 0)} contact detail(s).`);
      setNotes('');
      setPhones('');
      setEmails('');
      setAddresses('');
      setRelatives('');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save findings.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAutoEnrich() {
    setEnriching(true);
    const t = toast.loading('Running automated enrichment…');
    try {
      const res = await enrichLeadBackgroundCheckAction(leadId);
      toast.dismiss(t);
      if (res?.result?.blocked) {
        toast('Source is bot-protected. Use the deep links below for manual lookup.', { icon: '🔍', duration: 6000 });
      } else {
        toast.success('Enrichment complete.');
      }
    } catch (err: any) {
      toast.dismiss(t);
      toast.error(err.message || 'Enrichment failed.');
    } finally {
      setEnriching(false);
    }
  }

  const name = [contact.firstName, contact.lastName].filter(Boolean).join(' ') || 'N/A';

  return (
    <div className="space-y-4">
      {/* Deep links */}
      <div>
        <div className="flex items-center gap-1.5 mb-2">
          <Search className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-[10px] uppercase font-black tracking-wider text-muted-foreground">
            One-click lookups — {name}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['name', 'address', 'phone', 'email'] as const).map((mode) => (
            <a
              key={mode}
              href={buildLink(mode, contact)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border text-[11px] font-bold hover:bg-muted/40 transition"
            >
              <ExternalLink className="h-3 w-3" />
              {mode.charAt(0).toUpperCase() + mode.slice(1)}
            </a>
          ))}
        </div>
        <p className="text-[10px] text-muted-foreground mt-1.5">
          Opens cyberbackgroundchecks.com in your browser. Look up the person as a normal user, then paste findings below.
        </p>
      </div>

      {/* Paste-back form */}
      <div className="pt-3 border-t border-border/60 space-y-2.5">
        <div className="flex items-center gap-1.5">
          <ClipboardPaste className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-[10px] uppercase font-black tracking-wider text-muted-foreground">
            Paste findings back into the CRM
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            value={phones}
            onChange={(e) => setPhones(e.target.value)}
            placeholder="Phones (comma separated)"
            className="bg-muted/20 border border-border rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <input
            value={emails}
            onChange={(e) => setEmails(e.target.value)}
            placeholder="Emails (comma separated)"
            className="bg-muted/20 border border-border rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <input
            value={addresses}
            onChange={(e) => setAddresses(e.target.value)}
            placeholder="Addresses (comma separated)"
            className="bg-muted/20 border border-border rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <input
            value={relatives}
            onChange={(e) => setRelatives(e.target.value)}
            placeholder="Relatives / associates"
            className="bg-muted/20 border border-border rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes (any additional details you found…)"
          rows={3}
          className="w-full bg-muted/20 border border-border rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary resize-y"
        />

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleAutoEnrich}
            disabled={enriching}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-border rounded-xl text-xs font-bold hover:bg-muted/30 transition disabled:opacity-40 cursor-pointer"
          >
            {enriching && <Loader2 className="h-3 w-3 animate-spin" />}
            Auto-Enrich
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:bg-primary/90 transition disabled:opacity-40 cursor-pointer"
          >
            {saving && <Loader2 className="h-3 w-3 animate-spin" />}
            <Save className="h-3 w-3" />
            Save Findings
          </button>
        </div>
      </div>
    </div>
  );
}
