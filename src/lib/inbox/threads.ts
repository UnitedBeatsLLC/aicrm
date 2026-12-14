/**
 * S3 Unified inbox — per-contact conversation threading.
 *
 * WHY THIS DEFINITION (same discipline as `automation-share.ts` /
 * `reporting/operational.ts` / `scoring/lead-score.ts` / `segments/criteria.ts`):
 * threads are built only from columns `Communication` actually records —
 * `contactId`, `channel`, `direction`, `subject`, `body`, `status`, `sentAt`.
 * We do NOT invent unread tracking: `Communication` has no `readAt` column, so
 * an "unread dot" is not computable and is not faked here. That is the honest
 * gap between this and Follow Up Boss; closing it needs a schema column, not a
 * client-side guess.
 *
 * Channel tabs map 1:1 to `Communication.channel` (`email` | `sms` | `voice`).
 * `all` is the unfiltered slice.
 */

export type InboxChannel = 'all' | 'email' | 'sms' | 'voice';

export interface CommunicationFact {
  id: string;
  contactId: string;
  /** Display fields for the thread header — joined from Contact by the API. */
  contactFirstName: string | null;
  contactLastName: string | null;
  channel: string;
  direction: string;
  subject: string | null;
  body: string;
  status: string;
  sentAt: Date | string;
}

export interface InboxThread {
  contactId: string;
  contactName: string;
  /** Most recent message — drives sort order and the preview line. */
  lastAt: string;
  lastChannel: string;
  lastDirection: string;
  lastStatus: string;
  lastPreview: string;
  messageCount: number;
  /** Per-channel counts for the row meta (email 3 · sms 1). */
  channelCounts: Record<string, number>;
  /** Messages in the thread, newest first. */
  messages: Array<{
    id: string;
    channel: string;
    direction: string;
    subject: string | null;
    body: string;
    status: string;
    sentAt: string;
  }>;
}

function toDate(value: Date | string): Date {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? new Date(0) : d;
}

function preview(body: string, max = 120): string {
  const s = body.replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function contactName(first: string | null, last: string | null): string {
  const s = [first, last].filter(Boolean).join(' ').trim();
  return s !== '' ? s : 'Unknown contact';
}

/** True when `channel` is a tab we expose. Unknown values are rejected, not guessed. */
export function isKnownChannel(channel: string): channel is Exclude<InboxChannel, 'all'> {
  return channel === 'email' || channel === 'sms' || channel === 'voice';
}

/**
 * Group messages into per-contact threads (newest thread first, newest message
 * first inside each). `channelFilter` of `all` returns every thread.
 */
export function buildInboxThreads(
  messages: CommunicationFact[],
  channelFilter: InboxChannel = 'all'
): InboxThread[] {
  const filtered =
    channelFilter === 'all'
      ? messages
      : messages.filter((m) => isKnownChannel(m.channel) && m.channel === channelFilter);

  const byContact = new Map<string, CommunicationFact[]>();
  for (const m of filtered) {
    const list = byContact.get(m.contactId);
    if (list) list.push(m);
    else byContact.set(m.contactId, [m]);
  }

  const threads: InboxThread[] = [];
  for (const [contactId, list] of byContact) {
    const sorted = [...list].sort((a, b) => toDate(b.sentAt).getTime() - toDate(a.sentAt).getTime());
    const newest = sorted[0];

    const channelCounts: Record<string, number> = {};
    for (const m of sorted) {
      channelCounts[m.channel] = (channelCounts[m.channel] ?? 0) + 1;
    }

    threads.push({
      contactId,
      contactName: contactName(newest.contactFirstName, newest.contactLastName),
      lastAt: toDate(newest.sentAt).toISOString(),
      lastChannel: newest.channel,
      lastDirection: newest.direction,
      lastStatus: newest.status,
      lastPreview: preview(newest.body),
      messageCount: sorted.length,
      channelCounts,
      messages: sorted.map((m) => ({
        id: m.id,
        channel: m.channel,
        direction: m.direction,
        subject: m.subject,
        body: m.body,
        status: m.status,
        sentAt: toDate(m.sentAt).toISOString(),
      })),
    });
  }

  threads.sort((a, b) => toDate(b.lastAt).getTime() - toDate(a.lastAt).getTime());
  return threads;
}

/** Tab labels for the inbox channel filter row. */
export const CHANNEL_TABS: Array<{ id: InboxChannel; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'email', label: 'Email' },
  { id: 'sms', label: 'SMS' },
  { id: 'voice', label: 'Calls' },
];
