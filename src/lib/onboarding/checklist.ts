/**
 * HubSpot-style setup checklist (parity row S8) — "get a new account to first value".
 *
 * WHY THIS DEFINITION: each step is a count check against a real Prisma model.
 * Nothing here invents a column or a progress table — the checklist is a derived
 * view of data the product already writes. If a step reads "done", the underlying
 * row exists; delete the row and the step goes incomplete again. No local state,
 * no onboarding wizard to get out of sync with reality.
 *
 * The five steps map to the parity brief ("connect email, import contacts, create
 * first automation") plus the two setup moves that make the CRM usable at all:
 * a task to work from, and a listing to sell.
 *
 * Delivery credentials are checked as presence-only. A key being present does
 * NOT mean a send works — that is the delivery providers' job to prove. The
 * checklist only claims "a key is configured", never "email is working".
 */

export interface SetupChecklistFacts {
  contactCount: number;
  taskCount: number;
  propertyCount: number;
  automationCount: number;
  hasEmailKey: boolean;
}

export interface SetupStep {
  id: string;
  title: string;
  description: string;
  /** Where to go to do the step — a DashboardShell tab id. */
  tab: string;
  done: boolean;
}

export function computeSetupChecklist(facts: SetupChecklistFacts): {
  steps: SetupStep[];
  completed: number;
  total: number;
  /** True when every step is done. */
  complete: boolean;
} {
  const steps: SetupStep[] = [
    {
      id: 'contacts',
      title: 'Add your first contacts',
      description: 'Import a CSV or add someone manually — every deal starts as a contact.',
      tab: 'contact-list',
      done: facts.contactCount > 0,
    },
    {
      id: 'task',
      title: 'Create a follow-up task',
      description: 'A dated task is what turns a contact into work you will actually do.',
      tab: 'tasks',
      done: facts.taskCount > 0,
    },
    {
      id: 'property',
      title: 'Add a property listing',
      description: 'Listings are what you match leads against and put under contract.',
      tab: 'properties',
      done: facts.propertyCount > 0,
    },
    {
      id: 'automation',
      title: 'Create an automation',
      description: 'A workflow or drip campaign so follow-up runs without a manual nudge.',
      tab: 'workflow-builder',
      done: facts.automationCount > 0,
    },
    {
      id: 'email',
      title: 'Connect email delivery',
      description:
        'Store a Resend API key so campaigns and mailer sends leave the console mock. Key presence only — a real send is the proof.',
      tab: 'models',
      done: facts.hasEmailKey,
    },
  ];

  const completed = steps.filter((s) => s.done).length;
  return {
    steps,
    completed,
    total: steps.length,
    complete: completed === steps.length,
  };
}
