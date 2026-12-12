import { useMemo, useState } from 'react';
import type { Requirement } from '../../../../src/shared/types';
import { removeRequirement, upsertRequirement } from '../lib/requirements';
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
  const { model, source, loadedAt, refresh, setModel } = useModel();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Dashboard');
  const score = useMemo(() => resilienceScore(model), [model]);
  const spofs = useMemo(() => findSinglePointsOfFailure(model), [model]);

  // Save through the Forge resolver; with no resolver (demo mode) edit the model locally.
  const save = async (req: Requirement) => {
    try {
      const { invoke } = await import('@forge/bridge');
      await invoke('saveRequirement', req);
      await refresh();
    } catch {
      setModel(upsertRequirement(model, req));
    }
  };
  const remove = async (key: { nodeId: string; kind: Requirement['kind'] }) => {
    try {
      const { invoke } = await import('@forge/bridge');
      await invoke('removeRequirement', key);
      await refresh();
    } catch {
      setModel(removeRequirement(model, key));
    }
  };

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
        <button className="tab" onClick={() => void refresh()} style={{ marginLeft: 'auto' }}>
          Refresh
        </button>
      </div>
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
