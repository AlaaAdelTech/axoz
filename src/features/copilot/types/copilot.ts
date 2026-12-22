/**
 * @file src/features/copilot/types/copilot.ts
 * @description Canonical contracts for the modular Axoz AI Copilot chat.
 *
 * Phase-2 Integration Note:
 * Wire `CopilotBackendAdapter.streamTurn()` to the underlying OpenClaw agent runtime
 * (e.g. `POST /api/openclaw/agents/:agentId/chat` via SSE/WebSocket).
 */

import type { NodeDefinition, OpenClawAgent, WorkflowDocument } from '../../../types/automation';

export type CopilotMessageRole = 'user' | 'assistant' | 'system';

/** Reasoning effort depth selected per turn / session. */
export type ThinkingLevel = 'off' | 'low' | 'medium' | 'high';

export interface CopilotGraphActionStep {
  id: string;
  label: string;
  status: 'pending' | 'running' | 'done';
  nodeType?: string;
}

export interface CopilotMessage {
  id: string;
  role: CopilotMessageRole;
  content: string;
  createdAt: string;
  agentId?: string;
  agentName?: string;
  thinkingLevel?: ThinkingLevel;
  /** Optional collapsible reasoning trace displayed above the assistant message. */
  reasoningTrace?: string;
  /** Structured graph build steps rendered inline inside assistant messages. */
  steps?: CopilotGraphActionStep[];
  /** Optional MCP/skill tags attached to this turn. */
  attachedSkills?: string[];
}

export interface CopilotSession {
  id: string;
  title: string;
  agentId: string;
  thinkingLevel?: ThinkingLevel;
  createdAt: string;
  updatedAt: string;
  messages: CopilotMessage[];
}

export interface CopilotTurnRequest {
  prompt: string;
  agent: OpenClawAgent;
  attachedSkills: string[];
  thinkingLevel: ThinkingLevel;
  workflow: WorkflowDocument;
  catalog: NodeDefinition[];
}

export interface CopilotPlannedNodeSpec {
  nodeType: string;
  label: string;
  connectToPrev?: boolean;
  sourceHandle?: string;
  params?: Record<string, unknown>;
}

export interface CopilotTurnPlan {
  replyText: string;
  summaryTitle: string;
  mode: 'build_flow' | 'extend_flow' | 'advise';
  reasoningTrace?: string;
  nodesToAdd: CopilotPlannedNodeSpec[];
}

/**
 * Adapter interface implemented by the underlying OpenClaw backend in Phase-2.
 */
export interface CopilotBackendAdapter {
  planTurn: (req: CopilotTurnRequest) => Promise<CopilotTurnPlan>;
}
