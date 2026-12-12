// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Recovery } from './Recovery';
import { demoModel, ids } from '../../../../demo/seed-data/company';

afterEach(cleanup);

const GRANT = 'Request access for Sarah to Deployment runbook';

function setup(onCreateIssue = vi.fn().mockResolvedValue({ key: 'PAY-200' })) {
  render(<Recovery model={demoModel} onCreateIssue={onCreateIssue} />);
  fireEvent.click(screen.getByLabelText('Alex'));
  return onCreateIssue;
}

test('suggests the access fix and shows Blocked before, OK after, labelled virtual', () => {
  setup();
  fireEvent.click(screen.getByLabelText(GRANT));
  expect(screen.getByTestId(`change-${ids.payDeploy}`).textContent).toMatch(/Payment deployment\s*Blocked\s*→\s*OK/);
  expect(screen.getByText(/Virtual, not done/)).toBeTruthy();
});

test('without any ticked fix nothing changes and Create Jira issue is disabled', () => {
  setup();
  expect(screen.queryByTestId(`change-${ids.payDeploy}`)).toBeNull();
  expect((screen.getByRole('button', { name: 'Create Jira issue' }) as HTMLButtonElement).disabled).toBe(true);
});

test('Create Jira issue alone makes no call; only the confirm button does, with confirmed true', async () => {
  const onCreate = setup();
  fireEvent.click(screen.getByLabelText(GRANT));
  fireEvent.click(screen.getByRole('button', { name: 'Create Jira issue' }));
  expect(onCreate).not.toHaveBeenCalled();
  expect(screen.getByText(/Request access for Sarah/, { selector: 'pre' })).toBeTruthy();

  const confirm = screen.getByRole('button', { name: 'Confirm and create' }) as HTMLButtonElement;
  expect(confirm.disabled).toBe(true); // needs a project key
  fireEvent.change(screen.getByLabelText('Project key'), { target: { value: 'PAY' } });
  fireEvent.click(confirm);

  await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
  expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ projectKey: 'PAY', confirmed: true }));
  await waitFor(() => expect(screen.getByText(/Created PAY-200/)).toBeTruthy());
});

test('a failing create shows the error instead of success', async () => {
  const onCreate = setup(vi.fn().mockRejectedValue(new Error('Not connected to Jira')));
  fireEvent.click(screen.getByLabelText(GRANT));
  fireEvent.click(screen.getByRole('button', { name: 'Create Jira issue' }));
  fireEvent.change(screen.getByLabelText('Project key'), { target: { value: 'PAY' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm and create' }));
  await waitFor(() => expect(screen.getByText(/Not connected to Jira/)).toBeTruthy());
  expect(screen.queryByText(/Created/)).toBeNull();
  expect(onCreate).toHaveBeenCalledTimes(1);
});
