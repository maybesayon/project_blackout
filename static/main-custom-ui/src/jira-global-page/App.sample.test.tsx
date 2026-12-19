// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const invoke = vi.fn(async (name: string) => {
  if (name === 'getModel') return { nodes: [], requirements: [], access: [] };
  throw new Error(`unexpected call ${name}`);
});
vi.mock('@forge/bridge', () => ({ invoke: (...a: [string]) => invoke(...a) }));
import App from './App';

afterEach(() => {
  cleanup();
  invoke.mockClear();
});

test('an empty live site can switch to the sample company, which writes nothing, and back', async () => {
  render(<App />);
  await waitFor(() => expect(screen.getByText(/Live Jira data/)).toBeTruthy());
  expect(screen.getByText('Not enough evidence')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Explore the sample company' }));
  expect(screen.getByText(/Nothing is written to your Jira/)).toBeTruthy();
  expect(screen.getByText('Alex')).toBeTruthy();

  // A sample edit stays local: only getModel was ever called.
  fireEvent.click(screen.getByRole('tab', { name: 'Confirm' }));
  expect(invoke.mock.calls.every(([n]) => n === 'getModel')).toBe(true);

  fireEvent.click(screen.getByRole('tab', { name: 'Dashboard' }));
  fireEvent.click(screen.getByRole('button', { name: 'Back to live data' }));
  await waitFor(() => expect(screen.getByText(/Live Jira data/)).toBeTruthy());
  expect(screen.queryByText(/Nothing is written to your Jira/)).toBeNull();
});
