import { describe, expect, it } from 'vitest';
import {
  aggregateFunnelStats,
  buildFunnelLeadSource,
  buildLandingPageTemplate,
  DEFAULT_LANDING_PAGE_CONTENT,
  normalizeFunnelDomain,
  normalizePageSlug,
  parseFunnelCreateStrict,
  parseFunnelPatch,
  parseLandingPageContent,
  parseLandingPageCreate,
  parseLandingPagePatch,
  parsePublicLeadCapture,
  readStoredLandingPageContent,
  slugLookupCandidates,
} from './landing-page';

describe('funnel & landing page helpers', () => {
  it('normalizes page slugs cleanly and rejects empty/symbol-only slugs', () => {
    expect(normalizePageSlug(' /Open House/ ')).toBe('open-house');
    expect(normalizePageSlug('/123 Main St!')).toBe('123-main-st');
    expect(normalizePageSlug('!!!')).toBeNull();
    expect(normalizePageSlug(123)).toBeNull();
    expect(slugLookupCandidates('/home')).toEqual(['home', '/home']);
    expect(slugLookupCandidates('!!!')).toEqual([]);
  });

  it('normalizes and validates custom funnel domains', () => {
    expect(normalizeFunnelDomain('https://OpenHouse.Example.com/')).toBe('openhouse.example.com');
    expect(normalizeFunnelDomain('not a domain')).toBeNull();
    expect(normalizeFunnelDomain('localhost')).toBeNull();
    expect(normalizeFunnelDomain('')).toBeNull();
  });

  it('parses funnel patches strictly', () => {
    expect(parseFunnelPatch({ name: ' Spring Listing ', domain: 'https://spring.example.com' })).toEqual({
      ok: true,
      value: { name: 'Spring Listing', domain: 'spring.example.com' },
    });
    expect(parseFunnelPatch({ domain: null })).toEqual({
      ok: true,
      value: { domain: null },
    });
    expect(parseFunnelPatch({}).ok).toBe(false);
    expect(parseFunnelPatch({ domain: 'javascript:alert(1)' }).ok).toBe(false);
  });

  it('parses landing page content and blocks unsafe URLs', () => {
    expect(parseLandingPageContent(undefined)).toEqual({
      ok: true,
      value: { ...DEFAULT_LANDING_PAGE_CONTENT },
    });

    const valid = parseLandingPageContent({
      headline: '  123 Main St Open House  ',
      subheadline: 'Sat 1pm-4pm',
      body: 'Updated kitchen and fenced yard.',
      propertyAddress: '123 Main St, Detroit, MI',
      price: '$325,000',
      imageUrl: 'https://example.com/home.jpg',
      ctaLabel: 'Schedule a Tour',
      ctaUrl: 'https://example.com/tour',
      leadCaptureEnabled: true,
    });
    expect(valid).toEqual({
      ok: true,
      value: {
        headline: '123 Main St Open House',
        subheadline: 'Sat 1pm-4pm',
        body: 'Updated kitchen and fenced yard.',
        propertyAddress: '123 Main St, Detroit, MI',
        price: '$325,000',
        imageUrl: 'https://example.com/home.jpg',
        ctaLabel: 'Schedule a Tour',
        ctaUrl: 'https://example.com/tour',
        leadCaptureEnabled: true,
      },
    });

    expect(parseLandingPageContent({ imageUrl: 'javascript:alert(1)' }).ok).toBe(false);
    expect(parseLandingPageContent({ ctaUrl: 'data:text/html,hi' }).ok).toBe(false);
    expect(parseLandingPageContent({ leadCaptureEnabled: 'yes' }).ok).toBe(false);
    expect(readStoredLandingPageContent(null)).toEqual({ ...DEFAULT_LANDING_PAGE_CONTENT });
  });

  it('validates landing page create and patch payloads', () => {
    const created = parseLandingPageCreate({
      name: 'Open House Sign-In',
      published: true,
      content: { headline: 'Tour this home' },
    });
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.value.slug).toBe('open-house-sign-in');
      expect(created.value.published).toBe(true);
      expect(created.value.content.headline).toBe('Tour this home');
    }

    expect(parseLandingPageCreate({ name: '' }).ok).toBe(false);
    expect(parseLandingPagePatch({ published: true, slug: '/opt-in' })).toEqual({
      ok: true,
      value: { published: true, slug: 'opt-in' },
    });
    expect(parseLandingPagePatch({}).ok).toBe(false);
  });

  it('validates public lead capture inputs strictly', () => {
    expect(
      parsePublicLeadCapture({
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'JANE@Example.com',
        phone: '(313) 555-0199',
        message: 'Interested in Saturday showing',
      })
    ).toEqual({
      ok: true,
      value: {
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane@example.com',
        phone: '(313) 555-0199',
        message: 'Interested in Saturday showing',
      },
    });

    expect(parsePublicLeadCapture({ firstName: 'Jane', phone: '+1 313-555-0100' }).ok).toBe(true);
    expect(parsePublicLeadCapture({ firstName: 'Jane' }).ok).toBe(false);
    expect(parsePublicLeadCapture({ firstName: 'Jane', email: 'not-an-email' }).ok).toBe(false);
    expect(parsePublicLeadCapture({ firstName: '', email: 'a@b.com' }).ok).toBe(false);
  });

  it('aggregates honest funnel stats from pages and captured contact sources', () => {
    expect(buildFunnelLeadSource('f1', '/Open House')).toBe('funnel:f1:open-house');
    const pages = new Map([
      ['f1', [{ published: true }, { published: false }]],
      ['f2', [{ published: false }]],
    ]);
    const stats = aggregateFunnelStats(
      ['f1', 'f2', 'f3'],
      pages,
      ['funnel:f1:home', 'funnel:f1:open-house', 'manual-import', 'funnel:other:home', null]
    );
    expect(stats.get('f1')).toEqual({ totalPages: 2, publishedPages: 1, capturedLeads: 2 });
    expect(stats.get('f2')).toEqual({ totalPages: 1, publishedPages: 0, capturedLeads: 0 });
    expect(stats.get('f3')).toEqual({ totalPages: 0, publishedPages: 0, capturedLeads: 0 });
  });

  it('builds single-property and open-house templates and validates funnel creation', () => {
    const sp = buildLandingPageTemplate('single-property', {
      propertyAddress: '123 Main St, Detroit, MI',
      price: '$349,000',
    });
    expect(sp.propertyAddress).toBe('123 Main St, Detroit, MI');
    expect(sp.price).toBe('$349,000');
    expect(sp.leadCaptureEnabled).toBe(true);

    expect(
      parseFunnelCreateStrict({
        name: ' 123 Main St Site ',
        domain: 'https://123main.example.com/',
        template: 'single-property',
      })
    ).toEqual({
      ok: true,
      value: { name: '123 Main St Site', domain: '123main.example.com', template: 'single-property' },
    });

    expect(parseFunnelCreateStrict({ name: 'Bad Domain', domain: 'not a domain' }).ok).toBe(false);
    expect(parseFunnelCreateStrict({ name: 'Bad Tpl', template: 'unknown' }).ok).toBe(false);
  });
});
