import { useMemo, useState } from 'react';
import { compareRuns, simulate, suggestFixes } from '../../../../src/engine';
import type { Fix, Model, NodeType, Status } from '../../../../src/shared/types';
import { describeFix, issueText } from '../lib/fixText';

const PICK: { type: NodeType; title: string }[] = [
  { type: 'person', title: 'People' },
  { type: 'document', title: 'Documents' },
  { type: 'approval', title: 'Approvals' },
];
const WORD: Record<Status, string> = { ok: 'OK', blocked: 'Blocked', unverified: 'Unverified' };

export interface IssueRequest {
  projectKey: string;
  summary: string;
  description: string;
  confirmed: true;
}
interface Props {
  model: Model;
  onCreateIssue: (req: IssueRequest) => Promise<{ key: string } | void>;
}

// Pick a failure, try suggested virtual fixes, compare, then (after confirming) create a Jira issue.
export function Recovery({ model, onCreateIssue }: Props) {
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const [ticked, setTicked] = useState<string[]>([]); // JSON keys of fixes
  const [confirming, setConfirming] = useState(false);
  const [projectKey, setProjectKey] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const label = (id: string) => model.nodes.find((n) => n.id === id)?.label ?? id;
  const before = useMemo(() => simulate(model, unavailable), [model, unavailable]);
  const suggestions = useMemo(() => (unavailable.length ? suggestFixes(model, before) : []), [model, before, unavailable]);
  const fixes: Fix[] = suggestions.filter((f) => ticked.includes(JSON.stringify(f)));
  const cmp = useMemo(() => compareRuns(model, fixes, unavailable), [model, fixes, unavailable]);
  const changed = model.nodes.filter((n) => cmp.before.status[n.id] !== cmp.after.status[n.id]);
  const count = (s: Record<string, Status>) => Object.values(s).filter((v) => v === 'blocked').length;
  const score = (v: number | null) => (v === null ? 'n/a' : Math.round(v));

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const text = issueText(model, fixes, unavailable);

  const create = async () => {
    setMessage(null);
    try {
      const res = await onCreateIssue({ projectKey: projectKey.trim(), ...text, confirmed: true });
      setMessage({ ok: true, text: `Created ${res && 'key' in res ? res.key : 'issue'}` });
      setConfirming(false);
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : 'Could not create the issue' });
    }
  };

  return (
    <div>
      <div className="card">
        <strong>What is unavailable?</strong>
        {PICK.map((g) => (
          <div key={g.type} style={{ marginTop: 8 }}>
            <div className="muted">{g.title}</div>
            {model.nodes.filter((n) => n.type === g.type).map((n) => (
              <label key={n.id} style={{ marginRight: 14 }}>
                <input type="checkbox" checked={unavailable.includes(n.id)} onChange={() => { setUnavailable(toggle(unavailable, n.id)); setTicked([]); }} /> {n.label}
              </label>
            ))}
          </div>
        ))}
      </div>

      {unavailable.length > 0 && (
        <div className="card">
          <strong>Suggested fixes</strong>
          {suggestions.length === 0 ? (
            <div className="muted">No fix is suggested for this scenario.</div>
          ) : (
            <div>
              {suggestions.map((f) => {
                const key = JSON.stringify(f);
                return (
                  <div key={key}>
                    <label>
                      <input type="checkbox" checked={ticked.includes(key)} onChange={() => setTicked(toggle(ticked, key))} /> {describeFix(model, f)}
                    </label>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {fixes.length > 0 && (
        <div className="card">
          <strong>Before and after</strong> <span className="badge">Virtual, not done</span>
          <div className="muted">
            Blocked: {count(cmp.before.status)} → {count(cmp.after.status)} · Score: {score(cmp.scoreBefore.score)} → {score(cmp.scoreAfter.score)}
          </div>
          <ul className="list">
            {changed.map((n) => (
              <li key={n.id} data-testid={`change-${n.id}`}>
                <span>{n.label}</span> <span className="badge status">{WORD[cmp.before.status[n.id]]}</span> → <span className="badge status">{WORD[cmp.after.status[n.id]]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card">
        <button className="tab" disabled={fixes.length === 0} onClick={() => { setConfirming(true); setMessage(null); }}>
          Create Jira issue
        </button>
        {confirming && (
          <div style={{ marginTop: 10 }}>
            <div className="muted">This will create one issue with exactly this text:</div>
            <strong>{text.summary}</strong>
            <pre style={{ whiteSpace: 'pre-wrap' }}>{text.description}</pre>
            <label htmlFor="rc-project" className="muted">Project key</label>{' '}
            <input id="rc-project" value={projectKey} onChange={(e) => setProjectKey(e.target.value)} />{' '}
            <button className="tab" disabled={!projectKey.trim()} onClick={() => void create()}>Confirm and create</button>{' '}
            <button className="tab" onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        )}
        {message && <div className={message.ok ? 'muted' : ''} style={message.ok ? undefined : { color: 'var(--fail)' }}>{message.text}</div>}
        <div className="muted" style={{ marginTop: 6 }}>
          Fixes here are virtual. Nothing changes in Jira or Confluence until people do the actions and you refresh.
        </div>
      </div>
    </div>
  );
}
