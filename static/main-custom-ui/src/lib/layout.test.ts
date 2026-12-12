import { expect, test } from 'vitest';
import { toFlow } from './layout';
import { demoModel, ids } from '../../../../demo/seed-data/company';
import type { Model, Result } from '../../../../src/shared/types';

test('demoModel gives 10 nodes and one edge per requirement option', () => {
  const { nodes, edges } = toFlow(demoModel);
  expect(nodes).toHaveLength(10);
  expect(edges).toHaveLength(8);
  expect(edges.some((e) => e.source === ids.runbook && e.target === ids.payDeploy)).toBe(true);
});

test('a blocked node label includes the word Blocked, not only a colour', () => {
  const status: Result['status'] = Object.fromEntries(demoModel.nodes.map((n) => [n.id, 'ok' as const]));
  status[ids.payDeploy] = 'blocked';
  status[ids.integration] = 'unverified';
  const { nodes } = toFlow(demoModel, { status, cause: {} });
  expect(nodes.find((n) => n.id === ids.payDeploy)!.data.label).toContain('Blocked');
  expect(nodes.find((n) => n.id === ids.integration)!.data.label).toContain('Unverified');
  expect(nodes.find((n) => n.id === ids.alex)!.data.label).toContain('OK');
});

test('unconfirmed requirements are marked inferred on the edge and node', () => {
  const { nodes, edges } = toFlow(demoModel);
  const doc = edges.find((e) => e.source === ids.runbook && e.target === ids.payDeploy)!;
  const owner = edges.find((e) => e.source === ids.alex && e.target === ids.payDeploy)!;
  expect(doc.data.inferred).toBe(true);
  expect(owner.data.inferred).toBe(false);
  expect(nodes.find((n) => n.id === ids.integration)!.data.hasInferred).toBe(true);
  expect(nodes.find((n) => n.id === ids.alex)!.data.hasInferred).toBe(false);
});

test('layers run from sources at the top to dependents below', () => {
  const { nodes } = toFlow(demoModel);
  const y = (id: string) => nodes.find((n) => n.id === id)!.position.y;
  expect(y(ids.alex)).toBeLessThan(y(ids.payDeploy));
  expect(y(ids.payDeploy)).toBeLessThan(y(ids.integration));
  expect(y(ids.releaseQA)).toBeLessThan(y(ids.launch));
});

test('a dependency cycle lays out without hanging', () => {
  const m: Model = {
    nodes: [
      { id: 'a', type: 'work', label: 'A', source: 'jira' },
      { id: 'b', type: 'work', label: 'B', source: 'jira' },
    ],
    requirements: [
      { nodeId: 'a', kind: 'prerequisite', options: ['b'], source: 'jira', confirmed: false },
      { nodeId: 'b', kind: 'prerequisite', options: ['a'], source: 'jira', confirmed: false },
    ],
    access: [],
  };
  expect(toFlow(m).nodes).toHaveLength(2);
});
