import { expect, test } from 'vitest';
import { addOption, refOf, removeRequirement, upsertRequirement } from './requirements';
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

test('removeRequirement drops only the matching requirement', () => {
  const next = removeRequirement(demoModel, { nodeId: ids.payDeploy, kind: 'knowledge', primary: ids.runbook });
  expect(next.requirements).toHaveLength(demoModel.requirements.length - 1);
});

// Release QA has TWO separate prerequisites (Integration and Security approval): both are needed.
const two = (m = demoModel) => m.requirements.filter((r) => r.nodeId === ids.releaseQA && r.kind === 'prerequisite');

test('confirming one of two prerequisites keeps the other', () => {
  const [first, second] = two();
  const next = upsertRequirement(demoModel, { ...first, confirmed: true, source: 'user' });
  expect(next.requirements).toHaveLength(demoModel.requirements.length);
  expect(two(next).map((r) => [r.options[0], r.confirmed])).toEqual([
    [first.options[0], true],
    [second.options[0], false],
  ]);
});

test('removing one of two prerequisites keeps the other', () => {
  const [first, second] = two();
  const next = removeRequirement(demoModel, refOf(first));
  expect(two(next)).toEqual([second]);
});

test('adding a prerequisite or a document is a new mandatory requirement, not an alternative', () => {
  const p = addOption(demoModel, ids.releaseQA, 'prerequisite', ids.payDeploy);
  expect(p.options).toEqual([ids.payDeploy]);
  const k = addOption(demoModel, ids.payDeploy, 'knowledge', ids.deployGuide);
  expect(k.options).toEqual([ids.deployGuide]);
  const next = upsertRequirement(demoModel, k);
  expect(next.requirements.filter((r) => r.nodeId === ids.payDeploy && r.kind === 'knowledge')).toHaveLength(2);
});

test('adding something already required returns the existing requirement unchanged in options', () => {
  expect(addOption(demoModel, ids.releaseQA, 'prerequisite', ids.integration).options).toEqual([ids.integration]);
});
