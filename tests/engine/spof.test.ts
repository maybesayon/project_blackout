import { expect, test } from 'vitest';
import { demoModel, ids } from '../../demo/seed-data/company';
import { findSinglePointsOfFailure } from '../../src/engine';
import type { Model, Node, Requirement } from '../../src/shared/types';

const node = (id: string, type: Node['type']): Node => ({ id, type, label: id, source: 'user' });
const need = (nodeId: string, kind: Requirement['kind'], options: string[]): Requirement => ({
  nodeId,
  kind,
  options,
  source: 'user',
  confirmed: true,
});

test('demoModel: alex ranks first', () => {
  expect(findSinglePointsOfFailure(demoModel)[0]).toEqual({
    nodeId: ids.alex,
    newlyBlocked: [ids.payDeploy, ids.integration, ids.releaseQA],
    milestonesHit: [ids.launch],
  });
});

test('priya is listed with securityApproval and releaseQA', () => {
  const priya = findSinglePointsOfFailure(demoModel).find((s) => s.nodeId === ids.priya);
  expect(priya?.newlyBlocked).toEqual([ids.securityApproval, ids.releaseQA]);
});

test('nothing is listed that blocks nothing', () => {
  const listed = findSinglePointsOfFailure(demoModel).map((s) => s.nodeId);
  expect(listed).not.toContain(ids.sarah);
  expect(listed).not.toContain(ids.deployGuide);
});

test('a different model gives corresponding results', () => {
  // Bo can cover neither job alone: "ship" has a backup, "bill" does not.
  const model: Model = {
    nodes: [node('ann', 'person'), node('bo', 'person'), node('ship', 'work'), node('bill', 'work')],
    requirements: [need('ship', 'owner', ['ann', 'bo']), need('bill', 'owner', ['bo'])],
    access: [],
  };
  expect(findSinglePointsOfFailure(model)).toEqual([
    { nodeId: 'bo', newlyBlocked: ['bill'], milestonesHit: [] },
  ]);
});

test('500 work items and 40 people finish under 2000 ms', () => {
  const people = Array.from({ length: 40 }, (_, i) => node(`p${i}`, 'person'));
  const docs = Array.from({ length: 40 }, (_, i) => node(`d${i}`, 'document'));
  const work = Array.from({ length: 500 }, (_, i) => node(`w${i}`, 'work'));
  const requirements = work.flatMap((w, i) => [
    need(w.id, 'owner', [`p${i % 40}`]),
    need(w.id, 'knowledge', [`d${i % 40}`]),
    // Listed so that each item depends on the next: the worst case for propagation.
    ...(i < 499 ? [need(w.id, 'prerequisite', [`w${i + 1}`])] : []),
  ]);
  const access = people.map((p, i) => ({
    personId: p.id,
    documentId: `d${i}`,
    access: 'yes' as const,
    checkedAt: '2026-12-10T00:00:00Z',
  }));
  const model: Model = { nodes: [...people, ...docs, ...work], requirements, access };

  const start = performance.now();
  const found = findSinglePointsOfFailure(model);
  expect(performance.now() - start).toBeLessThan(2000);
  expect(found).toHaveLength(80);
});
