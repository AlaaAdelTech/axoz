/**
 * @file engine/engine.ts
 * @description Facade composing the entire internal Axoz Automation Engine.
 *
 * Lightweight, zero-heavy-dependency, TypeScript ESM engine designed to run
 * directly inside the OpenClaw / Axoz Node.js Gateway process.
 */

import { AxozMcpBridge, type McpServerSpec, type McpToolInvoker } from './adapters/mcpBridge.ts';
import {
  PlatformExtensionsAdapter,
  type PlatformExtensionManifest,
} from './adapters/platformExtensions.ts';
import { AxozAgentBuilder } from './agent/builder.ts';
import { AxozDagRunner, type ExecuteWorkflowOptions } from './core/runner.ts';
import type { ExternalSandboxExecutor } from './core/sandbox.ts';
import type {
  EngineNodeDefinition,
  EngineRunRecord,
  EngineWorkflow,
  NodeExecutionContext,
  NodeHandler,
  SecurityPolicy,
  ValidationResult,
} from './core/types.ts';
import { validateWorkflow } from './core/validator.ts';
import { createCoreNodeEntries } from './registry/coreHandlers.ts';
import { AxozNodeRegistry } from './registry/nodeRegistry.ts';
import { AxozEventBus } from './runtime/eventBus.ts';
import { AxozJobQueue } from './runtime/queue.ts';
import { AxozScheduler } from './runtime/scheduler.ts';
import { createMemoryStorageAdapter } from './storage/memoryStore.ts';
import type { EngineStorageAdapter } from './storage/types.ts';

export interface AxozEngineConfig {
  storage?: EngineStorageAdapter;
  securityPolicy?: SecurityPolicy;
  initialWorkflows?: EngineWorkflow[];
  initialExtensions?: PlatformExtensionManifest[];
  initialMcpServers?: McpServerSpec[];
  mcpInvoker?: McpToolInvoker;
  sandboxExecutor?: ExternalSandboxExecutor;
  getSecret?: (name: string) => string | undefined;
  invokeAgent?: NodeExecutionContext['invokeAgent'];
}

export class AxozAutomationEngine {
  readonly eventBus: AxozEventBus;
  readonly registry: AxozNodeRegistry;
  readonly extensions: PlatformExtensionsAdapter;
  readonly mcp: AxozMcpBridge;
  readonly storage: EngineStorageAdapter;
  readonly queue: AxozJobQueue;
  readonly scheduler: AxozScheduler;
  readonly runner: AxozDagRunner;
  readonly agentBuilder: AxozAgentBuilder;
  readonly securityPolicy: SecurityPolicy;

  constructor(config: AxozEngineConfig = {}) {
    this.securityPolicy = config.securityPolicy ?? {};
    this.eventBus = new AxozEventBus();
    this.registry = new AxozNodeRegistry(this.eventBus);
    this.extensions = new PlatformExtensionsAdapter(this.registry);
    this.mcp = new AxozMcpBridge(this.registry, config.mcpInvoker);
    this.storage = config.storage ?? createMemoryStorageAdapter(config.initialWorkflows ?? []);
    this.queue = new AxozJobQueue(this.securityPolicy.maxConcurrency ?? 4);
    this.scheduler = new AxozScheduler();

    // Register built-in core node handlers
    this.registry.registerMany(createCoreNodeEntries({ sandboxExecutor: config.sandboxExecutor }));

    // Ingest platform extensions directly (zero separate marketplace)
    if (config.initialExtensions?.length) {
      this.extensions.syncFromPlatform(config.initialExtensions);
    }

    // Ingest connected MCP servers directly into the same NodeRegistry
    if (config.initialMcpServers?.length) {
      this.mcp.syncServers(config.initialMcpServers);
    }

    this.runner = new AxozDagRunner({
      getRegisteredNode: (nodeType) => this.registry.get(nodeType),
      eventBus: this.eventBus,
      securityPolicy: this.securityPolicy,
      getSecret: config.getSecret,
      invokeAgent: config.invokeAgent,
    });

    this.agentBuilder = new AxozAgentBuilder({
      registry: this.registry,
      storage: this.storage,
      eventBus: this.eventBus,
      securityPolicy: this.securityPolicy,
      executeWorkflow: (workflowId, opts) => this.executeWorkflowById(workflowId, opts),
    });
  }

  registerCustomNode(definition: EngineNodeDefinition, handler: NodeHandler): void {
    this.registry.register(definition, handler);
  }

  async saveWorkflow(workflow: EngineWorkflow): Promise<EngineWorkflow> {
    return this.storage.workflows.upsert(workflow);
  }

  async getWorkflow(id: string): Promise<EngineWorkflow | null> {
    return this.storage.workflows.getById(id);
  }

  async listWorkflows(): Promise<EngineWorkflow[]> {
    return this.storage.workflows.list();
  }

  validateWorkflow(workflow: EngineWorkflow): ValidationResult {
    return validateWorkflow(workflow, (t) => this.registry.getDefinition(t), this.securityPolicy);
  }

  async executeWorkflowById(
    workflowId: string,
    options: ExecuteWorkflowOptions = {}
  ): Promise<EngineRunRecord> {
    const workflow = await this.storage.workflows.getById(workflowId);
    if (!workflow) {
      throw new Error(`Workflow "${workflowId}" not found.`);
    }
    return this.executeWorkflow(workflow, options);
  }

  async executeWorkflow(
    workflow: EngineWorkflow,
    options: ExecuteWorkflowOptions = {}
  ): Promise<EngineRunRecord> {
    const validation = this.validateWorkflow(workflow);
    if (!validation.ok) {
      const firstErr = validation.issues.find((i) => i.severity === 'error');
      const now = new Date().toISOString();
      const failed: EngineRunRecord = {
        id: `run_invalid_${Date.now().toString(36)}`,
        workflowId: workflow.id,
        workflowName: workflow.name,
        trigger: options.trigger ?? 'manual',
        status: 'error',
        startedAt: now,
        finishedAt: now,
        totalDurationMs: 0,
        steps: [],
        error: firstErr?.message ?? 'Workflow validation failed.',
      };
      await this.storage.runs.save(failed);
      this.eventBus.emit({ type: 'run:failed', run: failed, timestamp: now });
      return failed;
    }

    this.eventBus.emit({
      type: 'run:queued',
      runId: `pending_${workflow.id}`,
      workflowId: workflow.id,
      trigger: options.trigger ?? 'manual',
      timestamp: new Date().toISOString(),
    });

    const record = await this.queue.enqueue(workflow.id, () =>
      this.runner.executeWorkflow(workflow, options)
    );
    await this.storage.runs.save(record);
    return record;
  }

  scheduleInterval(workflowId: string, intervalMs: number): string {
    return this.scheduler.registerInterval(workflowId, intervalMs, async () => {
      await this.executeWorkflowById(workflowId, { trigger: 'schedule' });
    });
  }

  shutdown(): void {
    this.scheduler.stopAll();
    this.eventBus.clear();
  }
}

export function createAxozEngine(config: AxozEngineConfig = {}): AxozAutomationEngine {
  return new AxozAutomationEngine(config);
}
