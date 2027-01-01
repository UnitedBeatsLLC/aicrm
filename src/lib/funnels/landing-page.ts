import {
  isPlainObject,
  isValidRouteId,
  parseSafeHttpUrl,
  type ValidationResult,
} from '@/lib/crm/validate';

export type LandingPageContent = {
  headline: string;
  subheadline: string;
  body: string;
  propertyAddress: string | null;
  price: string | null;
  imageUrl: string | null;
  ctaLabel: string;
  ctaUrl: string | null;
  leadCaptureEnabled: boolean;
};

export const DEFAULT_LANDING_PAGE_CONTENT: LandingPageContent = {
  headline: '',
  subheadline: '',
  body: '',
  propertyAddress: null,
  price: null,
  imageUrl: null,
  ctaLabel: 'Request Info',
  ctaUrl: null,
  leadCaptureEnabled: true,
};

export function normalizePageSlug(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^\/+/, '')
    .replace(/[^a-z0-9/-]+/g, '-')
    .replace(/\/+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return cleaned || null;
}

export function normalizeFunnelDomain(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  const stripped = trimmed.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  if (
    stripped.length > 253 ||
    !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(
      stripped
    )
  ) {
    return null;
  }
  return stripped;
}

export function parseFunnelPatch(
  raw: unknown
): ValidationResult<{ name?: string; domain?: string | null }> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const out: { name?: string; domain?: string | null } = {};
  if ('name' in raw && raw.name !== undefined) {
    if (typeof raw.name !== 'string' || !raw.name.trim()) {
      return { ok: false, error: 'name must be a non-empty string' };
    }
    const name = raw.name.trim();
    if (name.length > 160) {
      return { ok: false, error: 'name must be 160 characters or fewer' };
    }
    out.name = name;
  }
  if ('domain' in raw && raw.domain !== undefined) {
    if (raw.domain === null || (typeof raw.domain === 'string' && raw.domain.trim() === '')) {
      out.domain = null;
    } else if (typeof raw.domain === 'string') {
      const normalized = normalizeFunnelDomain(raw.domain);
      if (!normalized) {
        return { ok: false, error: 'domain must be a valid hostname (e.g. openhouse.example.com)' };
      }
      out.domain = normalized;
    } else {
      return { ok: false, error: 'domain must be a valid hostname or null' };
    }
  }
  if (Object.keys(out).length === 0) {
    return { ok: false, error: 'No valid fields to update' };
  }
  return { ok: true, value: out };
}

function readBoundedString(
  raw: unknown,
  maxLen: number
): { ok: true; value: string } | { ok: false; error: string } {
  if (raw === undefined || raw === null) return { ok: true, value: '' };
  if (typeof raw !== 'string') return { ok: false, error: 'Expected text value' };
  const trimmed = raw.trim();
  if (trimmed.length > maxLen) {
    return { ok: false, error: `Text exceeds maximum length of ${maxLen} characters` };
  }
  return { ok: true, value: trimmed };
}

function readOptionalSafeHttpUrl(
  raw: unknown,
  field: string
): ValidationResult<string | null> {
  if (raw === undefined || raw === null) return { ok: true, value: null };
  if (typeof raw !== 'string') {
    return { ok: false, error: `${field} must be a valid http(s) URL or null` };
  }
  if (!raw.trim()) return { ok: true, value: null };
  const parsed = parseSafeHttpUrl(raw);
  if (!parsed.ok) {
    return { ok: false, error: `${field}: ${parsed.error}` };
  }
  return { ok: true, value: parsed.value };
}

export function parseLandingPageContent(raw: unknown): ValidationResult<LandingPageContent> {
  if (raw === undefined || raw === null) {
    return { ok: true, value: { ...DEFAULT_LANDING_PAGE_CONTENT } };
  }
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'content must be a JSON object' };
  }

  const headline = readBoundedString(raw.headline, 200);
  if (!headline.ok) return headline;
  const subheadline = readBoundedString(raw.subheadline, 400);
  if (!subheadline.ok) return subheadline;
  const body = readBoundedString(raw.body, 10000);
  if (!body.ok) return body;

  let propertyAddress: string | null = null;
  if (raw.propertyAddress !== undefined && raw.propertyAddress !== null) {
    if (typeof raw.propertyAddress !== 'string') {
      return { ok: false, error: 'propertyAddress must be a string or null' };
    }
    const t = raw.propertyAddress.trim();
    if (t.length > 240) return { ok: false, error: 'propertyAddress must be 240 characters or fewer' };
    propertyAddress = t || null;
  }

  let price: string | null = null;
  if (raw.price !== undefined && raw.price !== null) {
    if (typeof raw.price !== 'string') {
      return { ok: false, error: 'price must be a string or null' };
    }
    const t = raw.price.trim();
    if (t.length > 80) return { ok: false, error: 'price must be 80 characters or fewer' };
    price = t || null;
  }

  const imageUrl = readOptionalSafeHttpUrl(raw.imageUrl, 'imageUrl');
  if (!imageUrl.ok) return imageUrl;

  const ctaLabelRaw = readBoundedString(raw.ctaLabel, 80);
  if (!ctaLabelRaw.ok) return ctaLabelRaw;
  const ctaLabel = ctaLabelRaw.value || 'Request Info';

  const ctaUrl = readOptionalSafeHttpUrl(raw.ctaUrl, 'ctaUrl');
  if (!ctaUrl.ok) return ctaUrl;

  let leadCaptureEnabled = true;
  if (raw.leadCaptureEnabled !== undefined) {
    if (typeof raw.leadCaptureEnabled !== 'boolean') {
      return { ok: false, error: 'leadCaptureEnabled must be a boolean' };
    }
    leadCaptureEnabled = raw.leadCaptureEnabled;
  }

  return {
    ok: true,
    value: {
      headline: headline.value,
      subheadline: subheadline.value,
      body: body.value,
      propertyAddress,
      price,
      imageUrl: imageUrl.value,
      ctaLabel,
      ctaUrl: ctaUrl.value,
      leadCaptureEnabled,
    },
  };
}

export function readStoredLandingPageContent(raw: unknown): LandingPageContent {
  const parsed = parseLandingPageContent(raw);
  if (parsed.ok) return parsed.value;
  return { ...DEFAULT_LANDING_PAGE_CONTENT };
}

export function parseLandingPageCreate(raw: unknown): ValidationResult<{
  name: string;
  slug: string;
  content: LandingPageContent;
  published: boolean;
}> {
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

  const slugInput = raw.slug !== undefined && raw.slug !== null && raw.slug !== '' ? raw.slug : name;
  const slug = normalizePageSlug(slugInput);
  if (!slug) {
    return { ok: false, error: 'slug must contain letters or numbers' };
  }

  const content = parseLandingPageContent(raw.content);
  if (!content.ok) return content;

  let published = false;
  if (raw.published !== undefined) {
    if (typeof raw.published !== 'boolean') {
      return { ok: false, error: 'published must be a boolean' };
    }
    published = raw.published;
  }

  return { ok: true, value: { name, slug, content: content.value, published } };
}

export function parseLandingPagePatch(raw: unknown): ValidationResult<{
  name?: string;
  slug?: string;
  content?: LandingPageContent;
  published?: boolean;
}> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const out: { name?: string; slug?: string; content?: LandingPageContent; published?: boolean } = {};

  if ('name' in raw && raw.name !== undefined) {
    if (typeof raw.name !== 'string' || !raw.name.trim()) {
      return { ok: false, error: 'name must be a non-empty string' };
    }
    const name = raw.name.trim();
    if (name.length > 160) {
      return { ok: false, error: 'name must be 160 characters or fewer' };
    }
    out.name = name;
  }
  if ('slug' in raw && raw.slug !== undefined) {
    const slug = normalizePageSlug(raw.slug);
    if (!slug) {
      return { ok: false, error: 'slug must contain letters or numbers' };
    }
    out.slug = slug;
  }
  if ('content' in raw && raw.content !== undefined) {
    const content = parseLandingPageContent(raw.content);
    if (!content.ok) return content;
    out.content = content.value;
  }
  if ('published' in raw && raw.published !== undefined) {
    if (typeof raw.published !== 'boolean') {
      return { ok: false, error: 'published must be a boolean' };
    }
    out.published = raw.published;
  }

  if (Object.keys(out).length === 0) {
    return { ok: false, error: 'No valid fields to update' };
  }
  return { ok: true, value: out };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAFE_PHONE_RE = /^\+?[0-9\s().-]{7,32}$/;

export interface PublicLeadCaptureInput {
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  message: string | null;
}

export function parsePublicLeadCapture(raw: unknown): ValidationResult<PublicLeadCaptureInput> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  if (typeof raw.firstName !== 'string' || !raw.firstName.trim()) {
    return { ok: false, error: 'firstName is required' };
  }
  const firstName = raw.firstName.trim();
  if (firstName.length > 100) {
    return { ok: false, error: 'firstName must be 100 characters or fewer' };
  }

  let lastName: string | null = null;
  if (raw.lastName !== undefined && raw.lastName !== null && raw.lastName !== '') {
    if (typeof raw.lastName !== 'string') {
      return { ok: false, error: 'lastName must be a string' };
    }
    const t = raw.lastName.trim();
    if (t.length > 100) return { ok: false, error: 'lastName must be 100 characters or fewer' };
    lastName = t || null;
  }

  let email: string | null = null;
  if (raw.email !== undefined && raw.email !== null && raw.email !== '') {
    if (typeof raw.email !== 'string') {
      return { ok: false, error: 'email must be a valid email address' };
    }
    const t = raw.email.trim();
    if (t) {
      if (t.length > 254 || !EMAIL_RE.test(t)) {
        return { ok: false, error: 'email must be a valid email address' };
      }
      email = t.toLowerCase();
    }
  }

  let phone: string | null = null;
  if (raw.phone !== undefined && raw.phone !== null && raw.phone !== '') {
    if (typeof raw.phone !== 'string') {
      return { ok: false, error: 'phone must be a valid phone number' };
    }
    const t = raw.phone.trim();
    if (t) {
      if (!SAFE_PHONE_RE.test(t)) {
        return { ok: false, error: 'phone must be a valid phone number' };
      }
      phone = t;
    }
  }

  if (!email && !phone) {
    return { ok: false, error: 'Provide an email address or phone number so we can reach you' };
  }

  let message: string | null = null;
  if (raw.message !== undefined && raw.message !== null && raw.message !== '') {
    if (typeof raw.message !== 'string') {
      return { ok: false, error: 'message must be a string' };
    }
    const t = raw.message.trim();
    if (t.length > 2000) {
      return { ok: false, error: 'message must be 2000 characters or fewer' };
    }
    message = t || null;
  }

  return {
    ok: true,
    value: { firstName, lastName, email, phone, message },
  };
}

export function buildFunnelLeadSource(funnelId: string, slug: string): string {
  const cleanSlug = normalizePageSlug(slug) || 'home';
  return `funnel:${funnelId}:${cleanSlug}`;
}

export interface FunnelStats {
  totalPages: number;
  publishedPages: number;
  capturedLeads: number;
}

export const LANDING_PAGE_TEMPLATE_KEYS = [
  'single-property',
  'open-house',
  'lead-capture',
  'custom',
] as const;

export type LandingPageTemplateKey = (typeof LANDING_PAGE_TEMPLATE_KEYS)[number];

export function parseLandingPageTemplateKey(raw: unknown): LandingPageTemplateKey | null {
  if (typeof raw !== 'string') return null;
  const t = raw.trim().toLowerCase();
  return (LANDING_PAGE_TEMPLATE_KEYS as readonly string[]).includes(t)
    ? (t as LandingPageTemplateKey)
    : null;
}

export interface LandingPageTemplatePreset {
  key: LandingPageTemplateKey;
  label: string;
  defaultName: string;
  defaultSlug: string;
  defaultContent: LandingPageContent;
}

export const LANDING_PAGE_TEMPLATES: Record<LandingPageTemplateKey, LandingPageTemplatePreset> = {
  'single-property': {
    key: 'single-property',
    label: 'Single-Property Site',
    defaultName: 'Property Website',
    defaultSlug: 'property-site',
    defaultContent: {
      headline: 'Featured Home for Sale',
      subheadline: 'Schedule a private tour or request property details.',
      body: 'Explore key highlights, neighborhood details, and requesting disclosures directly from your agent.',
      propertyAddress: null,
      price: null,
      imageUrl: null,
      ctaLabel: 'Schedule a Showing',
      ctaUrl: null,
      leadCaptureEnabled: true,
    },
  },
  'open-house': {
    key: 'open-house',
    label: 'Open House Sign-In',
    defaultName: 'Open House Sign-In',
    defaultSlug: 'open-house',
    defaultContent: {
      headline: 'Open House Registration',
      subheadline: 'Sign in for property updates, disclosures, and private showing availability.',
      body: 'Drop your contact details below and the listing agent will send full property details and follow up promptly.',
      propertyAddress: null,
      price: null,
      imageUrl: null,
      ctaLabel: 'Sign In for Open House',
      ctaUrl: null,
      leadCaptureEnabled: true,
    },
  },
  'lead-capture': {
    key: 'lead-capture',
    label: 'Buyer / Seller Lead Capture',
    defaultName: 'Lead Capture Page',
    defaultSlug: 'get-started',
    defaultContent: {
      headline: 'Get a Free Home Consultation',
      subheadline: 'Tell us what you are looking for and get a personalized plan within 24 hours.',
      body: 'Whether you are buying, selling, or investing, share your goals below to connect with a local real estate specialist.',
      propertyAddress: null,
      price: null,
      imageUrl: null,
      ctaLabel: 'Get Started',
      ctaUrl: null,
      leadCaptureEnabled: true,
    },
  },
  custom: {
    key: 'custom',
    label: 'Custom Page',
    defaultName: 'Custom Landing Page',
    defaultSlug: 'custom',
    defaultContent: { ...DEFAULT_LANDING_PAGE_CONTENT },
  },
};

export function buildLandingPageTemplate(
  template: LandingPageTemplateKey,
  overrides?: Partial<LandingPageContent>
): LandingPageContent {
  const base = LANDING_PAGE_TEMPLATES[template].defaultContent;
  const merged: LandingPageContent = {
    ...base,
    ...overrides,
  };
  const parsed = parseLandingPageContent(merged);
  return parsed.ok ? parsed.value : { ...base };
}

export function parseFunnelCreateStrict(
  raw: unknown
): ValidationResult<{ name: string; domain: string | null; template: LandingPageTemplateKey }> {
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

  let domain: string | null = null;
  if (raw.domain !== undefined && raw.domain !== null) {
    if (typeof raw.domain !== 'string') {
      return { ok: false, error: 'domain must be a valid hostname or null' };
    }
    if (raw.domain.trim() !== '') {
      const normalized = normalizeFunnelDomain(raw.domain);
      if (!normalized) {
        return { ok: false, error: 'domain must be a valid hostname (e.g. openhouse.example.com)' };
      }
      domain = normalized;
    }
  }

  let template: LandingPageTemplateKey = 'custom';
  if (raw.template !== undefined && raw.template !== null && raw.template !== '') {
    const parsedTemplate = parseLandingPageTemplateKey(raw.template);
    if (!parsedTemplate) {
      return {
        ok: false,
        error: `Invalid template. Expected one of: ${LANDING_PAGE_TEMPLATE_KEYS.join(', ')}`,
      };
    }
    template = parsedTemplate;
  }

  return { ok: true, value: { name, domain, template } };
}

export function aggregateFunnelStats(
  funnelIds: string[],
  pagesByFunnel: Map<string, Array<{ published: boolean }>>,
  contactSources: Array<string | null | undefined>
): Map<string, FunnelStats> {
  const map = new Map<string, FunnelStats>();
  for (const id of funnelIds) {
    const pages = pagesByFunnel.get(id) ?? [];
    map.set(id, {
      totalPages: pages.length,
      publishedPages: pages.filter((p) => p.published).length,
      capturedLeads: 0,
    });
  }
  for (const src of contactSources) {
    if (!src || !src.startsWith('funnel:')) continue;
    const rest = src.slice('funnel:'.length);
    const sepIdx = rest.indexOf(':');
    if (sepIdx <= 0) continue;
    const funnelId = rest.slice(0, sepIdx);
    const stats = map.get(funnelId);
    if (stats) {
      stats.capturedLeads += 1;
    }
  }
  return map;
}

export function isValidFunnelRouteParam(id: unknown): id is string {
  return isValidRouteId(id);
}

export function slugLookupCandidates(rawSlug: unknown): string[] {
  const normalized = normalizePageSlug(rawSlug);
  if (!normalized) return [];
  return [normalized, `/${normalized}`];
}
