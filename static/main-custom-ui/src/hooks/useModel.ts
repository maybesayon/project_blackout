import { useCallback, useEffect, useState } from 'react';
import { demoModel } from '../../../../demo/seed-data/company';
import type { Model } from '../../../../src/shared/types';

export type Source = 'forge' | 'demo';

// Loads the model from the Forge resolver. Outside Jira it falls back to the demo model and says so via `source`.
// Inside Jira a failed load keeps the last good model (or an empty one) and reports `error`.
const EMPTY: Model = { nodes: [], requirements: [], access: [] };

export function useModel() {
  const [state, setState] = useState<{ model: Model; source: Source; loadedAt: string; error: string | null; sample: boolean }>({
    model: demoModel,
    source: 'demo',
    loadedAt: new Date().toISOString(),
    error: null,
    sample: false,
  });

  const refresh = useCallback(async () => {
    let invoke: typeof import('@forge/bridge').invoke;
    try {
      // Loaded lazily: the bridge throws on import when the page is opened outside Jira.
      ({ invoke } = await import('@forge/bridge'));
    } catch {
      // Not in Jira: keep whatever is on screen (including local demo edits).
      setState((prev) => ({ ...prev, source: 'demo' }));
      return;
    }
    try {
      const model = (await invoke('getModel')) as Model;
      setState({ model, source: 'forge', loadedAt: new Date().toISOString(), error: null, sample: false });
    } catch (e) {
      // Inside Jira a failure must be shown, never replaced by the made-up demo company.
      const detail = e instanceof Error && e.message ? e.message : 'unknown error';
      setState((prev) => ({
        ...prev,
        model: prev.source === 'forge' ? prev.model : EMPTY,
        source: 'forge',
        error: `Could not load from Jira: ${detail}`,
      }));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // The fictional company, shown on request inside Jira. It behaves like demo mode: edits stay local.
  const loadSample = useCallback(
    () => setState({ model: demoModel, source: 'demo', loadedAt: new Date().toISOString(), error: null, sample: true }),
    [],
  );

  // Used for local edits when there is no resolver (demo mode).
  const setModel = useCallback((model: Model) => setState((prev) => ({ ...prev, model })), []);

  return { ...state, refresh, setModel, loadSample };
}
