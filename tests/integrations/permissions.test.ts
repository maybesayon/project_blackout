import { expect, test } from 'vitest';
import { checkAccess, type Fetcher } from '../../src/integrations/permissions';

type Reply = { status?: number; body?: unknown } | Error;

function fake(...replies: Reply[]) {
  const calls: { path: string; method: string; body?: any }[] = [];
  const fetch: Fetcher = async (path, init) => {
    calls.push({ path, method: init?.method ?? 'GET', body: init?.body ? JSON.parse(init.body) : undefined });
    const reply = replies[calls.length - 1];
    if (reply instanceof Error) throw reply;
    return {
      status: reply.status ?? 200,
      json: async () => {
        if (reply.body === 'not json') throw new SyntaxError('bad json');
        return reply.body;
      },
    };
  };
  return { fetch, calls };
}

const page = { kind: 'confluence', id: '123' } as const;
const found = { body: { id: '10010' } };
const grants = (issues: number[]) => ({
  body: { projectPermissions: [{ permission: 'BROWSE_PROJECTS', issues, projects: [] }] },
});

test('confluence: allowed true gives yes, false gives no', async () => {
  const { fetch, calls } = fake({ body: { hasPermission: true } });
  expect(await checkAccess(fetch, 'u1', page)).toBe('yes');
  expect(calls).toEqual([
    {
      path: '/wiki/rest/api/content/123/permission/check',
      method: 'POST',
      body: { subject: { type: 'user', identifier: 'u1' }, operation: 'read' },
    },
  ]);
  expect(await checkAccess(fake({ body: { hasPermission: false } }).fetch, 'u1', page)).toBe('no');
});

test('jira: looks up the numeric id, then allowed gives yes and not allowed gives no', async () => {
  const { fetch, calls } = fake(found, grants([10010]));
  expect(await checkAccess(fetch, 'u1', { kind: 'jira', id: 'PAY-1' })).toBe('yes');
  expect(calls[0]).toMatchObject({ path: '/rest/api/3/issue/PAY-1?fields=id', method: 'GET' });
  expect(calls[1]).toMatchObject({
    path: '/rest/api/3/permissions/check',
    body: { accountId: 'u1', projectPermissions: [{ permissions: ['BROWSE_PROJECTS'], issues: [10010] }] },
  });
  expect(await checkAccess(fake(found, grants([])).fetch, 'u1', { kind: 'jira', id: 'PAY-1' })).toBe('no');
});

test('jira: an issue that cannot be read is unknown and is never checked', async () => {
  // Jira ignores ids it does not know, which would otherwise read as "no access".
  const { fetch, calls } = fake({ status: 404, body: {} });
  expect(await checkAccess(fetch, 'u1', { kind: 'jira', id: 'PAY-999' })).toBe('unknown');
  expect(calls).toHaveLength(1);
});

test.each([400, 401, 403, 404, 429, 500])('status %i gives unknown', async (status) => {
  expect(await checkAccess(fake({ status, body: { hasPermission: false } }).fetch, 'u1', page)).toBe('unknown');
  expect(await checkAccess(fake(found, { status, body: {} }).fetch, 'u1', { kind: 'jira', id: '10010' })).toBe('unknown');
});

test('a thrown error gives unknown', async () => {
  expect(await checkAccess(fake(new Error('offline')).fetch, 'u1', page)).toBe('unknown');
  expect(await checkAccess(fake(found, new Error('offline')).fetch, 'u1', { kind: 'jira', id: '10010' })).toBe('unknown');
});

test.each([null, {}, 'not json', { hasPermission: 'false' }])('malformed confluence body %j gives unknown', async (body) => {
  expect(await checkAccess(fake({ body }).fetch, 'u1', page)).toBe('unknown');
});

test.each([null, {}, 'not json', { projectPermissions: [] }, { projectPermissions: [{ permission: 'BROWSE_PROJECTS' }] }])(
  'malformed jira body %j gives unknown',
  async (body) => {
    expect(await checkAccess(fake(found, { body }).fetch, 'u1', { kind: 'jira', id: '10010' })).toBe('unknown');
  },
);

test('an empty account or a malformed id is unknown without any request', async () => {
  const { fetch, calls } = fake();
  expect(await checkAccess(fetch, '', page)).toBe('unknown');
  expect(await checkAccess(fetch, 'u1', { kind: 'confluence', id: '1/../../user' })).toBe('unknown');
  expect(await checkAccess(fetch, 'u1', { kind: 'jira', id: 'PAY-1?x=1' })).toBe('unknown');
  expect(calls).toEqual([]);
});

test('a failed check says why, without ids', async () => {
  const reasons: string[] = [];
  const report = (reason: string) => reasons.push(reason);
  await checkAccess(fake({ status: 403, body: {} }).fetch, 'u1', page, report);
  await checkAccess(fake(new Error('offline')).fetch, 'u1', page, report);
  await checkAccess(fake({ body: {} }).fetch, 'u1', page, report);
  await checkAccess(fake({ body: { hasPermission: true } }).fetch, 'u1', page, report);
  expect(reasons).toEqual([
    'confluence check failed: Status 403',
    'confluence check failed: offline',
    'confluence check gave no clear answer',
  ]);
  expect(reasons.join()).not.toMatch(/u1|123/);
});
