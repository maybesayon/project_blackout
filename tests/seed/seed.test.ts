import { expect, test } from 'vitest';
import { seed, type Api } from '../../demo/seed-data/seedJira';
import { docs, issues } from '../../demo/seed-data/story';

interface Link { id: string; inward: string; outward: string }

// A tiny fake Jira. `world` is which way Jira really reads a link:
// A = inwardIssue blocks outwardIssue (what the seed assumes first), B = the opposite.
function fakeJira(opts: { world?: 'A' | 'B'; existing?: boolean; badAccount?: string; space?: boolean } = {}) {
  const world = opts.world ?? 'A';
  const calls: { method: string; path: string; body?: any }[] = [];
  const links: Link[] = [];
  const counters: Record<string, number> = {};
  const created: string[] = [];
  const api: Api = async (method, path, body: any) => {
    calls.push({ method, path, body });
    const ok = (json: any = {}) => ({ status: 200, json });
    if (path.startsWith('/rest/api/3/search/jql')) return ok({ issues: opts.existing ? [{}] : [] });
    if (path === '/rest/api/3/myself') return ok({ accountId: 'me' });
    if (method === 'GET' && path.startsWith('/rest/api/3/project/')) return { status: 404, json: {} };
    if (path === '/rest/api/3/project' || path === '/rest/api/3/version') return ok();
    if (method === 'POST' && path === '/rest/api/3/issue') {
      if (body.fields.assignee?.accountId === opts.badAccount) return { status: 400, json: { errors: { assignee: 'nope' } } };
      const p = body.fields.project.key;
      counters[p] = (counters[p] ?? 0) + 1;
      created.push(`${p}-${counters[p]}`);
      return ok({ key: `${p}-${counters[p]}` });
    }
    if (method === 'POST' && path === '/rest/api/3/issueLink') {
      links.push({ id: String(links.length + 1), inward: body.inwardIssue.key, outward: body.outwardIssue.key });
      return ok();
    }
    if (method === 'DELETE' && path.startsWith('/rest/api/3/issueLink/')) {
      links.splice(links.findIndex((l) => l.id === path.split('/').pop()), 1);
      return ok();
    }
    const get = path.match(/^\/rest\/api\/3\/issue\/([A-Z]+-\d+)\?fields=issuelinks/);
    if (get) {
      const k = get[1];
      const issuelinks = links.flatMap((l): any[] => {
        const blocker = world === 'A' ? l.inward : l.outward;
        const blocked = world === 'A' ? l.outward : l.inward;
        if (k === blocked) return [{ id: l.id, type: { name: 'Blocks' }, inwardIssue: { key: blocker } }];
        if (k === blocker) return [{ id: l.id, type: { name: 'Blocks' }, outwardIssue: { key: blocked } }];
        return [];
      });
      return ok({ fields: { issuelinks } });
    }
    if (path.startsWith('/wiki/api/v2/spaces')) return ok({ results: opts.space ? [{ id: 's1' }] : [] });
    if (path === '/wiki/api/v2/pages') return ok({ id: `p${calls.length}`, _links: { webui: '/spaces/X/pages/1' } });
    return ok();
  };
  return { api, calls, links, created };
}

const cfg = { site: 'x.atlassian.net', users: {} };
const blockPairs = issues.flatMap((i) => (i.blockedBy ?? []).map((b) => [b, i.id]));

test('refuses to run twice', async () => {
  const f = fakeJira({ existing: true });
  await expect(seed(f.api, cfg)).rejects.toThrow(/already exist/);
  expect(f.calls.some((c) => c.method === 'POST')).toBe(false);
});

test('creates every issue and every blocking link, correctly oriented', async () => {
  const f = fakeJira();
  const r = await seed(f.api, cfg);
  expect(r.created).toBe(issues.length);
  expect(f.created).toHaveLength(issues.length);
  expect(f.links).toHaveLength(blockPairs.length);
  // pay-deploy is PAY-1, pay-integration is PAY-3: the deploy (inward) blocks the integration (outward).
  expect(f.links.some((l) => l.inward === 'PAY-1' && l.outward === 'PAY-3')).toBe(true);
});

test('if Jira reads links the other way, the first link is flipped and all links follow', async () => {
  const f = fakeJira({ world: 'B' });
  await seed(f.api, cfg);
  expect(f.links).toHaveLength(blockPairs.length);
  expect(f.links.some((l) => l.inward === 'PAY-3' && l.outward === 'PAY-1')).toBe(true);
  expect(f.links.some((l) => l.inward === 'PAY-1' && l.outward === 'PAY-3')).toBe(false);
});

test('an unassignable person leaves the issue unassigned with a warning, not a failure', async () => {
  const f = fakeJira({ badAccount: 'bad' });
  const r = await seed(f.api, { ...cfg, users: { dana: 'bad' } });
  const dana = issues.filter((i) => i.assignee === 'dana').length;
  expect(r.created).toBe(issues.length);
  expect(r.warnings.filter((w) => /cannot be assigned/.test(w))).toHaveLength(dana);
});

test('with a Confluence space it creates the pages, restricts the runbook and links documents', async () => {
  const f = fakeJira({ space: true });
  const r = await seed(f.api, { ...cfg, users: { alex: 'alex-acct' }, confluenceSpace: 'X' });
  expect(f.calls.filter((c) => c.path === '/wiki/api/v2/pages')).toHaveLength(docs.length);
  const restrict = f.calls.find((c) => c.method === 'PUT' && c.path.includes('/restriction'))!;
  expect(JSON.stringify(restrict.body)).toContain('alex-acct');
  expect(f.calls.filter((c) => c.path.endsWith('/remotelink'))).toHaveLength(issues.reduce((n, i) => n + (i.docs?.length ?? 0), 0));
  expect(r.warnings).toHaveLength(0);
});

test('without a space, no documents are created or linked', async () => {
  const f = fakeJira();
  await seed(f.api, cfg);
  expect(f.calls.some((c) => c.path.startsWith('/wiki'))).toBe(false);
  expect(f.calls.some((c) => c.path.endsWith('/remotelink'))).toBe(false);
});
