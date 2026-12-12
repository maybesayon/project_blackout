// @vitest-environment jsdom
import { expect, test, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

vi.mock('@forge/bridge', () => ({ invoke: async () => { throw new Error('Jira did not answer'); } }));
import { useModel } from './useModel';

test('inside Jira a failed load shows the error and never the made-up demo company', async () => {
  const { result } = renderHook(() => useModel());
  await waitFor(() => expect(result.current.error).toContain('Jira did not answer'));
  expect(result.current.source).toBe('forge');
  expect(result.current.model.nodes).toHaveLength(0);
});
