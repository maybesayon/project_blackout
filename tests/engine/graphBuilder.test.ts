import { expect, test } from 'vitest';
import { applyFix, simulate } from '../../src/engine';
import { buildModel, type Snapshot } from '../../src/engine/graphBuilder';
import type { Requirement } from '../../src/shared/types';

type Issue = Snapshot['issues'][number];

const issue = (key: string, over: Partial<Issue> = {}): Issue => ({
  key,
  summary: `Summary of ${key}`,
  assigneeId: null,
  blockedBy: [],
  confluencePageIds: [],
  fixVersions: [],
  ...over,
});
const snapshot = (issues: Issue[], over: Partial<Snapshot> = {}): Snapshot => ({
  issues,
  people: [
    { id: 'u1', name: 'Ann' },
    { id: 'u2', name: 'Bo' },
  ],
  ...over,
});
const confirm = (nodeId: string, kind: Requirement['kind'], options: string[]): Requirement => ({
  nodeId,
  kind,
  options,
  source: 'user',
  confirmed: true,
});
const reqs = (model: { requirements: Requirement[] }, nodeId: string, kind: Requirement['kind']) =>
  model.requirements.filter((r) => r.nodeId === nodeId && r.kind === kind);

test('issue with no assignee and no links is present and ok', () => {
  const model = buildModel(snapshot([issue('PAY-1')]), [], []);
  expect(model.nodes).toContainEqual({ id: 'PAY-1', type: 'work', label: 'Summary of PAY-1', ref: 'PAY-1', source: 'jira' });
  expect(simulate(model, []).status['PAY-1']).toBe('ok');
});

test('assignee becomes an unconfirmed owner requirement and a person node', () => {
  const model = buildModel(snapshot([issue('PAY-1', { assigneeId: 'u1' })]), [], []);
  expect(model.nodes).toContainEqual({ id: 'u1', type: 'person', label: 'Ann', source: 'jira' });
  expect(reqs(model, 'PAY-1', 'owner')).toEqual([
    { nodeId: 'PAY-1', kind: 'owner', options: ['u1'], source: 'jira', confirmed: false },
  ]);
});

test('each blocked-by link becomes its own prerequisite', () => {
  const model = buildModel(snapshot([issue('PAY-1'), issue('PAY-2'), issue('PAY-3', { blockedBy: ['PAY-1', 'PAY-2'] })]), [], []);
  expect(reqs(model, 'PAY-3', 'prerequisite').map((r) => r.options)).toEqual([['PAY-1'], ['PAY-2']]);
});

test('a blocker outside the snapshot leaves the work unverified, not ok', () => {
  const model = buildModel(snapshot([issue('PAY-1', { blockedBy: ['OPS-9'] })]), [], []);
  expect(simulate(model, []).status['PAY-1']).toBe('unverified');
});

test('a confirmed backup replaces the imported owner requirement', () => {
  const model = buildModel(snapshot([issue('PAY-1', { assigneeId: 'u1' })]), [confirm('PAY-1', 'owner', ['u1', 'u2'])], []);
  expect(reqs(model, 'PAY-1', 'owner')).toEqual([confirm('PAY-1', 'owner', ['u1', 'u2'])]);
  expect(model.nodes).toContainEqual({ id: 'u2', type: 'person', label: 'Bo', source: 'jira' });
});

test('confirming one blocker or page keeps the others', () => {
  const model = buildModel(
    snapshot([issue('PAY-1'), issue('PAY-2'), issue('PAY-3', { blockedBy: ['PAY-1', 'PAY-2'], confluencePageIds: ['10', '11'] })]),
    [confirm('PAY-3', 'prerequisite', ['PAY-1']), confirm('PAY-3', 'knowledge', ['page:10', 'page:12'])],
    [],
  );
  expect(reqs(model, 'PAY-3', 'prerequisite').map((r) => [r.options, r.confirmed])).toEqual([
    [['PAY-2'], false],
    [['PAY-1'], true],
  ]);
  expect(reqs(model, 'PAY-3', 'knowledge').map((r) => r.options)).toEqual([['page:11'], ['page:10', 'page:12']]);
  // A page the user added that no issue links still gets a node.
  expect(model.nodes).toContainEqual({ id: 'page:12', type: 'document', label: 'Confluence page 12', ref: '12', source: 'user' });
});

test('alternatives on one blocker never remove another required blocker', () => {
  const model = buildModel(
    snapshot([issue('PAY-1'), issue('PAY-2'), issue('PAY-3', { blockedBy: ['PAY-1', 'PAY-2'] })]),
    [confirm('PAY-3', 'prerequisite', ['PAY-1', 'PAY-2'])],
    [],
  );
  expect(reqs(model, 'PAY-3', 'prerequisite').map((r) => r.options)).toEqual([['PAY-2'], ['PAY-1', 'PAY-2']]);
});

test('the same Confluence page on two issues makes one document node', () => {
  const model = buildModel(snapshot([issue('PAY-1', { confluencePageIds: ['10'] }), issue('PAY-2', { confluencePageIds: ['10'] })]), [], []);
  expect(model.nodes.filter((n) => n.type === 'document')).toEqual([
    { id: 'page:10', type: 'document', label: 'Confluence page 10', ref: '10', source: 'confluence' },
  ]);
  expect(reqs(model, 'PAY-2', 'knowledge')[0].options).toEqual(['page:10']);
});

test('a fix version becomes a milestone requiring its issues, kept apart per project', () => {
  const model = buildModel(
    snapshot([issue('PAY-1', { fixVersions: ['1.0'] }), issue('PAY-2', { fixVersions: ['1.0'] }), issue('OPS-1', { fixVersions: ['1.0'] })]),
    [],
    [],
  );
  expect(model.nodes.filter((n) => n.type === 'milestone').map((n) => [n.id, n.label])).toEqual([
    ['milestone:PAY:1.0', '1.0 (PAY)'],
    ['milestone:OPS:1.0', '1.0 (OPS)'],
  ]);
  expect(reqs(model, 'milestone:PAY:1.0', 'prerequisite').map((r) => r.options)).toEqual([['PAY-1'], ['PAY-2']]);
});

test('a blocked-by cycle builds and simulates', () => {
  const model = buildModel(snapshot([issue('PAY-1', { blockedBy: ['PAY-2'] }), issue('PAY-2', { blockedBy: ['PAY-1'] })]), [], []);
  expect(simulate(model, []).status).toEqual({ 'PAY-1': 'ok', 'PAY-2': 'ok' });
});

test('a finished blocker no longer counts, even once confirmed', () => {
  const model = buildModel(
    snapshot([issue('PAY-2')], { done: ['PAY-1'] }),
    [confirm('PAY-2', 'prerequisite', ['PAY-1'])],
    [],
  );
  expect(reqs(model, 'PAY-2', 'prerequisite')).toEqual([]);
});

test('a confirmed approval turns the issue into an approval, so a second approver can unblock it', () => {
  const model = buildModel(snapshot([issue('PAY-1', { assigneeId: 'u1' })]), [confirm('PAY-1', 'approval', ['u1'])], []);
  expect(model.nodes.find((n) => n.id === 'PAY-1')!.type).toBe('approval');
  expect(reqs(model, 'PAY-1', 'owner')).toEqual([]);
  expect(simulate(model, ['u1']).status['PAY-1']).toBe('blocked');
  const fixed = applyFix(buildModel(snapshot([issue('PAY-1', { assigneeId: 'u1' }), issue('PAY-2', { assigneeId: 'u2' })]), [confirm('PAY-1', 'approval', ['u1'])], []), {
    type: 'addApprover',
    nodeId: 'PAY-1',
    personId: 'u2',
  });
  expect(simulate(fixed, ['u1']).status['PAY-1']).toBe('ok');
});

test('a confirmed requirement for an issue that is gone is dropped', () => {
  const model = buildModel(snapshot([issue('PAY-1')]), [confirm('PAY-99', 'owner', ['u1'])], []);
  expect(model.requirements).toEqual([]);
});

test('access checks are passed through', () => {
  const access = [{ personId: 'u1', documentId: 'page:10', access: 'yes' as const, checkedAt: 'now' }];
  expect(buildModel(snapshot([issue('PAY-1')]), [], access).access).toEqual(access);
});

test('a snapshot that did not read every issue says so on the model', () => {
  expect(buildModel({ ...snapshot([issue('PAY-1')]), truncated: true }, [], []).truncated).toBe(true);
  expect(buildModel(snapshot([issue('PAY-1')]), [], []).truncated).toBeFalsy();
});
