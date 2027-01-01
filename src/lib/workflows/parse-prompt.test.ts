import { describe, expect, it } from 'vitest';
import {
  describeWorkflowDiagnosis,
  isValidRouteId,
  parseWorkflowPrompt,
} from './parse-prompt';

describe('parseWorkflowPrompt', () => {
  it('maps a lead reply "yes" prompt onto runtime trigger, condition, and actions', () => {
    const draft = parseWorkflowPrompt(
      'If a lead replies "yes", mark them hot and create a task to schedule a showing and email the broker'
    );
    expect(draft.triggerEvent).toBe('communication_received');
    expect(draft.triggerCondition).toEqual({
      field: 'body',
      operator: 'contains',
      value: 'yes',
    });
    expect(draft.actions.map((a) => a.type)).toEqual([
      'update_lead_stage',
      'create_task',
      'create_communication',
    ]);
    expect(draft.actions[0]).toEqual({ type: 'update_lead_stage', status: 'hot' });
  });

  it('detects listing status changes and default activity fallbacks', () => {
    const listingDraft = parseWorkflowPrompt('When a listing is marked sold, log an activity note');
    expect(listingDraft.triggerEvent).toBe('listing_status_changed');
    expect(listingDraft.actions[0]?.type).toBe('add_activity');

    const fallback = parseWorkflowPrompt('Track inbound requests cleanly');
    expect(fallback.triggerEvent).toBe('communication_received');
    expect(fallback.actions).toHaveLength(1);
    expect(fallback.actions[0]?.type).toBe('add_activity');
  });
});

describe('describeWorkflowDiagnosis', () => {
  it('maps known diagnosis codes to human-readable titles and remedies', () => {
    expect(describeWorkflowDiagnosis('WORKFLOW_INACTIVE').title).toBe('Workflow is paused');
    expect(describeWorkflowDiagnosis('NO_EXECUTIONS_YET').severity).toBe('info');
    expect(describeWorkflowDiagnosis('ALL_CLEAR').severity).toBe('ok');
    expect(describeWorkflowDiagnosis('CUSTOM_CODE').message).toBe('CUSTOM_CODE');
  });
});

describe('isValidRouteId', () => {
  it('accepts non-empty bounded strings and rejects invalid ids', () => {
    expect(isValidRouteId('wf-123')).toBe(true);
    expect(isValidRouteId('')).toBe(false);
    expect(isValidRouteId('   ')).toBe(false);
    expect(isValidRouteId('a'.repeat(129))).toBe(false);
    expect(isValidRouteId(null)).toBe(false);
    expect(isValidRouteId(42)).toBe(false);
  });
});
