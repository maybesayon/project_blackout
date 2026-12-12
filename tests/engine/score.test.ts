import { expect, test } from 'vitest';
import { demoModel, ids } from '../../demo/seed-data/company';
import { resilienceScore } from '../../src/engine';
import { combine } from '../../src/engine/score';

test('formula: parts 60, 70, 85, 80 give 70.5', () => {
  expect(combine({ C: 60, B: 70, K: 85, A: 80 })).toBeCloseTo(70.5);
});

test('null parts are skipped and the weights rescaled', () => {
  expect(combine({ C: 100, B: null, K: null, A: null })).toBe(100);
  expect(combine({ C: null, B: null, K: null, A: null })).toBeNull();
});

test('empty model: score is null', () => {
  const score = resilienceScore({ nodes: [], requirements: [], access: [] });
  expect(score.score).toBeNull();
  expect(score.parts).toEqual({ C: null, B: null, K: null, A: null });
});

test('demoModel: B is 0 because sarah lacks access, and nothing is unknown', () => {
  const score = resilienceScore(demoModel);
  expect(score.parts.B).toBe(0);
  expect(score.parts.A).toBe(0);
  // alex yes and sarah no on the runbook.
  expect(score.parts.K).toBe(50);
  expect(score.unknownChecks).toBe(0);
});

test('missing access check counts as unknown and never as met', () => {
  const model = structuredClone(demoModel);
  model.access = model.access.filter((a) => a.personId !== ids.sarah || a.documentId !== ids.runbook);
  const score = resilienceScore(model);
  expect(score.unknownChecks).toBe(1);
  expect(score.parts.K).toBe(50);
  expect(score.parts.B).toBe(0);
});
