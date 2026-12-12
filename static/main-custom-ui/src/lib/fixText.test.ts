import { expect, test } from 'vitest';
import { describeFix, issueText } from './fixText';
import { demoModel, ids } from '../../../../demo/seed-data/company';

test('describes each kind of fix in plain words', () => {
  expect(describeFix(demoModel, { type: 'grantAccess', personId: ids.sarah, documentId: ids.runbook })).toBe(
    'Request access for Sarah to Deployment runbook',
  );
  expect(describeFix(demoModel, { type: 'addBackup', nodeId: ids.payDeploy, personId: ids.priya })).toBe(
    'Designate Priya as a backup owner for Payment deployment',
  );
  expect(describeFix(demoModel, { type: 'addApprover', nodeId: ids.securityApproval, personId: ids.sarah })).toBe(
    'Establish Sarah as an alternative approver for Security approval',
  );
});

test('issue text lists the scenario and every action, and says it is modeled', () => {
  const { summary, description } = issueText(
    demoModel,
    [{ type: 'grantAccess', personId: ids.sarah, documentId: ids.runbook }],
    [ids.alex],
  );
  expect(summary).toBe('Blackout: 1 action to improve resilience');
  expect(description).toContain('If Alex is unavailable');
  expect(description).toContain('Request access for Sarah to Deployment runbook');
  expect(description).toContain('modeled');
});
