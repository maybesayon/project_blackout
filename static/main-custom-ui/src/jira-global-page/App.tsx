import { useMemo, useState } from 'react';
import type { Requirement } from '../../../../src/shared/types';
import { removeRequirement, upsertRequirement, type RequirementRef } from '../lib/requirements';
import { saveEdit } from '../lib/saveEdit';
import { findSinglePointsOfFailure, resilienceScore } from '../../../../src/engine';
import { useModel } from '../hooks/useModel';
import { Dashboard } from '../views/Dashboard';
import { ConfirmPanel } from '../views/ConfirmPanel';
import { Graph } from '../views/Graph';
import { Lab } from '../views/Lab';
import { Recovery, type IssueRequest } from '../views/Recovery';
import '../theme.css';

const TABS = ['Dashboard', 'Graph', 'Confirm', 'Lab', 'Recovery'] as const;

export default function App() {
  const { model, source, loadedAt, error, sample, refresh, setModel, loadSample } = useModel();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Dashboard');
  const score = useMemo(() => resilienceScore(model), [model]);
  const spofs = useMemo(() => findSinglePointsOfFailure(model), [model]);

  // In Jira an edit goes to the resolver and a failure is shown. In demo mode (no Jira) it is applied locally.
  const [editError, setEditError] = useState<string | null>(null);
  const edit = async (resolver: string, payload: Record<string, unknown>, local: () => void) => {
    const err = await saveEdit({
      source,
      remote: async () => {
        const { invoke } = await import('@forge/bridge');
        await invoke(resolver, payload);
        await refresh();
      },
      local,
    });
    setEditError(err);
  };
  const save = (req: Requirement) => edit('saveRequirement', { ...req }, () => setModel(upsertRequirement(model, req)));
  const remove = (ref: RequirementRef) => edit('removeRequirement', { ...ref }, () => setModel(removeRequirement(model, ref)));

  // Only the confirm button in Recovery calls this. Demo mode never pretends to create anything.
  const createIssue = async (req: IssueRequest) => {
    if (source === 'demo') throw new Error('Demo mode: not connected to Jira, so no issue was created.');
    const { invoke } = await import('@forge/bridge');
    return (await invoke('createRemediationIssue', req)) as { key: string };
  };

  return (
    <div className="app">
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className="tab" onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
        {source === 'forge' && (
          <button className="tab" onClick={loadSample} style={{ marginLeft: 'auto' }}>
            Explore the sample company
          </button>
        )}
        <button className="tab" onClick={() => void refresh()} style={source === 'forge' ? undefined : { marginLeft: 'auto' }}>
          Refresh
        </button>
      </div>
      {sample && (
        <div className="card">
          You are exploring a fictional sample company. Nothing is written to your Jira.{' '}
          <button className="tab" onClick={() => void refresh()}>
            Back to live data
          </button>
        </div>
      )}
      {error && (
        <div role="alert" className="card" style={{ color: 'var(--fail)' }}>
          {error}
        </div>
      )}
      {editError && (
        <div role="alert" className="card" style={{ color: 'var(--fail)' }}>
          {editError}
        </div>
      )}
      {tab === 'Dashboard' ? (
        <Dashboard model={model} score={score} spofs={spofs} loadedAt={loadedAt} source={source} />
      ) : tab === 'Graph' ? (
        <Graph model={model} />
      ) : tab === 'Confirm' ? (
        <ConfirmPanel model={model} onSave={(r) => void save(r)} onRemove={(k) => void remove(k)} />
      ) : tab === 'Lab' ? (
        <Lab model={model} />
      ) : (
        <Recovery model={model} onCreateIssue={createIssue} />
      )}
    </div>
  );
}
