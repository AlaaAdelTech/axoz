/**
 * @file src/index.ts
 * @description Public module entry point for Axoz Automation Studio
 * (built on top of the underlying OpenClaw Control host runtime).
 */

export { AutomationStudio } from './components/AutomationStudio';
export type { AutomationStudioProps } from './components/AutomationStudio';
// Underlying OpenClaw host bridge contract & standalone fallback adapter.
export type { OpenClawHostBridge } from './adapters/openclawHostBridge';
export { createStandaloneHostBridge } from './adapters/openclawHostBridge';
export {
  buildUnifiedNodeCatalog,
  CORE_NODE_DEFINITIONS,
  extensionToNodeDef,
  mcpToolToNodeDef,
} from './registry/nodeRegistry';
export * from './types/automation';
export * from './features/copilot';
