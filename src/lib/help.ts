export interface HelpTopic {
  id: string;
  question: string;
  keywords: string[];
  answer: string;
  steps?: string[];
  targetTab?: string;
  targetLabel?: string;
}

export interface VideoGuide {
  id: string;
  title: string;
  description: string;
  /** YouTube embed URL (without params). When configured, plays an embedded video; when omitted, renders the linked step-by-step guide. */
  embedUrl?: string;
  /** Duration label shown ONLY when `embedUrl` is configured. */
  duration?: string;
  /** Optional FAQ topic id linked to this walkthrough. */
  relatedTopicId?: string;
  /** Primary in-product action when no external video URL is configured. */
  action?: 'tour' | 'chat';
  /** Optional dashboard tab this walkthrough opens directly. */
  targetTab?: string;
  targetLabel?: string;
}

/**
 * The AiCRM help knowledge base. Used by both the Help Center UI and the
 * `/api/help` chatbot (rule-based matching before falling back to the LLM).
 */
export const HELP_TOPICS: HelpTopic[] = [
  {
    id: 'getting-started',
    question: 'How do I get started with AiCRM?',
    keywords: ['get started', 'start', 'begin', 'first', 'onboard', 'welcome'],
    answer:
      'Start by adding your contacts (manually or via CSV import), connect an AI provider under AI & Automation → Models, then try HyperNexus Console and build automations under Growth → Workflow Builder.',
    steps: [
      'Open CRM Core → Contacts and click "Add Contact" (or switch to Contact List to import CSV).',
      'Go to AI & Automation → Models and store at least one provider key.',
      'Open AI & Automation → HyperNexus Console and try a command like "summarize my brokerage".',
      'Build your first workflow in Growth → Workflow Builder: e.g. "When a lead replies yes → mark Hot".',
      'Personalize your workspace name, logo, and accent color under Team & Security → Branding.',
    ],
    targetTab: 'setup-checklist',
    targetLabel: 'Open Setup Checklist',
  },
  {
    id: 'add-contact',
    question: 'How do I add or import contacts?',
    keywords: ['add contact', 'import', 'csv', 'new contact', 'upload contacts'],
    answer:
      'Use CRM Core → Contacts to add a single contact, or Contact List to search, filter, and bulk-import CSV files with header mapping and error reporting.',
    steps: [
      'Open CRM Core → Contacts to add a single contact.',
      'Open CRM Core → Contact List to search, filter, or click "Import CSV" for a bulk upload.',
      'Map your CSV columns to CRM fields and review any errors.',
    ],
    targetTab: 'contacts',
    targetLabel: 'Open Contacts',
  },
  {
    id: 'hypernexus',
    question: 'What is HyperNexus and how do I use it?',
    keywords: ['hypernexus', 'command', 'natural language', 'nl', 'console'],
    answer:
      'HyperNexus is the AI orchestration layer. Type plain-English commands in AI & Automation → HyperNexus Console (e.g. "list contacts", "update lead X to hot") and it translates your intent into real database actions.',
    steps: [
      'Open AI & Automation → HyperNexus Console.',
      'Type a command in the console and press Run.',
      'Example commands: "list contacts", "create a task to call John", "summarize my brokerage".',
    ],
    targetTab: 'hn-console',
    targetLabel: 'Open HyperNexus Console',
  },
  {
    id: 'workflows',
    question: 'How do workflows (automations) work?',
    keywords: ['workflow', 'automation', 'if then', 'trigger', 'action', 'drip', 'builder'],
    answer:
      'Workflows are "if this, then that" automations. Pick a trigger (e.g. communication received), a condition (e.g. reply contains "yes"), and one or more actions (update stage, create task, send message, AI draft).',
    steps: [
      'Open Growth → Workflow Builder to compose structured trigger → condition → action workflows.',
      'Choose a trigger, add an optional condition, then stack one or more actions.',
      'Save and it runs automatically when the trigger fires.',
      'Open Growth → Workflows to manage saved automations and inspect execution history.',
    ],
    targetTab: 'workflow-builder',
    targetLabel: 'Open Workflow Builder',
  },
  {
    id: 'workflow-logs',
    question: 'How do I check workflow execution history and see why nothing happened?',
    keywords: [
      'execution log',
      'run history',
      'workflow execution',
      'why did nothing happen',
      'workflow logs',
      'workflow log',
      'diagnosis',
    ],
    answer:
      'Open Growth → Workflows (or expand any workflow in Growth → Workflow Builder) and click "Run History" to inspect recent executions and an automated diagnosis explaining whether the workflow is paused, missing triggers/actions, or simply waiting for a matching event.',
    steps: [
      'Open Growth → Workflows.',
      'Click "Run History" on any saved workflow.',
      'Read the diagnosis banner (paused, missing triggers/actions, or waiting for first event) and review recent execution rows.',
      'Use Refresh after triggering a matching CRM event to see new runs immediately.',
    ],
    targetTab: 'workflows',
    targetLabel: 'Open Workflows',
  },
  {
    id: 'ai-assistant',
    question: 'What does the AI Assistant do?',
    keywords: ['assistant', 'ai assistant', 'digest', 'nudge', 'cma', 'enrich', 'next best'],
    answer:
      'The AI Assistant is your proactive intelligence layer: a daily digest, next-best-action recommendations, smart nudges for overdue follow-ups, lead-going-cold alerts, lead↔property matching, CMA generation, and AI lead enrichment.',
    steps: [
      'Open AI & Automation → Assistant to view your daily digest, next best actions, CMA generator, and lead enrichment.',
      'Open AI & Automation → Cowork for your workspace overview, active pipeline value, and nudges.',
      'Ask Nexus in Help Chat for guidance on any intelligence workflow.',
    ],
    targetTab: 'assistant',
    targetLabel: 'Open AI Assistant',
  },
  {
    id: 'theme',
    question: 'How do I change the theme, branding, or accent color?',
    keywords: ['theme', 'dark', 'light', 'color', 'palette', 'accent', 'customize', 'branding', 'brand color'],
    answer:
      'Customize your workspace name, logo, and accent color under Team & Security → Branding. The top header chrome automatically displays your logo, app name, and brand accent color.',
    steps: [
      'Open Team & Security → Branding.',
      'Update your app name, logo URL (https://), and 6-digit hex accent color (e.g. #2563eb).',
      'Save to preview your branded header across the workspace.',
    ],
    targetTab: 'branding',
    targetLabel: 'Open Branding Settings',
  },
  {
    id: 'models',
    question: 'How do I connect AI models / API keys?',
    keywords: ['model', 'api key', 'openai', 'gemini', 'deepseek', 'provider', 'vault', 'router'],
    answer:
      'Go to AI & Automation → Models to add provider keys (stored encrypted in the Vault), or open Team & Security → Vault directly. The router tiers tasks across models to balance cost and capability.',
    targetTab: 'models',
    targetLabel: 'Open AI Models',
  },
  {
    id: 'pipeline',
    question: 'How does the pipeline / kanban work?',
    keywords: ['pipeline', 'kanban', 'stage', 'drag', 'lead stage', 'board'],
    answer:
      'CRM Core → Pipeline shows your leads as a kanban board. Move a lead card between stages or use its stage menu to update it instantly; budgets and timelines are shown on each card.',
    targetTab: 'pipeline',
    targetLabel: 'Open Pipeline Board',
  },
  {
    id: 'mcp',
    question: 'Can external AI agents connect to my CRM?',
    keywords: ['mcp', 'claude desktop', 'cursor', 'external', 'agent', 'api', 'tools'],
    answer:
      'Yes. AiCRM exposes a Model Context Protocol (MCP) endpoint at POST /api/mcp (Authorization: Bearer MCP_TOKEN). Any MCP client (Claude Desktop, Cursor, custom agents) can call CRM tools like list_contacts, create_task, and update_lead_stage.',
    targetTab: 'tools',
    targetLabel: 'Open Tool Catalog',
  },
  {
    id: 'campaigns',
    question: 'How do drip campaigns work?',
    keywords: ['campaign', 'drip', 'sms', 'email', 'marketing', 'steps'],
    answer:
      'Growth → Campaigns lets you sequence SMS/email steps to nurture leads over time. Create a campaign, add steps, enroll leads, inspect execution logs under Activity, and activate or pause it. Delivery uses Twilio (SMS) and Resend (email) when configured.',
    targetTab: 'campaigns',
    targetLabel: 'Open Campaigns',
  },
  {
    id: 'team-invites',
    question: 'How do I invite a teammate to my brokerage?',
    keywords: ['invite a teammate', 'invite teammate', 'invite team', 'invite', 'teammate', 'team invite', 'brokerage invite', 'add agent'],
    answer:
      'Brokerage admins can open Team & Security → Team, enter the teammate\'s email address, and click Invite. The invite link (or token) lets them register directly into your brokerage with the Agent role.',
    steps: [
      'Open Team & Security → Team (requires brokerage admin permissions).',
      'Enter your teammate\'s email address and submit the invite form.',
      'Share the registration link or token shown in the confirmation so they can join your brokerage.',
    ],
    targetTab: 'team',
    targetLabel: 'Open Team Management',
  },
  {
    id: 'funnels-landing-pages',
    question: 'How do I build single-property websites and lead capture funnels?',
    keywords: ['funnel', 'landing page', 'single property', 'property site', 'open house', 'lead capture', 'opt-in'],
    answer:
      'Open Growth → Funnels to create conversion funnels, single-property websites, open-house sign-in pages, and lead capture landing pages. Published pages get a live branded public link and feed inquiries directly into your CRM contacts and leads.',
    steps: [
      'Open Growth → Funnels and create a funnel or single-property site from a starter template.',
      'Add or edit pages with property address, price, headline, description, and optional lead capture form.',
      'Publish the page and copy its live public link; submitted inquiries automatically create contacts and leads inside your brokerage.',
    ],
    targetTab: 'funnels',
    targetLabel: 'Open Funnels & Property Sites',
  },
];

export const VIDEO_GUIDES: VideoGuide[] = [
  {
    id: 'tour',
    title: 'Quick tour of AiCRM',
    description: 'A guided walkthrough of the dashboard, contacts, and pipeline.',
    relatedTopicId: 'getting-started',
    action: 'tour',
    targetTab: 'setup-checklist',
    targetLabel: 'Open Setup Checklist',
  },
  {
    id: 'contacts-pipeline',
    title: 'Contacts & pipeline walkthrough',
    description: 'Add or import contacts, assign leads, and move deals through your pipeline.',
    relatedTopicId: 'add-contact',
    action: 'chat',
    targetTab: 'contacts',
    targetLabel: 'Open Contacts',
  },
  {
    id: 'hypernexus',
    title: 'HyperNexus commands & workflows',
    description: 'How to automate your CRM with plain-English commands and if/then workflows.',
    relatedTopicId: 'hypernexus',
    action: 'chat',
    targetTab: 'hn-console',
    targetLabel: 'Open HyperNexus Console',
  },
  {
    id: 'ai-assistant',
    title: 'AI Assistant & lead intelligence',
    description: 'Daily digest, nudges, CMA, and enrichment explained.',
    relatedTopicId: 'ai-assistant',
    action: 'chat',
    targetTab: 'assistant',
    targetLabel: 'Open AI Assistant',
  },
];

export const CHAT_SUGGESTIONS = [
  'How do I add a contact?',
  'What is HyperNexus?',
  'How do workflows work?',
  'How do I build a single-property site or funnel?',
  'Why did nothing happen in my workflow execution log?',
  'How do I invite a teammate?',
  'Change my branding color',
];

/** Simple keyword-based matcher for the help chatbot (no LLM cost for common Qs). */
export function findHelpAnswer(query: string): HelpTopic | null {
  const q = query.toLowerCase();
  let best: HelpTopic | null = null;
  let bestScore = 0;
  for (const topic of HELP_TOPICS) {
    let score = 0;
    for (const kw of topic.keywords) {
      if (q.includes(kw.toLowerCase())) score += kw.length;
    }
    if (score > bestScore) {
      bestScore = score;
      best = topic;
    }
  }
  return bestScore > 0 ? best : null;
}
