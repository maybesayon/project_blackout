// How integrations reach Atlassian. Resolvers supply the Forge implementation;
// tests supply a fake.
export type Fetcher = (
  path: string,
  init?: { method: string; body?: string },
) => Promise<{ status: number; json(): Promise<any> }>;
