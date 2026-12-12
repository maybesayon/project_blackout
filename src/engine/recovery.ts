import type { Fix, Model, NodeType, Requirement, Result, Score } from '../shared/types';
import { resilienceScore } from './score';
import { simulate } from './simulate';

const isA = (model: Model, id: string, type: NodeType) =>
  model.nodes.some((n) => n.id === id && n.type === type);

// Adds a person to a node's owner or approval options, on a copy, marked virtual.
function addOption(model: Model, nodeId: string, kind: 'owner' | 'approval', personId: string): Model {
  if (!model.nodes.some((n) => n.id === nodeId) || !isA(model, personId, 'person')) return model;
  const copy = structuredClone(model);
  const requirement = copy.requirements.find((r) => r.nodeId === nodeId && r.kind === kind);
  if (!requirement) {
    copy.requirements.push({ nodeId, kind, options: [personId], source: 'user', confirmed: false, virtual: true });
  } else if (!requirement.options.includes(personId)) {
    requirement.options.push(personId);
    requirement.virtual = true;
  } else {
    return model;
  }
  return copy;
}

export function applyFix(model: Model, fix: Fix): Model {
  if (fix.type === 'addBackup') return addOption(model, fix.nodeId, 'owner', fix.personId);
  if (fix.type === 'addApprover') return addOption(model, fix.nodeId, 'approval', fix.personId);

  const { personId, documentId } = fix;
  if (!isA(model, personId, 'person') || !isA(model, documentId, 'document')) return model;
  const copy = structuredClone(model);
  const check = copy.access.find((a) => a.personId === personId && a.documentId === documentId);
  // checkedAt stays empty for a new entry: nothing was actually checked.
  if (check) Object.assign(check, { access: 'yes', virtual: true });
  else copy.access.push({ personId, documentId, access: 'yes', checkedAt: '', virtual: true });
  return copy;
}

export function suggestFixes(model: Model, result: Result): Fix[] {
  const fixes = new Map<string, Fix>();
  const suggest = (fix: Fix) => fixes.set(JSON.stringify(fix), fix);

  const accessOf = (personId: string, documentId: string) =>
    model.access.find((a) => a.personId === personId && a.documentId === documentId)?.access ?? 'unknown';
  const documentsFor = (nodeId: string) =>
    model.requirements.filter((r) => r.nodeId === nodeId && r.kind === 'knowledge');
  const available = (id: string) => result.status[id] === 'ok';

  // Someone free who is not already an option. Known access beats unknown,
  // and unknown beats a known refusal.
  const cost = { yes: 0, unknown: 1, no: 2 };
  const candidate = (requirement: Requirement) => {
    const gaps = (personId: string) =>
      documentsFor(requirement.nodeId).reduce(
        (sum, k) => sum + Math.min(...k.options.map((d) => cost[accessOf(personId, d)])),
        0,
      );
    return model.nodes
      .filter((n) => n.type === 'person' && available(n.id) && !requirement.options.includes(n.id))
      .map((n) => n.id)
      .sort((a, b) => gaps(a) - gaps(b))[0];
  };

  const grant = (personId: string, nodeId: string, only: 'no' | 'not yes') => {
    for (const k of documentsFor(nodeId)) {
      if (k.options.some((d) => accessOf(personId, d) === 'yes')) continue;
      const documentId = k.options.find((d) => available(d) && (only === 'not yes' || accessOf(personId, d) === 'no'));
      if (documentId) suggest({ type: 'grantAccess', personId, documentId });
    }
  };

  for (const node of model.nodes) {
    if (result.status[node.id] !== 'blocked') continue;
    const kind = node.type === 'work' ? 'owner' : node.type === 'approval' ? 'approval' : null;
    if (!kind) continue;
    for (const r of model.requirements) {
      if (r.nodeId !== node.id || r.kind !== kind) continue;
      // Only when this requirement is what failed, not something further upstream.
      if (!r.options.some((o) => result.cause[node.id]?.includes(o))) continue;

      if (kind === 'owner') {
        for (const owner of r.options) if (available(owner)) grant(owner, node.id, 'no');
      }
      if (r.options.length !== 1) continue;
      const personId = candidate(r);
      if (!personId) continue;
      suggest({ type: kind === 'owner' ? 'addBackup' : 'addApprover', nodeId: node.id, personId });
      if (kind === 'owner') grant(personId, node.id, 'not yes');
    }
  }
  return [...fixes.values()];
}

export function compareRuns(
  model: Model,
  fixes: Fix[],
  unavailable: string[],
): { before: Result; after: Result; scoreBefore: Score; scoreAfter: Score } {
  const fixed = fixes.reduce(applyFix, model);
  return {
    before: simulate(model, unavailable),
    after: simulate(fixed, unavailable),
    scoreBefore: resilienceScore(model),
    scoreAfter: resilienceScore(fixed),
  };
}
