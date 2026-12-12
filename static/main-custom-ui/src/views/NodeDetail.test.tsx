// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NodeDetail } from './NodeDetail';
import { demoModel, ids } from '../../../../demo/seed-data/company';

afterEach(cleanup);

test('lists a node\'s requirements and marks unconfirmed ones as inferred', () => {
  render(<NodeDetail model={demoModel} nodeId={ids.payDeploy} />);
  expect(screen.getByText('Payment deployment')).toBeTruthy();
  expect(screen.getByText(/Owner: Alex, Sarah/)).toBeTruthy();
  expect(screen.getByText(/Knowledge: Deployment runbook/)).toBeTruthy();
  expect(screen.getAllByText(/inferred/i)).toHaveLength(1);
  expect(screen.getByText(/confirmed/)).toBeTruthy();
});

test('shows a hint when nothing is selected', () => {
  render(<NodeDetail model={demoModel} nodeId={null} />);
  expect(screen.getByText(/Select a node/)).toBeTruthy();
});
