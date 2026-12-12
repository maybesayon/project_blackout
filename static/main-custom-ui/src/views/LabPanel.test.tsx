// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LabPanel } from './LabPanel';
import { demoModel, ids } from '../../../../demo/seed-data/company';
import type { Result, Status } from '../../../../src/shared/types';

afterEach(cleanup);

function result(over: Record<string, Status>, cause: Record<string, string[]> = {}): Result {
  const status = Object.fromEntries(demoModel.nodes.map((n) => [n.id, 'ok' as Status]));
  return { status: { ...status, ...over }, cause };
}

test('Run is disabled until something is selected, then sends the selection', () => {
  const onRun = vi.fn();
  render(<LabPanel model={demoModel} onRun={onRun} />);
  const run = screen.getByRole('button', { name: 'Run simulation' }) as HTMLButtonElement;
  expect(run.disabled).toBe(true);
  fireEvent.click(screen.getByLabelText('Alex'));
  expect(run.disabled).toBe(false);
  fireEvent.click(run);
  expect(onRun).toHaveBeenCalledWith([ids.alex]);
});

test('shows blocked and unverified items in words, with their causes', () => {
  const r = result(
    { [ids.alex]: 'blocked', [ids.payDeploy]: 'blocked', [ids.integration]: 'unverified' },
    { [ids.payDeploy]: [ids.alex], [ids.integration]: [ids.sarah] },
  );
  render(<LabPanel model={demoModel} onRun={() => {}} result={r} />);
  // Alex (simulated) and Payment deployment are both blocked.
  expect(screen.getAllByText('Blocked', { selector: '.status' })).toHaveLength(2);
  expect(screen.getByText('Unverified', { selector: '.status' })).toBeTruthy();
  expect(screen.getByText('Caused by Alex')).toBeTruthy();
  expect(screen.getByText('Caused by Sarah')).toBeTruthy();
  expect(screen.getByText(/Simulated as unavailable/)).toBeTruthy();
});

test('says so when nothing is affected', () => {
  render(<LabPanel model={demoModel} onRun={() => {}} result={result({})} />);
  expect(screen.getByText(/Nothing is affected/)).toBeTruthy();
});

test('reminds that a pass is modeled, not guaranteed', () => {
  render(<LabPanel model={demoModel} onRun={() => {}} result={result({})} />);
  expect(screen.getByText(/not a guarantee/i)).toBeTruthy();
});

test('a node whose only cause is itself reads as simulated unavailable', () => {
  const r = result({ [ids.alex]: 'blocked' }, { [ids.alex]: [ids.alex] });
  render(<LabPanel model={demoModel} onRun={() => {}} result={r} />);
  expect(screen.getByText('Simulated as unavailable')).toBeTruthy();
  expect(screen.queryByText('Caused by Alex')).toBeNull();
});
