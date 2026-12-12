import type { Model, Score } from '../shared/types';
import { propagate } from './simulate';
import { singleFailureRuns } from './spof';

const WEIGHTS = { C: 0.4, B: 0.25, K: 0.2, A: 0.15 };
const KEYS = ['C', 'B', 'K', 'A'] as const;

// Weighted mean of the parts that could be measured.
export function combine(parts: Score['parts']): number | null {
  let total = 0;
  let weight = 0;
  for (const key of KEYS) {
    const value = parts[key];
    if (value === null) continue;
    total += value * WEIGHTS[key];
    weight += WEIGHTS[key];
  }
  return weight === 0 ? null : total / weight;
}

const percent = (met: number, of: number) => (of === 0 ? null : (100 * met) / of);

export function resilienceScore(model: Model): Score {
  const work = model.nodes.filter((n) => n.type === 'work').map((n) => n.id);
  const approvals = model.nodes.filter((n) => n.type === 'approval').map((n) => n.id);
  const requirements = (nodeId: string, kind: string) =>
    model.requirements.filter((r) => r.nodeId === nodeId && r.kind === kind);
  const access = new Map(
    model.access.map((a) => [JSON.stringify([a.personId, a.documentId]), a.access]),
  );
  const accessOf = (person: string, doc: string) => access.get(JSON.stringify([person, doc])) ?? 'unknown';

  // C: work surviving each single failure.
  const runs = singleFailureRuns(model);
  const survived = runs.reduce((sum, r) => sum + work.filter((id) => r.status[id] !== 'blocked').length, 0);
  const C = percent(survived, runs.length * work.length);

  // B: work with a backup who is available and can open what it needs.
  const present = propagate(model, []).status;
  const hasBackup = (workId: string) =>
    requirements(workId, 'owner').some((owner) =>
      owner.options.slice(1).some(
        (backup) =>
          backup !== owner.options[0] &&
          present[backup] === 'ok' &&
          requirements(workId, 'knowledge').every((k) =>
            k.options.some((doc) => present[doc] === 'ok' && accessOf(backup, doc) === 'yes'),
          ),
      ),
    );
  const B = percent(work.filter(hasBackup).length, work.length);

  // K: every (owner or backup, required document) pair.
  const pairs = new Map<string, [string, string]>();
  for (const r of model.requirements) {
    if (r.kind !== 'owner') continue;
    for (const k of requirements(r.nodeId, 'knowledge')) {
      for (const person of r.options) {
        for (const doc of k.options) pairs.set(JSON.stringify([person, doc]), [person, doc]);
      }
    }
  }
  const checks = [...pairs.values()].map(([person, doc]) => accessOf(person, doc));
  const K = percent(checks.filter((a) => a === 'yes').length, checks.length);

  // A: approvals with more than one possible approver.
  const covered = approvals.filter((id) =>
    requirements(id, 'approval').some((r) => new Set(r.options).size > 1),
  );
  const A = percent(covered.length, approvals.length);

  const parts = { C, B, K, A };
  return {
    score: combine(parts),
    parts,
    unknownChecks: checks.filter((a) => a === 'unknown').length,
  };
}
