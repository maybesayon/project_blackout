// @vitest-environment jsdom
import { expect, test, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

vi.mock('@forge/bridge', () => { throw new Error('not in Jira'); });
import { useModel } from './useModel';

test('outside Jira the page still previews with demo data and no error', async () => {
  const { result } = renderHook(() => useModel());
  await waitFor(() => expect(result.current.source).toBe('demo'));
  expect(result.current.error).toBeNull();
  expect(result.current.model.nodes.length).toBeGreaterThan(0);
});
