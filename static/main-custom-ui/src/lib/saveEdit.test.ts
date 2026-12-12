import { expect, test, vi } from 'vitest';
import { saveEdit } from './saveEdit';

test('demo mode applies the edit locally and never calls Jira', async () => {
  const remote = vi.fn();
  const local = vi.fn();
  expect(await saveEdit({ source: 'demo', remote, local })).toBeNull();
  expect(local).toHaveBeenCalledTimes(1);
  expect(remote).not.toHaveBeenCalled();
});

test('in Jira a successful save returns no error and does not touch the local model', async () => {
  const local = vi.fn();
  expect(await saveEdit({ source: 'forge', remote: async () => {}, local })).toBeNull();
  expect(local).not.toHaveBeenCalled();
});

test('in Jira a failed save returns the error and does not pretend it was saved', async () => {
  const local = vi.fn();
  const msg = await saveEdit({ source: 'forge', remote: async () => { throw new Error('Forbidden'); }, local });
  expect(msg).toContain('Forbidden');
  expect(local).not.toHaveBeenCalled();
});

test('a failure with no message still returns readable text', async () => {
  const msg = await saveEdit({ source: 'forge', remote: async () => { throw {}; }, local: () => {} });
  expect(msg).toMatch(/not saved/i);
});
