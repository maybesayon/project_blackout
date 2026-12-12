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
