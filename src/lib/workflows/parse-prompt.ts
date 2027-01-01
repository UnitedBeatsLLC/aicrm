import type {
  TriggerCondition,
  TriggerEvent,
  WorkflowAction,
} from '@/lib/hypernexus/workflows';

export interface ParsedWorkflowDraft {
  name: string;
  description: string;
  triggerEvent: TriggerEvent;
  triggerCondition: TriggerCondition | null;
  actions: WorkflowAction[];
}

export interface WorkflowDiagnosisCopy {
  title: string;
  severity: 'blocker' | 'warning' | 'info' | 'ok';
  message: string;
  remedy: string;
}

export function isValidRouteId(id: unknown): id is string {
  return typeof id === 'string' && id.trim().length > 0 && id.length <= 128;
}

function matchTrigger(text: string): TriggerEvent | null {
  if (/(listing|mls|property status|expired|withdrawn|sold)/.test(text)) {
    return 'listing_status_changed';
  }
  if (/(task.*(complete|done)|complete.*task)/.test(text)) {
    return 'task_completed';
  }
  if (
    /\b(repl(?:y|ies|ied)|inbound|communication[_ ]received|incoming\s+(sms|text|email|message)|new\s+(sms|text|email|message))\b/.test(
      text
    )
  ) {
    return 'communication_received';
  }
  if (/(new lead|lead creat|lead add)/.test(text)) {
    return 'lead_created';
  }
  if (/(lead.*(stage|status|hot|warm|cold)|update.*lead)/.test(text)) {
    return 'lead_updated';
  }
  if (/(new contact|contact creat|contact add)/.test(text)) {
    return 'contact_created';
  }
  return null;
}

function detectTrigger(lower: string): TriggerEvent {
  const triggerClause = lower.split(/,|\bthen\b/)[0] ?? lower;
  return matchTrigger(triggerClause) ?? matchTrigger(lower) ?? 'communication_received';
}

function detectCondition(lower: string, triggerEvent: TriggerEvent): TriggerCondition | null {
  if (triggerEvent !== 'communication_received') return null;

  const quoted = lower.match(/["']([^"']+)["']/);
  if (quoted?.[1]?.trim()) {
    return { field: 'body', operator: 'contains', value: quoted[1].trim() };
  }
  if (/\brepl(y|ies|ied)\b.*\byes\b|\breply.*\byes\b|\bsays?\s+yes\b/.test(lower)) {
    return { field: 'body', operator: 'contains', value: 'yes' };
  }
  return null;
}

function detectLeadStage(lower: string): string | null {
  if (/\b(hot|qualified|priority)\b/.test(lower)) return 'hot';
  if (/\b(cold|inactive)\b/.test(lower)) return 'cold';
  if (/\b(closed won|won)\b/.test(lower)) return 'closed_won';
  if (/\b(closed lost|lost)\b/.test(lower)) return 'closed_lost';
  if (/\b(active|nurturing|warm)\b/.test(lower)) return 'active';
  if (/\bnew\b/.test(lower)) return 'new';
  return null;
}

function detectActions(lower: string, prompt: string): WorkflowAction[] {
  const actions: WorkflowAction[] = [];
  const stage = detectLeadStage(lower);

  if (/(stage|hot|warm|cold|closed|qualif|mark.*lead|update.*lead)/.test(lower)) {
    actions.push({ type: 'update_lead_stage', status: stage ?? 'hot' });
  }

  if (/(task|todo|to-do|follow[- ]?up|remind|call\b|showing)/.test(lower)) {
    actions.push({
      type: 'create_task',
      title: `Follow-up from automation: ${prompt.slice(0, 80)}`,
      priority: /\b(urgent|asap|immediately)\b/.test(lower) ? 'high' : 'medium',
    });
  }

  if (/(email|notify|alert|message|sms|text\b|reply)/.test(lower)) {
    const channel: 'email' | 'sms' = /\b(sms|text)\b/.test(lower) ? 'sms' : 'email';
    actions.push({
      type: 'create_communication',
      channel,
      body: `Automated follow-up: ${prompt.slice(0, 160)}`,
    });
  }

  if (/(note|log|activity)/.test(lower) && actions.length === 0) {
    actions.push({
      type: 'add_activity',
      note: prompt.slice(0, 200),
    });
  }

  if (actions.length === 0) {
    actions.push({
      type: 'add_activity',
      note: `Triggered automation: ${prompt.slice(0, 200)}`,
    });
  }

  return actions.slice(0, 3);
}

/**
 * Deterministic prompt-to-workflow parser that maps natural-language automation
 * descriptions onto the live runtime TriggerEvent and WorkflowAction vocabulary
 * executed by `src/lib/hypernexus/workflows.ts`.
 */
export function parseWorkflowPrompt(rawPrompt: string): ParsedWorkflowDraft {
  const trimmed = rawPrompt.trim();
  const lower = trimmed.toLowerCase();
  const preview = trimmed.length > 48 ? `${trimmed.slice(0, 48)}...` : trimmed;
  const triggerEvent = detectTrigger(lower);
  const triggerCondition = detectCondition(lower, triggerEvent);
  const actions = detectActions(lower, trimmed);

  return {
    name: preview,
    description: trimmed.slice(0, 500),
    triggerEvent,
    triggerCondition,
    actions,
  };
}

const DIAGNOSIS_MAP: Record<string, WorkflowDiagnosisCopy> = {
  WORKFLOW_INACTIVE: {
    title: 'Workflow is paused',
    severity: 'warning',
    message: 'This workflow is currently inactive, so triggers will not execute its actions.',
    remedy: 'Activate the workflow to resume automatic execution.',
  },
  NO_TRIGGERS: {
    title: 'No triggers configured',
    severity: 'blocker',
    message: 'This workflow has no trigger event attached and cannot start automatically.',
    remedy: 'Edit or recreate the workflow with at least one trigger event.',
  },
  NO_ACTIONS: {
    title: 'No actions configured',
    severity: 'blocker',
    message: 'This workflow has triggers but no actions to run when triggered.',
    remedy: 'Add at least one action in Workflow Builder.',
  },
  NO_EXECUTIONS_YET: {
    title: 'Waiting for first matching event',
    severity: 'info',
    message: 'The workflow is active and configured, but no matching events have fired yet.',
    remedy: 'Trigger the matching CRM event (such as an inbound reply or lead update) to see runs here.',
  },
  ALL_CLEAR: {
    title: 'Running normally',
    severity: 'ok',
    message: 'This workflow is active and has recorded execution history.',
    remedy: 'Review recent runs below to verify each action outcome.',
  },
};

export function describeWorkflowDiagnosis(code: string): WorkflowDiagnosisCopy {
  return (
    DIAGNOSIS_MAP[code] ?? {
      title: 'Workflow notice',
      severity: 'info',
      message: code,
      remedy: 'Inspect the workflow configuration and execution rows below.',
    }
  );
}
