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
