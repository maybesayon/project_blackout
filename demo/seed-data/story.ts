// The fictional company used for the demo: four projects, one payment release.
// Plain data, no Jira calls, so it can be checked by tests and reused.

export type Role = 'alex' | 'sarah' | 'priya' | 'dana';

export interface StoryDoc {
  id: string;
  title: string;
  restricted?: boolean; // readable only by Alex (and whoever runs the seed)
}
export interface StoryIssue {
  id: string;
  project: string;
  summary: string;
  assignee: Role;
  blockedBy?: string[]; // ids of issues that must finish first
  docs?: string[]; // ids of Confluence pages the work needs
  launch?: boolean; // part of the "Product launch" version
}

export const projects = [
  { key: 'PAY', name: 'Payment Systems' },
  { key: 'CORE', name: 'Core Platform' },
  { key: 'MOB', name: 'Mobile Application' },
  { key: 'INF', name: 'Infrastructure' },
];

export const docs: StoryDoc[] = [
  { id: 'runbook', title: 'Deployment runbook', restricted: true },
  { id: 'deployGuide', title: 'Deploy guide' },
  { id: 'integrationReq', title: 'Integration requirements' },
  { id: 'infraConfig', title: 'Infrastructure configuration guide' },
  { id: 'authDesign', title: 'Authentication design' },
  { id: 'mobileRelease', title: 'Mobile release guide' },
];

const i = (
  id: string,
  summary: string,
  assignee: Role,
  extra: Partial<StoryIssue> = {},
): StoryIssue => ({ id, project: id.split('-')[0].toUpperCase(), summary, assignee, ...extra });

// Alex is the lead DevOps engineer; Sarah is his named backup but cannot open the runbook.
export const issues: StoryIssue[] = [
  i('pay-deploy', 'Deploy payment gateway', 'alex', { docs: ['runbook'] }),
  i('pay-security', 'Security approval for payment release', 'priya'),
  i('pay-integration', 'Integrate gateway with checkout', 'sarah', { blockedBy: ['pay-deploy'], docs: ['integrationReq'], launch: true }),
  i('pay-qa', 'Release QA for payments', 'dana', { blockedBy: ['pay-integration', 'pay-security'], launch: true }),
  i('pay-gateway', 'Configure gateway credentials', 'alex', { docs: ['deployGuide'] }),
  i('pay-monitoring', 'Payment monitoring dashboards', 'sarah', { blockedBy: ['pay-deploy'] }),
  i('pay-loadtest', 'Load test payment flow', 'dana', { blockedBy: ['pay-deploy'], launch: true }),
  i('pay-rollback', 'Write payment rollback plan', 'alex', { docs: ['runbook'] }),
  i('pay-audit', 'Audit logging for payments', 'priya'),
  i('pay-launch', 'Payment launch checklist', 'alex', { blockedBy: ['pay-qa'] }),

  i('core-auth', 'Authentication service upgrade', 'dana', { docs: ['authDesign'] }),
  i('core-session', 'Session handling', 'dana', { blockedBy: ['core-auth'] }),
  i('core-api', 'Public API v2', 'dana', { blockedBy: ['core-auth'] }),
  i('core-ratelimit', 'API rate limiting', 'sarah'),
  i('core-sdk', 'Client SDK release', 'dana', { blockedBy: ['core-api'] }),
  i('core-docs', 'API documentation', 'sarah'),
  i('core-perf', 'Performance baseline', 'dana'),
  i('core-review', 'Security review of core changes', 'priya'),
  i('core-release', 'Core platform release', 'alex', { blockedBy: ['core-sdk', 'core-review'], launch: true }),

  i('mob-checkout', 'Mobile checkout screen', 'sarah', { blockedBy: ['pay-integration'], launch: true }),
  i('mob-login', 'Mobile login with new auth', 'dana', { blockedBy: ['core-auth'] }),
  i('mob-push', 'Push notifications', 'sarah'),
  i('mob-offline', 'Offline mode', 'dana'),
  i('mob-ui', 'Design refresh', 'sarah'),
  i('mob-testflight', 'Beta build to testers', 'alex', { docs: ['mobileRelease'] }),
  i('mob-store', 'App store submission', 'alex', { blockedBy: ['mob-testflight', 'mob-checkout'], docs: ['mobileRelease'], launch: true }),
  i('mob-a11y', 'Accessibility review', 'priya'),
  i('mob-analytics', 'Usage analytics', 'dana'),

  i('inf-cluster', 'Production cluster upgrade', 'alex', { docs: ['infraConfig', 'runbook'] }),
  i('inf-network', 'Network hardening', 'alex', { docs: ['infraConfig'] }),
  i('inf-backup', 'Database backups', 'sarah', { blockedBy: ['inf-cluster'] }),
  i('inf-secrets', 'Rotate secrets', 'priya'),
  i('inf-observability', 'Observability stack', 'sarah', { blockedBy: ['inf-cluster'] }),
  i('inf-dr', 'Disaster recovery drill', 'alex', { blockedBy: ['inf-backup'], docs: ['runbook'] }),
  i('inf-cost', 'Cloud cost review', 'dana'),
  i('inf-pager', 'On-call rota', 'sarah'),
];
