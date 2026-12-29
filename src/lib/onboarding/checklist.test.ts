import { describe, expect, it } from 'vitest';
import { computeSetupChecklist, type SetupChecklistFacts } from './checklist';

const allDone: SetupChecklistFacts = {
  contactCount: 1,
  taskCount: 1,
  propertyCount: 1,
  automationCount: 1,
  hasEmailKey: true,
};

const noneDone: SetupChecklistFacts = {
  contactCount: 0,
  taskCount: 0,
  propertyCount: 0,
  automationCount: 0,
  hasEmailKey: false,
};

describe('computeSetupChecklist', () => {
  it('marks every step done and reports complete when all facts are populated', () => {
    const result = computeSetupChecklist(allDone);
    expect(result.steps).toHaveLength(5);
    expect(result.steps.every((s) => s.done)).toBe(true);
    expect(result.completed).toBe(5);
    expect(result.total).toBe(5);
    expect(result.complete).toBe(true);
  });

  it('marks no step done and reports incomplete on a fresh tenant', () => {
    const result = computeSetupChecklist(noneDone);
    expect(result.steps.every((s) => !s.done)).toBe(true);
    expect(result.completed).toBe(0);
    expect(result.complete).toBe(false);
  });

  it('counts only the steps whose backing rows exist', () => {
    const result = computeSetupChecklist({
      contactCount: 3,
      taskCount: 0,
      propertyCount: 0,
      automationCount: 0,
      hasEmailKey: false,
    });
    expect(result.completed).toBe(1);
    expect(result.steps.find((s) => s.id === 'contacts')?.done).toBe(true);
    expect(result.steps.find((s) => s.id === 'task')?.done).toBe(false);
  });

  it('treats automation as done when a workflow OR a campaign exists', () => {
    const viaWorkflow = computeSetupChecklist({ ...noneDone, automationCount: 1 });
    expect(viaWorkflow.steps.find((s) => s.id === 'automation')?.done).toBe(true);
  });

  it('requires a nonzero count — zero rows is incomplete even if the call succeeded', () => {
    const result = computeSetupChecklist({ ...allDone, contactCount: 0 });
    expect(result.steps.find((s) => s.id === 'contacts')?.done).toBe(false);
    expect(result.complete).toBe(false);
    expect(result.completed).toBe(4);
  });

  it('gives every step a tab target and human copy', () => {
    for (const s of computeSetupChecklist(noneDone).steps) {
      expect(s.tab).toBeTruthy();
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.description.length).toBeGreaterThan(0);
    }
  });
});
