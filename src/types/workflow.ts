import type { Edge, Node } from '@xyflow/react';

/**
 * Standard n8n-compatible execution item wrapper.
 * Every piece of data flowing between nodes is represented as an array of these items.
 */
export interface INodeExecutionData {
  json: Record<string, unknown>;
  pairedItem?: { item: number };
}

export type NodeCategory = 'trigger' | 'ai' | 'logic' | 'action' | 'openclaw' | 'mcp';

export type ParamFieldType =
  | 'string'
  | 'textarea'
  | 'number'
  | 'select'
  | 'boolean'
  | 'json'
  | 'credential';

export type OnErrorMode = 'stopWorkflow' | 'continueRegularOutput' | 'continueErrorOutput';

export interface NodeParamSchema {
  key: string;
  label: string;
  type: ParamFieldType;
  placeholder?: string;
  options?: { label: string; value: string }[];
  supportsExpression?: boolean;
  defaultValue?: unknown;
  description?: string;
}

export interface NodeOutputPort {
  id: string;
  label?: string;
  color?: string;
}

export interface NodeDefinition {
  type: string;
  label: string;
  description: string;
  category: NodeCategory;
  iconName: string;
  color: string;
  inputs: number;
  outputs: NodeOutputPort[];
  paramsSchema: NodeParamSchema[];
  source: 'core' | 'openclaw-marketplace' | 'mcp';
  author?: string;
  version?: string;
  mcpServerId?: string;
  mcpToolName?: string;
  installed?: boolean;
}

export interface NodeExecutionState {
  status: 'idle' | 'running' | 'success' | 'error';
  durationMs?: number;
  inputItems?: INodeExecutionData[];
  outputItems?: INodeExecutionData[];
  errorOutputItems?: INodeExecutionData[];
  errorMessage?: string;
  itemCount?: number;
}

export interface NodeBehaviorSettings {
  onError: OnErrorMode;
  retryOnFail: boolean;
  maxRetries: number;
  waitBetweenTriesMs: number;
  timeoutMs: number;
  alwaysOutputData: boolean;
  notes: string;
}

export interface WorkflowNodeData extends Record<string, unknown> {
  nodeType: string;
  label: string;
  subtitle: string;
  category: NodeCategory;
  color: string;
  iconName: string;
  params: Record<string, unknown>;
  /** Tracks whether each parameter key is evaluated as an expression or fixed literal */
  expressionModes?: Record<string, boolean>;
  settings: NodeBehaviorSettings;
  pinnedData?: INodeExecutionData[] | null;
  disabled?: boolean;
  execState?: NodeExecutionState;
}

export interface StickyNoteData extends Record<string, unknown> {
  text: string;
  color: 'amber' | 'teal' | 'indigo' | 'rose';
}

export type AutomationNode = Node<WorkflowNodeData | StickyNoteData>;

export interface WorkflowEdgeData extends Record<string, unknown> {
  isRunning?: boolean;
  isSuccess?: boolean;
  isErrorBranch?: boolean;
  itemCount?: number;
}

export type AutomationEdge = Edge<WorkflowEdgeData>;

export interface WorkflowSettings {
  timezone: string;
  executionTimeoutSec: number;
  saveExecutionProgress: boolean;
  errorWorkflowId: string;
}

export interface WorkflowVariable {
  id: string;
  key: string;
  value: string;
  isSecret?: boolean;
}

export interface CredentialItem {
  id: string;
  name: string;
  type: 'apiKey' | 'bearerToken' | 'basicAuth' | 'oauth2' | 'customHeader';
  fields: Record<string, string>;
  updatedAt: string;
}

export interface WorkflowDocument {
  id: string;
  name: string;
  active: boolean;
  updatedAt: string;
  nodes: AutomationNode[];
  edges: AutomationEdge[];
  settings: WorkflowSettings;
}

export interface ExecutionRecord {
  id: string;
  workflowId: string;
  workflowName: string;
  startedAt: string;
  durationMs: number;
  status: 'success' | 'error';
  triggerType: string;
  nodeResults: Record<string, NodeExecutionState>;
}

export interface OpenClawExtensionItem {
  id: string;
  name: string;
  description: string;
  version: string;
  author: string;
  category?: string;
  installed: boolean;
  iconName: string;
  paramsSchema: NodeParamSchema[];
}

export interface McpToolDescriptor {
  name: string;
  description: string;
  inputSchema: Record<string, { type: string; description?: string; required?: boolean }>;
}

export interface McpServerDescriptor {
  id: string;
  name: string;
  transport: 'stdio' | 'sse' | 'streamable-http';
  endpoint: string;
  connected: boolean;
  tools: McpToolDescriptor[];
}

export interface OpenClawAgentProfile {
  id: string;
  name: string;
  role: string;
  description: string;
  defaultModel: string;
  defaultSkillIds: string[];
  badgeColor: string;
}

export interface AgentSkillDescriptor {
  id: string;
  name: string;
  description: string;
  category: 'architecture' | 'mcp' | 'debugging' | 'security';
}

export interface AxozBlueprintTemplate {
  id: string;
  title: string;
  description: string;
  category: string;
  author: string;
  nodes: AutomationNode[];
  edges: AutomationEdge[];
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  steps?: string[];
  agentName?: string;
  modelUsed?: string;
  builtNodesCount?: number;
  timestamp: string;
}

export interface AiChatSession {
  id: string;
  title: string;
  updatedAt: string;
  agentId: string;
  model: string;
  reasoning: 'Low' | 'Medium' | 'High';
  enabledSkillIds: string[];
  customContext: string;
  includeCanvasContext: boolean;
  messages: AiChatMessage[];
}

export interface OpenClawHostBridge {
  getMarketplaceExtensions?: () => Promise<OpenClawExtensionItem[]>;
  getMcpServers?: () => Promise<McpServerDescriptor[]>;
  getAgents?: () => Promise<OpenClawAgentProfile[]>;
  getAgentSkills?: () => Promise<AgentSkillDescriptor[]>;
  getBlueprints?: () => Promise<AxozBlueprintTemplate[]>;
  getCredentials?: () => Promise<CredentialItem[]>;
  onSaveWorkflow?: (workflow: WorkflowDocument) => Promise<void>;
  executeNodeBackend?: (
    node: AutomationNode,
    items: INodeExecutionData[]
  ) => Promise<INodeExecutionData[]>;
}
