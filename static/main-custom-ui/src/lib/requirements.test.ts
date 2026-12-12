import { expect, test } from 'vitest';
import { addOption, removeRequirement, upsertRequirement } from './requirements';
import { demoModel, ids } from '../../../../demo/seed-data/company';

test('addOption appends to the existing requirement and confirms it as the user', () => {
  const r = addOption(demoModel, ids.payDeploy, 'owner', ids.priya);
  expect(r).toMatchObject({
    nodeId: ids.payDeploy,
    kind: 'owner',
    options: [ids.alex, ids.sarah, ids.priya],
    source: 'user',
    confirmed: true,
  });
});

test('addOption does not duplicate an existing option', () => {
  expect(addOption(demoModel, ids.payDeploy, 'owner', ids.sarah).options).toEqual([ids.alex, ids.sarah]);
});

test('addOption creates a new requirement when none exists', () => {
  const r = addOption(demoModel, ids.integration, 'knowledge', ids.deployGuide);
  expect(r.options).toEqual([ids.deployGuide]);
  expect(r.confirmed).toBe(true);
});

test('upsertRequirement replaces the same node and kind, leaving the original model untouched', () => {
  const r = addOption(demoModel, ids.payDeploy, 'owner', ids.priya);
  const next = upsertRequirement(demoModel, r);
  expect(next.requirements).toHaveLength(demoModel.requirements.length);
  expect(next.requirements.find((x) => x.nodeId === ids.payDeploy && x.kind === 'owner')!.options).toHaveLength(3);
  expect(demoModel.requirements.find((x) => x.nodeId === ids.payDeploy && x.kind === 'owner')!.options).toHaveLength(2);
});

test('removeRequirement drops the matching requirement', () => {
  const next = removeRequirement(demoModel, { nodeId: ids.payDeploy, kind: 'knowledge' });
  expect(next.requirements).toHaveLength(demoModel.requirements.length - 1);
});
