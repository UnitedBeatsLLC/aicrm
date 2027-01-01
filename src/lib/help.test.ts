import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHAT_SUGGESTIONS, findHelpAnswer, HELP_TOPICS, VIDEO_GUIDES } from './help';
import { computeSetupChecklist } from './onboarding/checklist';

function extractDashboardTabIds(): Set<string> {
  const src = readFileSync(
    resolve(process.cwd(), 'src/components/dashboard/DashboardShell.tsx'),
    'utf8'
  );
  const ids = new Set<string>();
  const re = /\bid:\s*'([^']+)',\s*\r?\n\s*label:/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(src)) !== null) {
    ids.add(match[1]);
  }
  return ids;
}

describe('help knowledge base and dashboard navigation parity', () => {
  const validTabs = extractDashboardTabIds();

  it('discovers the live DashboardShell tab IDs', () => {
    expect(validTabs.size).toBeGreaterThanOrEqual(35);
    expect(validTabs.has('workflows')).toBe(true);
    expect(validTabs.has('workflow-builder')).toBe(true);
    expect(validTabs.has('hn-console')).toBe(true);
    expect(validTabs.has('vault')).toBe(true);
  });

  it('maps every Help Center topic and walkthrough targetTab to a real DashboardShell tab', () => {
    for (const topic of HELP_TOPICS) {
      if (topic.targetTab) {
        expect(
          validTabs.has(topic.targetTab),
          `Help topic "${topic.id}" points to unknown tab "${topic.targetTab}"`
        ).toBe(true);
      }
    }
    for (const guide of VIDEO_GUIDES) {
      if (guide.targetTab) {
        expect(
          validTabs.has(guide.targetTab),
          `Walkthrough "${guide.id}" points to unknown tab "${guide.targetTab}"`
        ).toBe(true);
      }
    }
  });

  it('maps every Setup Checklist step tab to a real DashboardShell tab', () => {
    const checklist = computeSetupChecklist({
      contactCount: 0,
      taskCount: 0,
      propertyCount: 0,
      automationCount: 0,
      hasEmailKey: false,
    });
    for (const step of checklist.steps) {
      expect(
        validTabs.has(step.tab),
        `Setup checklist step "${step.id}" points to unknown tab "${step.tab}"`
      ).toBe(true);
    }
  });

  it('does not contain stale pre-consolidation navigation paths in help copy', () => {
    const corpus = HELP_TOPICS.map((t) => `${t.answer} ${(t.steps ?? []).join(' ')}`).join('\n');
    expect(corpus).not.toContain('Settings → AI Engine');
    expect(corpus).not.toContain('Assistant & Workflows');
    expect(corpus).not.toContain('top of sidebar');
  });

  it('matches workflow execution log and team invite questions cleanly', () => {
    expect(findHelpAnswer('why did nothing happen in my workflow execution log')?.id).toBe(
      'workflow-logs'
    );
    expect(findHelpAnswer('how do I invite a teammate to my brokerage?')?.id).toBe('team-invites');
    expect(CHAT_SUGGESTIONS.length).toBeGreaterThanOrEqual(5);
  });
});
