import { expect, test } from 'vitest';
import { docs, issues, projects } from '../../demo/seed-data/story';

const ids = new Set(issues.map((i) => i.id));

test('four projects and 30 to 50 issues with unique ids', () => {
  expect(projects).toHaveLength(4);
  expect(issues.length).toBeGreaterThanOrEqual(30);
  expect(issues.length).toBeLessThanOrEqual(50);
  expect(ids.size).toBe(issues.length);
});

test('every issue sits in a known project, every reference exists, nothing blocks itself', () => {
  const keys = new Set(projects.map((p) => p.key));
  const docIds = new Set(docs.map((d) => d.id));
  for (const i of issues) {
    expect(keys.has(i.project)).toBe(true);
    for (const b of i.blockedBy ?? []) {
      expect(ids.has(b)).toBe(true);
      expect(b).not.toBe(i.id);
    }
    for (const d of i.docs ?? []) expect(docIds.has(d)).toBe(true);
  }
});

test('blocking links form no cycle', () => {
  const state = new Map<string, 'open' | 'done'>();
  const visit = (id: string) => {
    if (state.get(id) === 'done') return;
    expect(state.get(id)).toBeUndefined(); // 'open' again means a cycle
    state.set(id, 'open');
    for (const b of issues.find((i) => i.id === id)!.blockedBy ?? []) visit(b);
    state.set(id, 'done');
  };
  for (const i of issues) visit(i.id);
});

test('the demo story: Alex owns the deploy that needs the restricted runbook, and QA waits on it', () => {
  const deploy = issues.find((i) => i.id === 'pay-deploy')!;
  expect(deploy.assignee).toBe('alex');
  expect(deploy.docs).toContain('runbook');
  expect(docs.find((d) => d.id === 'runbook')!.restricted).toBe(true);
  expect(issues.find((i) => i.id === 'pay-integration')!.blockedBy).toContain('pay-deploy');
  expect(issues.find((i) => i.id === 'pay-qa')!.blockedBy).toEqual(['pay-integration', 'pay-security']);
  expect(issues.some((i) => i.launch)).toBe(true);
});
