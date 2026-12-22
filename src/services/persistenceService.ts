import type { AgentFolder, AgentSession } from '../agent/types/agent.types';
import type {
  CredentialItem,
  McpServerDescriptor,
  WorkflowDocument,
  WorkflowVariable,
} from '../types/workflow';

const STORAGE_KEY = 'openclaw.automation.studio.v1';

export interface PersistedStudioState {
  workflows: WorkflowDocument[];
  activeWorkflowId: string;
  credentials: CredentialItem[];
  variables: WorkflowVariable[];
  mcpServers: McpServerDescriptor[];
  agentFolders: AgentFolder[];
  aiSessions: AgentSession[];
  activeAiSessionId: string;
}

/**
 * Loads persisted workspace state safely from localStorage.
 * Falls back to null if storage is empty or corrupted.
 */
export function loadPersistedState(): Partial<PersistedStudioState> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<PersistedStudioState>;
  } catch {
    return null;
  }
}

/**
 * Persists workspace state to localStorage cleanly.
 */
export function savePersistedState(state: PersistedStudioState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors in restricted browser environments
  }
}
