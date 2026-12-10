// ─── CyberBackgroundChecks Integration Client ──────────────────────────────
//
// cyberbackgroundchecks.com is a consumer people-search / background-check
// service. It does NOT publish an official REST API, and its web assets are
// protected by Cloudflare "Managed Challenge" bot detection. As a result this
// client never fabricates records — it provides:
//
//   1. Deep-link builders so an operator can one-click open a pre-filled
//      search (name / address / phone / email) from inside the CRM.
//   2. A best-effort `lookupPerson` that attempts a server-side fetch and
//      detects the Cloudflare challenge / bot wall, reporting an honest
//      `blocked` or `unavailable` status instead of invented data.
//
// Search URL patterns (observed):
//   https://www.cyberbackgroundchecks.com/name    ?firstName=&lastName=&state=
//   https://www.cyberbackgroundchecks.com/address ?street=&city=&state=
//   https://www.cyberbackgroundchecks.com/phone   ?phone=
//   https://www.cyberbackgroundchecks.com/email   ?email=
// ───────────────────────────────────────────────────────────────────────────

export const CYBER_BG_BASE = 'https://www.cyberbackgroundchecks.com';

export type CyberBgSearchMode = 'name' | 'address' | 'phone' | 'email';

export type CyberBgPersonInput = {
  firstName?: string;
  lastName?: string;
  address?: string;
  city?: string;
  state?: string;
  phone?: string;
  email?: string;
};

export type CyberBgLookupResult = {
  found: boolean;
  blocked: boolean;
  provider: string;
  confidence: number;
  searchUrl: string;
  note: string;
  raw?: unknown;
};

function clean(value?: string): string {
  return (value || '').trim();
}

/**
 * Build a deep link for an operator-assisted search.
 */
export function buildSearchUrl(mode: CyberBgSearchMode, input: CyberBgPersonInput): string {
  const base = `${CYBER_BG_BASE}/${mode}`;
  const params = new URLSearchParams();

  if (mode === 'name') {
    if (clean(input.firstName)) params.set('firstName', clean(input.firstName));
    if (clean(input.lastName)) params.set('lastName', clean(input.lastName));
    if (clean(input.state)) params.set('state', clean(input.state));
    if (clean(input.city)) params.set('city', clean(input.city));
  } else if (mode === 'address') {
    const street = clean(input.address);
    const cityState = [clean(input.city), clean(input.state)].filter(Boolean).join(', ');
    if (street) params.set('street', street);
    if (cityState) params.set('location', cityState);
  } else if (mode === 'phone') {
    if (clean(input.phone)) params.set('phone', clean(input.phone));
  } else if (mode === 'email') {
    if (clean(input.email)) params.set('email', clean(input.email));
  }

  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

/**
 * Build the complete set of deep links for a given person, for the UI.
 */
export function buildAllSearchUrls(input: CyberBgPersonInput): Record<CyberBgSearchMode, string> {
  return {
    name: buildSearchUrl('name', input),
    address: buildSearchUrl('address', input),
    phone: buildSearchUrl('phone', input),
    email: buildSearchUrl('email', input),
  };
}

function detectCloudflareBlock(html: string): boolean {
  const h = html.toLowerCase();
  return (
    h.includes('checking your browser') ||
    h.includes('managed challenge') ||
    h.includes('enable javascript and cookies') ||
    h.includes('cf_chl_opt') ||
    h.includes('challenge-platform')
  );
}

/**
 * Best-effort people lookup.
 *
 * The site is fronted by Cloudflare bot protection and exposes no JSON API, so
 * in practice a server-side call will return the challenge page. This function
 * surfaces that reality (`blocked: true`) rather than pretending to have data.
 *
 * If a future `CYBERBG_API_KEY` / official endpoint becomes available, wire it
 * here — the return shape is already designed to carry normalized results.
 */
export async function lookupPerson(
  input: CyberBgPersonInput,
  mode: CyberBgSearchMode = 'name'
): Promise<CyberBgLookupResult> {
  const searchUrl = buildSearchUrl(mode, input);
  const apiKey = process.env.CYBERBG_API_KEY;

  // Official API path (future): use the key if configured.
  const officialEndpoint = process.env.CYBERBG_API_ENDPOINT;
  if (officialEndpoint && apiKey) {
    try {
      const res = await fetch(officialEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ ...input, mode }),
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) {
        const data = await res.json();
        return {
          found: true,
          blocked: false,
          provider: 'cyberbackgroundchecks-api',
          confidence: 0.8,
          searchUrl,
          note: 'Official API match',
          raw: data,
        };
      }
    } catch {
      // fall through to scraping attempt below
    }
  }

  try {
    const res = await fetch(searchUrl, {
      headers: {
        Accept: 'text/html',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(15000),
    });

    const html = await res.text();

    if (res.status === 403 || detectCloudflareBlock(html)) {
      return {
        found: false,
        blocked: true,
        provider: 'cyberbackgroundchecks-scrape',
        confidence: 0,
        searchUrl,
        note:
          'cyberbackgroundchecks.com is protected by Cloudflare bot detection and has no public API. Open the search URL manually to complete this lookup.',
      };
    }

    // We cannot reliably parse the server-rendered results without a stable
    // markup contract; report a neutral "manual review" outcome.
    return {
      found: false,
      blocked: false,
      provider: 'cyberbackgroundchecks-scrape',
      confidence: 0,
      searchUrl,
      note: 'Page returned but results could not be parsed automatically. Use the deep link for manual review.',
      raw: html.slice(0, 500),
    };
  } catch (err: any) {
    return {
      found: false,
      blocked: false,
      provider: 'cyberbackgroundchecks-scrape',
      confidence: 0,
      searchUrl,
      note: `Lookup failed: ${err?.message || 'network error'}`,
    };
  }
}

/**
 * Normalize free-form results (when an operator pastes findings back in) into
 * a stable record suitable for storage on a Contact / Lead.
 */
export function normalizeFindings(input: Record<string, unknown>): {
  addresses: string[];
  phones: string[];
  emails: string[];
  relatives: string[];
  records: Record<string, unknown>[];
} {
  const addresses: string[] = [];
  const phones: string[] = [];
  const emails: string[] = [];
  const relatives: string[] = [];
  const records: Record<string, unknown>[] = [];

  const push = (list: string[], value: unknown) => {
    if (typeof value === 'string' && value.trim() && !list.includes(value.trim())) {
      list.push(value.trim());
    }
  };

  const walk = (node: unknown) => {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node === 'object') {
      const obj = node as Record<string, unknown>;
      for (const [key, value] of Object.entries(obj)) {
        const k = key.toLowerCase();
        if (typeof value === 'string') {
          if (k.includes('phone') || k.includes('tel')) push(phones, value);
          else if (k.includes('email')) push(emails, value);
          else if (k.includes('address') || k.includes('street') || k.includes('city')) push(addresses, value);
          else if (k.includes('relative') || k.includes('associate') || k.includes('family')) push(relatives, value);
        }
        walk(value);
      }
      return;
    }
  };

  walk(input);
  if (Object.keys(input).length) records.push(input);

  return { addresses, phones, emails, relatives, records };
}
