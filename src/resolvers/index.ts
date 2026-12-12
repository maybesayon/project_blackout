// Forge wiring only; the behaviour is in handlers.ts.
import api, { assumeTrustedRoute } from '@forge/api';
import { kvs } from '@forge/kvs';
import Resolver from '@forge/resolver';
import type { Fetcher } from '../integrations/fetcher';
import { createHandlers } from './handlers';

// Everything runs as the viewing user, so Jira and Confluence hide what they may not see.
const asViewer: Fetcher = (path, init) => {
  const product = api.asUser();
  const options = {
    method: init?.method ?? 'GET',
    body: init?.body,
    headers: { Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}) },
  };
  // Paths are built in this app from validated ids.
  return path.startsWith('/wiki/')
    ? product.requestConfluence(assumeTrustedRoute(path), options)
    : product.requestJira(assumeTrustedRoute(path), options);
};

const handlers = createHandlers({ fetch: asViewer, store: kvs, now: () => new Date().toISOString() });
const resolver = new Resolver();

resolver.define('getModel', () => handlers.getModel());
resolver.define('saveRequirement', ({ payload }) => handlers.saveRequirement(payload));
resolver.define('removeRequirement', ({ payload }) => handlers.removeRequirement(payload as any));
resolver.define('createRemediationIssue', ({ payload }) => handlers.createRemediationIssue(payload));

export const handler = resolver.getDefinitions();
