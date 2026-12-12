// Shared model types. Changing this file needs both teammates to agree.

export type NodeType = 'person' | 'work' | 'document' | 'approval' | 'milestone';
export type Source = 'jira' | 'confluence' | 'user';
export type Access = 'yes' | 'no' | 'unknown';
export type Status = 'ok' | 'blocked' | 'unverified';

export interface Node {
  id: string;
  type: NodeType;
  label: string;
  ref?: string; // Jira issue key or Confluence page id
  source: Source;
}

// A node needs ALL of its requirements. A requirement needs ANY one of its options.
export interface Requirement {
  nodeId: string;
  kind: 'owner' | 'knowledge' | 'approval' | 'prerequisite';
  options: string[]; // node ids; the first is the primary
  source: Source;
  confirmed: boolean;
  virtual?: boolean; // added by a virtual fix, never real
}

export interface AccessCheck {
  personId: string;
  documentId: string;
  access: Access;
  checkedAt: string;
  virtual?: boolean;
}

export interface Model {
  nodes: Node[];
  requirements: Requirement[];
  access: AccessCheck[];
  truncated?: boolean; // Jira had more work items than were read, so the model is partial
}

export interface Result {
  status: Record<string, Status>; // by node id
  cause: Record<string, string[]>; // node id -> node ids that caused it
}

export type Fix =
  | { type: 'addBackup'; nodeId: string; personId: string }
  | { type: 'grantAccess'; personId: string; documentId: string }
  | { type: 'addApprover'; nodeId: string; personId: string };

export interface Spof {
  nodeId: string;
  newlyBlocked: string[];
  milestonesHit: string[];
}

export interface Score {
  score: number | null;
  parts: { C: number | null; B: number | null; K: number | null; A: number | null };
  unknownChecks: number;
}
