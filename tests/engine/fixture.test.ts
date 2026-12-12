import { expect, test } from 'vitest';
import { demoModel } from '../../demo/seed-data/company';

test('demoModel has 10 nodes', () => {
  expect(demoModel.nodes).toHaveLength(10);
});

test('every requirement refers to existing nodes', () => {
  const ids = new Set(demoModel.nodes.map((n) => n.id));
  for (const r of demoModel.requirements) {
    expect(ids.has(r.nodeId)).toBe(true);
    for (const o of r.options) expect(ids.has(o)).toBe(true);
  }
});

test('every access check refers to existing nodes', () => {
  const ids = new Set(demoModel.nodes.map((n) => n.id));
  for (const a of demoModel.access) {
    expect(ids.has(a.personId)).toBe(true);
    expect(ids.has(a.documentId)).toBe(true);
  }
});
