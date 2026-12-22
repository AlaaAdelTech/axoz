/**
 * @file engine/agent/protocol.ts
 * @description Structured command protocol allowing AI Agents (via the underlying
 * OpenClaw agent loop or Axoz Copilot) to build, mutate, validate, and run
 * automation workflows directly against the engine without fragile UI hacks.
 */

import type { EngineEdgeDTO, EngineNodeDTO, EngineNodeSettings } from '../core/types.ts';

export type AgentGraphOperation =
  | {
      op: 'addNode';
      id: string;
      nodeType: string;
      label: string;
      position?: { x: number; y: number };
      params?: Record<string, unknown>;
      settings?: Partial<EngineNodeSettings>;
    }
  | {
      op: 'updateNode';
      id: string;
      label?: string;
      params?: Record<string, unknown>;
      settings?: Partial<EngineNodeSettings>;
      disabled?: boolean;
    }
  | {
      op: 'removeNode';
      id: string;
    }
  | {
      op: 'connect';
      id?: string;
      source: string;
      sourceHandle?: string | null;
      target: string;
      targetHandle?: string | null;
      label?: string;
    }
  | {
      op: 'disconnect';
      edgeId: string;
    };

export interface AgentBuildRequest {
  agentId: string;
  workflowId: string;
  workflowName?: string;
  workflowDescription?: string;
  operations: AgentGraphOperation[];
  /** Reject mutation atomically if resulting workflow fails validation (default: true). */
  strictValidation?: boolean;
}

export interface AgentBuildResponse {
  ok: boolean;
  workflow: {
    id: string;
    name: string;
    description: string;
    nodes: EngineNodeDTO[];
    edges: EngineEdgeDTO[];
  };
  appliedOperations: number;
  validationIssues: Array<{
    code: string;
    severity: 'error' | 'warning';
    message: string;
    nodeId?: string;
    edgeId?: string;
    field?: string;
  }>;
}
