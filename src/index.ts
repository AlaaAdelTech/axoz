/**
 * @file src/index.ts
 * @description Public module entry point for embedding `@openclaw/automation`
 * inside OpenClaw Control.
 */

export { AutomationStudio } from './components/AutomationStudio';
export type { AutomationStudioProps } from './components/AutomationStudio';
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
