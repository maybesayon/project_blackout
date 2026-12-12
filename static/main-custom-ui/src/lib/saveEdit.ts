// Runs one edit (save or remove). In demo mode there is no Jira, so the edit is applied locally.
// In Jira a failure must never look like success: it returns a message for the screen instead.
export async function saveEdit(opts: {
  source: 'forge' | 'demo';
  remote: () => Promise<void>;
  local: () => void;
}): Promise<string | null> {
  if (opts.source === 'demo') {
    opts.local();
    return null;
  }
  try {
    await opts.remote();
    return null;
  } catch (e) {
    const detail = e instanceof Error && e.message ? e.message : 'unknown error';
    return `Not saved: ${detail}`;
  }
}
