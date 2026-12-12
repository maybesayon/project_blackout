import type { Model } from '../../src/shared/types';

export const ids = {
  alex: 'alex',
  sarah: 'sarah',
  priya: 'priya',
  runbook: 'runbook',
  deployGuide: 'deployGuide',
  payDeploy: 'payDeploy',
  securityApproval: 'securityApproval',
  integration: 'integration',
  releaseQA: 'releaseQA',
  launch: 'launch',
} as const;

const at = '2026-12-10T00:00:00Z';

// Fictional payment-release story: Alex owns the deploy, Sarah is the named
// backup but cannot open the runbook.
export const demoModel: Model = {
  nodes: [
    { id: ids.alex, type: 'person', label: 'Alex', source: 'jira' },
    { id: ids.sarah, type: 'person', label: 'Sarah', source: 'jira' },
    { id: ids.priya, type: 'person', label: 'Priya', source: 'jira' },
    { id: ids.runbook, type: 'document', label: 'Deployment runbook', source: 'confluence' },
    { id: ids.deployGuide, type: 'document', label: 'Deploy guide', source: 'confluence' },
    { id: ids.payDeploy, type: 'work', label: 'Payment deployment', ref: 'PAY-104', source: 'jira' },
    { id: ids.securityApproval, type: 'approval', label: 'Security approval', ref: 'PAY-105', source: 'jira' },
    { id: ids.integration, type: 'work', label: 'Integration', ref: 'PAY-106', source: 'jira' },
    { id: ids.releaseQA, type: 'work', label: 'Release QA', ref: 'PAY-107', source: 'jira' },
    { id: ids.launch, type: 'milestone', label: 'Product launch', source: 'jira' },
  ],
  requirements: [
    { nodeId: ids.payDeploy, kind: 'owner', options: [ids.alex, ids.sarah], source: 'user', confirmed: true },
    { nodeId: ids.payDeploy, kind: 'knowledge', options: [ids.runbook], source: 'jira', confirmed: false },
    { nodeId: ids.securityApproval, kind: 'approval', options: [ids.priya], source: 'jira', confirmed: false },
    { nodeId: ids.integration, kind: 'prerequisite', options: [ids.payDeploy], source: 'jira', confirmed: false },
    { nodeId: ids.releaseQA, kind: 'prerequisite', options: [ids.integration], source: 'jira', confirmed: false },
    { nodeId: ids.releaseQA, kind: 'prerequisite', options: [ids.securityApproval], source: 'jira', confirmed: false },
    { nodeId: ids.launch, kind: 'prerequisite', options: [ids.releaseQA], source: 'jira', confirmed: false },
  ],
  access: [
    { personId: ids.alex, documentId: ids.runbook, access: 'yes', checkedAt: at },
    { personId: ids.sarah, documentId: ids.runbook, access: 'no', checkedAt: at },
    { personId: ids.sarah, documentId: ids.deployGuide, access: 'yes', checkedAt: at },
    { personId: ids.alex, documentId: ids.deployGuide, access: 'yes', checkedAt: at },
  ],
};
