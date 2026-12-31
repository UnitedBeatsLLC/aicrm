import { describe, it, expect } from 'vitest';
import {
  DEFAULT_PIPELINE_STAGES,
  escapeCsvCell,
  isValidHexColor,
  parseCampaignPatch,
  parseCsvLine,
  parseLeadPatch,
  parseLeadStatusStrict,
  parseLinkCreate,
  parseMilestoneCreate,
  parseMilestonePatch,
  parseOfferCreate,
  parseOfferPatch,
  parseOptionalNonNegativeNumber,
  parsePipelineCreate,
  parsePropertyCreate,
  parsePropertyPatch,
  parseSecretCreate,
  parseTagList,
  parseTaskCreate,
  parseTaskDueDate,
  parseTaskPatch,
  parseTransactionCreate,
  parseTransactionPatch,
  parseWorkflowCreate,
  parseWorkflowPatch,
  parseWorkflowTest,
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

describe('property, campaign, secret, and link validation helpers', () => {
  it('validates property create/patch including decimal lotSize and strict enums', () => {
    const created = parsePropertyCreate({
      address: '  123 Main St  ',
      city: ' Detroit ',
      state: ' MI ',
      propertyType: 'condo',
      status: 'pending',
      lotSize: 0.35,
      bathrooms: 2.5,
      bedrooms: 3,
      squareFeet: 1850,
    });
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.value.address).toBe('123 Main St');
      expect(created.value.lotSize).toBe(0.35);
      expect(created.value.status).toBe('pending');
      expect(created.value.propertyType).toBe('condo');
    }
    expect(parsePropertyCreate({ address: '1 A', city: 'Detroit', state: 'MI', lotSize: 0.42 }).ok).toBe(true);
    expect(parsePropertyCreate({ address: '1 A', city: 'Detroit', state: 'MI', propertyType: 'castle' }).ok).toBe(false);
    expect(parsePropertyCreate({ address: '1 A', city: 'Detroit', state: 'MI', status: 'bogus' }).ok).toBe(false);

    expect(parsePropertyPatch({ lotSize: 0.75, status: 'sold' })).toEqual({
      ok: true,
      value: { lotSize: 0.75, status: 'sold' },
    });
    expect(parsePropertyPatch({ brokerageId: 'evil' }).ok).toBe(false);
    expect(parsePropertyPatch({}).ok).toBe(false);
  });

  it('enforces actual Campaign schema columns on parseCampaignPatch', () => {
    expect(parseCampaignPatch({ name: 'Spring Buyers', status: 'ACTIVE' })).toEqual({
      ok: true,
      value: { name: 'Spring Buyers', status: 'ACTIVE' },
    });
    expect(parseCampaignPatch({ description: 'not a column' }).ok).toBe(false);
    expect(parseCampaignPatch({ startDate: '2026-01-01' }).ok).toBe(false);
    expect(parseCampaignPatch({ status: 'active' })).toEqual({ ok: true, value: { status: 'ACTIVE' } });
    expect(parseCampaignPatch({ status: 'ARCHIVED' }).ok).toBe(false);
  });

  it('validates secret creation and blocks javascript: URLs in trigger links', () => {
    expect(
      parseSecretCreate({ category: 'api_key', label: 'Resend', value: 're_123', metadata: { env: 'prod' } })
    ).toEqual({
      ok: true,
      value: { category: 'api_key', label: 'Resend', value: 're_123', metadata: { env: 'prod' } },
    });
    expect(parseSecretCreate({ category: 'bad', label: 'X', value: 'v' }).ok).toBe(false);
    expect(parseLinkCreate({ label: 'Listing flyer', url: 'https://example.com/flyer' }).ok).toBe(true);
    expect(parseLinkCreate({ label: 'XSS', url: 'javascript:alert(1)' }).ok).toBe(false);
    expect(parseLinkCreate({ label: 'File', url: 'file:///etc/passwd' }).ok).toBe(false);
  });
});

describe('transaction, milestone, offer, and workflow validation helpers', () => {
  it('validates transaction create and patch fields including commission bounds and dates', () => {
    const created = parseTransactionCreate({
      propertyId: 'prop-1',
      salePrice: 425000,
      contractDate: '2026-12-20',
      closeDate: '2027-01-20',
      commissionPercent: 2.5,
      commissionAmount: 10625,
      notes: '  Standard inspection contingency  ',
    });
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.value.status).toBe('under_contract');
      expect(created.value.salePrice).toBe(425000);
      expect(created.value.commissionPercent).toBe(2.5);
      expect(created.value.notes).toBe('Standard inspection contingency');
      expect(created.value.contractDate?.toISOString().startsWith('2026-12-20')).toBe(true);
    }
    expect(parseTransactionCreate({ salePrice: -1 }).ok).toBe(false);
    expect(parseTransactionCreate({ commissionPercent: 150 }).ok).toBe(false);
    expect(parseTransactionCreate({ contractDate: 'not-a-date' }).ok).toBe(false);
    expect(parseTransactionPatch({ status: 'closed', notes: null })).toEqual({
      ok: true,
      value: { status: 'closed', notes: null },
    });
    expect(parseTransactionPatch({}).ok).toBe(false);
    expect(parseTransactionPatch({ status: 'unknown' }).ok).toBe(false);
  });

  it('validates milestone create and patch including strict boolean completed', () => {
    expect(parseMilestoneCreate({ label: ' Home inspection ', order: 1, dueDate: '2027-01-05' }).ok).toBe(true);
    expect(parseMilestoneCreate({ label: '   ' }).ok).toBe(false);
    expect(parseMilestoneCreate({ label: 'Appraisal', order: -1 }).ok).toBe(false);
    expect(parseMilestonePatch({ completed: true, label: ' Title search ' })).toEqual({
      ok: true,
      value: { completed: true, label: 'Title search' },
    });
    expect(parseMilestonePatch({ completed: 'false' }).ok).toBe(false);
    expect(parseMilestonePatch({}).ok).toBe(false);
  });

  it('validates offer create and patch including positive amount and counter fields', () => {
    const created = parseOfferCreate({
      propertyId: 'prop-1',
      amount: 410000,
      status: 'pending',
      terms: 'Conventional loan',
      offeredAt: '2026-12-30',
    });
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.value.amount).toBe(410000);
      expect(created.value.status).toBe('pending');
    }
    expect(parseOfferCreate({ propertyId: 'prop-1', amount: 0 }).ok).toBe(false);
    expect(parseOfferCreate({ propertyId: 'prop-1', amount: Number.NaN }).ok).toBe(false);
    expect(parseOfferCreate({ amount: 400000 }).ok).toBe(false);
    expect(parseOfferPatch({ status: 'countered', counterAmount: 420000, counterTerms: 'Close in 30 days' })).toEqual({
      ok: true,
      value: { status: 'countered', counterAmount: 420000, counterTerms: 'Close in 30 days' },
    });
    expect(parseOfferPatch({ counterAmount: null })).toEqual({
      ok: true,
      value: { counterAmount: null },
    });
    expect(parseOfferPatch({}).ok).toBe(false);
  });

  it('validates workflow create, patch, and test payloads', () => {
    const created = parseWorkflowCreate({
      name: 'Hot reply',
      triggerEvent: 'communication_received',
      triggerCondition: { field: 'body', operator: 'contains', value: 'yes' },
      actions: [{ type: 'update_lead_stage', status: 'hot' }],
    });
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.value.status).toBe('active');
      expect(created.value.actions).toEqual([{ type: 'update_lead_stage', status: 'hot' }]);
    }
    expect(parseWorkflowCreate({ name: 'X', triggerEvent: 'bad_event', actions: [{ type: 'create_task' }] }).ok).toBe(false);
    expect(parseWorkflowCreate({ name: 'X', triggerEvent: 'lead_created', actions: [] }).ok).toBe(false);
    expect(
      parseWorkflowCreate({
        name: 'Notify broker',
        triggerEvent: 'lead_created',
        actions: [{ type: 'notify', email: 'not-an-email' }],
      }).ok
    ).toBe(false);

    expect(parseWorkflowPatch({ status: 'paused' })).toEqual({ ok: true, value: { status: 'paused' } });
    expect(parseWorkflowPatch({ status: 'deleted' }).ok).toBe(false);
    expect(parseWorkflowPatch({}).ok).toBe(false);

    expect(
      parseWorkflowTest({ workflow: { triggerEvent: 'lead_created', data: { source: 'web' } } })
    ).toEqual({
      ok: true,
      value: { triggerEvent: 'lead_created', contactId: null, leadId: null, data: { source: 'web' } },
    });
    expect(parseWorkflowTest({}).ok).toBe(false);
    expect(parseWorkflowTest({ workflow: { triggerEvent: 'bogus' } }).ok).toBe(false);
  });
});
