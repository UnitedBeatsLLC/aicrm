import { LEAD_STATUSES, type LeadStatus } from '@/lib/contacts/query';

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUSES = ['pending', 'in_progress', 'completed', 'cancelled'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_TYPES = ['call', 'email', 'meeting', 'showing', 'follow_up', 'other'] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const DEFAULT_PIPELINE_STAGES: ReadonlyArray<{ name: string; color: string }> = [
  { name: 'New Lead', color: '#6b7280' },
  { name: 'Contacted', color: '#3b82f6' },
  { name: 'Showing Scheduled', color: '#8b5cf6' },
  { name: 'Offer Made', color: '#f59e0b' },
  { name: 'Negotiation', color: '#ef4444' },
  { name: 'Closed Won', color: '#10b981' },
  { name: 'Closed Lost', color: '#6b7280' },
];

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
const SAFE_PHONE_RE = /^\+?[0-9\s().-]+$/;
const FORMULA_PREFIX_RE = /^[=@\t\r]/;

export function isValidHexColor(raw: unknown): raw is string {
  return typeof raw === 'string' && HEX_COLOR_RE.test(raw.trim());
}

export function isValidRouteId(id: unknown): id is string {
  return typeof id === 'string' && id.trim().length > 0 && id.length <= 128;
}

export function parseLeadStatusStrict(raw: unknown): ValidationResult<LeadStatus> {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Lead status must be a string' };
  }
  const trimmed = raw.trim().toLowerCase();
  if (!(LEAD_STATUSES as readonly string[]).includes(trimmed)) {
    return {
      ok: false,
      error: `Invalid lead status '${raw}'. Expected one of: ${LEAD_STATUSES.join(', ')}`,
    };
  }
  return { ok: true, value: trimmed as LeadStatus };
}

export interface ParsedLeadPatch {
  status?: LeadStatus;
  stageId?: string | null;
  pipelineId?: string | null;
  score?: number;
  notes?: string | null;
}

export function parseLeadPatch(raw: unknown): ValidationResult<ParsedLeadPatch> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const body = raw as Record<string, unknown>;
  const out: ParsedLeadPatch = {};

  if ('status' in body && body.status !== undefined) {
    const parsedStatus = parseLeadStatusStrict(body.status);
    if (!parsedStatus.ok) return parsedStatus;
    out.status = parsedStatus.value;
  }

  if ('stageId' in body && body.stageId !== undefined) {
    if (body.stageId === null) {
      out.stageId = null;
    } else if (typeof body.stageId === 'string' && body.stageId.trim() !== '') {
      out.stageId = body.stageId.trim();
    } else {
      return { ok: false, error: 'stageId must be a non-empty string or null' };
    }
  }

  if ('pipelineId' in body && body.pipelineId !== undefined) {
    if (body.pipelineId === null) {
      out.pipelineId = null;
    } else if (typeof body.pipelineId === 'string' && body.pipelineId.trim() !== '') {
      out.pipelineId = body.pipelineId.trim();
    } else {
      return { ok: false, error: 'pipelineId must be a non-empty string or null' };
    }
  }

  if ('score' in body && body.score !== undefined) {
    if (typeof body.score !== 'number' || !Number.isInteger(body.score) || body.score < 0 || body.score > 100) {
      return { ok: false, error: 'score must be an integer between 0 and 100' };
    }
    out.score = body.score;
  }

  if ('notes' in body && body.notes !== undefined) {
    if (body.notes === null) {
      out.notes = null;
    } else if (typeof body.notes === 'string') {
      const trimmed = body.notes.trim();
      out.notes = trimmed ? trimmed : null;
    } else {
      return { ok: false, error: 'notes must be a string or null' };
    }
  }

  const hasAny =
    out.status !== undefined ||
    out.stageId !== undefined ||
    out.pipelineId !== undefined ||
    out.score !== undefined ||
    Boolean(out.notes);

  if (!hasAny) {
    return { ok: false, error: 'No valid fields to update' };
  }

  return { ok: true, value: out };
}

export interface ParsedPipelineStageInput {
  name: string;
  color: string;
}

export interface ParsedPipelineCreate {
  name: string;
  stages: ParsedPipelineStageInput[];
}

export function parsePipelineCreate(raw: unknown): ValidationResult<ParsedPipelineCreate> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const body = raw as Record<string, unknown>;

  if (typeof body.name !== 'string' || !body.name.trim()) {
    return { ok: false, error: 'Pipeline name is required' };
  }
  const name = body.name.trim();
  if (name.length > 120) {
    return { ok: false, error: 'Pipeline name must be 120 characters or fewer' };
  }

  const rawStages = body.stages === undefined ? [] : body.stages;
  if (!Array.isArray(rawStages)) {
    return { ok: false, error: 'stages must be an array' };
  }
  if (rawStages.length > 50) {
    return { ok: false, error: 'A pipeline cannot have more than 50 stages' };
  }

  const stages: ParsedPipelineStageInput[] = [];
  for (let i = 0; i < rawStages.length; i++) {
    const item = rawStages[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: `Stage ${i + 1} must be an object` };
    }
    const rec = item as Record<string, unknown>;
    if (typeof rec.name !== 'string' || !rec.name.trim()) {
      return { ok: false, error: `Stage ${i + 1} requires a non-empty name` };
    }
    let color = '#6b7280';
    if (rec.color !== undefined && rec.color !== null && rec.color !== '') {
      if (!isValidHexColor(rec.color)) {
        return { ok: false, error: `Stage ${i + 1} color must be a 6-digit hex color (e.g. #2563eb)` };
      }
      color = rec.color.trim().toLowerCase();
    }
    stages.push({ name: rec.name.trim(), color });
  }

  return { ok: true, value: { name, stages } };
}

export function parseTaskDueDate(raw: unknown): ValidationResult<Date | null> {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: null };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: 'dueDate must be an ISO date string or null' };
  }
  const parsed = new Date(raw.trim());
  if (Number.isNaN(parsed.getTime())) {
    return { ok: false, error: 'Invalid due date' };
  }
  return { ok: true, value: parsed };
}

export interface ParsedTaskCreate {
  title: string;
  description: string | null;
  dueDate: Date | null;
  priority: TaskPriority;
  type: TaskType;
  contactId: string | null;
}

export function parseTaskCreate(raw: unknown): ValidationResult<ParsedTaskCreate> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const body = raw as Record<string, unknown>;

  if (typeof body.title !== 'string' || !body.title.trim()) {
    return { ok: false, error: 'Task title is required' };
  }
  const title = body.title.trim();
  if (title.length > 200) {
    return { ok: false, error: 'Task title must be 200 characters or fewer' };
  }

  let description: string | null = null;
  if (body.description !== undefined && body.description !== null) {
    if (typeof body.description !== 'string') {
      return { ok: false, error: 'description must be a string or null' };
    }
    const trimmed = body.description.trim();
    description = trimmed ? trimmed : null;
  }

  const parsedDue = parseTaskDueDate(body.dueDate);
  if (!parsedDue.ok) return parsedDue;

  let priority: TaskPriority = 'medium';
  if (body.priority !== undefined && body.priority !== null && body.priority !== '') {
    if (typeof body.priority !== 'string' || !(TASK_PRIORITIES as readonly string[]).includes(body.priority)) {
      return { ok: false, error: `Invalid priority. Expected one of: ${TASK_PRIORITIES.join(', ')}` };
    }
    priority = body.priority as TaskPriority;
  }

  let type: TaskType = 'follow_up';
  if (body.type !== undefined && body.type !== null && body.type !== '') {
    if (typeof body.type !== 'string' || !(TASK_TYPES as readonly string[]).includes(body.type)) {
      return { ok: false, error: `Invalid task type. Expected one of: ${TASK_TYPES.join(', ')}` };
    }
    type = body.type as TaskType;
  }

  let contactId: string | null = null;
  if (body.contactId !== undefined && body.contactId !== null && body.contactId !== '') {
    if (typeof body.contactId !== 'string') {
      return { ok: false, error: 'contactId must be a string or null' };
    }
    contactId = body.contactId.trim() || null;
  }

  return {
    ok: true,
    value: {
      title,
      description,
      dueDate: parsedDue.value,
      priority,
      type,
      contactId,
    },
  };
}

export interface ParsedTaskPatch {
  title?: string;
  description?: string | null;
  dueDate?: Date | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  type?: TaskType;
  contactId?: string | null;
}

export function parseTaskPatch(raw: unknown): ValidationResult<ParsedTaskPatch> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const body = raw as Record<string, unknown>;
  const out: ParsedTaskPatch = {};

  if ('title' in body && body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      return { ok: false, error: 'Task title cannot be empty' };
    }
    const trimmed = body.title.trim();
    if (trimmed.length > 200) {
      return { ok: false, error: 'Task title must be 200 characters or fewer' };
    }
    out.title = trimmed;
  }

  if ('description' in body && body.description !== undefined) {
    if (body.description === null) {
      out.description = null;
    } else if (typeof body.description === 'string') {
      const trimmed = body.description.trim();
      out.description = trimmed ? trimmed : null;
    } else {
      return { ok: false, error: 'description must be a string or null' };
    }
  }

  if ('dueDate' in body && body.dueDate !== undefined) {
    const parsedDue = parseTaskDueDate(body.dueDate);
    if (!parsedDue.ok) return parsedDue;
    out.dueDate = parsedDue.value;
  }

  if ('priority' in body && body.priority !== undefined) {
    if (typeof body.priority !== 'string' || !(TASK_PRIORITIES as readonly string[]).includes(body.priority)) {
      return { ok: false, error: `Invalid priority. Expected one of: ${TASK_PRIORITIES.join(', ')}` };
    }
    out.priority = body.priority as TaskPriority;
  }

  if ('status' in body && body.status !== undefined) {
    if (typeof body.status !== 'string' || !(TASK_STATUSES as readonly string[]).includes(body.status)) {
      return { ok: false, error: `Invalid status. Expected one of: ${TASK_STATUSES.join(', ')}` };
    }
    out.status = body.status as TaskStatus;
  }

  if ('type' in body && body.type !== undefined) {
    if (typeof body.type !== 'string' || !(TASK_TYPES as readonly string[]).includes(body.type)) {
      return { ok: false, error: `Invalid task type. Expected one of: ${TASK_TYPES.join(', ')}` };
    }
    out.type = body.type as TaskType;
  }

  if ('contactId' in body && body.contactId !== undefined) {
    if (body.contactId === null || body.contactId === '') {
      out.contactId = null;
    } else if (typeof body.contactId === 'string') {
      const trimmed = body.contactId.trim();
      out.contactId = trimmed ? trimmed : null;
    } else {
      return { ok: false, error: 'contactId must be a string or null' };
    }
  }

  if (Object.keys(out).length === 0) {
    return { ok: false, error: 'No valid fields to update' };
  }

  return { ok: true, value: out };
}

export function stripCsvBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

export function splitCsvLines(text: string): string[] {
  return stripCsvBom(text)
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '');
}

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Parse tag lists from either JSON arrays (`["buyer","vip"]`) or
 * pipe/comma-separated strings (`buyer|vip`, matching GET /api/contacts/export).
 */
export function parseTagList(raw: string | undefined): string[] {
  if (!raw || !raw.trim()) return [];
  const trimmed = raw.trim();

  let candidates: unknown[];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      candidates = Array.isArray(parsed) ? parsed : [];
    } catch {
      candidates = trimmed.split(/[|,]/);
    }
  } else {
    candidates = trimmed.split(/[|,]/);
  }

  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of candidates) {
    if (typeof item !== 'string') continue;
    const name = item.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

export function parseOptionalNonNegativeNumber(
  raw: string | undefined
): ValidationResult<number | null> {
  if (raw === undefined || raw.trim() === '') {
    return { ok: true, value: null };
  }
  const cleaned = raw.trim().replace(/[$,]/g, '');
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) {
    return { ok: false, error: `Invalid numeric value '${raw}'` };
  }
  return { ok: true, value: num };
}

/**
 * RFC-4180 CSV escaping with OWASP formula-injection neutralization.
 * Plain phone numbers like `+1 (555) 019-2000` are preserved without prefixing.
 */
export function escapeCsvCell(value: string | null | undefined): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  const startsWithFormula =
    FORMULA_PREFIX_RE.test(str) ||
    ((str.startsWith('+') || str.startsWith('-')) && !SAFE_PHONE_RE.test(str));

  if (startsWithFormula) {
    str = `'${str}`;
  }

  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const PROPERTY_STATUSES = [
  'active',
  'pending',
  'sold',
  'off_market',
  'expired',
  'canceled',
  'unconditional_withdraw',
  'conditional_withdraw',
] as const;
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];

export const PROPERTY_TYPES = [
  'single_family',
  'condo',
  'multi_family',
  'land',
  'commercial',
] as const;
export type PropertyTypeValue = (typeof PROPERTY_TYPES)[number];

export function parsePropertyStatusStrict(raw: unknown): ValidationResult<PropertyStatus> {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Property status must be a string' };
  }
  const trimmed = raw.trim();
  if (!(PROPERTY_STATUSES as readonly string[]).includes(trimmed)) {
    return {
      ok: false,
      error: `Invalid property status '${raw}'. Expected one of: ${PROPERTY_STATUSES.join(', ')}`,
    };
  }
  return { ok: true, value: trimmed as PropertyStatus };
}

export function parsePropertyTypeStrict(raw: unknown): ValidationResult<PropertyTypeValue> {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'propertyType must be a string' };
  }
  const trimmed = raw.trim();
  if (!(PROPERTY_TYPES as readonly string[]).includes(trimmed)) {
    return {
      ok: false,
      error: `Invalid propertyType '${raw}'. Expected one of: ${PROPERTY_TYPES.join(', ')}`,
    };
  }
  return { ok: true, value: trimmed as PropertyTypeValue };
}

export const USER_ROLES = ['agent', 'admin', 'brokerage_admin'] as const;
export type UserRoleValue = (typeof USER_ROLES)[number];

export const CAMPAIGN_STATUSES = ['DRAFT', 'ACTIVE', 'PAUSED'] as const;
export type CampaignStatusValue = (typeof CAMPAIGN_STATUSES)[number];

export const CAMPAIGN_STEP_TYPES = ['EMAIL', 'SMS', 'TASK'] as const;
export type CampaignStepTypeValue = (typeof CAMPAIGN_STEP_TYPES)[number];

export const SECRET_CATEGORY_VALUES = ['api_key', 'oauth', 'password', 'note', 'other'] as const;
export type SecretCategoryValue = (typeof SECRET_CATEGORY_VALUES)[number];

export const TRANSACTION_STATUSES = ['under_contract', 'closed', 'canceled'] as const;
export type TransactionStatusValue = (typeof TRANSACTION_STATUSES)[number];

export const OFFER_STATUSES = ['pending', 'countered', 'accepted', 'rejected', 'withdrawn'] as const;
export type OfferStatusValue = (typeof OFFER_STATUSES)[number];

export const WORKFLOW_STATUSES = ['active', 'paused'] as const;
export type WorkflowStatusValue = (typeof WORKFLOW_STATUSES)[number];

export const WORKFLOW_TRIGGER_EVENTS = [
  'communication_received',
  'lead_created',
  'lead_updated',
  'contact_created',
  'task_completed',
  'listing_status_changed',
] as const;
export type WorkflowTriggerEventValue = (typeof WORKFLOW_TRIGGER_EVENTS)[number];

export const WORKFLOW_CONDITION_OPERATORS = [
  'contains',
  'equals',
  'not_contains',
  'exists',
] as const;
export type WorkflowConditionOperatorValue = (typeof WORKFLOW_CONDITION_OPERATORS)[number];

export const WORKFLOW_ACTION_TYPES = [
  'update_lead_stage',
  'create_communication',
  'create_task',
  'add_activity',
  'notify',
  'ai_draft',
  'ai_analyze',
  'negotiation_advisor',
] as const;
export type WorkflowActionTypeValue = (typeof WORKFLOW_ACTION_TYPES)[number];

export function isPlainObject(raw: unknown): raw is Record<string, unknown> {
  return Boolean(raw) && typeof raw === 'object' && !Array.isArray(raw);
}

function parseOptionalNonNegativeInt(raw: unknown, field: string): ValidationResult<number | null> {
  if (raw === undefined || raw === null || raw === '') return { ok: true, value: null };
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw.trim()) : NaN;
  if (!Number.isInteger(num) || num < 0) {
    return { ok: false, error: `${field} must be a non-negative integer` };
  }
  return { ok: true, value: num };
}

function parseOptionalNonNegativeFloat(raw: unknown, field: string): ValidationResult<number | null> {
  if (raw === undefined || raw === null || raw === '') return { ok: true, value: null };
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw.trim()) : NaN;
  if (!Number.isFinite(num) || num < 0) {
    return { ok: false, error: `${field} must be a non-negative number` };
  }
  return { ok: true, value: num };
}

function parseOptionalPositiveFloat(raw: unknown, field: string): ValidationResult<number | null> {
  if (raw === undefined || raw === null || raw === '') return { ok: true, value: null };
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw.trim()) : NaN;
  if (!Number.isFinite(num) || num <= 0) {
    return { ok: false, error: `${field} must be a positive number` };
  }
  return { ok: true, value: num };
}

function parseNullableTrimmed(raw: unknown, field: string): ValidationResult<string | null> {
  if (raw === undefined || raw === null || raw === '') return { ok: true, value: null };
  if (typeof raw !== 'string') return { ok: false, error: `${field} must be a string or null` };
  const trimmed = raw.trim();
  return { ok: true, value: trimmed ? trimmed : null };
}

export function parseSafeOptionalDate(raw: unknown, field: string): ValidationResult<Date | null> {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: null };
  }
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, error: `${field} must be an ISO date string or null` };
  }
  const parsed = new Date(raw.trim());
  if (Number.isNaN(parsed.getTime())) {
    return { ok: false, error: `Invalid ${field}` };
  }
  return { ok: true, value: parsed };
}

export interface ParsedPropertyCreate {
  address: string;
  city: string;
  state: string;
  zip: string;
  mlsNumber: string | null;
  mlsProvider: string | null;
  propertyType: string;
  listPrice: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  squareFeet: number | null;
  lotSize: number | null;
  yearBuilt: number | null;
  description: string | null;
  status: PropertyStatus;
  listingAgentId: string | null;
  contactId: string | null;
  source: string;
  mlsStatus: string;
  listedDate: Date | null;
  soldDate: Date | null;
  soldPrice: number | null;
}

export function parsePropertyCreate(raw: unknown): ValidationResult<ParsedPropertyCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.address !== 'string' || !raw.address.trim()) {
    return { ok: false, error: 'Address is required' };
  }
  if (typeof raw.city !== 'string' || !raw.city.trim()) {
    return { ok: false, error: 'City is required' };
  }
  if (typeof raw.state !== 'string' || !raw.state.trim()) {
    return { ok: false, error: 'State is required' };
  }

  const zipRes = parseNullableTrimmed(raw.zip, 'zip');
  if (!zipRes.ok) return zipRes;
  const mlsNumberRes = parseNullableTrimmed(raw.mlsNumber, 'mlsNumber');
  if (!mlsNumberRes.ok) return mlsNumberRes;
  const mlsProviderRes = parseNullableTrimmed(raw.mlsProvider, 'mlsProvider');
  if (!mlsProviderRes.ok) return mlsProviderRes;
  const descriptionRes = parseNullableTrimmed(raw.description, 'description');
  if (!descriptionRes.ok) return descriptionRes;
  const listingAgentIdRes = parseNullableTrimmed(raw.listingAgentId, 'listingAgentId');
  if (!listingAgentIdRes.ok) return listingAgentIdRes;
  const contactIdRes = parseNullableTrimmed(raw.contactId, 'contactId');
  if (!contactIdRes.ok) return contactIdRes;
  const sourceRes = parseNullableTrimmed(raw.source, 'source');
  if (!sourceRes.ok) return sourceRes;

  let propertyType: string = 'single_family';
  if (raw.propertyType !== undefined && raw.propertyType !== null && raw.propertyType !== '') {
    const parsedType = parsePropertyTypeStrict(raw.propertyType);
    if (!parsedType.ok) return parsedType;
    propertyType = parsedType.value;
  }

  let status: PropertyStatus = 'active';
  if (raw.status !== undefined && raw.status !== null && raw.status !== '') {
    const parsedStatus = parsePropertyStatusStrict(raw.status);
    if (!parsedStatus.ok) return parsedStatus;
    status = parsedStatus.value;
  }

  const listPrice = parseOptionalNonNegativeFloat(raw.listPrice, 'listPrice');
  if (!listPrice.ok) return listPrice;
  const bedrooms = parseOptionalNonNegativeInt(raw.bedrooms, 'bedrooms');
  if (!bedrooms.ok) return bedrooms;
  const bathrooms = parseOptionalNonNegativeFloat(raw.bathrooms, 'bathrooms');
  if (!bathrooms.ok) return bathrooms;
  const squareFeet = parseOptionalNonNegativeInt(raw.squareFeet, 'squareFeet');
  if (!squareFeet.ok) return squareFeet;
  const lotSize = parseOptionalNonNegativeFloat(raw.lotSize, 'lotSize');
  if (!lotSize.ok) return lotSize;
  const yearBuilt = parseOptionalNonNegativeInt(raw.yearBuilt, 'yearBuilt');
  if (!yearBuilt.ok) return yearBuilt;
  const soldPrice = parseOptionalNonNegativeFloat(raw.soldPrice, 'soldPrice');
  if (!soldPrice.ok) return soldPrice;
  const listedDate = parseSafeOptionalDate(raw.listedDate, 'listedDate');
  if (!listedDate.ok) return listedDate;
  const soldDate = parseSafeOptionalDate(raw.soldDate, 'soldDate');
  if (!soldDate.ok) return soldDate;

  const mlsStatusRes = parseNullableTrimmed(raw.mlsStatus, 'mlsStatus');
  if (!mlsStatusRes.ok) return mlsStatusRes;

  return {
    ok: true,
    value: {
      address: raw.address.trim(),
      city: raw.city.trim(),
      state: raw.state.trim(),
      zip: zipRes.value ?? '',
      mlsNumber: mlsNumberRes.value,
      mlsProvider: mlsProviderRes.value,
      propertyType,
      listPrice: listPrice.value,
      bedrooms: bedrooms.value,
      bathrooms: bathrooms.value,
      squareFeet: squareFeet.value,
      lotSize: lotSize.value,
      yearBuilt: yearBuilt.value,
      description: descriptionRes.value,
      status,
      listingAgentId: listingAgentIdRes.value,
      contactId: contactIdRes.value,
      source: sourceRes.value ?? 'manual',
      mlsStatus: mlsStatusRes.value ?? status,
      listedDate: listedDate.value,
      soldDate: soldDate.value,
      soldPrice: soldPrice.value,
    },
  };
}

export interface ParsedPropertyPatch {
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  mlsNumber?: string | null;
  mlsProvider?: string | null;
  propertyType?: string;
  listPrice?: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  squareFeet?: number | null;
  lotSize?: number | null;
  yearBuilt?: number | null;
  description?: string | null;
  status?: PropertyStatus;
  listingAgentId?: string | null;
  contactId?: string | null;
  source?: string;
  mlsStatus?: string;
  listedDate?: Date | null;
  soldDate?: Date | null;
  soldPrice?: number | null;
}

export function parsePropertyPatch(raw: unknown): ValidationResult<ParsedPropertyPatch> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const out: ParsedPropertyPatch = {};

  for (const reqField of ['address', 'city', 'state'] as const) {
    if (reqField in raw && raw[reqField] !== undefined) {
      if (typeof raw[reqField] !== 'string' || !raw[reqField].trim()) {
        return { ok: false, error: `${reqField} must be a non-empty string` };
      }
      out[reqField] = raw[reqField].trim();
    }
  }

  if ('zip' in raw && raw.zip !== undefined) {
    const r = parseNullableTrimmed(raw.zip, 'zip');
    if (!r.ok) return r;
    out.zip = r.value ?? '';
  }
  for (const nullableField of ['mlsNumber', 'mlsProvider', 'description', 'listingAgentId', 'contactId'] as const) {
    if (nullableField in raw && raw[nullableField] !== undefined) {
      const r = parseNullableTrimmed(raw[nullableField], nullableField);
      if (!r.ok) return r;
      out[nullableField] = r.value;
    }
  }

  if ('propertyType' in raw && raw.propertyType !== undefined) {
    const parsedType = parsePropertyTypeStrict(raw.propertyType);
    if (!parsedType.ok) return parsedType;
    out.propertyType = parsedType.value;
  }

  if ('status' in raw && raw.status !== undefined) {
    const parsedStatus = parsePropertyStatusStrict(raw.status);
    if (!parsedStatus.ok) return parsedStatus;
    out.status = parsedStatus.value;
  }

  for (const floatField of ['listPrice', 'bathrooms', 'lotSize', 'soldPrice'] as const) {
    if (floatField in raw && raw[floatField] !== undefined) {
      const r = parseOptionalNonNegativeFloat(raw[floatField], floatField);
      if (!r.ok) return r;
      out[floatField] = r.value;
    }
  }
  for (const intField of ['bedrooms', 'squareFeet', 'yearBuilt'] as const) {
    if (intField in raw && raw[intField] !== undefined) {
      const r = parseOptionalNonNegativeInt(raw[intField], intField);
      if (!r.ok) return r;
      out[intField] = r.value;
    }
  }
  for (const dateField of ['listedDate', 'soldDate'] as const) {
    if (dateField in raw && raw[dateField] !== undefined) {
      const r = parseSafeOptionalDate(raw[dateField], dateField);
      if (!r.ok) return r;
      out[dateField] = r.value;
    }
  }
  if ('source' in raw && raw.source !== undefined) {
    if (typeof raw.source !== 'string' || !raw.source.trim()) {
      return { ok: false, error: 'source must be a non-empty string' };
    }
    out.source = raw.source.trim();
  }
  if ('mlsStatus' in raw && raw.mlsStatus !== undefined) {
    if (typeof raw.mlsStatus !== 'string' || !raw.mlsStatus.trim()) {
      return { ok: false, error: 'mlsStatus must be a non-empty string' };
    }
    out.mlsStatus = raw.mlsStatus.trim();
  }

  if (Object.keys(out).length === 0) {
    return { ok: false, error: 'No valid fields to update' };
  }
  return { ok: true, value: out };
}

export interface ParsedTeamCreate {
  name: string;
  leadAgentId: string | null;
}

export function parseTeamCreate(raw: unknown): ValidationResult<ParsedTeamCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.name !== 'string' || !raw.name.trim()) {
    return { ok: false, error: 'Team name is required' };
  }
  const leadRes = parseNullableTrimmed(raw.leadAgentId, 'leadAgentId');
  if (!leadRes.ok) return leadRes;
  return { ok: true, value: { name: raw.name.trim(), leadAgentId: leadRes.value } };
}

export interface ParsedTeamAgentPatch {
  teamId?: string | null;
  commissionSplit?: number | null;
  title?: string | null;
  role?: UserRoleValue;
}

export function parseTeamAgentPatch(raw: unknown): ValidationResult<ParsedTeamAgentPatch> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const out: ParsedTeamAgentPatch = {};

  if ('teamId' in raw && raw.teamId !== undefined) {
    const r = parseNullableTrimmed(raw.teamId, 'teamId');
    if (!r.ok) return r;
    out.teamId = r.value;
  }

  if ('commissionSplit' in raw && raw.commissionSplit !== undefined) {
    if (raw.commissionSplit === null) {
      out.commissionSplit = null;
    } else if (
      typeof raw.commissionSplit === 'number' &&
      Number.isFinite(raw.commissionSplit) &&
      raw.commissionSplit >= 0 &&
      raw.commissionSplit <= 100
    ) {
      out.commissionSplit = raw.commissionSplit;
    } else {
      return { ok: false, error: 'commissionSplit must be a number between 0 and 100, or null' };
    }
  }

  if ('title' in raw && raw.title !== undefined) {
    const r = parseNullableTrimmed(raw.title, 'title');
    if (!r.ok) return r;
    out.title = r.value;
  }

  if ('role' in raw && raw.role !== undefined) {
    if (typeof raw.role !== 'string' || !(USER_ROLES as readonly string[]).includes(raw.role)) {
      return { ok: false, error: `Invalid role. Expected one of: ${USER_ROLES.join(', ')}` };
    }
    out.role = raw.role as UserRoleValue;
  }

  if (Object.keys(out).length === 0) {
    return { ok: false, error: 'No valid fields to update' };
  }
  return { ok: true, value: out };
}

export interface ParsedCampaignStep {
  type: CampaignStepTypeValue;
  content: string | null;
  delayHours: number;
}

export interface ParsedCampaignCreate {
  name: string;
  status: CampaignStatusValue;
  steps: ParsedCampaignStep[];
}

export function parseCampaignCreate(raw: unknown): ValidationResult<ParsedCampaignCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.name !== 'string' || !raw.name.trim()) {
    return { ok: false, error: 'Campaign name is required' };
  }
  let status: CampaignStatusValue = 'DRAFT';
  if (raw.status !== undefined && raw.status !== null && raw.status !== '') {
    if (typeof raw.status !== 'string' || !(CAMPAIGN_STATUSES as readonly string[]).includes(raw.status.trim().toUpperCase())) {
      return { ok: false, error: `Invalid campaign status. Expected one of: ${CAMPAIGN_STATUSES.join(', ')}` };
    }
    status = raw.status.trim().toUpperCase() as CampaignStatusValue;
  }

  const rawSteps = raw.steps === undefined ? [] : raw.steps;
  if (!Array.isArray(rawSteps)) {
    return { ok: false, error: 'steps must be an array' };
  }
  const steps: ParsedCampaignStep[] = [];
  for (let i = 0; i < rawSteps.length; i++) {
    const s = rawSteps[i];
    if (!isPlainObject(s)) {
      return { ok: false, error: `Step ${i + 1} must be an object` };
    }
    const rawType = typeof s.type === 'string' && s.type.trim() ? s.type.trim().toUpperCase() : 'EMAIL';
    if (!(CAMPAIGN_STEP_TYPES as readonly string[]).includes(rawType)) {
      return { ok: false, error: `Step ${i + 1} has invalid type '${rawType}'. Expected one of: ${CAMPAIGN_STEP_TYPES.join(', ')}` };
    }
    let content: string | null = null;
    if (s.content !== undefined && s.content !== null) {
      if (typeof s.content !== 'string') return { ok: false, error: `Step ${i + 1} content must be a string or null` };
      content = s.content.trim() || null;
    }
    let delayHours = 0;
    if (s.delayHours !== undefined && s.delayHours !== null && s.delayHours !== '') {
      if (typeof s.delayHours !== 'number' || !Number.isFinite(s.delayHours) || s.delayHours < 0) {
        return { ok: false, error: `Step ${i + 1} delayHours must be a non-negative number` };
      }
      delayHours = s.delayHours;
    }
    steps.push({ type: rawType as CampaignStepTypeValue, content, delayHours });
  }

  return { ok: true, value: { name: raw.name.trim(), status, steps } };
}

export interface ParsedCampaignPatch {
  name?: string;
  status?: CampaignStatusValue;
}

export function parseCampaignPatch(raw: unknown): ValidationResult<ParsedCampaignPatch> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const unsupported = ['description', 'startDate', 'endDate'].filter((k) => k in raw && raw[k] !== undefined);
  if (unsupported.length > 0) {
    return {
      ok: false,
      error: `Unsupported campaign field(s): ${unsupported.join(', ')}. Only name and status can be updated.`,
    };
  }

  const out: ParsedCampaignPatch = {};

  if ('name' in raw && raw.name !== undefined) {
    if (typeof raw.name !== 'string' || !raw.name.trim()) {
      return { ok: false, error: 'Campaign name cannot be empty' };
    }
    const trimmed = raw.name.trim();
    if (trimmed.length > 160) {
      return { ok: false, error: 'Campaign name must be 160 characters or fewer' };
    }
    out.name = trimmed;
  }
  if ('status' in raw && raw.status !== undefined) {
    if (typeof raw.status !== 'string' || !(CAMPAIGN_STATUSES as readonly string[]).includes(raw.status.trim().toUpperCase())) {
      return { ok: false, error: `Invalid campaign status. Expected one of: ${CAMPAIGN_STATUSES.join(', ')}` };
    }
    out.status = raw.status.trim().toUpperCase() as CampaignStatusValue;
  }

  if (Object.keys(out).length === 0) {
    return { ok: false, error: 'No valid fields to update' };
  }
  return { ok: true, value: out };
}

export interface ParsedSecretCreate {
  category: SecretCategoryValue;
  label: string;
  value: string;
  metadata: Record<string, string> | null;
}

function parseSecretMetadata(raw: unknown): ValidationResult<Record<string, string> | null> {
  if (raw === undefined || raw === null) return { ok: true, value: null };
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'metadata must be a JSON object or null' };
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v === undefined || v === null) continue;
    if (typeof v !== 'string') {
      return { ok: false, error: `metadata.${k} must be a string` };
    }
    const trimmed = v.trim();
    if (trimmed) out[k] = trimmed;
  }
  return { ok: true, value: Object.keys(out).length > 0 ? out : null };
}

export function parseSecretCreate(raw: unknown): ValidationResult<ParsedSecretCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.category !== 'string' || !(SECRET_CATEGORY_VALUES as readonly string[]).includes(raw.category.trim())) {
    return { ok: false, error: `Invalid category. Expected one of: ${SECRET_CATEGORY_VALUES.join(', ')}` };
  }
  if (typeof raw.label !== 'string' || !raw.label.trim()) {
    return { ok: false, error: 'Label is required' };
  }
  if (typeof raw.value !== 'string' || !raw.value.trim()) {
    return { ok: false, error: 'Secret value is required' };
  }
  const metadataRes = parseSecretMetadata(raw.metadata);
  if (!metadataRes.ok) return metadataRes;
  return {
    ok: true,
    value: {
      category: raw.category.trim() as SecretCategoryValue,
      label: raw.label.trim(),
      value: raw.value,
      metadata: metadataRes.value,
    },
  };
}

export interface ParsedSecretPatch {
  category?: SecretCategoryValue;
  label?: string;
  value?: string;
  metadata?: Record<string, string> | null;
}

export function parseSecretPatch(raw: unknown): ValidationResult<ParsedSecretPatch> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const out: ParsedSecretPatch = {};
  if ('category' in raw && raw.category !== undefined) {
    if (typeof raw.category !== 'string' || !(SECRET_CATEGORY_VALUES as readonly string[]).includes(raw.category.trim())) {
      return { ok: false, error: `Invalid category. Expected one of: ${SECRET_CATEGORY_VALUES.join(', ')}` };
    }
    out.category = raw.category.trim() as SecretCategoryValue;
  }
  if ('label' in raw && raw.label !== undefined) {
    if (typeof raw.label !== 'string' || !raw.label.trim()) {
      return { ok: false, error: 'Label cannot be empty' };
    }
    out.label = raw.label.trim();
  }
  if ('value' in raw && raw.value !== undefined) {
    if (typeof raw.value !== 'string' || !raw.value.trim()) {
      return { ok: false, error: 'Secret value cannot be empty' };
    }
    out.value = raw.value;
  }
  if ('metadata' in raw && raw.metadata !== undefined) {
    const metadataRes = parseSecretMetadata(raw.metadata);
    if (!metadataRes.ok) return metadataRes;
    out.metadata = metadataRes.value;
  }
  if (Object.keys(out).length === 0) {
    return { ok: false, error: 'No valid fields to update' };
  }
  return { ok: true, value: out };
}

export function parseSafeHttpUrl(raw: unknown): ValidationResult<string> {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, error: 'URL is required' };
  }
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'URL must use http:// or https://' };
    }
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false, error: 'Invalid URL format' };
  }
}

export interface ParsedLinkCreate {
  label: string;
  url: string;
}

export function parseLinkCreate(raw: unknown): ValidationResult<ParsedLinkCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.label !== 'string' || !raw.label.trim()) {
    return { ok: false, error: 'Label is required' };
  }
  const label = raw.label.trim();
  if (label.length > 120) {
    return { ok: false, error: 'Label must be 120 characters or fewer' };
  }
  const urlRes = parseSafeHttpUrl(raw.url);
  if (!urlRes.ok) return urlRes;
  return { ok: true, value: { label, url: urlRes.value } };
}

function parseOptionalBoundedText(
  raw: unknown,
  field: string,
  maxLen: number
): ValidationResult<string | null> {
  const r = parseNullableTrimmed(raw, field);
  if (!r.ok) return r;
  if (r.value && r.value.length > maxLen) {
    return { ok: false, error: `${field} must be ${maxLen} characters or fewer` };
  }
  return r;
}

function parseOptionalCommissionPercent(raw: unknown): ValidationResult<number | null> {
  if (raw === undefined || raw === null || raw === '') return { ok: true, value: null };
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw.trim()) : NaN;
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    return { ok: false, error: 'commissionPercent must be a number between 0 and 100' };
  }
  return { ok: true, value: num };
}

function parseRequiredPositiveFloat(raw: unknown, field: string): ValidationResult<number> {
  const num =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string' && raw.trim() !== ''
        ? Number(raw.trim())
        : NaN;
  if (!Number.isFinite(num) || num <= 0) {
    return { ok: false, error: `${field} must be a positive number` };
  }
  return { ok: true, value: num };
}

export function parseTransactionStatusStrict(raw: unknown): ValidationResult<TransactionStatusValue> {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Transaction status must be a string' };
  }
  const trimmed = raw.trim().toLowerCase();
  if (!(TRANSACTION_STATUSES as readonly string[]).includes(trimmed)) {
    return {
      ok: false,
      error: `Invalid transaction status '${raw}'. Expected one of: ${TRANSACTION_STATUSES.join(', ')}`,
    };
  }
  return { ok: true, value: trimmed as TransactionStatusValue };
}

export interface ParsedTransactionCreate {
  propertyId: string | null;
  contactId: string | null;
  offerId: string | null;
  agentId: string | null;
  status: TransactionStatusValue;
  salePrice: number | null;
  contractDate: Date | null;
  closeDate: Date | null;
  commissionPercent: number | null;
  commissionAmount: number | null;
  notes: string | null;
}

export function parseTransactionCreate(raw: unknown): ValidationResult<ParsedTransactionCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const propertyId = parseNullableTrimmed(raw.propertyId, 'propertyId');
  if (!propertyId.ok) return propertyId;
  const contactId = parseNullableTrimmed(raw.contactId, 'contactId');
  if (!contactId.ok) return contactId;
  const offerId = parseNullableTrimmed(raw.offerId, 'offerId');
  if (!offerId.ok) return offerId;
  const agentId = parseNullableTrimmed(raw.agentId, 'agentId');
  if (!agentId.ok) return agentId;

  let status: TransactionStatusValue = 'under_contract';
  if (raw.status !== undefined && raw.status !== null && raw.status !== '') {
    const st = parseTransactionStatusStrict(raw.status);
    if (!st.ok) return st;
    status = st.value;
  }

  const salePrice = parseOptionalNonNegativeFloat(raw.salePrice, 'salePrice');
  if (!salePrice.ok) return salePrice;
  const contractDate = parseSafeOptionalDate(raw.contractDate, 'contractDate');
  if (!contractDate.ok) return contractDate;
  const closeDate = parseSafeOptionalDate(raw.closeDate, 'closeDate');
  if (!closeDate.ok) return closeDate;
  const commissionPercent = parseOptionalCommissionPercent(raw.commissionPercent);
  if (!commissionPercent.ok) return commissionPercent;
  const commissionAmount = parseOptionalNonNegativeFloat(raw.commissionAmount, 'commissionAmount');
  if (!commissionAmount.ok) return commissionAmount;
  const notes = parseOptionalBoundedText(raw.notes, 'notes', 4000);
  if (!notes.ok) return notes;

  return {
    ok: true,
    value: {
      propertyId: propertyId.value,
      contactId: contactId.value,
      offerId: offerId.value,
      agentId: agentId.value,
      status,
      salePrice: salePrice.value,
      contractDate: contractDate.value,
      closeDate: closeDate.value,
      commissionPercent: commissionPercent.value,
      commissionAmount: commissionAmount.value,
      notes: notes.value,
    },
  };
}

export interface ParsedTransactionPatch {
  propertyId?: string | null;
  contactId?: string | null;
  offerId?: string | null;
  agentId?: string | null;
  status?: TransactionStatusValue;
  salePrice?: number | null;
  contractDate?: Date | null;
  closeDate?: Date | null;
  commissionPercent?: number | null;
  commissionAmount?: number | null;
  notes?: string | null;
}

export function parseTransactionPatch(raw: unknown): ValidationResult<ParsedTransactionPatch> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const out: ParsedTransactionPatch = {};

  for (const idField of ['propertyId', 'contactId', 'offerId', 'agentId'] as const) {
    if (idField in raw && raw[idField] !== undefined) {
      const r = parseNullableTrimmed(raw[idField], idField);
      if (!r.ok) return r;
      out[idField] = r.value;
    }
  }
  if ('status' in raw && raw.status !== undefined) {
    const st = parseTransactionStatusStrict(raw.status);
    if (!st.ok) return st;
    out.status = st.value;
  }
  if ('salePrice' in raw && raw.salePrice !== undefined) {
    const r = parseOptionalNonNegativeFloat(raw.salePrice, 'salePrice');
    if (!r.ok) return r;
    out.salePrice = r.value;
  }
  if ('contractDate' in raw && raw.contractDate !== undefined) {
    const r = parseSafeOptionalDate(raw.contractDate, 'contractDate');
    if (!r.ok) return r;
    out.contractDate = r.value;
  }
  if ('closeDate' in raw && raw.closeDate !== undefined) {
    const r = parseSafeOptionalDate(raw.closeDate, 'closeDate');
    if (!r.ok) return r;
    out.closeDate = r.value;
  }
  if ('commissionPercent' in raw && raw.commissionPercent !== undefined) {
    const r = parseOptionalCommissionPercent(raw.commissionPercent);
    if (!r.ok) return r;
    out.commissionPercent = r.value;
  }
  if ('commissionAmount' in raw && raw.commissionAmount !== undefined) {
    const r = parseOptionalNonNegativeFloat(raw.commissionAmount, 'commissionAmount');
    if (!r.ok) return r;
    out.commissionAmount = r.value;
  }
  if ('notes' in raw && raw.notes !== undefined) {
    const r = parseOptionalBoundedText(raw.notes, 'notes', 4000);
    if (!r.ok) return r;
    out.notes = r.value;
  }

  if (Object.keys(out).length === 0) {
    return { ok: false, error: 'No valid fields to update' };
  }
  return { ok: true, value: out };
}

export interface ParsedMilestoneCreate {
  label: string;
  dueDate: Date | null;
  order: number | null;
}

export function parseMilestoneCreate(raw: unknown): ValidationResult<ParsedMilestoneCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.label !== 'string' || !raw.label.trim()) {
    return { ok: false, error: 'label is required' };
  }
  const label = raw.label.trim();
  if (label.length > 200) {
    return { ok: false, error: 'label must be 200 characters or fewer' };
  }
  const dueDate = parseSafeOptionalDate(raw.dueDate, 'dueDate');
  if (!dueDate.ok) return dueDate;
  const order = parseOptionalNonNegativeInt(raw.order, 'order');
  if (!order.ok) return order;
  return { ok: true, value: { label, dueDate: dueDate.value, order: order.value } };
}

export interface ParsedMilestonePatch {
  label?: string;
  dueDate?: Date | null;
  order?: number;
  completed?: boolean;
}

export function parseMilestonePatch(raw: unknown): ValidationResult<ParsedMilestonePatch> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const out: ParsedMilestonePatch = {};
  if ('label' in raw && raw.label !== undefined) {
    if (typeof raw.label !== 'string' || !raw.label.trim()) {
      return { ok: false, error: 'label must be a non-empty string' };
    }
    const trimmed = raw.label.trim();
    if (trimmed.length > 200) {
      return { ok: false, error: 'label must be 200 characters or fewer' };
    }
    out.label = trimmed;
  }
  if ('dueDate' in raw && raw.dueDate !== undefined) {
    const r = parseSafeOptionalDate(raw.dueDate, 'dueDate');
    if (!r.ok) return r;
    out.dueDate = r.value;
  }
  if ('order' in raw && raw.order !== undefined) {
    const r = parseOptionalNonNegativeInt(raw.order, 'order');
    if (!r.ok) return r;
    if (r.value === null) {
      return { ok: false, error: 'order must be a non-negative integer' };
    }
    out.order = r.value;
  }
  if ('completed' in raw && raw.completed !== undefined) {
    if (typeof raw.completed !== 'boolean') {
      return { ok: false, error: 'completed must be a boolean' };
    }
    out.completed = raw.completed;
  }
  if (Object.keys(out).length === 0) {
    return { ok: false, error: 'No valid fields to update' };
  }
  return { ok: true, value: out };
}

export function parseOfferStatusStrict(raw: unknown): ValidationResult<OfferStatusValue> {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Offer status must be a string' };
  }
  const trimmed = raw.trim().toLowerCase();
  if (!(OFFER_STATUSES as readonly string[]).includes(trimmed)) {
    return {
      ok: false,
      error: `Invalid offer status '${raw}'. Expected one of: ${OFFER_STATUSES.join(', ')}`,
    };
  }
  return { ok: true, value: trimmed as OfferStatusValue };
}

export interface ParsedOfferCreate {
  propertyId: string;
  contactId: string | null;
  amount: number;
  terms: string | null;
  status: OfferStatusValue;
  counterAmount: number | null;
  counterTerms: string | null;
  offeredAt: Date | null;
}

export function parseOfferCreate(raw: unknown): ValidationResult<ParsedOfferCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.propertyId !== 'string' || !raw.propertyId.trim()) {
    return { ok: false, error: 'propertyId is required' };
  }
  const amount = parseRequiredPositiveFloat(raw.amount, 'amount');
  if (!amount.ok) return amount;
  const contactId = parseNullableTrimmed(raw.contactId, 'contactId');
  if (!contactId.ok) return contactId;
  const terms = parseOptionalBoundedText(raw.terms, 'terms', 4000);
  if (!terms.ok) return terms;

  let status: OfferStatusValue = 'pending';
  if (raw.status !== undefined && raw.status !== null && raw.status !== '') {
    const st = parseOfferStatusStrict(raw.status);
    if (!st.ok) return st;
    status = st.value;
  }

  const counterAmount = parseOptionalPositiveFloat(raw.counterAmount, 'counterAmount');
  if (!counterAmount.ok) return counterAmount;
  const counterTerms = parseOptionalBoundedText(raw.counterTerms, 'counterTerms', 4000);
  if (!counterTerms.ok) return counterTerms;
  const offeredAt = parseSafeOptionalDate(raw.offeredAt, 'offeredAt');
  if (!offeredAt.ok) return offeredAt;

  return {
    ok: true,
    value: {
      propertyId: raw.propertyId.trim(),
      contactId: contactId.value,
      amount: amount.value,
      terms: terms.value,
      status,
      counterAmount: counterAmount.value,
      counterTerms: counterTerms.value,
      offeredAt: offeredAt.value,
    },
  };
}

export interface ParsedOfferPatch {
  contactId?: string | null;
  amount?: number;
  terms?: string | null;
  status?: OfferStatusValue;
  counterAmount?: number | null;
  counterTerms?: string | null;
  offeredAt?: Date | null;
}

export function parseOfferPatch(raw: unknown): ValidationResult<ParsedOfferPatch> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const out: ParsedOfferPatch = {};
  if ('contactId' in raw && raw.contactId !== undefined) {
    const r = parseNullableTrimmed(raw.contactId, 'contactId');
    if (!r.ok) return r;
    out.contactId = r.value;
  }
  if ('amount' in raw && raw.amount !== undefined) {
    const r = parseRequiredPositiveFloat(raw.amount, 'amount');
    if (!r.ok) return r;
    out.amount = r.value;
  }
  if ('terms' in raw && raw.terms !== undefined) {
    const r = parseOptionalBoundedText(raw.terms, 'terms', 4000);
    if (!r.ok) return r;
    out.terms = r.value;
  }
  if ('status' in raw && raw.status !== undefined) {
    const r = parseOfferStatusStrict(raw.status);
    if (!r.ok) return r;
    out.status = r.value;
  }
  if ('counterAmount' in raw && raw.counterAmount !== undefined) {
    const r = parseOptionalPositiveFloat(raw.counterAmount, 'counterAmount');
    if (!r.ok) return r;
    out.counterAmount = r.value;
  }
  if ('counterTerms' in raw && raw.counterTerms !== undefined) {
    const r = parseOptionalBoundedText(raw.counterTerms, 'counterTerms', 4000);
    if (!r.ok) return r;
    out.counterTerms = r.value;
  }
  if ('offeredAt' in raw && raw.offeredAt !== undefined) {
    const r = parseSafeOptionalDate(raw.offeredAt, 'offeredAt');
    if (!r.ok) return r;
    out.offeredAt = r.value;
  }
  if (Object.keys(out).length === 0) {
    return { ok: false, error: 'No valid fields to update' };
  }
  return { ok: true, value: out };
}

export interface ParsedWorkflowCondition {
  field: string;
  operator: WorkflowConditionOperatorValue;
  value?: string;
}

export interface ParsedWorkflowAction {
  type: WorkflowActionTypeValue;
  status?: LeadStatus;
  stageId?: string;
  channel?: string;
  body?: string;
  subject?: string;
  title?: string;
  priority?: TaskPriority;
  note?: string;
  email?: string;
  prompt?: string;
  purpose?: string;
  recipientName?: string;
  propertyInfo?: string;
}

function parseWorkflowCondition(raw: unknown): ValidationResult<ParsedWorkflowCondition | null> {
  if (raw === undefined || raw === null) return { ok: true, value: null };
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'triggerCondition must be a JSON object or null' };
  }
  if (typeof raw.field !== 'string' || !raw.field.trim()) {
    return { ok: false, error: 'triggerCondition.field is required' };
  }
  if (
    typeof raw.operator !== 'string' ||
    !(WORKFLOW_CONDITION_OPERATORS as readonly string[]).includes(raw.operator.trim())
  ) {
    return {
      ok: false,
      error: `Invalid triggerCondition.operator. Expected one of: ${WORKFLOW_CONDITION_OPERATORS.join(', ')}`,
    };
  }
  const out: ParsedWorkflowCondition = {
    field: raw.field.trim(),
    operator: raw.operator.trim() as WorkflowConditionOperatorValue,
  };
  if (raw.value !== undefined && raw.value !== null) {
    if (typeof raw.value !== 'string') {
      return { ok: false, error: 'triggerCondition.value must be a string' };
    }
    if (raw.value.length > 500) {
      return { ok: false, error: 'triggerCondition.value must be 500 characters or fewer' };
    }
    out.value = raw.value;
  }
  return { ok: true, value: out };
}

function parseWorkflowActions(raw: unknown): ValidationResult<ParsedWorkflowAction[]> {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, error: 'actions must be a non-empty array' };
  }
  if (raw.length > 20) {
    return { ok: false, error: 'A workflow cannot have more than 20 actions' };
  }
  const out: ParsedWorkflowAction[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!isPlainObject(item)) {
      return { ok: false, error: `Action ${i + 1} must be an object` };
    }
    if (
      typeof item.type !== 'string' ||
      !(WORKFLOW_ACTION_TYPES as readonly string[]).includes(item.type.trim())
    ) {
      return {
        ok: false,
        error: `Action ${i + 1} has invalid type. Expected one of: ${WORKFLOW_ACTION_TYPES.join(', ')}`,
      };
    }
    const action: ParsedWorkflowAction = { type: item.type.trim() as WorkflowActionTypeValue };
    if (item.status !== undefined && item.status !== null && item.status !== '') {
      const st = parseLeadStatusStrict(item.status);
      if (!st.ok) return st;
      action.status = st.value;
    }
    for (const strField of [
      'stageId',
      'channel',
      'body',
      'subject',
      'title',
      'note',
      'email',
      'prompt',
      'purpose',
      'recipientName',
      'propertyInfo',
    ] as const) {
      if (item[strField] !== undefined && item[strField] !== null) {
        if (typeof item[strField] !== 'string') {
          return { ok: false, error: `Action ${i + 1}.${strField} must be a string` };
        }
        const trimmed = item[strField].trim();
        if (trimmed.length > 2000) {
          return { ok: false, error: `Action ${i + 1}.${strField} must be 2000 characters or fewer` };
        }
        if (trimmed) action[strField] = trimmed;
      }
    }
    if (action.type === 'notify' && action.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(action.email)) {
      return { ok: false, error: `Action ${i + 1} email must be a valid email address` };
    }
    if (item.priority !== undefined && item.priority !== null && item.priority !== '') {
      if (typeof item.priority !== 'string' || !(TASK_PRIORITIES as readonly string[]).includes(item.priority)) {
        return { ok: false, error: `Action ${i + 1} has invalid priority` };
      }
      action.priority = item.priority as TaskPriority;
    }
    out.push(action);
  }
  return { ok: true, value: out };
}

export interface ParsedWorkflowCreate {
  name: string;
  description: string | null;
  triggerEvent: WorkflowTriggerEventValue;
  triggerCondition: ParsedWorkflowCondition | null;
  actions: ParsedWorkflowAction[];
  status: WorkflowStatusValue;
}

export function parseWorkflowCreate(raw: unknown): ValidationResult<ParsedWorkflowCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.name !== 'string' || !raw.name.trim()) {
    return { ok: false, error: 'Workflow name is required' };
  }
  const name = raw.name.trim();
  if (name.length > 160) {
    return { ok: false, error: 'Workflow name must be 160 characters or fewer' };
  }
  const description = parseOptionalBoundedText(raw.description, 'description', 1000);
  if (!description.ok) return description;

  if (
    typeof raw.triggerEvent !== 'string' ||
    !(WORKFLOW_TRIGGER_EVENTS as readonly string[]).includes(raw.triggerEvent.trim())
  ) {
    return {
      ok: false,
      error: `Invalid triggerEvent. Expected one of: ${WORKFLOW_TRIGGER_EVENTS.join(', ')}`,
    };
  }
  const condition = parseWorkflowCondition(raw.triggerCondition);
  if (!condition.ok) return condition;
  const actions = parseWorkflowActions(raw.actions);
  if (!actions.ok) return actions;

  let status: WorkflowStatusValue = 'active';
  if (raw.status !== undefined && raw.status !== null && raw.status !== '') {
    if (
      typeof raw.status !== 'string' ||
      !(WORKFLOW_STATUSES as readonly string[]).includes(raw.status.trim().toLowerCase())
    ) {
      return { ok: false, error: `Invalid workflow status. Expected one of: ${WORKFLOW_STATUSES.join(', ')}` };
    }
    status = raw.status.trim().toLowerCase() as WorkflowStatusValue;
  }

  return {
    ok: true,
    value: {
      name,
      description: description.value,
      triggerEvent: raw.triggerEvent.trim() as WorkflowTriggerEventValue,
      triggerCondition: condition.value,
      actions: actions.value,
      status,
    },
  };
}

export interface ParsedWorkflowPatch {
  name?: string;
  description?: string | null;
  triggerEvent?: WorkflowTriggerEventValue;
  triggerCondition?: ParsedWorkflowCondition | null;
  actions?: ParsedWorkflowAction[];
  status?: WorkflowStatusValue;
}

export function parseWorkflowPatch(raw: unknown): ValidationResult<ParsedWorkflowPatch> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const out: ParsedWorkflowPatch = {};

  if ('name' in raw && raw.name !== undefined) {
    if (typeof raw.name !== 'string' || !raw.name.trim()) {
      return { ok: false, error: 'Workflow name cannot be empty' };
    }
    const name = raw.name.trim();
    if (name.length > 160) {
      return { ok: false, error: 'Workflow name must be 160 characters or fewer' };
    }
    out.name = name;
  }
  if ('description' in raw && raw.description !== undefined) {
    const r = parseOptionalBoundedText(raw.description, 'description', 1000);
    if (!r.ok) return r;
    out.description = r.value;
  }
  if ('triggerEvent' in raw && raw.triggerEvent !== undefined) {
    if (
      typeof raw.triggerEvent !== 'string' ||
      !(WORKFLOW_TRIGGER_EVENTS as readonly string[]).includes(raw.triggerEvent.trim())
    ) {
      return {
        ok: false,
        error: `Invalid triggerEvent. Expected one of: ${WORKFLOW_TRIGGER_EVENTS.join(', ')}`,
      };
    }
    out.triggerEvent = raw.triggerEvent.trim() as WorkflowTriggerEventValue;
  }
  if ('triggerCondition' in raw && raw.triggerCondition !== undefined) {
    const r = parseWorkflowCondition(raw.triggerCondition);
    if (!r.ok) return r;
    out.triggerCondition = r.value;
  }
  if ('actions' in raw && raw.actions !== undefined) {
    const r = parseWorkflowActions(raw.actions);
    if (!r.ok) return r;
    out.actions = r.value;
  }
  if ('status' in raw && raw.status !== undefined) {
    if (
      typeof raw.status !== 'string' ||
      !(WORKFLOW_STATUSES as readonly string[]).includes(raw.status.trim().toLowerCase())
    ) {
      return { ok: false, error: `Invalid workflow status. Expected one of: ${WORKFLOW_STATUSES.join(', ')}` };
    }
    out.status = raw.status.trim().toLowerCase() as WorkflowStatusValue;
  }

  if (Object.keys(out).length === 0) {
    return { ok: false, error: 'No valid fields to update' };
  }
  return { ok: true, value: out };
}

export interface ParsedWorkflowTest {
  triggerEvent: WorkflowTriggerEventValue;
  contactId: string | null;
  leadId: string | null;
  data: Record<string, unknown>;
}

export function parseWorkflowTest(raw: unknown): ValidationResult<ParsedWorkflowTest> {
  if (!isPlainObject(raw) || !isPlainObject(raw.workflow)) {
    return { ok: false, error: 'workflow object is required' };
  }
  const wf = raw.workflow;
  if (
    typeof wf.triggerEvent !== 'string' ||
    !(WORKFLOW_TRIGGER_EVENTS as readonly string[]).includes(wf.triggerEvent.trim())
  ) {
    return {
      ok: false,
      error: `Invalid triggerEvent. Expected one of: ${WORKFLOW_TRIGGER_EVENTS.join(', ')}`,
    };
  }
  const contactId = parseNullableTrimmed(wf.contactId, 'contactId');
  if (!contactId.ok) return contactId;
  const leadId = parseNullableTrimmed(wf.leadId, 'leadId');
  if (!leadId.ok) return leadId;
  let data: Record<string, unknown> = {};
  if (wf.data !== undefined && wf.data !== null) {
    if (!isPlainObject(wf.data)) {
      return { ok: false, error: 'workflow.data must be a JSON object' };
    }
    data = wf.data;
  }
  return {
    ok: true,
    value: {
      triggerEvent: wf.triggerEvent.trim() as WorkflowTriggerEventValue,
      contactId: contactId.value,
      leadId: leadId.value,
      data,
    },
  };
}

// ─── Cycle 9: Secondary API validators (funnels, social, mail, reminders, saved reports, setup templates) ───

export const SUPPORTED_SOCIAL_PLATFORMS = [
  'facebook',
  'instagram',
  'linkedin',
  'youtube',
  'google_business',
] as const;
export type SupportedSocialPlatform = (typeof SUPPORTED_SOCIAL_PLATFORMS)[number];

export const SOCIAL_POST_STATUSES = ['DRAFT', 'SCHEDULED', 'PUBLISHED', 'FAILED'] as const;
export type SocialPostStatusValue = (typeof SOCIAL_POST_STATUSES)[number];

export const MAIL_TEMPLATE_KINDS = ['letter', 'postcard'] as const;
export type MailTemplateKindValue = (typeof MAIL_TEMPLATE_KINDS)[number];

export const MAIL_SEND_STATUSES = ['queued', 'sent', 'failed', 'canceled'] as const;
export type MailSendStatusValue = (typeof MAIL_SEND_STATUSES)[number];

export const REPORT_DIMENSION_VALUES = ['source', 'stage', 'agent', 'leadStatus'] as const;
export type ReportDimensionValue = (typeof REPORT_DIMENSION_VALUES)[number];

export const REPORT_METRIC_VALUES = ['contacts', 'leads', 'hot', 'won', 'lost', 'winRate'] as const;
export type ReportMetricValue = (typeof REPORT_METRIC_VALUES)[number];

export function parseSupportedSocialPlatform(
  raw: unknown,
  field = 'platform'
): ValidationResult<SupportedSocialPlatform> {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, error: `${field} is required` };
  }
  const trimmed = raw.trim();
  if (!(SUPPORTED_SOCIAL_PLATFORMS as readonly string[]).includes(trimmed)) {
    return {
      ok: false,
      error: `Unsupported ${field}: ${trimmed}. Expected one of: ${SUPPORTED_SOCIAL_PLATFORMS.join(', ')}`,
    };
  }
  return { ok: true, value: trimmed as SupportedSocialPlatform };
}

export interface ParsedFunnelCreate {
  name: string;
  domain: string | null;
}

export function parseFunnelCreate(raw: unknown): ValidationResult<ParsedFunnelCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.name !== 'string' || !raw.name.trim()) {
    return { ok: false, error: 'name is required' };
  }
  const name = raw.name.trim();
  if (name.length > 160) {
    return { ok: false, error: 'name must be 160 characters or fewer' };
  }
  const domainRes = parseOptionalBoundedText(raw.domain, 'domain', 253);
  if (!domainRes.ok) return domainRes;
  return { ok: true, value: { name, domain: domainRes.value } };
}

export interface ParsedSocialOAuthCreate {
  platform: SupportedSocialPlatform;
}

export function parseSocialOAuthCreate(raw: unknown): ValidationResult<ParsedSocialOAuthCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const platform = parseSupportedSocialPlatform(raw.platform, 'platform');
  if (!platform.ok) return platform;
  return { ok: true, value: { platform: platform.value } };
}

export interface ParsedSocialPostCreate {
  platforms: SupportedSocialPlatform[];
  topic: string | null;
  content: string | null;
  scheduledAt: Date | null;
}

export function parseSocialPostCreate(raw: unknown): ValidationResult<ParsedSocialPostCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (!Array.isArray(raw.platforms) || raw.platforms.length === 0) {
    return { ok: false, error: 'platforms must be a non-empty array of platform names' };
  }
  if (raw.platforms.length > SUPPORTED_SOCIAL_PLATFORMS.length) {
    return { ok: false, error: 'Too many platforms supplied' };
  }
  const platforms: SupportedSocialPlatform[] = [];
  for (const item of raw.platforms) {
    const p = parseSupportedSocialPlatform(item, 'platform');
    if (!p.ok) return p;
    if (!platforms.includes(p.value)) platforms.push(p.value);
  }

  const topicRes = parseOptionalBoundedText(raw.topic, 'topic', 400);
  if (!topicRes.ok) return topicRes;
  const contentRes = parseOptionalBoundedText(raw.content, 'content', 5000);
  if (!contentRes.ok) return contentRes;

  if (!topicRes.value && !contentRes.value) {
    return { ok: false, error: 'topic or content is required' };
  }

  const scheduledRes = parseSafeOptionalDate(raw.scheduledAt, 'scheduledAt');
  if (!scheduledRes.ok) return scheduledRes;

  return {
    ok: true,
    value: {
      platforms,
      topic: topicRes.value,
      content: contentRes.value,
      scheduledAt: scheduledRes.value,
    },
  };
}

export interface ParsedSocialPostPatch {
  content?: string;
  scheduledAt?: Date | null;
  status?: SocialPostStatusValue;
}

export function parseSocialPostPatch(raw: unknown): ValidationResult<ParsedSocialPostPatch> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const out: ParsedSocialPostPatch = {};
  if ('content' in raw && raw.content !== undefined) {
    if (typeof raw.content !== 'string' || !raw.content.trim()) {
      return { ok: false, error: 'content must be a non-empty string' };
    }
    const content = raw.content.trim();
    if (content.length > 5000) {
      return { ok: false, error: 'content must be 5000 characters or fewer' };
    }
    out.content = content;
  }
  if ('scheduledAt' in raw && raw.scheduledAt !== undefined) {
    const d = parseSafeOptionalDate(raw.scheduledAt, 'scheduledAt');
    if (!d.ok) return d;
    out.scheduledAt = d.value;
  }
  if ('status' in raw && raw.status !== undefined) {
    if (
      typeof raw.status !== 'string' ||
      !(SOCIAL_POST_STATUSES as readonly string[]).includes(raw.status)
    ) {
      return {
        ok: false,
        error: `Invalid status. Expected one of: ${SOCIAL_POST_STATUSES.join(', ')}`,
      };
    }
    out.status = raw.status as SocialPostStatusValue;
  }
  if (Object.keys(out).length === 0) {
    return { ok: false, error: 'No valid fields to update' };
  }
  return { ok: true, value: out };
}

export interface ParsedMailSendCreate {
  templateId: string;
  recipientName: string;
  recipientAddress: string;
  segmentLabel: string | null;
}

export function parseMailSendCreate(raw: unknown): ValidationResult<ParsedMailSendCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.templateId !== 'string' || !raw.templateId.trim()) {
    return { ok: false, error: 'templateId is required' };
  }
  if (typeof raw.recipientName !== 'string' || !raw.recipientName.trim()) {
    return { ok: false, error: 'recipientName is required' };
  }
  if (raw.recipientName.trim().length > 160) {
    return { ok: false, error: 'recipientName must be 160 characters or fewer' };
  }
  if (typeof raw.recipientAddress !== 'string' || !raw.recipientAddress.trim()) {
    return { ok: false, error: 'recipientAddress is required' };
  }
  if (raw.recipientAddress.trim().length > 400) {
    return { ok: false, error: 'recipientAddress must be 400 characters or fewer' };
  }
  const segmentLabelRes = parseOptionalBoundedText(raw.segmentLabel, 'segmentLabel', 160);
  if (!segmentLabelRes.ok) return segmentLabelRes;
  return {
    ok: true,
    value: {
      templateId: raw.templateId.trim(),
      recipientName: raw.recipientName.trim(),
      recipientAddress: raw.recipientAddress.trim(),
      segmentLabel: segmentLabelRes.value,
    },
  };
}

export function parseMailSendPatch(raw: unknown): ValidationResult<{ status: MailSendStatusValue }> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.status !== 'string' || !(MAIL_SEND_STATUSES as readonly string[]).includes(raw.status)) {
    return {
      ok: false,
      error: `Invalid status. Expected one of: ${MAIL_SEND_STATUSES.join(', ')}`,
    };
  }
  return { ok: true, value: { status: raw.status as MailSendStatusValue } };
}

export interface ParsedMailTemplateCreate {
  name: string;
  kind: MailTemplateKindValue;
  subject: string | null;
  body: string;
}

export function parseMailTemplateCreate(raw: unknown): ValidationResult<ParsedMailTemplateCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.name !== 'string' || !raw.name.trim()) {
    return { ok: false, error: 'name is required' };
  }
  const name = raw.name.trim();
  if (name.length > 160) {
    return { ok: false, error: 'name must be 160 characters or fewer' };
  }
  if (typeof raw.body !== 'string' || !raw.body.trim()) {
    return { ok: false, error: 'body is required' };
  }
  const body = raw.body.trim();
  if (body.length > 10000) {
    return { ok: false, error: 'body must be 10000 characters or fewer' };
  }
  let kind: MailTemplateKindValue = 'letter';
  if (raw.kind !== undefined && raw.kind !== null) {
    if (typeof raw.kind !== 'string' || !(MAIL_TEMPLATE_KINDS as readonly string[]).includes(raw.kind)) {
      return { ok: false, error: `kind must be one of: ${MAIL_TEMPLATE_KINDS.join(', ')}` };
    }
    kind = raw.kind as MailTemplateKindValue;
  }
  const subjectRes = parseOptionalBoundedText(raw.subject, 'subject', 200);
  if (!subjectRes.ok) return subjectRes;
  return { ok: true, value: { name, kind, subject: subjectRes.value, body } };
}

export interface ParsedMailTemplatePatch {
  name?: string;
  kind?: MailTemplateKindValue;
  subject?: string | null;
  body?: string;
}

export function parseMailTemplatePatch(raw: unknown): ValidationResult<ParsedMailTemplatePatch> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const out: ParsedMailTemplatePatch = {};
  if ('name' in raw && raw.name !== undefined) {
    if (typeof raw.name !== 'string' || !raw.name.trim()) {
      return { ok: false, error: 'name must be a non-empty string' };
    }
    const name = raw.name.trim();
    if (name.length > 160) return { ok: false, error: 'name must be 160 characters or fewer' };
    out.name = name;
  }
  if ('kind' in raw && raw.kind !== undefined) {
    if (typeof raw.kind !== 'string' || !(MAIL_TEMPLATE_KINDS as readonly string[]).includes(raw.kind)) {
      return { ok: false, error: `kind must be one of: ${MAIL_TEMPLATE_KINDS.join(', ')}` };
    }
    out.kind = raw.kind as MailTemplateKindValue;
  }
  if ('subject' in raw && raw.subject !== undefined) {
    const subjectRes = parseOptionalBoundedText(raw.subject, 'subject', 200);
    if (!subjectRes.ok) return subjectRes;
    out.subject = subjectRes.value;
  }
  if ('body' in raw && raw.body !== undefined) {
    if (typeof raw.body !== 'string' || !raw.body.trim()) {
      return { ok: false, error: 'body must be a non-empty string' };
    }
    const body = raw.body.trim();
    if (body.length > 10000) return { ok: false, error: 'body must be 10000 characters or fewer' };
    out.body = body;
  }
  if (Object.keys(out).length === 0) {
    return { ok: false, error: 'No valid fields to update' };
  }
  return { ok: true, value: out };
}

export interface ParsedReminderRuleCreate {
  name: string;
  stage: string | null;
  days: number;
}

export function parseReminderRuleCreate(raw: unknown): ValidationResult<ParsedReminderRuleCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.name !== 'string' || !raw.name.trim()) {
    return { ok: false, error: 'name is required' };
  }
  const name = raw.name.trim();
  if (name.length > 160) {
    return { ok: false, error: 'name must be 160 characters or fewer' };
  }
  const stageRes = parseOptionalBoundedText(raw.stage, 'stage', 100);
  if (!stageRes.ok) return stageRes;
  let days = 3;
  if (raw.days !== undefined && raw.days !== null) {
    if (typeof raw.days !== 'number' || !Number.isInteger(raw.days) || raw.days < 1 || raw.days > 3650) {
      return { ok: false, error: 'days must be an integer between 1 and 3650' };
    }
    days = raw.days;
  }
  return { ok: true, value: { name, stage: stageRes.value, days } };
}

export interface ParsedReminderRulePatch {
  name?: string;
  stage?: string | null;
  days?: number;
}

export function parseReminderRulePatch(raw: unknown): ValidationResult<ParsedReminderRulePatch> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const out: ParsedReminderRulePatch = {};
  if ('name' in raw && raw.name !== undefined) {
    if (typeof raw.name !== 'string' || !raw.name.trim()) {
      return { ok: false, error: 'name must be a non-empty string' };
    }
    const name = raw.name.trim();
    if (name.length > 160) return { ok: false, error: 'name must be 160 characters or fewer' };
    out.name = name;
  }
  if ('stage' in raw && raw.stage !== undefined) {
    const stageRes = parseOptionalBoundedText(raw.stage, 'stage', 100);
    if (!stageRes.ok) return stageRes;
    out.stage = stageRes.value;
  }
  if ('days' in raw && raw.days !== undefined) {
    if (typeof raw.days !== 'number' || !Number.isInteger(raw.days) || raw.days < 1 || raw.days > 3650) {
      return { ok: false, error: 'days must be an integer between 1 and 3650' };
    }
    out.days = raw.days;
  }
  if (Object.keys(out).length === 0) {
    return { ok: false, error: 'No valid fields to update' };
  }
  return { ok: true, value: out };
}

export interface ParsedSavedReportConfig {
  dimension: ReportDimensionValue;
  metric: ReportMetricValue;
  days: number;
}

function parseSavedReportConfig(raw: unknown): ValidationResult<ParsedSavedReportConfig> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'config must be an object' };
  }
  if (
    typeof raw.dimension !== 'string' ||
    !(REPORT_DIMENSION_VALUES as readonly string[]).includes(raw.dimension)
  ) {
    return {
      ok: false,
      error: `Invalid config.dimension. Expected one of: ${REPORT_DIMENSION_VALUES.join(', ')}`,
    };
  }
  if (typeof raw.metric !== 'string' || !(REPORT_METRIC_VALUES as readonly string[]).includes(raw.metric)) {
    return {
      ok: false,
      error: `Invalid config.metric. Expected one of: ${REPORT_METRIC_VALUES.join(', ')}`,
    };
  }
  let days = 30;
  if (raw.days !== undefined && raw.days !== null) {
    if (typeof raw.days !== 'number' || !Number.isInteger(raw.days) || raw.days < 1 || raw.days > 365) {
      return { ok: false, error: 'config.days must be an integer between 1 and 365' };
    }
    days = raw.days;
  }
  return {
    ok: true,
    value: {
      dimension: raw.dimension as ReportDimensionValue,
      metric: raw.metric as ReportMetricValue,
      days,
    },
  };
}

export function parseSavedReportCreate(raw: unknown): ValidationResult<{ name: string; config: ParsedSavedReportConfig }> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.name !== 'string' || !raw.name.trim()) {
    return { ok: false, error: 'name is required' };
  }
  const name = raw.name.trim();
  if (name.length > 120) {
    return { ok: false, error: 'name must be 120 characters or fewer' };
  }
  const cfg = parseSavedReportConfig(raw.config);
  if (!cfg.ok) return cfg;
  return { ok: true, value: { name, config: cfg.value } };
}

export function parseSavedReportPatch(raw: unknown): ValidationResult<{ name?: string; config?: ParsedSavedReportConfig }> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const out: { name?: string; config?: ParsedSavedReportConfig } = {};
  if ('name' in raw && raw.name !== undefined) {
    if (typeof raw.name !== 'string' || !raw.name.trim()) {
      return { ok: false, error: 'name must be a non-empty string' };
    }
    const name = raw.name.trim();
    if (name.length > 120) return { ok: false, error: 'name must be 120 characters or fewer' };
    out.name = name;
  }
  if ('config' in raw && raw.config !== undefined) {
    const cfg = parseSavedReportConfig(raw.config);
    if (!cfg.ok) return cfg;
    out.config = cfg.value;
  }
  if (Object.keys(out).length === 0) {
    return { ok: false, error: 'Nothing to update' };
  }
  return { ok: true, value: out };
}

export interface ParsedSetupTemplateCreate {
  name: string;
  description: string | null;
  mode: 'snapshot' | 'payload';
  payload: unknown;
}

export function parseSetupTemplateCreate(raw: unknown): ValidationResult<ParsedSetupTemplateCreate> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.name !== 'string' || !raw.name.trim()) {
    return { ok: false, error: 'name is required' };
  }
  const name = raw.name.trim();
  if (name.length > 120) {
    return { ok: false, error: 'name must be 120 characters or fewer' };
  }
  const descRes = parseOptionalBoundedText(raw.description, 'description', 500);
  if (!descRes.ok) return descRes;

  if (raw.mode === 'snapshot') {
    return { ok: true, value: { name, description: descRes.value, mode: 'snapshot', payload: undefined } };
  }
  if (raw.payload !== undefined) {
    return { ok: true, value: { name, description: descRes.value, mode: 'payload', payload: raw.payload } };
  }
  return { ok: false, error: 'supply mode: "snapshot" or a payload object' };
}

export interface ValidatedBrandingSettings {
  appName: string | null;
  logoUrl: string | null;
  primaryColor: string | null;
}

export function parseBrandingSettingsStrict(raw: unknown): ValidationResult<ValidatedBrandingSettings> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'settings must be an object' };
  }
  const appNameRes = parseOptionalBoundedText(raw.appName, 'appName', 80);
  if (!appNameRes.ok) return appNameRes;

  let logoUrl: string | null = null;
  if (raw.logoUrl !== undefined && raw.logoUrl !== null) {
    if (typeof raw.logoUrl !== 'string') {
      return { ok: false, error: 'logoUrl must be a valid http(s) URL or null' };
    }
    if (raw.logoUrl.trim() !== '') {
      const parsedUrl = parseSafeHttpUrl(raw.logoUrl);
      if (!parsedUrl.ok) return parsedUrl;
      logoUrl = parsedUrl.value;
    }
  }

  let primaryColor: string | null = null;
  if (raw.primaryColor !== undefined && raw.primaryColor !== null) {
    if (typeof raw.primaryColor !== 'string') {
      return { ok: false, error: 'primaryColor must be a 6-digit hex color (#rrggbb) or null' };
    }
    if (raw.primaryColor.trim() !== '') {
      if (!isValidHexColor(raw.primaryColor)) {
        return { ok: false, error: 'primaryColor must be a 6-digit hex color (#rrggbb)' };
      }
      primaryColor = raw.primaryColor.trim().toLowerCase();
    }
  }

  return { ok: true, value: { appName: appNameRes.value, logoUrl, primaryColor } };
}
