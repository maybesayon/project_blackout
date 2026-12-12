// Public engine API. STUBS with the final signatures so the UI compiles;
// the engine owner replaces each with the real implementation (Tasks 3-7).
import type { Fix, Model, Result, Score } from '../shared/types';
import { resilienceScore } from './score';
import { simulate } from './simulate';

export { simulate };
export { findSinglePointsOfFailure } from './spof';
export { resilienceScore };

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
