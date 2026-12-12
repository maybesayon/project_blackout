import { expect, test } from 'vitest';
import { demoModel, ids } from '../../demo/seed-data/company';
import { simulate } from '../../src/engine';
import type { Access, Model } from '../../src/shared/types';

function withAccess(model: Model, personId: string, documentId: string, access: Access): Model {
  const copy = structuredClone(model);
  copy.access = copy.access.filter((a) => a.personId !== personId || a.documentId !== documentId);
  copy.access.push({ personId, documentId, access, checkedAt: '2026-12-10T00:00:00Z' });
  return copy;
}

const statuses = (model: Model, unavailable: string[]) => simulate(model, unavailable).status;

test('nothing unavailable: every node is ok', () => {
  const status = statuses(demoModel, []);
  expect(Object.keys(status)).toHaveLength(demoModel.nodes.length);
  expect(Object.values(status).every((s) => s === 'ok')).toBe(true);
});

test('alex unavailable, sarah has no runbook access: payDeploy and downstream are blocked', () => {
  const status = statuses(demoModel, [ids.alex]);
  for (const id of [ids.payDeploy, ids.integration, ids.releaseQA, ids.launch]) {
    expect(status[id]).toBe('blocked');
  }
  expect(status[ids.securityApproval]).toBe('ok');
});

test('alex unavailable, sarah has runbook access: payDeploy is ok', () => {
  const model = withAccess(demoModel, ids.sarah, ids.runbook, 'yes');
  expect(statuses(model, [ids.alex])[ids.payDeploy]).toBe('ok');
});

test('alex unavailable and no backup: payDeploy blocked', () => {
  const model = structuredClone(demoModel);
  model.requirements.find((r) => r.nodeId === ids.payDeploy && r.kind === 'owner')!.options = [ids.alex];
  expect(statuses(model, [ids.alex])[ids.payDeploy]).toBe('blocked');
});

test('priya unavailable: approval and downstream blocked, payDeploy and integration ok', () => {
  const status = statuses(demoModel, [ids.priya]);
  for (const id of [ids.securityApproval, ids.releaseQA, ids.launch]) expect(status[id]).toBe('blocked');
  expect(status[ids.payDeploy]).toBe('ok');
  expect(status[ids.integration]).toBe('ok');
});

const at = '2026-12-10T00:00:00Z';

// Work items only, for cycle tests: each pair means "first requires second".
function chain(ids: string[], needs: [string, string][]): Model {
  return {
    nodes: ids.map((id) => ({ id, type: 'work', label: id, source: 'user' })),
    requirements: needs.map(([nodeId, option]) => ({
      nodeId,
      kind: 'prerequisite',
      options: [option],
      source: 'user',
      confirmed: true,
    })),
    access: [],
  };
}

test('access unknown: payDeploy and downstream are unverified, not blocked', () => {
  const model = structuredClone(demoModel);
  model.access = model.access.filter((a) => a.personId !== ids.sarah || a.documentId !== ids.runbook);
  const result = simulate(model, [ids.alex]);
  for (const id of [ids.payDeploy, ids.integration, ids.releaseQA, ids.launch]) {
    expect(result.status[id]).toBe('unverified');
  }
  expect(result.cause[ids.launch]).toEqual(expect.arrayContaining([ids.alex, ids.sarah, ids.runbook]));
});

test('an explicit unknown check is treated like a missing one', () => {
  const model = withAccess(demoModel, ids.sarah, ids.runbook, 'unknown');
  expect(statuses(model, [ids.alex])[ids.payDeploy]).toBe('unverified');
});

test('unknown does not hide a good backup', () => {
  const model = withAccess(demoModel, ids.sarah, ids.runbook, 'yes');
  model.nodes.push({ id: 'sam', type: 'person', label: 'Sam', source: 'user' });
  model.access.push({ personId: 'sam', documentId: ids.runbook, access: 'unknown', checkedAt: at });
  model.requirements.find((r) => r.nodeId === ids.payDeploy && r.kind === 'owner')!.options.push('sam');
  expect(statuses(model, [ids.alex])[ids.payDeploy]).toBe('ok');
});

test('two failures at once: launch is blocked and the cause includes both', () => {
  const result = simulate(demoModel, [ids.alex, ids.priya]);
  expect(result.status[ids.launch]).toBe('blocked');
  expect(result.cause[ids.launch]).toEqual(expect.arrayContaining([ids.alex, ids.priya]));
});

test('an unavailable document blocks the work that needs it', () => {
  const result = simulate(demoModel, [ids.runbook]);
  expect(result.status[ids.payDeploy]).toBe('blocked');
  expect(result.cause[ids.payDeploy]).toContain(ids.runbook);
});

test('cycle terminates: A and B require each other, both ok', () => {
  const model = chain(['A', 'B'], [['A', 'B'], ['B', 'A']]);
  expect(statuses(model, [])).toEqual({ A: 'ok', B: 'ok' });
});

test('cycle with failure: A and B are blocked by C, and only C is the cause', () => {
  const model = chain(['A', 'B', 'C'], [['A', 'B'], ['B', 'A'], ['A', 'C']]);
  const result = simulate(model, ['C']);
  expect(result.status).toEqual({ A: 'blocked', B: 'blocked', C: 'blocked' });
  expect(result.cause.A).toEqual(['C']);
  expect(result.cause.B).toEqual(['C']);
});

test('unknown id in unavailable is ignored', () => {
  expect(simulate(demoModel, ['nope'])).toEqual(simulate(demoModel, []));
});
