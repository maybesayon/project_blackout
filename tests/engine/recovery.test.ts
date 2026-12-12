import { expect, test } from 'vitest';
import { demoModel, ids } from '../../demo/seed-data/company';
import { applyFix, compareRuns, simulate, suggestFixes } from '../../src/engine';
import type { Fix, Model } from '../../src/shared/types';

const grant: Fix = { type: 'grantAccess', personId: ids.sarah, documentId: ids.runbook };

test('granting sarah the runbook unblocks payDeploy when alex is unavailable', () => {
  const { before, after } = compareRuns(demoModel, [grant], [ids.alex]);
  expect(before.status[ids.payDeploy]).toBe('blocked');
  expect(after.status[ids.payDeploy]).toBe('ok');
});

test('the original model is not mutated', () => {
  const copy = structuredClone(demoModel);
  applyFix(demoModel, grant);
  applyFix(demoModel, { type: 'addBackup', nodeId: ids.payDeploy, personId: ids.priya });
  applyFix(demoModel, { type: 'addApprover', nodeId: ids.securityApproval, personId: ids.alex });
  expect(demoModel).toEqual(copy);
});

test('a fix with an unknown id returns the model unchanged', () => {
  const fixes: Fix[] = [
    { type: 'grantAccess', personId: 'nope', documentId: ids.runbook },
    { type: 'grantAccess', personId: ids.sarah, documentId: 'nope' },
    { type: 'addBackup', nodeId: 'nope', personId: ids.priya },
    { type: 'addBackup', nodeId: ids.payDeploy, personId: 'nope' },
    { type: 'addApprover', nodeId: ids.securityApproval, personId: 'nope' },
  ];
  for (const fix of fixes) expect(applyFix(demoModel, fix)).toEqual(demoModel);
});

test('suggestions for losing alex include granting sarah the runbook', () => {
  expect(suggestFixes(demoModel, simulate(demoModel, [ids.alex]))).toContainEqual(grant);
});

test('suggestions offer a backup or second approver where there is none', () => {
  const model: Model = structuredClone(demoModel);
  model.requirements.find((r) => r.kind === 'owner')!.options = [ids.alex];
  expect(suggestFixes(model, simulate(model, [ids.alex]))).toContainEqual(
    expect.objectContaining({ type: 'addBackup', nodeId: ids.payDeploy }),
  );
  expect(suggestFixes(demoModel, simulate(demoModel, [ids.priya]))).toContainEqual(
    expect.objectContaining({ type: 'addApprover', nodeId: ids.securityApproval }),
  );
});

test('a suggested backup is someone available who is not already an option', () => {
  const model: Model = structuredClone(demoModel);
  model.requirements.find((r) => r.kind === 'owner')!.options = [ids.alex];
  const result = simulate(model, [ids.alex]);
  const fix = suggestFixes(model, result).find((f) => f.type === 'addBackup')!;
  // Priya has no recorded runbook access, so adding them gives "unverified", not "blocked".
  expect(fix).toEqual({ type: 'addBackup', nodeId: ids.payDeploy, personId: ids.priya });
});

test('the score improves after the fix', () => {
  const { scoreBefore, scoreAfter } = compareRuns(demoModel, [grant], [ids.alex]);
  expect(scoreAfter.score!).toBeGreaterThan(scoreBefore.score!);
});

test('virtual fixes are flagged virtual', () => {
  const granted = applyFix(demoModel, grant);
  expect(granted.access.find((a) => a.personId === ids.sarah && a.documentId === ids.runbook)).toMatchObject({
    access: 'yes',
    virtual: true,
  });
  const backed = applyFix(demoModel, { type: 'addBackup', nodeId: ids.payDeploy, personId: ids.priya });
  expect(backed.requirements.find((r) => r.nodeId === ids.payDeploy && r.kind === 'owner')).toMatchObject({
    options: [ids.alex, ids.sarah, ids.priya],
    virtual: true,
  });
});
