import { describe, it, expect } from 'vitest';
import {
  DEFAULT_PIPELINE_STAGES,
  escapeCsvCell,
  isValidHexColor,
  parseCsvLine,
  parseLeadPatch,
  parseLeadStatusStrict,
  parseOptionalNonNegativeNumber,
  parsePipelineCreate,
  parseTagList,
  parseTaskCreate,
  parseTaskDueDate,
  parseTaskPatch,
  splitCsvLines,
  stripCsvBom,
} from './validate';

describe('lead validation helpers', () => {
  it('validates lead status against allowed enum values', () => {
    expect(parseLeadStatusStrict('hot')).toEqual({ ok: true, value: 'hot' });
    expect(parseLeadStatusStrict(' CLOSED_WON ')).toEqual({ ok: true, value: 'closed_won' });
    expect(parseLeadStatusStrict('invalid').ok).toBe(false);
    expect(parseLeadStatusStrict(42).ok).toBe(false);
  });

  it('parses valid lead patch and rejects invalid fields', () => {
    expect(parseLeadPatch({ status: 'active', score: 85, stageId: 'st-1' })).toEqual({
      ok: true,
      value: { status: 'active', score: 85, stageId: 'st-1' },
    });
    expect(parseLeadPatch({ stageId: null, notes: 'Called buyer' })).toEqual({
      ok: true,
      value: { stageId: null, notes: 'Called buyer' },
    });
    expect(parseLeadPatch({}).ok).toBe(false);
    expect(parseLeadPatch({ status: 'bogus' }).ok).toBe(false);
    expect(parseLeadPatch({ score: 150 }).ok).toBe(false);
    expect(parseLeadPatch({ score: 4.5 }).ok).toBe(false);
    expect(parseLeadPatch({ stageId: '' }).ok).toBe(false);
  });
});

describe('pipeline validation helpers', () => {
  it('validates 6-digit hex colors', () => {
    expect(isValidHexColor('#2563eb')).toBe(true);
    expect(isValidHexColor('#ABCDEF')).toBe(true);
    expect(isValidHexColor('#fff')).toBe(false);
    expect(isValidHexColor('blue')).toBe(false);
  });

  it('parses pipeline creation payload and normalizes stages', () => {
    expect(parsePipelineCreate({ name: '  Buyer Pipeline  ', stages: DEFAULT_PIPELINE_STAGES })).toMatchObject({
      ok: true,
      value: { name: 'Buyer Pipeline' },
    });
    const withColor = parsePipelineCreate({
      name: 'Listings',
      stages: [{ name: ' Listed ', color: '#10B981' }],
    });
    expect(withColor).toEqual({
      ok: true,
      value: { name: 'Listings', stages: [{ name: 'Listed', color: '#10b981' }] },
    });
    expect(parsePipelineCreate({ name: '   ' }).ok).toBe(false);
    expect(parsePipelineCreate({ name: 'X', stages: 'not-an-array' }).ok).toBe(false);
    expect(parsePipelineCreate({ name: 'X', stages: [{ name: '' }] }).ok).toBe(false);
    expect(parsePipelineCreate({ name: 'X', stages: [{ name: 'New', color: 'red' }] }).ok).toBe(false);
  });
});

describe('task validation helpers', () => {
  it('parses task creation and rejects invalid dates or enums', () => {
    const parsed = parseTaskCreate({
      title: '  Follow up with Sarah  ',
      description: '  Send comps  ',
      dueDate: '2026-12-31T18:00:00Z',
      priority: 'high',
      type: 'call',
      contactId: 'c-1',
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.title).toBe('Follow up with Sarah');
      expect(parsed.value.description).toBe('Send comps');
      expect(parsed.value.priority).toBe('high');
      expect(parsed.value.type).toBe('call');
      expect(parsed.value.contactId).toBe('c-1');
      expect(parsed.value.dueDate?.toISOString()).toBe('2026-12-31T18:00:00.000Z');
    }

    expect(parseTaskCreate({ title: '   ' }).ok).toBe(false);
    expect(parseTaskCreate({ title: 'Call', dueDate: 'not-a-date' }).ok).toBe(false);
    expect(parseTaskCreate({ title: 'Call', priority: 'critical' }).ok).toBe(false);
    expect(parseTaskCreate({ title: 'Call', type: 'fax' }).ok).toBe(false);
  });

  it('parses task patches including unlinking contact and rejects invalid fields', () => {
    expect(parseTaskPatch({ status: 'completed', contactId: null })).toEqual({
      ok: true,
      value: { status: 'completed', contactId: null },
    });
    expect(parseTaskPatch({}).ok).toBe(false);
    expect(parseTaskPatch({ title: '   ' }).ok).toBe(false);
    expect(parseTaskPatch({ status: 'archived' }).ok).toBe(false);
    expect(parseTaskDueDate('invalid-date').ok).toBe(false);
    expect(parseTaskDueDate(null)).toEqual({ ok: true, value: null });
  });
});

describe('CSV import and export helpers', () => {
  it('strips UTF-8 BOM and handles Windows CRLF line endings', () => {
    const csv = '\uFEFFFirst Name,Last Name\r\nJane,Doe\r\n\r\nJohn,Smith\r\n';
    expect(stripCsvBom(csv).startsWith('First Name')).toBe(true);
    expect(splitCsvLines(csv)).toEqual(['First Name,Last Name', 'Jane,Doe', 'John,Smith']);
  });

  it('parses quoted fields including escaped double quotes', () => {
    expect(parseCsvLine('"Smith, ""Jr""",Jane,"buyer|vip"')).toEqual([
      'Smith, "Jr"',
      'Jane',
      'buyer|vip',
    ]);
  });

  it('parses both JSON array tags and pipe/comma-separated exported tags', () => {
    expect(parseTagList('["buyer", "VIP", "buyer"]')).toEqual(['buyer', 'VIP']);
    expect(parseTagList('buyer|first-time-buyer|VIP|vip')).toEqual(['buyer', 'first-time-buyer', 'VIP']);
    expect(parseTagList('  ')).toEqual([]);
  });

  it('parses optional non-negative currency and number fields cleanly', () => {
    expect(parseOptionalNonNegativeNumber('')).toEqual({ ok: true, value: null });
    expect(parseOptionalNonNegativeNumber('$350,000')).toEqual({ ok: true, value: 350000 });
    expect(parseOptionalNonNegativeNumber('abc').ok).toBe(false);
    expect(parseOptionalNonNegativeNumber('-10').ok).toBe(false);
  });

  it('neutralizes CSV formula injection while preserving normal phone numbers', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('@cmd')).toBe("'@cmd");
    expect(escapeCsvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(escapeCsvCell('-2+3')).toBe("'-2+3");
    expect(escapeCsvCell('+1 (555) 019-2000')).toBe('+1 (555) 019-2000');
    expect(escapeCsvCell('Smith, "Jr"')).toBe('"Smith, ""Jr"""');
    expect(escapeCsvCell(null)).toBe('');
  });
});
