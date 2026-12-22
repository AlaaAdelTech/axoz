/**
 * @file src/types/automation.ts
 * @description Core domain contracts for Axoz Automation Studio (backed by OpenClaw host).
 *
 * Phase-2 Backend Integration Note:
 * These types mirror the canonical JSON schema persisted by the underlying
 * OpenClaw Control backend (`/api/automations/*`) and streamed over WebSocket channels.
 * Keep changes backwards-compatible with server-side validators.
 */

export type NodeCategory =
  | 'trigger'
  | 'logic'
  | 'ai'
  | 'action'
  | 'data'
  | 'mcp'
  | 'extension';

export type NodeExecutionStatus =
  | 'idle'
  | 'queued'
  | 'running'
  | 'success'
  | 'warning'
  | 'error'
  | 'skipped';

export type NodeParameterType =
  | 'string'
  | 'textarea'
  | 'number'
  | 'boolean'
  | 'select'
  | 'json'
  | 'code'
  | 'expression';

export interface NodeParameterOption {
  label: string;
  value: string;
}

export interface NodeParameterSchema {
  key: string;
  label: string;
  type: NodeParameterType;
  placeholder?: string;
  description?: string;
  defaultValue?: unknown;
  required?: boolean;
  options?: NodeParameterOption[];
  supportsExpression?: boolean;
}

export interface NodeOutputPort {
  id: string;
  label: string;
}

/**
 * Node blueprint registered in the unified Automation Catalog.
 * Sources:
 *   1. `core`      — Built-in studio nodes (triggers, logic, HTTP, code, AI)
 *   2. `extension` — Dynamically adapted from Axoz Marketplace extensions (OpenClaw registry)
 *   3. `mcp`       — Dynamically adapted from connected MCP server tools
 */
export interface NodeDefinition {
  type: string;
  name: string;
  shortDesc: string;
  category: NodeCategory;
  source: 'core' | 'extension' | 'mcp' | 'custom';
  icon: string;
  accentColor: string;
  inputs: number;
  outputs: NodeOutputPort[];
  parameters: NodeParameterSchema[];
  defaultParams: Record<string, unknown>;
  /** Optional MCP server / Extension identifier for Phase-2 routing. */
  providerId?: string;
  /** Optional MCP tool name for Phase-2 proxy invocation. */
  toolName?: string;
  /** Sample mock output returned during frontend-only dry-run execution. */
  mockOutput?: Record<string, unknown>;
  version?: string;
}

export interface NodeSettings {
  retryOnFail: boolean;
  maxRetries: number;
  retryDelayMs: number;
  timeoutMs: number;
  continueOnFail: boolean;
  alwaysOutputData: boolean;
  notes: string;
}

export interface AutomationNodeData extends Record<string, unknown> {
  label: string;
  nodeType: string;
  params: Record<string, unknown>;
  settings: NodeSettings;
  disabled?: boolean;
  pinnedOutput?: Record<string, unknown> | null;
  /** Sticky-note specific fields when nodeType === 'stickyNote'. */
  noteTitle?: string;
  noteText?: string;
  noteTone?: 'slate' | 'teal' | 'amber' | 'rose' | 'violet';
  noteCollapsed?: boolean;
  /** Runtime execution state populated by the DAG engine. */
  runtimeStatus?: NodeExecutionStatus;
  runtimeDurationMs?: number;
  runtimeOutput?: Record<string, unknown> | null;
  runtimeError?: string | null;
  runtimeItems?: number;
}

export interface WorkflowNodeDTO {
  id: string;
  type: 'automationNode' | 'stickyNote';
  position: { x: number; y: number };
  data: AutomationNodeData;
}

export interface WorkflowEdgeDTO {
  id: string;
  source: string;
  sourceHandle?: string | null;
  target: string;
  targetHandle?: string | null;
  label?: string;
  data?: {
    itemCount?: number;
    status?: NodeExecutionStatus;
  };
}

export interface WorkflowFolder {
  id: string;
  name: string;
  color?: string;
  collapsed?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowFolderBundle {
  // Format literal preserved for compatibility with the underlying OpenClaw bundle schema.
  format: 'openclaw.folder.bundle.v1';
  exportedAt: string;
  folder: {
    name: string;
    color?: string;
  };
  workflows: Array<{
    name: string;
    description?: string;
    active?: boolean;
    tags?: string[];
    nodes: WorkflowNodeDTO[];
    edges: WorkflowEdgeDTO[];
  }>;
}

/**
 * Canonical Workflow Document exchanged with the underlying OpenClaw backend.
 * Phase-2 API: GET /api/automations, POST /api/automations
 */
export interface WorkflowDocument {
  id: string;
  name: string;
  description: string;
  active: boolean;
  version: number;
  tags: string[];
  updatedAt: string;
  createdAt: string;
  nodes: WorkflowNodeDTO[];
  edges: WorkflowEdgeDTO[];
  /** Optional parent folder identifier for workspace organization. */
  folderId?: string | null;
  /** Optional default agent bound to this workflow (OpenClaw host agent ID). */
  defaultAgentId?: string;
}

export interface ExecutionStepLog {
  stepIndex: number;
  nodeId: string;
  nodeLabel: string;
  nodeType: string;
  status: NodeExecutionStatus;
  startedAt: string;
  durationMs: number;
  inputItems: number;
  outputItems: number;
  inputPreview?: Record<string, unknown> | null;
  outputPreview?: Record<string, unknown> | null;
  error?: string | null;
}

export interface ExecutionRunRecord {
  id: string;
  workflowId: string;
  workflowName: string;
  trigger: 'manual' | 'schedule' | 'webhook' | 'copilot';
  status: 'running' | 'success' | 'error' | 'cancelled';
  startedAt: string;
  finishedAt?: string;
  totalDurationMs: number;
  steps: ExecutionStepLog[];
}

/**
 * Underlying OpenClaw Agent contract registered in the host environment.
 * Phase-2 API: GET /api/openclaw/agents (OpenClaw runtime endpoint)
 */
export interface OpenClawAgent {
  id: string;
  name: string;
  role: string;
  description: string;
  model: string;
  capabilities: string[];
  /** Accent hex color strictly for subtle avatar mark differentiation. */
  color: string;
  available: boolean;
  /** Optional custom tools/MCP servers attached to this agent. */
  attachedMcpIds?: string[];
  /** Agent persona key mapped on the underlying OpenClaw backend. */
  runtimeKey: string;
}

/**
 * Marketplace Extension item surfaced in the Registry modal.
 * Phase-2 API: GET /api/marketplace/extensions
 */
export interface MarketplaceExtension {
  id: string;
  name: string;
  vendor: string;
  description: string;
  category: 'communication' | 'database' | 'productivity' | 'devtools' | 'crm' | 'ai';
  version: string;
  icon: string;
  accentColor: string;
  installed: boolean;
  verified: boolean;
  rating: number;
  installsLabel: string;
  parameters: NodeParameterSchema[];
  defaultParams: Record<string, unknown>;
  mockOutput: Record<string, unknown>;
  outputs?: NodeOutputPort[];
}

export interface McpToolSchema {
  name: string;
  displayName: string;
  description: string;
  inputSchema: Record<string, {
    type: 'string' | 'number' | 'boolean' | 'json';
    label: string;
    required?: boolean;
    placeholder?: string;
    defaultValue?: unknown;
  }>;
  mockOutput: Record<string, unknown>;
}

/**
 * Connected MCP Server definition.
 * Phase-2 API: GET /api/mcp/servers
 */
export interface McpServerDefinition {
  id: string;
  name: string;
  transport: 'stdio' | 'sse' | 'http';
  endpoint: string;
  description: string;
  vendor: string;
  connected: boolean;
  version: string;
  icon: string;
  accentColor: string;
  tools: McpToolSchema[];
}

export const DEFAULT_NODE_SETTINGS: NodeSettings = {
  retryOnFail: false,
  maxRetries: 2,
  retryDelayMs: 1000,
  timeoutMs: 15000,
  continueOnFail: false,
  alwaysOutputData: false,
  notes: '',
};
