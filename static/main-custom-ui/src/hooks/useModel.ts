import { useCallback, useEffect, useState } from 'react';
import { demoModel } from '../../../../demo/seed-data/company';
import type { Model } from '../../../../src/shared/types';

export type Source = 'forge' | 'demo';

// Loads the model from the Forge resolver. Outside Jira, or before the resolver
// exists, it falls back to the demo model and says so via `source`.
export function useModel() {
  const [state, setState] = useState<{ model: Model; source: Source; loadedAt: string }>({
    model: demoModel,
    source: 'demo',
    loadedAt: new Date().toISOString(),
  });

  const refresh = useCallback(async () => {
    try {
      // Loaded lazily: the bridge throws on import when the page is opened outside Jira.
      const { invoke } = await import('@forge/bridge');
      const model = (await invoke('getModel')) as Model;
      setState({ model, source: 'forge', loadedAt: new Date().toISOString() });
    } catch {
      setState({ model: demoModel, source: 'demo', loadedAt: new Date().toISOString() });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { ...state, refresh };
}
