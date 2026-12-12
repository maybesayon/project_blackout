import { useState } from 'react';
import type { Model, NodeType, Requirement } from '../../../../src/shared/types';
import { addOption } from '../lib/requirements';

type Kind = Requirement['kind'];
const KINDS: { kind: Kind; title: string }[] = [
  { kind: 'owner', title: 'Owner' },
  { kind: 'knowledge', title: 'Knowledge' },
  { kind: 'approval', title: 'Approval' },
  { kind: 'prerequisite', title: 'Prerequisite' },
];
const OPTION_TYPES: Record<Kind, NodeType[]> = {
  owner: ['person'],
  approval: ['person'],
  knowledge: ['document'],
  prerequisite: ['work', 'approval', 'milestone'],
};
const TARGET_TYPES: NodeType[] = ['work', 'approval', 'milestone'];

interface Props {
  model: Model;
  onSave: (req: Requirement) => void;
  onRemove: (key: { nodeId: string; kind: Kind }) => void;
}

// Where users add and confirm what Jira alone cannot tell us: backups, documents, approvals.
export function ConfirmPanel({ model, onSave, onRemove }: Props) {
  const targets = model.nodes.filter((n) => TARGET_TYPES.includes(n.type));
  const [nodeId, setNodeId] = useState(targets[0]?.id ?? '');
  const [kind, setKind] = useState<Kind>('owner');
  // Offer only options that are not already part of this requirement.
  const current = model.requirements.find((r) => r.nodeId === nodeId && r.kind === kind)?.options ?? [];
  const candidates = model.nodes.filter((n) => OPTION_TYPES[kind].includes(n.type) && n.id !== nodeId && !current.includes(n.id));
  const [optionId, setOptionId] = useState('');
  const chosen = candidates.some((c) => c.id === optionId) ? optionId : (candidates[0]?.id ?? '');

  const label = (id: string) => model.nodes.find((n) => n.id === id)?.label ?? id;
  const kindTitle = (k: Kind) => KINDS.find((x) => x.kind === k)!.title;

  return (
    <div>
      <div className="card">
        <strong>Add or extend a requirement</strong>
        <div style={{ display: 'flex', gap: 12, marginTop: 8, flexWrap: 'wrap', alignItems: 'end' }}>
          <div>
            <label htmlFor="cp-target" className="muted">Needed by</label>
            <br />
            <select id="cp-target" value={nodeId} onChange={(e) => setNodeId(e.target.value)}>
              {targets.map((n) => (
                <option key={n.id} value={n.id}>{n.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="cp-kind" className="muted">Kind</label>
            <br />
            <select id="cp-kind" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
              {KINDS.map((k) => (
                <option key={k.kind} value={k.kind}>{k.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="cp-option" className="muted">Add</label>
            <br />
            <select id="cp-option" value={chosen} onChange={(e) => setOptionId(e.target.value)}>
              {candidates.map((n) => (
                <option key={n.id} value={n.id}>{n.label}</option>
              ))}
            </select>
          </div>
          <button className="tab" disabled={!nodeId || !chosen} onClick={() => onSave(addOption(model, nodeId, kind, chosen))}>
            Add
          </button>
        </div>
        <div className="muted" style={{ marginTop: 8 }}>
          The first option is the primary; added ones are alternatives that can step in.
        </div>
      </div>
      <div className="card">
        <strong>Requirements</strong>
        <ul className="list">
          {model.requirements.map((r) => (
            <li key={`${r.nodeId}:${r.kind}`}>
              <span>
                {label(r.nodeId)}: {kindTitle(r.kind)} {r.options.map(label).join(', ')}
              </span>{' '}
              <span className="badge">{r.confirmed ? 'confirmed' : 'inferred'}</span>{' '}
              {!r.confirmed && (
                <button className="tab" onClick={() => onSave({ ...r, confirmed: true, source: 'user' })}>Confirm</button>
              )}
              {r.confirmed && r.source === 'user' && (
                <button className="tab" onClick={() => onRemove({ nodeId: r.nodeId, kind: r.kind })}>Remove</button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
