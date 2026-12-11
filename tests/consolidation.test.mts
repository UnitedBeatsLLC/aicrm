/*************************************************
 * Consolidation + LeadG middleware regressions
 *
 * 1. Settings subpages (/dashboard/settings/<tab>) were standalone
 *    duplicates of the inline SettingsTabs panels. They now redirect
 *    to /dashboard/settings?tab=<tab> (same pattern as the earlier
 *    reporting/analytics merge).
 * 2. LeadG used next-auth withAuth, which never intercepts in this
 *    stack: logged-out /leadg/dashboard hung on "Loading...". Its
 *    middleware must be the hand-written getToken guard with a
 *    mount-aware sign-in redirect. (v0.67.8)
 * 3. The four workflow wizards were standalone pages at /workflows/*
 *    (outside the dashboard shell) with dashboard stubs pointing OUT
 *    of the dashboard. They are now tabs of the single consolidated
 *    /dashboard/workflows page (?tab=<slug>); every legacy path
 *    redirects there and the wizard implementations live in
 *    src/components/workflows/wizards/ (v0.67.41).
 *************************************************/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

const SETTINGS_TABS = ['ai-memory', 'ai-models', 'branding', 'email', 'integrations', 'mcp', 'team', 'voice'];

for (const tab of SETTINGS_TABS) {
  test(`settings/${tab} redirects into the consolidated settings page`, () => {
    const src = read(`src/app/dashboard/settings/${tab}/page.tsx`);
    assert.match(src, /redirect\(/, 'subpage must redirect, not render a duplicate panel');
    assert.match(src, new RegExp(`/dashboard/settings\\?tab=${tab}`), `must target ?tab=${tab}`);
  });
}

test('SettingsTabs never imports panels from route files (redirect stubs crash tabs)', () => {
  const src = read('src/components/dashboard/SettingsTabs.tsx');
  assert.doesNotMatch(
    src,
    /from '@\/app\/dashboard\/settings\//,
    'tabs must import shared components (src/components/settings/*), not page routes - a redirect stub rendered as a tab throws React #310',
  );
});

test('SettingsTabs panel remounts per tab via key={active} (React #310 residual)', () => {
  const src = read('src/components/dashboard/SettingsTabs.tsx');
  assert.match(
    src,
    /key=\{active\}/,
    'tab-panel wrapper must carry key={active} to force a clean fiber mount per tab',
  );
  assert.match(
    src,
    /history\.replaceState/,
    'tab flips must use replaceState — router.replace reopens trigger A of the #310 race',
  );
  assert.doesNotMatch(
    src,
    /router\.replace\(/,
    'do not reintroduce router.replace on this surface (v0.67.138 do-not-retry)',
  );
});

test('team chat route redirects into the unified inbox', () => {
  const src = read('src/app/dashboard/chat/page.tsx');
  assert.match(src, /redirect\('\/dashboard\/inbox'\)/, 'chat must redirect to the inbox that embeds TeamChat');
  const nav = read('src/components/dashboard/SidebarNav.tsx');
  assert.doesNotMatch(nav, /href: '\/dashboard\/chat'/, 'sidebar must not carry the duplicate chat item');
});

const WORKFLOW_SLUGS = ['foreclosure-intake', 'listing-entry', 'marketing-media', 'offer-draft'];

for (const slug of WORKFLOW_SLUGS) {
  test(`workflow wizard ${slug} is a tab of the consolidated page, not a standalone route`, () => {
    // The implementation lives in the shared wizards directory...
    const impl = read(`src/components/workflows/wizards/${slug}.tsx`);
    assert.match(impl, /WorkflowStudio|PipelineTriggerPanel/, 'wizard body must render here');

    // ...and BOTH legacy depths (dashboard subpage + bare /workflows)
    // redirect into the consolidated page's tab, preserving prefill params.
    for (const base of [
      `src/app/dashboard/workflows/${slug}/page.tsx`,
      `src/app/workflows/${slug}/page.tsx`,
    ]) {
      const src = read(base);
      assert.match(src, /redirect\(workflowTabHref\(/, `${base} must redirect via workflowTabHref`);
      assert.doesNotMatch(src, /WorkflowStudio/, `${base} must not duplicate the wizard implementation`);
    }
  });
}

test('consolidated workflows page hosts all four wizard tabs', () => {
  const src = read('src/app/dashboard/workflows/page.tsx');
  for (const slug of WORKFLOW_SLUGS) {
    // Plain substring check (slug is an allowlisted literal here; avoids
    // dynamic-RegExp construction the linter rightly flags).
    assert.ok(
      src.includes(`tab === '${slug}'`),
      `missing tab panel for ${slug}`,
    );
  }
  // Overview keeps the catalog + automations + resumable sessions.
  assert.match(src, /WorkflowSessionsPanel/);
  assert.match(src, /WorkflowTabs/);
});

test('workflowTabHref targets the tab and preserves CRM prefill params', () => {
  const src = read('src/lib/workflow-routes.ts');
  assert.match(src, /PRESERVED_PARAMS = \['leadId', 'dealId', 'sessionId', 'recordId', 'listingId'\]/);
  assert.match(src, /workflowTabHref/);
  // Sidebar + command center must deep-link to the tab form, never the dead subroutes.
  for (const file of [
    'src/components/dashboard/SidebarNav.tsx',
    'src/components/dashboard/CommandCenter.tsx',
  ]) {
    const nav = read(file);
    assert.doesNotMatch(nav, /\/dashboard\/workflows\/[a-z]/, `${file} must use ?tab= links`);
  }
});

test('bare /workflows redirects to the dashboard workflows index', () => {
  const src = read('src/app/workflows/page.tsx');
  assert.match(src, /redirect\('\/dashboard\/workflows'\)/, 'the workflows index is consolidated under /dashboard');
});

test('leadg middleware is a getToken guard with mount-aware login redirect', () => {
  const src = read('apps/leadg/src/middleware.ts');
  assert.doesNotMatch(src, /next-auth\/middleware|withAuth\(\{/, 'withAuth is inert in this stack and must not be used');
  assert.match(src, /getToken/, 'must verify the session token explicitly');
  assert.match(src, /basePath[^)]*\/login/, 'sign-in redirect must keep the /leadg mount prefix');
});
