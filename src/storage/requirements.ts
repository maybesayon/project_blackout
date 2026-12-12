import type { Requirement } from '../shared/types';

// The part of Forge KVS that is used, so tests can supply their own.
export interface Store {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<unknown>;
}

const KEY = 'requirements';

// Only what users confirmed is stored: ids, never titles or content.
export async function loadRequirements(store: Store): Promise<Requirement[]> {
  return ((await store.get(KEY)) as Requirement[] | undefined) ?? [];
}

export async function saveRequirements(store: Store, list: Requirement[]): Promise<void> {
  await store.set(KEY, list);
}
