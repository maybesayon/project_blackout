import { expect, test } from 'vitest';
import type { Fetcher } from '../../src/integrations/fetcher';
import { createHandlers } from '../../src/resolvers/handlers';
import type { Store } from '../../src/storage/requirements';
import type { Requirement } from '../../src/shared/types';

const SITE = 'https://example.atlassian.net';

function memory(): Store {
  const data = new Map<string, unknown>();
  return {
    get: async (key) => structuredClone(data.get(key)),
    set: async (key, value) => void data.set(key, structuredClone(value)),
  };
}

// One project: PAY-1 (Ann, needs page 10) and PAY-2 (Bo, blocked by PAY-1).
function site(over: { pageStatus?: number; checkStatus?: number; createStatus?: number; projects?: string[]; types?: { name: string; subtask: boolean }[] | 'fail' } = {}) {
  const calls: { path: string; method: string; body?: any }[] = [];
  const issue = (key: string, who: string, name: string, links: unknown[] = []) => ({
    key,
    fields: { summary: `Summary of ${key}`, assignee: { accountId: who, displayName: name }, issuelinks: links, fixVersions: [] },
  });
  const fetch: Fetcher = async (path, init) => {
    const body = init?.body ? JSON.parse(init.body) : undefined;
    calls.push({ path, method: init?.method ?? 'GET', body });
    const reply = (data: unknown, status = 200) => ({ status, json: async () => data });
    if (path.startsWith('/rest/api/3/project/search')) {
      return reply({ values: (over.projects ?? ['PAY']).map((key) => ({ key })), isLast: true });
    }
    if (path === '/rest/api/3/serverInfo') return reply({ baseUrl: SITE });
    if (path === '/rest/api/3/search/jql') {
      return reply({
        isLast: true,
        issues: [
          issue('PAY-1', 'u1', 'Ann'),
          issue('PAY-2', 'u2', 'Bo', [
            { type: { inward: 'is blocked by' }, inwardIssue: { key: 'PAY-1', fields: {} } },
          ]),
        ],
      });
    }
    if (path === '/rest/api/3/issue/PAY-1/remotelink') {
      return reply([{ object: { url: `${SITE}/wiki/spaces/A/pages/10/Secret+runbook` } }]);
    }
    if (path.endsWith('/remotelink')) return reply([]);
    if (path === '/wiki/api/v2/pages/10') return reply({ title: 'Secret runbook' }, over.pageStatus);
    if (path === '/wiki/rest/api/content/10/permission/check') {
      return reply({ hasPermission: body.subject.identifier === 'u1' }, over.checkStatus);
    }
    if (path === '/rest/api/3/issue/createmeta/PAY/issuetypes') {
      if (over.types === 'fail') return reply({}, 500);
      return reply({ issueTypes: over.types ?? [{ name: 'Epic', subtask: false }, { name: 'Task', subtask: false }] });
    }
    if (path === '/rest/api/3/issue') return reply({ key: 'PAY-9' }, over.createStatus ?? 201);
    return reply({}, 404);
  };
  return { fetch, calls };
}

const setup = (over?: Parameters<typeof site>[0]) => {
  const s = site(over);
  const store = memory();
  return { ...s, store, api: createHandlers({ fetch: s.fetch, store, now: () => '2026-12-13T00:00:00Z' }) };
};
const request = { projectKey: 'PAY', summary: 'Add a backup', description: 'Line one\n\nLine two', confirmed: true };
const owner: Requirement = { nodeId: 'PAY-1', kind: 'owner', options: ['u1', 'u2'], source: 'user', confirmed: true };
const blocker = (option: string): Requirement => ({ ...owner, nodeId: 'PAY-2', kind: 'prerequisite', options: [option] });

test('getModel reads the projects, names the page and checks access', async () => {
  const { api } = setup();
  const model = await api.getModel();
  expect(model.nodes.find((n) => n.id === 'page:10')!.label).toBe('Secret runbook');
  expect(model.access).toEqual([
    { personId: 'u1', documentId: 'page:10', access: 'yes', checkedAt: '2026-12-13T00:00:00Z' },
  ]);
});

test('access is checked for backups too', async () => {
  const { api } = setup();
  await api.saveRequirement(owner);
  const model = await api.getModel();
  expect(model.access.map((a) => [a.personId, a.access])).toEqual([
    ['u1', 'yes'],
    ['u2', 'no'],
  ]);
});

test.each([403, 404])('a page the viewer gets %i for is labelled restricted', async (pageStatus) => {
  const model = await setup({ pageStatus }).api.getModel();
  expect(model.nodes.find((n) => n.id === 'page:10')!.label).toBe('restricted');
  expect(JSON.stringify(model)).not.toContain('Secret');
});

test('without Confluence the model still loads, with pages unnamed and access unknown', async () => {
  const model = await setup({ pageStatus: 401, checkStatus: 401 }).api.getModel();
  expect(model.nodes.find((n) => n.id === 'page:10')!.label).toBe('Confluence page 10');
  expect(model.access.map((a) => a.access)).toEqual(['unknown']);
});

test('a site with no projects gives an empty model', async () => {
  const { api, calls } = setup({ projects: [] });
  expect(await api.getModel()).toEqual({ nodes: [], requirements: [], access: [] });
  expect(calls).toHaveLength(1);
});

test('a saved requirement comes back confirmed and from the user', async () => {
  const { api } = setup();
  await api.saveRequirement({ ...owner, source: 'jira', confirmed: false });
  const model = await api.getModel();
  expect(model.requirements).toContainEqual(owner);
});

test('saving replaces only the requirement with the same node, kind and primary', async () => {
  const { api, store } = setup();
  await api.saveRequirement(blocker('PAY-1'));
  await api.saveRequirement(blocker('PAY-3'));
  await api.saveRequirement({ ...blocker('PAY-1'), options: ['PAY-1', 'PAY-4'] });
  expect(await store.get('requirements')).toEqual([{ ...blocker('PAY-1'), options: ['PAY-1', 'PAY-4'] }, blocker('PAY-3')]);
});

test('removing takes out exactly one requirement', async () => {
  const { api, store } = setup();
  await api.saveRequirement(blocker('PAY-1'));
  await api.saveRequirement(blocker('PAY-3'));
  await api.removeRequirement({ nodeId: 'PAY-2', kind: 'prerequisite', primary: 'PAY-1' });
  expect(await store.get('requirements')).toEqual([blocker('PAY-3')]);
});

test.each([
  null,
  {},
  { ...owner, kind: 'boss' },
  { ...owner, options: [] },
  { ...owner, options: [7] },
  { ...owner, nodeId: '' },
  { ...owner, virtual: true },
])('refuses to save %j', async (bad) => {
  const { api, store } = setup();
  await expect(api.saveRequirement(bad)).rejects.toThrow();
  expect(await store.get('requirements')).toBeUndefined();
});

test.each([undefined, false, 'true', 1])('no issue is created when confirmed is %j', async (confirmed) => {
  const { api, calls } = setup();
  await expect(api.createRemediationIssue({ ...request, confirmed })).rejects.toThrow('confirm');
  expect(calls).toEqual([]);
});

test('a confirmed request creates a Task with the shown text', async () => {
  const { api, calls } = setup();
  expect(await api.createRemediationIssue(request)).toEqual({ key: 'PAY-9' });
  expect(calls).toHaveLength(2);
  expect(calls[1]).toMatchObject({ path: '/rest/api/3/issue', method: 'POST' });
  expect(calls[1].body.fields).toMatchObject({
    project: { key: 'PAY' },
    summary: 'Add a backup',
    issuetype: { name: 'Task' },
  });
  expect(calls[1].body.fields.description.content.map((p: any) => p.content?.[0]?.text)).toEqual([
    'Line one',
    undefined,
    'Line two',
  ]);
});

test('a bad key or a refusal from Jira is reported as an error', async () => {
  await expect(setup().api.createRemediationIssue({ ...request, projectKey: 'pay ' })).rejects.toThrow('project key');
  await expect(setup({ createStatus: 400 }).api.createRemediationIssue(request)).rejects.toThrow('400');
});

const created = (calls: { path: string; body?: any }[]) => calls.find((c) => c.path === '/rest/api/3/issue')!.body.fields.issuetype.name;

test('a project without a Task type gets its first ordinary type, never a sub-task', async () => {
  const { api, calls } = setup({ types: [{ name: 'Sub-task', subtask: true }, { name: 'Story', subtask: false }, { name: 'Bug', subtask: false }] });
  await api.createRemediationIssue(request);
  expect(created(calls)).toBe('Story');
});

test('Task is chosen when the project has it, whatever its position', async () => {
  const { api, calls } = setup({ types: [{ name: 'Story', subtask: false }, { name: 'Task', subtask: false }] });
  await api.createRemediationIssue(request);
  expect(created(calls)).toBe('Task');
});

test('if the types cannot be read, Task is tried and Jira decides', async () => {
  const { api, calls } = setup({ types: 'fail' });
  await api.createRemediationIssue(request);
  expect(created(calls)).toBe('Task');
});

test('a project that only allows sub-tasks reports a clear error and creates nothing', async () => {
  const { api, calls } = setup({ types: [{ name: 'Sub-task', subtask: true }] });
  await expect(api.createRemediationIssue(request)).rejects.toThrow('issue type');
  expect(calls.some((c) => c.path === '/rest/api/3/issue')).toBe(false);
});
