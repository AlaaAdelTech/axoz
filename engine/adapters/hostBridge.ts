/**
 * @file engine/adapters/hostBridge.ts
 * @description Bridges the internal `AxozAutomationEngine` directly to the frontend
 * `OpenClawHostBridge` contract (`src/adapters/openclawHostBridge.ts`) so the UI
 * Studio can swap from localStorage simulation to the real engine with zero UI changes.
 */

import type { EngineNodeDTO, EngineWorkflow } from '../core/types.ts';
import type { AxozAutomationEngine } from '../engine.ts';

export interface HostAgentRecord {
  id: string;
  name: string;
  role: string;
  description: string;
  model: string;
  capabilities: string[];
  color: string;
  available: boolean;
  attachedMcpIds?: string[];
  runtimeKey: string;
}

export interface AxozHostBridgeAdapter {
  getAgents: () => Promise<HostAgentRecord[]>;
  getMarketplaceExtensions: () => Promise<ReturnType<AxozAutomationEngine['extensions']['listAll']>>;
  getMcpServers: () => Promise<ReturnType<AxozAutomationEngine['mcp']['listServers']>>;
  onSaveWorkflow: (workflow: EngineWorkflow) => Promise<{ ok: boolean; savedAt: string }>;
  executeNodeBackend: (
    node: EngineNodeDTO,
    inputData: Record<string, unknown>
  ) => Promise<Record<string, unknown>>;
  onToggleExtension: (extensionId: string, installed: boolean) => Promise<void>;
  onToggleMcpServer: (serverId: string, connected: boolean) => Promise<void>;
}

export function createEngineHostBridge(
  engine: AxozAutomationEngine,
  agents: HostAgentRecord[] = []
): AxozHostBridgeAdapter {
  return {
    async getAgents() {
      return agents;
    },
    async getMarketplaceExtensions() {
      return engine.extensions.listAll();
    },
    async getMcpServers() {
      return engine.mcp.listServers();
    },
    async onSaveWorkflow(workflow: EngineWorkflow) {
      const saved = await engine.saveWorkflow(workflow);
      return { ok: true, savedAt: saved.updatedAt };
    },
    async executeNodeBackend(node: EngineNodeDTO, inputData: Record<string, unknown>) {
      const result = await engine.runner.executeSingleNode(node, inputData, { dryRun: false });
      return result.output;
    },
    async onToggleExtension(extensionId: string, installed: boolean) {
      engine.extensions.setInstalled(extensionId, installed);
    },
    async onToggleMcpServer(serverId: string, connected: boolean) {
      engine.mcp.setConnected(serverId, connected);
    },
  };
}
