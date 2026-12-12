import { useState } from 'react';
import type { Model, NodeType, Result, Status } from '../../../../src/shared/types';

const GROUPS: { type: NodeType; title: string }[] = [
  { type: 'person', title: 'People' },
  { type: 'document', title: 'Documents' },
  { type: 'approval', title: 'Approvals' },
  { type: 'work', title: 'Work items' },
];
const STATUS_TEXT: Record<Status, string> = { ok: 'OK', blocked: 'Blocked', unverified: 'Unverified' };

interface Props {
  model: Model;
  result?: Result;
  onRun: (unavailable: string[]) => void;
}

// Pick what is unavailable, run, read the consequences. No engine logic here.
export function LabPanel({ model, result, onRun }: Props) {
  const [picked, setPicked] = useState<string[]>([]);
  const label = (id: string) => model.nodes.find((n) => n.id === id)?.label ?? id;
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const affected = result ? model.nodes.filter((n) => result.status[n.id] && result.status[n.id] !== 'ok') : [];
  const blocked = affected.filter((n) => result!.status[n.id] === 'blocked').length;
  const unverified = affected.length - blocked;

  return (
    <div>
      <div className="card">
        <strong>What is unavailable?</strong>
        {GROUPS.map((g) => (
          <div key={g.type} style={{ marginTop: 8 }}>
            <div className="muted">{g.title}</div>
            {model.nodes
              .filter((n) => n.type === g.type)
              .map((n) => (
                <label key={n.id} style={{ marginRight: 14 }}>
                  <input type="checkbox" checked={picked.includes(n.id)} onChange={() => toggle(n.id)} /> {n.label}
                </label>
              ))}
          </div>
        ))}
        <button className="tab" disabled={picked.length === 0} onClick={() => onRun(picked)} style={{ marginTop: 12 }}>
          Run simulation
        </button>
      </div>
      {result && (
        <div className="card">
          <strong>Result</strong>
          {affected.length === 0 ? (
            <div className="muted">Nothing is affected.</div>
          ) : (
            <>
              <div className="muted">
                {blocked} blocked, {unverified} unverified
              </div>
              <ul className="list">
                {affected.map((n) => {
                  // The engine may list a node as its own cause; that just means it was picked.
                  const causes = (result.cause[n.id] ?? []).filter((c) => c !== n.id);
                  return (
                    <li key={n.id}>
                      <span>{n.label}</span> <span className="badge status">{STATUS_TEXT[result.status[n.id]]}</span>{' '}
                      <span className="muted">
                        {causes.length ? `Caused by ${causes.map(label).join(', ')}` : 'Simulated as unavailable'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          <div className="muted" style={{ marginTop: 8 }}>
            A pass means the modeled requirements are met, not a guarantee for the real release.
          </div>
        </div>
      )}
    </div>
  );
}
