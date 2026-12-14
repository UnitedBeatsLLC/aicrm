import { describe, it, expect } from 'vitest';
import {
  buildInboxThreads,
  isKnownChannel,
  CHANNEL_TABS,
  type CommunicationFact,
} from './threads';

const AS_OF = new Date('2026-12-12T12:00:00.000Z');

function msg(over: Partial<CommunicationFact> & { id: string; contactId: string }): CommunicationFact {
  return {
    contactFirstName: 'Ann',
    contactLastName: 'Lee',
    channel: 'sms',
    direction: 'outbound',
    subject: null,
    body: 'hello',
    status: 'sent',
    sentAt: AS_OF,
    ...over,
  };
}

describe('isKnownChannel', () => {
  it('accepts the schema channel values only', () => {
    expect(isKnownChannel('email')).toBe(true);
    expect(isKnownChannel('sms')).toBe(true);
    expect(isKnownChannel('voice')).toBe(true);
    expect(isKnownChannel('social')).toBe(false);
    expect(isKnownChannel('')).toBe(false);
    expect(isKnownChannel('EMAIL')).toBe(false);
  });
});

describe('buildInboxThreads', () => {
  it('groups messages into one thread per contact', () => {
    const threads = buildInboxThreads([
      msg({ id: 'm1', contactId: 'c1', sentAt: AS_OF }),
      msg({ id: 'm2', contactId: 'c1', sentAt: AS_OF, body: 'second' }),
      msg({ id: 'm3', contactId: 'c2', contactFirstName: 'Bob', contactLastName: 'Ng' }),
    ]);
    expect(threads).toHaveLength(2);
    const c1 = threads.find((t) => t.contactId === 'c1')!;
    expect(c1.messageCount).toBe(2);
  });

  it('sorts threads by most recent message and messages newest-first', () => {
    const older = new Date(AS_OF.getTime() - 86_400_000);
    const threads = buildInboxThreads([
      msg({ id: 'old', contactId: 'c1', sentAt: older }),
      msg({ id: 'new', contactId: 'c2', sentAt: AS_OF }),
    ]);
    expect(threads[0].contactId).toBe('c2');
    expect(threads[1].messages[0].id).toBe('old');
  });

  it('filters by channel tab and drops unknown-channel messages when filtering', () => {
    const input = [
      msg({ id: 'e1', contactId: 'c1', channel: 'email' }),
      msg({ id: 's1', contactId: 'c1', channel: 'sms' }),
      msg({ id: 'x1', contactId: 'c1', channel: 'pigeon' }),
    ];
    const all = buildInboxThreads(input, 'all');
    expect(all[0].messageCount).toBe(3);

    const sms = buildInboxThreads(input, 'sms');
    expect(sms[0].messageCount).toBe(1);
    expect(sms[0].messages[0].id).toBe('s1');
  });

  it('does not invent unread tracking — no read state in the thread', () => {
    const t = buildInboxThreads([msg({ id: 'm1', contactId: 'c1' })])[0];
    const bag = t as unknown as Record<string, unknown>;
    expect(bag.unread).toBeUndefined();
    expect(bag.readAt).toBeUndefined();
  });

  it('uses the newest message for preview, name, and channelCounts', () => {
    const older = new Date(AS_OF.getTime() - 60_000);
    const t = buildInboxThreads([
      msg({ id: 'a', contactId: 'c1', body: 'first body', channel: 'email', sentAt: older }),
      msg({ id: 'b', contactId: 'c1', body: 'latest body', channel: 'sms', sentAt: AS_OF }),
    ])[0];
    expect(t.lastPreview).toContain('latest body');
    expect(t.lastChannel).toBe('sms');
    expect(t.channelCounts).toEqual({ email: 1, sms: 1 });
  });

  it('falls back to "Unknown contact" when both name parts are empty', () => {
    const t = buildInboxThreads([
      msg({ id: 'm', contactId: 'c1', contactFirstName: null, contactLastName: null }),
    ])[0];
    expect(t.contactName).toBe('Unknown contact');
  });

  it('truncates long previews', () => {
    const t = buildInboxThreads([
      msg({ id: 'm', contactId: 'c1', body: 'x'.repeat(300) }),
    ])[0];
    expect(t.lastPreview.length).toBeLessThanOrEqual(120);
    expect(t.lastPreview.endsWith('…')).toBe(true);
  });

  it('returns an empty list for no messages', () => {
    expect(buildInboxThreads([])).toEqual([]);
    expect(buildInboxThreads([], 'email')).toEqual([]);
  });

  it('exposes the four channel tabs with All first', () => {
    expect(CHANNEL_TABS.map((t) => t.id)).toEqual(['all', 'email', 'sms', 'voice']);
    expect(CHANNEL_TABS[3].label).toBe('Calls');
  });
});
