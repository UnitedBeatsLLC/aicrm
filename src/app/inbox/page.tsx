'use client';
// S3 Unified inbox (v1) — every channel in one place, threaded per contact.
//
// Honest scope vs Follow Up Boss: `Communication` has no `readAt` column, so
// there is no unread dot here. Channel tabs are the schema's own channel values
// (email / sms / voice); threads group by contact. The rest of S3 (compose,
// social, web chat) needs delivery credentials and channels the schema does
// not record yet.

import React, { useMemo, useState } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import {
  Inbox, Mail, MessageSquare, Phone, ArrowLeft, ArrowUpRight, ArrowDownLeft,
  Loader2, AlertCircle,
} from 'lucide-react';
import {
  buildInboxThreads,
  CHANNEL_TABS,
  type InboxChannel,
  type CommunicationFact,
} from '@/lib/inbox/threads';

const CHANNEL_ICON: Record<string, React.ReactNode> = {
  email: <Mail className="w-3.5 h-3.5" />,
  sms: <MessageSquare className="w-3.5 h-3.5" />,
  voice: <Phone className="w-3.5 h-3.5" />,
};

const fetcher = async (url: string): Promise<{ messages?: CommunicationFact[] }> => {
  const res = await fetch(url);
  const body = (await res.json().catch(() => null)) as { messages?: CommunicationFact[]; error?: string } | null;
  if (!res.ok) {
    throw new Error(body?.error || `Failed to load conversations (${res.status})`);
  }
  return body ?? {};
};

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const now = Date.now();
  const diff = now - d.getTime();
  if (diff < 3600_000) {
    const mins = Math.max(1, Math.floor(diff / 60_000));
    return `${mins}m ago`;
  }
  if (diff < 86_400_000) return `${Math.floor(diff / 3600_000)}h ago`;
  return d.toLocaleDateString();
}

export default function InboxPage() {
  const [channel, setChannel] = useState<InboxChannel>('all');
  const [selected, setSelected] = useState<string | null>(null);

  const { data, error, isLoading, mutate } = useSWR<{ messages?: CommunicationFact[] }>(
    `/api/communications?channel=${encodeURIComponent(channel)}`,
    fetcher
  );

  const messages = useMemo(
    () => (Array.isArray(data?.messages) ? data.messages : []),
    [data]
  );

  const threads = useMemo(
    () => buildInboxThreads(messages, channel),
    [messages, channel]
  );

  const active = selected ? threads.find((t) => t.contactId === selected) ?? null : null;

  return (
    <div className="p-6 max-w-6xl">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Inbox className="w-6 h-6 text-primary" />
          Inbox
          {data?.messages != null && (
            <span className="text-sm font-normal text-muted-foreground ml-2">
              ({threads.length} {threads.length === 1 ? 'conversation' : 'conversations'})
            </span>
          )}
        </h1>
      </div>

      {/* Channel filter tabs — 1:1 with Communication.channel. */}
      <div className="flex items-center gap-1.5 mb-4 flex-wrap">
        {CHANNEL_TABS.map((t) => {
          const on = t.id === channel;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setChannel(t.id);
                setSelected(null);
              }}
              aria-pressed={on}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                on
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background text-foreground border-border hover:bg-muted'
              }`}
            >
              {CHANNEL_ICON[t.id]}
              {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-lg border border-destructive/40 bg-destructive/5 p-3 flex items-center justify-between gap-3 text-sm text-destructive">
          <span className="flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error instanceof Error ? error.message : 'Failed to load conversations.'}
          </span>
          <button
            type="button"
            onClick={() => void mutate()}
            className="rounded-md border border-destructive/40 px-2.5 py-1 text-xs font-medium hover:bg-destructive/10 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}
      {isLoading && !data && !error && (
        <p className="text-sm text-muted-foreground flex items-center gap-1.5">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading conversations…
        </p>
      )}

      {!isLoading && !error && data && threads.length === 0 && (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <Inbox className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm font-medium">No conversations yet</p>
          <p className="text-xs text-muted-foreground mt-1">
            {channel === 'all'
              ? 'Messages from email, SMS and calls will thread here per contact.'
              : `No ${channel === 'voice' ? 'calls' : channel} messages in this slice.`}
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        {/* Thread list */}
        <div className="rounded-lg border divide-y overflow-hidden">
          {threads.map((t) => {
            const on = t.contactId === selected;
            return (
              <button
                key={t.contactId}
                type="button"
                onClick={() => setSelected(t.contactId)}
                aria-pressed={on}
                aria-label={`Open conversation with ${t.contactName}`}
                className={`w-full text-left p-3 transition-colors cursor-pointer ${
                  on ? 'bg-primary/5' : 'hover:bg-muted/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm truncate">{t.contactName}</span>
                  <span className="text-[10px] text-muted-foreground shrink-0">
                    {formatWhen(t.lastAt)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground truncate mt-0.5">{t.lastPreview}</p>
                <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    {CHANNEL_ICON[t.lastChannel] ?? null}
                    {t.lastChannel}
                  </span>
                  <span>·</span>
                  <span>{t.messageCount} {t.messageCount === 1 ? 'msg' : 'msgs'}</span>
                  {Object.entries(t.channelCounts)
                    .filter(([c]) => c !== t.lastChannel)
                    .map(([c, n]) => (
                      <span key={c} className="inline-flex items-center gap-0.5">
                        {CHANNEL_ICON[c] ?? null}
                        {n}
                      </span>
                    ))}
                </div>
              </button>
            );
          })}
        </div>

        {/* Message pane */}
        <div className="rounded-lg border p-4 min-h-[320px]">
          {!active ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground">
              <Inbox className="w-8 h-8 mb-2" />
              <p className="text-sm">Select a conversation</p>
              <p className="text-xs mt-1">
                Threads are grouped per contact so nothing gets lost across channels.
              </p>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="font-semibold text-sm">{active.contactName}</h2>
                  <p className="text-xs text-muted-foreground">
                    {active.messageCount} messages · last {formatWhen(active.lastAt)}
                  </p>
                </div>
                <Link
                  href={`/contacts/${encodeURIComponent(active.contactId)}`}
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  Open contact <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="space-y-2">
                {active.messages.map((m) => {
                  const inbound = m.direction === 'inbound';
                  return (
                    <div
                      key={m.id}
                      className={`rounded-md border p-2.5 text-xs ${
                        inbound ? 'bg-muted/40' : 'bg-background'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
                        {CHANNEL_ICON[m.channel] ?? null}
                        <span>{m.channel}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-0.5">
                          {inbound ? (
                            <ArrowDownLeft className="w-3 h-3" />
                          ) : (
                            <ArrowUpRight className="w-3 h-3" />
                          )}
                          {m.direction}
                        </span>
                        <span>·</span>
                        <span>{formatWhen(m.sentAt)}</span>
                        {m.status && m.status !== 'sent' && (
                          <span className="ml-auto">{m.status}</span>
                        )}
                      </div>
                      {m.subject && <p className="font-medium mb-0.5">{m.subject}</p>}
                      <p className="whitespace-pre-wrap">{m.body}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => window.history.back()}
        className="mt-4 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
      >
        <ArrowLeft className="w-3 h-3" /> Back
      </button>
    </div>
  );
}
