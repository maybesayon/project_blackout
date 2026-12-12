// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Dashboard } from './Dashboard';
import { demoModel, ids } from '../../../../demo/seed-data/company';
import type { Score, Spof } from '../../../../src/shared/types';

afterEach(cleanup);

const score: Score = { score: 72, parts: { C: 60, B: 70, K: 85, A: 80 }, unknownChecks: 2 };
const spofs: Spof[] = [
  {
    nodeId: ids.alex,
    newlyBlocked: [ids.payDeploy, ids.integration, ids.releaseQA, ids.launch],
    milestonesHit: [ids.launch],
  },
];

test('shows score, unknown checks, top single point of failure and data age', () => {
  render(<Dashboard model={demoModel} score={score} spofs={spofs} loadedAt="2026-12-11T10:00:00Z" source="demo" />);
  expect(screen.getByText('72')).toBeTruthy();
  expect(screen.getByText(/2 unknown access checks/)).toBeTruthy();
  expect(screen.getByText('Alex')).toBeTruthy();
  expect(screen.getByText(/3 work items/)).toBeTruthy();
  expect(screen.getByText(/Loaded/)).toBeTruthy();
  expect(screen.getByText(/Demo data/)).toBeTruthy();
});

test('a null score says there is not enough evidence, never "resilient"', () => {
  const none: Score = { score: null, parts: { C: null, B: null, K: null, A: null }, unknownChecks: 0 };
  render(<Dashboard model={demoModel} score={none} spofs={[]} loadedAt="2026-12-11T10:00:00Z" source="forge" />);
  expect(screen.getByText(/Not enough evidence/)).toBeTruthy();
  expect(screen.queryByText(/resilient/i)).toBeNull();
});

test('no single points of failure shows an explicit message', () => {
  render(<Dashboard model={demoModel} score={score} spofs={[]} loadedAt="2026-12-11T10:00:00Z" source="forge" />);
  expect(screen.getByText(/No single points of failure found/)).toBeTruthy();
});

test('singular counts read correctly', () => {
  const one: Spof[] = [{ nodeId: ids.priya, newlyBlocked: [ids.securityApproval, ids.launch], milestonesHit: [ids.launch] }];
  render(<Dashboard model={demoModel} score={score} spofs={one} loadedAt="2026-12-11T10:00:00Z" source="forge" />);
  expect(screen.getByText(/0 work items · 1 milestone$/)).toBeTruthy();
});

test('a partly read site is flagged, since the score could look safer than it is', () => {
  render(<Dashboard model={{ ...demoModel, truncated: true }} score={score} spofs={[]} loadedAt="2026-12-11T10:00:00Z" source="forge" />);
  expect(screen.getByRole('alert').textContent).toMatch(/not every work item was read/i);
});

test('a fully read site shows no warning', () => {
  render(<Dashboard model={demoModel} score={score} spofs={[]} loadedAt="2026-12-11T10:00:00Z" source="forge" />);
  expect(screen.queryByRole('alert')).toBeNull();
});
