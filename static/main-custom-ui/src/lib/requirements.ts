import type { Model, Requirement } from '../../../../src/shared/types';
import { isRef, refOf, type RequirementRef } from '../../../../src/shared/requirementRef';

export { refOf };
export type { RequirementRef };
type Kind = Requirement['kind'];

const same = (m: Model, nodeId: string, kind: Kind) => m.requirements.filter((r) => r.nodeId === nodeId && r.kind === kind);

// Builds the requirement a user is confirming.
// Owners and approvers are alternatives (any one will do), so they extend the existing requirement.
// Documents and prerequisites are all needed, so each one is its own requirement.
// Always marked as user-confirmed.
export function addOption(model: Model, nodeId: string, kind: Kind, optionId: string): Requirement {
  if (kind === 'owner' || kind === 'approval') {
    const existing = same(model, nodeId, kind)[0];
    const options = existing ? [...existing.options] : [];
    if (!options.includes(optionId)) options.push(optionId);
    return { nodeId, kind, options, source: 'user', confirmed: true };
  }
  const already = same(model, nodeId, kind).find((r) => r.options[0] === optionId);
  return { nodeId, kind, options: already ? [...already.options] : [optionId], source: 'user', confirmed: true };
}

// Returns a copy with that one requirement replaced (matched by node, kind and primary option) or added.
export function upsertRequirement(model: Model, req: Requirement): Model {
  const ref = refOf(req);
  const at = model.requirements.findIndex((r) => isRef(r, ref));
  const requirements = [...model.requirements];
  if (at < 0) requirements.push(req);
  else requirements[at] = req;
  return { ...model, requirements };
}

export function removeRequirement(model: Model, ref: RequirementRef): Model {
  return { ...model, requirements: model.requirements.filter((r) => !isRef(r, ref)) };
}
