/**
 * @file engine/agent/builder.ts
 * @description Direct Agent Workflow Builder (`AxozAgentBuilder`).
 *
 * Allows AI agents (Axoz / OpenClaw agents) to inspect available nodes
 * (core + platform extensions + MCP tools), emit atomic graph operations,
 * validate the resulting DAG before saving, and immediately execute it.
 */

import {
  DEFAULT_ENGINE_NODE_SETTINGS,
  type EngineEdgeDTO,
  type EngineNodeDTO,
  type EngineRunRecord,
  type EngineWorkflow,
  type SecurityPolicy,
  type ValidationResult,
} from '../core/types.ts';
import { validateWorkflow } from '../core/validator.ts';
import type { AxozNodeRegistry } from '../registry/nodeRegistry.ts';
import type { AxozEventBus } from '../runtime/eventBus.ts';
import type { EngineStorageAdapter } from '../storage/types.ts';
import type { AgentBuildRequest, AgentBuildResponse } from './protocol.ts';

export interface AgentBuilderDeps {
  registry: AxozNodeRegistry;
  storage: EngineStorageAdapter;
  eventBus: AxozEventBus;
  securityPolicy?: SecurityPolicy;
  executeWorkflow: (workflowId: string, options?: {
    trigger?: 'copilot';
    initialInput?: Record<string, unknown>;
    dryRun?: boolean;
  }) => Promise<EngineRunRecord>;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export class AxozAgentBuilder {
  private readonly deps: AgentBuilderDeps;

  constructor(deps: AgentBuilderDeps) {
    this.deps = deps;
  }

  /**
   * Lists the live unified toolset an agent can use when planning workflows
   * (core nodes + installed platform extensions + connected MCP tools).
   */
  getAvailableCapabilities() {
    return this.deps.registry.listDefinitions().map((def) => ({
      type: def.type,
      name: def.name,
      category: def.category,
      source: def.source,
      outputs: def.outputs,
      requiredParams: def.parameters.filter((p) => p.required).map((p) => p.key),
      defaultParams: def.defaultParams,
    }));
  }

  /**
   * Applies a batch of structured graph mutations atomically.
   * When `strictValidation` is true (default), invalid graphs (unknown nodes,
   * cycles, missing required params, unsafe URLs, dangling edges) are NOT persisted.
   */
  async applyOperations(request: AgentBuildRequest): Promise<AgentBuildResponse> {
    const existing = await this.deps.storage.workflows.getById(request.workflowId);
    const now = new Date().toISOString();

    const draft: EngineWorkflow = existing
      ? clone(existing)
      : {
          id: request.workflowId,
          name: request.workflowName?.trim() || 'Agent Built Workflow',
          description: request.workflowDescription?.trim() || 'Built directly by an Axoz AI Agent.',
          active: false,
          version: 1,
          tags: ['agent-built'],
          createdAt: now,
          updatedAt: now,
          nodes: [],
          edges: [],
          defaultAgentId: request.agentId,
        };

    if (request.workflowName) draft.name = request.workflowName.trim();
    if (request.workflowDescription) draft.description = request.workflowDescription.trim();

    let appliedCount = 0;

    for (const op of request.operations) {
      if (op.op === 'addNode') {
        const def = this.deps.registry.getDefinition(op.nodeType);
        const index = draft.nodes.filter((n) => n.type !== 'stickyNote').length;
        const node: EngineNodeDTO = {
          id: op.id,
          type: 'automationNode',
          position: op.position ?? { x: 80 + index * 280, y: 160 },
          data: {
            label: op.label,
            nodeType: op.nodeType,
            params: { ...(def?.defaultParams ?? {}), ...(op.params ?? {}) },
            settings: { ...DEFAULT_ENGINE_NODE_SETTINGS, ...(op.settings ?? {}) },
          },
        };
        draft.nodes.push(node);
        appliedCount += 1;
      } else if (op.op === 'updateNode') {
        draft.nodes = draft.nodes.map((n) =>
          n.id === op.id
            ? {
                ...n,
                data: {
                  ...n.data,
                  ...(op.label !== undefined ? { label: op.label } : {}),
                  ...(op.disabled !== undefined ? { disabled: op.disabled } : {}),
                  ...(op.params ? { params: { ...n.data.params, ...op.params } } : {}),
                  ...(op.settings ? { settings: { ...n.data.settings, ...op.settings } } : {}),
                },
              }
            : n
        );
        appliedCount += 1;
      } else if (op.op === 'removeNode') {
        draft.nodes = draft.nodes.filter((n) => n.id !== op.id);
        draft.edges = draft.edges.filter((e) => e.source !== op.id && e.target !== op.id);
        appliedCount += 1;
      } else if (op.op === 'connect') {
        const edge: EngineEdgeDTO = {
          id: op.id ?? `e_${op.source}_${op.sourceHandle ?? 'out'}_${op.target}`,
          source: op.source,
          sourceHandle: op.sourceHandle ?? 'out',
          target: op.target,
          targetHandle: op.targetHandle ?? 'in',
          label: op.label,
        };
        draft.edges.push(edge);
        appliedCount += 1;
      } else if (op.op === 'disconnect') {
        draft.edges = draft.edges.filter((e) => e.id !== op.edgeId);
        appliedCount += 1;
      }
    }

    const validation: ValidationResult = validateWorkflow(
      draft,
      (t) => this.deps.registry.getDefinition(t),
      this.deps.securityPolicy
    );

    const strict = request.strictValidation !== false;
    if (!validation.ok && strict) {
      return {
        ok: false,
        workflow: {
          id: draft.id,
          name: draft.name,
          description: draft.description,
          nodes: draft.nodes,
          edges: draft.edges,
        },
        appliedOperations: 0,
        validationIssues: validation.issues,
      };
    }

    if (existing) {
      draft.version = (existing.version ?? 1) + 1;
    }
    const saved = await this.deps.storage.workflows.upsert(draft);

    this.deps.eventBus.emit({
      type: 'agent:mutated',
      workflowId: saved.id,
      agentId: request.agentId,
      operationCount: appliedCount,
      timestamp: new Date().toISOString(),
    });

    return {
      ok: validation.ok,
      workflow: {
        id: saved.id,
        name: saved.name,
        description: saved.description,
        nodes: saved.nodes,
        edges: saved.edges,
      },
      appliedOperations: appliedCount,
      validationIssues: validation.issues,
    };
  }

  /**
   * One-shot helper: builds, strictly validates, persists, and executes a workflow
   * directly on behalf of an AI agent.
   */
  async buildAndRun(
    request: AgentBuildRequest,
    runOptions: { initialInput?: Record<string, unknown>; dryRun?: boolean } = {}
  ): Promise<{ build: AgentBuildResponse; run: EngineRunRecord | null }> {
    const build = await this.applyOperations({ ...request, strictValidation: true });
    if (!build.ok) {
      return { build, run: null };
    }
    const run = await this.deps.executeWorkflow(build.workflow.id, {
      trigger: 'copilot',
      initialInput: runOptions.initialInput,
      dryRun: runOptions.dryRun ?? false,
    });
    return { build, run };
  }
}
