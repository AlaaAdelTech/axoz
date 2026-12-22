/**
 * @file engine/index.ts
 * @description Public barrel entry point for the internal Axoz Automation Engine.
 */

export { AxozAutomationEngine, createAxozEngine, type AxozEngineConfig } from './engine.ts';

// Core contracts & primitives
export * from './core/types.ts';
export { planDagExecution, type DagPlan } from './core/planner.ts';
export {
  evaluateCondition,
  evaluateTemplate,
  hasExpressionSyntax,
  resolveExpression,
  resolveParams,
  safeGetByPath,
  safeParseJsonObject,
  type ComparisonOperator,
} from './core/expressions.ts';
export {
  applyDeclarativeTransform,
  executeSafeTransform,
  type DeclarativeTransformRule,
  type ExternalSandboxExecutor,
  type SandboxExecutionRequest,
} from './core/sandbox.ts';
export { validateOutboundUrl, validateWorkflow } from './core/validator.ts';
export { AxozDagRunner, type ExecuteWorkflowOptions, type RunnerDependencies } from './core/runner.ts';

// Registry & built-in handlers
export { AxozNodeRegistry } from './registry/nodeRegistry.ts';
export { createCoreNodeEntries, type CoreHandlerOptions } from './registry/coreHandlers.ts';

// Direct platform & MCP adapters
export {
  PlatformExtensionsAdapter,
  extensionManifestToDefinition,
  type PlatformExtensionManifest,
} from './adapters/platformExtensions.ts';
export {
  AxozMcpBridge,
  mcpToolToDefinition,
  type McpServerSpec,
  type McpToolInvoker,
  type McpToolSpec,
} from './adapters/mcpBridge.ts';
export {
  createEngineHostBridge,
  type AxozHostBridgeAdapter,
  type HostAgentRecord,
} from './adapters/hostBridge.ts';

// Agent Builder protocol
export { AxozAgentBuilder, type AgentBuilderDeps } from './agent/builder.ts';
export type {
  AgentBuildRequest,
  AgentBuildResponse,
  AgentGraphOperation,
} from './agent/protocol.ts';

// Storage & runtime primitives
export type {
  EngineStorageAdapter,
  RunRepository,
  WorkflowRepository,
} from './storage/types.ts';
export { createMemoryStorageAdapter } from './storage/memoryStore.ts';
export { AxozEventBus, type EngineEventListener, type TypedEngineEventListener } from './runtime/eventBus.ts';
export { AxozJobQueue } from './runtime/queue.ts';
export { AxozScheduler, type ScheduledTrigger } from './runtime/scheduler.ts';
