/**
 * @file engine/core/types.ts
 * @description Core contracts for the internal Axoz Automation Engine.
 *
 * Designed to align directly with the frontend Automation Studio DTOs
 * (`src/types/automation.ts`) and the underlying OpenClaw Host contract
 * (TypeScript ESM, Node.js 22+, WebSocket-first Gateway) without imposing
 * any separate marketplace or heavy external runtime.
 */

export type EngineNodeCategory =
  | 'trigger'
  | 'logic'
  | 'ai'
  | 'action'
  | 'data'
  | 'mcp'
  | 'extension';

export type EngineNodeSource = 'core' | 'extension' | 'mcp' | 'custom';

export type EngineExecutionStatus =
  | 'idle'
  | 'queued'
  | 'running'
  | 'success'
  | 'warning'
  | 'error'
  | 'skipped';

export type EngineRunStatus = 'queued' | 'running' | 'success' | 'error' | 'cancelled';

export type EngineTriggerKind = 'manual' | 'schedule' | 'webhook' | 'copilot' | 'api';

export interface EngineParameterOption {
  label: string;
  value: string;
}

export interface EngineParameterSchema {
  key: string;
  label: string;
  type:
    | 'string'
    | 'textarea'
    | 'number'
    | 'boolean'
    | 'select'
    | 'json'
    | 'code'
    | 'expression';
  placeholder?: string;
  description?: string;
  defaultValue?: unknown;
  required?: boolean;
  options?: EngineParameterOption[];
  supportsExpression?: boolean;
}

export interface EngineOutputPort {
  id: string;
  label: string;
}

export interface EngineNodeDefinition {
  type: string;
  name: string;
  shortDesc: string;
  category: EngineNodeCategory;
  source: EngineNodeSource;
  icon: string;
  accentColor: string;
  inputs: number;
  outputs: EngineOutputPort[];
  parameters: EngineParameterSchema[];
  defaultParams: Record<string, unknown>;
  /** Underlying extension ID or MCP server ID when source is `extension` or `mcp`. */
  providerId?: string;
  /** Underlying MCP tool name when source is `mcp`. */
  toolName?: string;
  version?: string;
  /** Optional fallback mock payload for dry-run simulations. */
  mockOutput?: Record<string, unknown>;
}

export interface EngineNodeSettings {
  retryOnFail: boolean;
  maxRetries: number;
  retryDelayMs: number;
  timeoutMs: number;
  continueOnFail: boolean;
  alwaysOutputData: boolean;
  notes: string;
}

export const DEFAULT_ENGINE_NODE_SETTINGS: EngineNodeSettings = {
  retryOnFail: false,
  maxRetries: 2,
  retryDelayMs: 250,
  timeoutMs: 15000,
  continueOnFail: false,
  alwaysOutputData: false,
  notes: '',
};

export interface EngineNodeData {
  label: string;
  nodeType: string;
  params: Record<string, unknown>;
  settings: EngineNodeSettings;
  disabled?: boolean;
  pinnedOutput?: Record<string, unknown> | null;
  noteTitle?: string;
  noteText?: string;
  noteTone?: 'slate' | 'teal' | 'amber' | 'rose' | 'violet';
  noteCollapsed?: boolean;
  runtimeStatus?: EngineExecutionStatus;
  runtimeDurationMs?: number;
  runtimeOutput?: Record<string, unknown> | null;
  runtimeError?: string | null;
  runtimeItems?: number;
}

export interface EngineNodeDTO {
  id: string;
  type: 'automationNode' | 'stickyNote';
  position: { x: number; y: number };
  data: EngineNodeData;
}

export interface EngineEdgeDTO {
  id: string;
  source: string;
  sourceHandle?: string | null;
  target: string;
  targetHandle?: string | null;
  label?: string;
  data?: {
    itemCount?: number;
    status?: EngineExecutionStatus;
  };
}

export interface EngineWorkflow {
  id: string;
  name: string;
  description: string;
  active: boolean;
  version: number;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  nodes: EngineNodeDTO[];
  edges: EngineEdgeDTO[];
  folderId?: string | null;
  /** Optional default agent ID registered on the underlying OpenClaw host. */
  defaultAgentId?: string;
}

export interface EngineStepLog {
  stepIndex: number;
  nodeId: string;
  nodeLabel: string;
  nodeType: string;
  status: EngineExecutionStatus;
  startedAt: string;
  durationMs: number;
  attempts: number;
  inputItems: number;
  outputItems: number;
  activeBranchHandle?: string;
  inputPreview?: Record<string, unknown> | null;
  outputPreview?: Record<string, unknown> | null;
  error?: string | null;
}

export interface EngineRunRecord {
  id: string;
  workflowId: string;
  workflowName: string;
  trigger: EngineTriggerKind;
  status: EngineRunStatus;
  startedAt: string;
  finishedAt?: string;
  totalDurationMs: number;
  steps: EngineStepLog[];
  error?: string | null;
}

export interface ExpressionContext {
  currentJson: Record<string, unknown>;
  nodeOutputsByLabel: Record<string, Record<string, unknown>>;
  nodeOutputsById: Record<string, Record<string, unknown>>;
  env?: Record<string, string | undefined>;
}

export interface NodeHandlerResult {
  output: Record<string, unknown>;
  /** Output handle to activate for branching nodes (`IF`, `Switch`, `Filter`). */
  activeBranchHandle?: string;
  items?: number;
  status?: EngineExecutionStatus;
}

export interface NodeExecutionContext {
  runId: string;
  workflowId: string;
  node: EngineNodeDTO;
  definition?: EngineNodeDefinition;
  input: Record<string, unknown>;
  params: Record<string, unknown>;
  expressionContext: ExpressionContext;
  signal: AbortSignal;
  dryRun: boolean;
  /** Optional secret resolver supplied by the host environment (never hardcode secrets). */
  getSecret: (name: string) => string | undefined;
  /** Optional safe fetch implementation with SSRF guardrails. */
  safeFetch: (url: string, init: RequestInit) => Promise<Response>;
  /** Optional AI agent executor bound to the underlying OpenClaw host runtime. */
  invokeAgent?: (request: {
    agentId: string;
    prompt: string;
    temperature: number;
    context: Record<string, unknown>;
    signal: AbortSignal;
  }) => Promise<Record<string, unknown>>;
}

export type NodeHandler = (ctx: NodeExecutionContext) => Promise<NodeHandlerResult> | NodeHandlerResult;

export interface RegisteredNodeEntry {
  definition: EngineNodeDefinition;
  handler: NodeHandler;
}

export interface ValidationIssue {
  code: string;
  severity: 'error' | 'warning';
  message: string;
  nodeId?: string;
  edgeId?: string;
  field?: string;
}

export interface ValidationResult {
  ok: boolean;
  issues: ValidationIssue[];
}

export type EngineEvent =
  | { type: 'run:queued'; runId: string; workflowId: string; trigger: EngineTriggerKind; timestamp: string }
  | { type: 'run:started'; runId: string; workflowId: string; workflowName: string; trigger: EngineTriggerKind; timestamp: string }
  | { type: 'node:started'; runId: string; workflowId: string; nodeId: string; nodeLabel: string; attempt: number; timestamp: string }
  | { type: 'node:retrying'; runId: string; workflowId: string; nodeId: string; attempt: number; delayMs: number; error: string; timestamp: string }
  | { type: 'node:completed'; runId: string; workflowId: string; step: EngineStepLog; timestamp: string }
  | { type: 'node:failed'; runId: string; workflowId: string; step: EngineStepLog; timestamp: string }
  | { type: 'edge:activated'; runId: string; workflowId: string; edgeId: string; status: EngineExecutionStatus; itemCount: number; timestamp: string }
  | { type: 'run:completed'; run: EngineRunRecord; timestamp: string }
  | { type: 'run:failed'; run: EngineRunRecord; timestamp: string }
  | { type: 'run:cancelled'; run: EngineRunRecord; timestamp: string }
  | { type: 'registry:updated'; nodeCount: number; timestamp: string }
  | { type: 'agent:mutated'; workflowId: string; agentId: string; operationCount: number; timestamp: string };

export interface SecurityPolicy {
  /** Optional allowlist of hostnames permitted for outbound HTTP nodes. */
  allowedHosts?: string[];
  /** Allow private/loopback hosts explicitly for controlled local dev testing only. */
  allowPrivateHosts?: boolean;
  /** Maximum execution timeout per node in milliseconds. */
  maxNodeTimeoutMs?: number;
  /** Maximum retries permitted per node. */
  maxNodeRetries?: number;
  /** Maximum concurrent workflow runs inside the engine JobQueue. */
  maxConcurrency?: number;
}
