import { expect, test } from 'vitest';
import type { Fetcher } from '../../src/integrations/fetcher';
import { fetchSnapshot } from '../../src/integrations/jira';

const SITE = 'https://example.atlassian.net';

const raw = (key: string, fields: Record<string, unknown> = {}) => ({
  key,
  fields: { summary: `Summary of ${key}`, assignee: null, issuelinks: [], fixVersions: [], ...fields },
});
const link = (inward: string, key: string, category = 'new') => ({
  type: { inward },
  inwardIssue: { key, fields: { status: { statusCategory: { key: category } } } },
});

function fake(pages: unknown[][], remote: Record<string, unknown[]> = {}, failing = '') {
  const calls: { path: string; body?: any }[] = [];
  const fetch: Fetcher = async (path, init) => {
    calls.push({ path, body: init?.body ? JSON.parse(init.body) : undefined });
    const ok = (data: unknown) => ({ status: 200, json: async () => data });
    if (failing && path.includes(failing)) return { status: 403, json: async () => ({}) };
    if (path === '/rest/api/3/serverInfo') return ok({ baseUrl: SITE });
    if (path === '/rest/api/3/search/jql') {
      const at = Number(JSON.parse(init!.body!).nextPageToken ?? 0);
      const more = at + 1 < pages.length;
      return ok({ issues: pages[at], isLast: !more, ...(more ? { nextPageToken: String(at + 1) } : {}) });
    }
    const key = path.split('/')[5];
    return ok(remote[key] ?? []);
  };
  return { fetch, calls };
}

test('maps assignees, blocked-by links and fix versions', async () => {
  const { fetch } = fake([
    [
      raw('PAY-1', {
        assignee: { accountId: 'u1', displayName: 'Ann' },
        issuelinks: [
          link('is blocked by', 'PAY-2'),
          link('is blocked by', 'PAY-3', 'done'),
          link('relates to', 'PAY-4'),
          // PAY-1 blocks PAY-5, which is not a prerequisite of PAY-1.
          { type: { inward: 'is blocked by' }, outwardIssue: { key: 'PAY-5' } },
        ],
        fixVersions: [{ name: '1.0' }],
      }),
    ],
  ]);
  const snapshot = await fetchSnapshot(fetch, ['PAY']);
  expect(snapshot.issues).toEqual([
    { key: 'PAY-1', summary: 'Summary of PAY-1', assigneeId: 'u1', blockedBy: ['PAY-2'], confluencePageIds: [], fixVersions: ['1.0'] },
  ]);
  expect(snapshot.people).toEqual([{ id: 'u1', name: 'Ann' }]);
  expect(snapshot.done).toEqual(['PAY-3']);
  expect(snapshot.truncated).toBe(false);
});

test('reads Confluence pages of this site from remote links, never their titles', async () => {
  const { fetch } = fake([[raw('PAY-1')]], {
    'PAY-1': [
      { object: { url: `${SITE}/wiki/spaces/OPS/pages/111/Secret+runbook`, title: 'Secret runbook' } },
      { object: { url: `${SITE}/wiki/pages/viewpage.action?pageId=222` } },
      { object: { url: 'https://other.atlassian.net/wiki/spaces/X/pages/333/Elsewhere' } },
      { object: { url: 'https://example.com/pages/444' } },
      { object: { url: 'not a url' } },
    ],
  });
  const snapshot = await fetchSnapshot(fetch, ['PAY']);
  expect(snapshot.issues[0].confluencePageIds).toEqual(['111', '222']);
  expect(JSON.stringify(snapshot)).not.toContain('Secret');
});

test('asks only for unfinished issues of the given projects', async () => {
  const { fetch, calls } = fake([[]]);
  await fetchSnapshot(fetch, ['PAY', 'OPS']);
  const search = calls.find((c) => c.path === '/rest/api/3/search/jql')!;
  expect(search.body).toMatchObject({
    jql: 'project in ("PAY","OPS") AND statusCategory != Done ORDER BY key ASC',
    maxResults: 50,
  });
});

test('follows pages and stops at 200 issues, saying the list was cut', async () => {
  const pages = Array.from({ length: 6 }, (_, p) => Array.from({ length: 50 }, (_, i) => raw(`PAY-${p * 50 + i + 1}`)));
  const { fetch, calls } = fake(pages);
  const snapshot = await fetchSnapshot(fetch, ['PAY']);
  expect(snapshot.issues).toHaveLength(200);
  expect(snapshot.truncated).toBe(true);
  expect(calls.filter((c) => c.path === '/rest/api/3/search/jql')).toHaveLength(4);
});

test('a failed read throws instead of returning a smaller model', async () => {
  await expect(fetchSnapshot(fake([[raw('PAY-1')]], {}, 'search').fetch, ['PAY'])).rejects.toThrow('403');
  await expect(fetchSnapshot(fake([[raw('PAY-1')]], {}, 'remotelink').fetch, ['PAY'])).rejects.toThrow('403');
});

test('no projects means no request; a malformed key is refused', async () => {
  const { fetch, calls } = fake([[]]);
  expect(await fetchSnapshot(fetch, [])).toEqual({ issues: [], people: [], done: [], truncated: false });
  await expect(fetchSnapshot(fetch, ['PAY") OR project = "X'])).rejects.toThrow('project key');
  expect(calls).toEqual([]);
});
