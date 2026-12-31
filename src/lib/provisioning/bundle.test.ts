import { describe, it, expect } from 'vitest';
import { parseBundle, summarizeBundle, emptyBundle, type SetupBundle } from './bundle';

describe('parseBundle', () => {
  it('rejects a non-object payload', () => {
    const r = parseBundle('nope');
    expect(r.error).toMatch(/object/);
  });

  it('rejects a payload missing a required key', () => {
    const r = parseBundle({ settings: {}, pipelines: [], workflows: [] });
    expect(r.error).toMatch(/funnels/);
  });

  it('rejects a pipeline without a name', () => {
    const r = parseBundle({
      settings: {},
      pipelines: [{ stages: [] }],
      workflows: [],
      funnels: [],
    });
    expect(r.error).toMatch(/pipeline needs a name/);
  });

  it('rejects a stage without a name', () => {
    const r = parseBundle({
      settings: {},
      pipelines: [{ name: 'Sales', stages: [{ order: 0 }] }],
      workflows: [],
      funnels: [],
    });
    expect(r.error).toMatch(/stage needs a name/);
  });

  it('rejects a trigger without a type', () => {
    const r = parseBundle({
      settings: {},
      pipelines: [],
      workflows: [{ name: 'Follow up', triggers: [{ config: {} }], actions: [] }],
      funnels: [],
    });
    expect(r.error).toMatch(/trigger needs a type/);
  });

  it('rejects a page without a slug', () => {
    const r = parseBundle({
      settings: {},
      pipelines: [],
      workflows: [],
      funnels: [{ name: 'Landing', pages: [{ name: 'Home' }] }],
    });
    expect(r.error).toMatch(/page needs a slug/);
  });

  it('normalizes a full payload and sorts stages by order', () => {
    const r = parseBundle({
      settings: { appName: '  Acme Realty  ', logoUrl: '', primaryColor: '#112233' },
      pipelines: [
        {
          name: 'Sales',
          isDefault: true,
          stages: [
            { name: 'Closed', order: 2, color: '#00ff00' },
            { name: 'New Lead', order: 0, color: null },
            { name: 'Contacted', order: 1 },
          ],
        },
      ],
      workflows: [
        {
          name: 'Welcome',
          description: '  greet them  ',
          isActive: false,
          triggers: [{ type: 'TAG_ADDED', config: { tagName: 'Hot' } }],
          actions: [{ type: 'SEND_EMAIL' }],
        },
      ],
      funnels: [
        {
          name: 'Buyer',
          pages: [
            { name: 'Home', slug: '/home', published: true },
            { name: 'Opt-in', slug: '/opt-in' },
          ],
        },
      ],
    });

    expect(r.error).toBeNull();
    const b = r.bundle!;
    expect(b.settings.appName).toBe('Acme Realty');
    expect(b.settings.logoUrl).toBeNull(); // empty string clears
    expect(b.settings.primaryColor).toBe('#112233');
    expect(b.pipelines[0].stages.map((s) => s.name)).toEqual(['New Lead', 'Contacted', 'Closed']);
    expect(b.workflows[0].isActive).toBe(false);
    expect(b.workflows[0].description).toBe('greet them');
    expect(b.workflows[0].actions[0].config).toBeNull();
    expect(b.funnels[0].pages[1].published).toBe(false);
  });

  it('defaults stage order to positional when missing', () => {
    const r = parseBundle({
      settings: {},
      pipelines: [{ name: 'P', stages: [{ name: 'A' }, { name: 'B' }] }],
      workflows: [],
      funnels: [],
    });
    expect(r.error).toBeNull();
    expect(r.bundle!.pipelines[0].stages.map((s) => s.order)).toEqual([0, 1]);
  });

  it('accepts a bundle captured as empty collections', () => {
    const r = parseBundle(emptyBundle());
    expect(r.error).toBeNull();
    expect(summarizeBundle(r.bundle!).isEmpty).toBe(true);
  });

  it('rejects unsafe logoUrl and invalid primaryColor in bundle settings', () => {
    expect(
      parseBundle({
        settings: { logoUrl: 'javascript:alert(1)' },
        pipelines: [],
        workflows: [],
        funnels: [],
      }).error
    ).toMatch(/logoUrl/);

    expect(
      parseBundle({
        settings: { primaryColor: 'blue' },
        pipelines: [],
        workflows: [],
        funnels: [],
      }).error
    ).toMatch(/primaryColor/);
  });
});

describe('summarizeBundle', () => {
  const full: SetupBundle = {
    settings: { appName: 'Acme', logoUrl: null, primaryColor: '#2563eb' },
    pipelines: [{ name: 'P', isDefault: true, stages: [{ name: 'a', order: 0, color: null }, { name: 'b', order: 1, color: null }] }],
    workflows: [
      {
        name: 'W',
        description: null,
        isActive: true,
        triggers: [{ type: 'T', config: null }, { type: 'U', config: null }],
        actions: [{ type: 'A', config: null }],
      },
    ],
    funnels: [{ name: 'F', pages: [{ name: 'p', slug: '/p', content: null, published: true }] }],
  };

  it('counts every nested element', () => {
    const s = summarizeBundle(full);
    expect(s.pipelineCount).toBe(1);
    expect(s.stageCount).toBe(2);
    expect(s.workflowCount).toBe(1);
    expect(s.triggerCount).toBe(2);
    expect(s.actionCount).toBe(1);
    expect(s.funnelCount).toBe(1);
    expect(s.pageCount).toBe(1);
    expect(s.hasSettings).toBe(true);
    expect(s.isEmpty).toBe(false);
  });

  it('flags a settings-only bundle as non-empty', () => {
    const s = summarizeBundle({
      ...emptyBundle(),
      settings: { appName: 'X', logoUrl: null, primaryColor: null },
    });
    expect(s.hasSettings).toBe(true);
    expect(s.isEmpty).toBe(false);
  });
});
