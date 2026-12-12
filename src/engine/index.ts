// Public engine API. STUBS with the final signatures so the UI compiles;
// the engine owner replaces each with the real implementation (Tasks 3-7).
import type { Fix, Model, Result, Score, Spof } from '../shared/types';

export function simulate(model: Model, _unavailable: string[]): Result {
  const status: Result['status'] = {};
  for (const n of model.nodes) status[n.id] = 'ok';
  return { status, cause: {} };
}

export function findSinglePointsOfFailure(_model: Model): Spof[] {
  return [];
}

export function resilienceScore(_model: Model): Score {
  return { score: null, parts: { C: null, B: null, K: null, A: null }, unknownChecks: 0 };
}

export function applyFix(model: Model, _fix: Fix): Model {
  return model;
}

export function suggestFixes(_model: Model, _result: Result): Fix[] {
  return [];
}

export function compareRuns(
  model: Model,
  _fixes: Fix[],
  unavailable: string[],
): { before: Result; after: Result; scoreBefore: Score; scoreAfter: Score } {
  const r = simulate(model, unavailable);
  const s = resilienceScore(model);
  return { before: r, after: r, scoreBefore: s, scoreAfter: s };
}
