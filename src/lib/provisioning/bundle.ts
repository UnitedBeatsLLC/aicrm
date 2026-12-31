// W3 — provisioning bundle shape and validation.
// Pure compute only (no Prisma): the snapshot/apply routes read and write this
// shape, and these helpers are what make it testable without a database.

export type BundleStage = {
  name: string;
  order: number;
  color: string | null;
};

export type BundlePipeline = {
  name: string;
  isDefault: boolean;
  stages: BundleStage[];
};

export type BundleTrigger = {
  type: string;
  config: unknown;
};

export type BundleAction = {
  type: string;
  config: unknown;
};

export type BundleWorkflow = {
  name: string;
  description: string | null;
  isActive: boolean;
  triggers: BundleTrigger[];
  actions: BundleAction[];
};

export type BundlePage = {
  name: string;
  slug: string;
  content: unknown;
  published: boolean;
};

export type BundleFunnel = {
  name: string;
  pages: BundlePage[];
};

export type BundleSettings = {
  appName: string | null;
  logoUrl: string | null;
  primaryColor: string | null;
};

export type SetupBundle = {
  settings: BundleSettings;
  pipelines: BundlePipeline[];
  workflows: BundleWorkflow[];
  funnels: BundleFunnel[];
};

export type BundleSummary = {
  pipelineCount: number;
  stageCount: number;
  workflowCount: number;
  triggerCount: number;
  actionCount: number;
  funnelCount: number;
  pageCount: number;
  hasSettings: boolean;
  isEmpty: boolean;
};

const REQUIRED_KEYS = ['settings', 'pipelines', 'workflows', 'funnels'] as const;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export type ParseResult =
  | { ok: true; bundle: SetupBundle; error: null }
  | { ok: false; bundle: null; error: string };

/**
 * Validate an untrusted value (API body / stored JSON) as a SetupBundle.
 * Returns a normalized bundle, or an error string describing the first problem.
 *
 * Normalization is deliberate: missing optional pieces become empty collections
 * rather than being rejected, so a bundle captured before a feature existed
 * still applies cleanly.
 */
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

function parseOptionalSafeLogoUrl(raw: unknown): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw === undefined || raw === null) return { ok: true, value: null };
  if (typeof raw !== 'string') return { ok: false, error: 'payload.settings.logoUrl must be a valid http(s) URL or null' };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'payload.settings.logoUrl must use http: or https:' };
    }
    return { ok: true, value: trimmed };
  } catch {
    return { ok: false, error: 'payload.settings.logoUrl must be a valid http(s) URL' };
  }
}

export function parseBundle(raw: unknown): ParseResult {
  if (!isObject(raw)) return { ok: false, bundle: null, error: 'payload must be an object' };

  for (const key of REQUIRED_KEYS) {
    if (!(key in raw)) return { ok: false, bundle: null, error: 'payload missing "' + key + '"' };
  }

  const settingsRaw = raw.settings;
  if (!isObject(settingsRaw)) return { ok: false, bundle: null, error: 'payload.settings must be an object' };

  const pipelinesRaw = raw.pipelines;
  const workflowsRaw = raw.workflows;
  const funnelsRaw = raw.funnels;
  if (!Array.isArray(pipelinesRaw)) return { ok: false, bundle: null, error: 'payload.pipelines must be an array' };
  if (!Array.isArray(workflowsRaw)) return { ok: false, bundle: null, error: 'payload.workflows must be an array' };
  if (!Array.isArray(funnelsRaw)) return { ok: false, bundle: null, error: 'payload.funnels must be an array' };

  const appName =
    typeof settingsRaw.appName === 'string' && settingsRaw.appName.trim() ? settingsRaw.appName.trim() : null;
  if (appName && appName.length > 80) {
    return { ok: false, bundle: null, error: 'payload.settings.appName must be 80 characters or fewer' };
  }
  const logoUrlRes = parseOptionalSafeLogoUrl(settingsRaw.logoUrl);
  if (!logoUrlRes.ok) return { ok: false, bundle: null, error: logoUrlRes.error };

  let primaryColor: string | null = null;
  if (settingsRaw.primaryColor !== undefined && settingsRaw.primaryColor !== null) {
    if (typeof settingsRaw.primaryColor !== 'string') {
      return { ok: false, bundle: null, error: 'payload.settings.primaryColor must be a hex color or null' };
    }
    const trimmedColor = settingsRaw.primaryColor.trim();
    if (trimmedColor) {
      if (!HEX_COLOR_RE.test(trimmedColor)) {
        return { ok: false, bundle: null, error: 'payload.settings.primaryColor must be a 6-digit hex color (#rrggbb)' };
      }
      primaryColor = trimmedColor.toLowerCase();
    }
  }

  const settings: BundleSettings = {
    appName,
    logoUrl: logoUrlRes.value,
    primaryColor,
  };

  const pipelines: BundlePipeline[] = [];
  for (const item of pipelinesRaw) {
    if (!isObject(item)) return { ok: false, bundle: null, error: 'each pipeline must be an object' };
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    if (!name) return { ok: false, bundle: null, error: 'each pipeline needs a name' };
    const stagesRaw = Array.isArray(item.stages) ? item.stages : [];
    const stages: BundleStage[] = [];
    for (const s of stagesRaw) {
      if (!isObject(s)) return { ok: false, bundle: null, error: 'each stage must be an object' };
      const sName = typeof s.name === 'string' ? s.name.trim() : '';
      if (!sName) return { ok: false, bundle: null, error: 'each stage needs a name' };
      stages.push({
        name: sName,
        order: typeof s.order === 'number' && Number.isFinite(s.order) ? Math.trunc(s.order) : stages.length,
        color: typeof s.color === 'string' && s.color.trim() ? s.color.trim() : null,
      });
    }
    stages.sort((a, b) => a.order - b.order);
    pipelines.push({ name, isDefault: item.isDefault === true, stages });
  }

  const workflows: BundleWorkflow[] = [];
  for (const item of workflowsRaw) {
    if (!isObject(item)) return { ok: false, bundle: null, error: 'each workflow must be an object' };
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    if (!name) return { ok: false, bundle: null, error: 'each workflow needs a name' };
    const triggers: BundleTrigger[] = [];
    for (const t of Array.isArray(item.triggers) ? item.triggers : []) {
      if (!isObject(t)) return { ok: false, bundle: null, error: 'each trigger must be an object' };
      const type = typeof t.type === 'string' ? t.type.trim() : '';
      if (!type) return { ok: false, bundle: null, error: 'each trigger needs a type' };
      triggers.push({ type, config: t.config ?? null });
    }
    const actions: BundleAction[] = [];
    for (const a of Array.isArray(item.actions) ? item.actions : []) {
      if (!isObject(a)) return { ok: false, bundle: null, error: 'each action must be an object' };
      const type = typeof a.type === 'string' ? a.type.trim() : '';
      if (!type) return { ok: false, bundle: null, error: 'each action needs a type' };
      actions.push({ type, config: a.config ?? null });
    }
    workflows.push({
      name,
      description: typeof item.description === 'string' && item.description.trim() ? item.description.trim() : null,
      isActive: item.isActive !== false,
      triggers,
      actions,
    });
  }

  const funnels: BundleFunnel[] = [];
  for (const item of funnelsRaw) {
    if (!isObject(item)) return { ok: false, bundle: null, error: 'each funnel must be an object' };
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    if (!name) return { ok: false, bundle: null, error: 'each funnel needs a name' };
    const pages: BundlePage[] = [];
    for (const p of Array.isArray(item.pages) ? item.pages : []) {
      if (!isObject(p)) return { ok: false, bundle: null, error: 'each page must be an object' };
      const pName = typeof p.name === 'string' ? p.name.trim() : '';
      const slug = typeof p.slug === 'string' ? p.slug.trim() : '';
      if (!pName) return { ok: false, bundle: null, error: 'each page needs a name' };
      if (!slug) return { ok: false, bundle: null, error: 'each page needs a slug' };
      pages.push({
        name: pName,
        slug,
        content: p.content ?? null,
        published: p.published === true,
      });
    }
    // Funnel.domain is @unique and tenant-specific — never carried in a bundle.
    funnels.push({ name, pages });
  }

  return {
    ok: true,
    bundle: { settings, pipelines, workflows, funnels },
    error: null,
  };
}

/** Counts for display, and the `isEmpty` flag the UI uses to warn before apply. */
export function summarizeBundle(bundle: SetupBundle): BundleSummary {
  const stageCount = bundle.pipelines.reduce((n, p) => n + p.stages.length, 0);
  const triggerCount = bundle.workflows.reduce((n, w) => n + w.triggers.length, 0);
  const actionCount = bundle.workflows.reduce((n, w) => n + w.actions.length, 0);
  const pageCount = bundle.funnels.reduce((n, f) => n + f.pages.length, 0);
  const hasSettings = Boolean(bundle.settings.appName || bundle.settings.logoUrl || bundle.settings.primaryColor);
  const isEmpty =
    bundle.pipelines.length === 0 &&
    bundle.workflows.length === 0 &&
    bundle.funnels.length === 0 &&
    !hasSettings;
  return {
    pipelineCount: bundle.pipelines.length,
    stageCount,
    workflowCount: bundle.workflows.length,
    triggerCount,
    actionCount,
    funnelCount: bundle.funnels.length,
    pageCount,
    hasSettings,
    isEmpty,
  };
}

/** Empty bundle — the zero value a snapshot produces for an unconfigured tenant. */
export function emptyBundle(): SetupBundle {
  return {
    settings: { appName: null, logoUrl: null, primaryColor: null },
    pipelines: [],
    workflows: [],
    funnels: [],
  };
}
