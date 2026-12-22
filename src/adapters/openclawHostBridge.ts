/**
 * @file src/adapters/openclawHostBridge.ts
 * @description OpenClaw Host Integration Adapter (`OpenClawHostBridge`).
 *
 * This interface specifically binds the Axoz frontend studio to the underlying
 * OpenClaw Control runtime/engine.
 *
 * Phase-1 (Current — Frontend Only):
 *   Uses `createStandaloneHostBridge()` backed by localStorage & deterministic
 *   frontend simulation runners.
 *
 * Phase-2 (Backend Integration):
 *   The underlying OpenClaw Control host mounts `<AutomationStudio hostBridge={...} />`
 *   and passes real RPC/HTTP/WebSocket implementations without modifying any UI component.
 *
 * @example
 * ```tsx
 * import { AutomationStudio } from '@openclaw/automation';
 *
 * export function AutomationRoute() {
 *   return (
 *     <AutomationStudio
 *       hostBridge={{
 *         getAgents: () => openclaw.agents.list(),
 *         getMarketplaceExtensions: () => openclaw.extensions.list(),
 *         getMcpServers: () => openclaw.mcp.listServers(),
 *         onSaveWorkflow: (wf) => openclaw.workflows.upsert(wf),
 *         executeNodeBackend: (node, input) => openclaw.workflows.testNode(node, input),
 *         onToggleExtension: (id, next) => openclaw.extensions.setEnabled(id, next),
 *         onToggleMcpServer: (id, next) => openclaw.mcp.setConnected(id, next),
 *       }}
 *     />
 *   );
 * }
 * ```
 */

import type {
  MarketplaceExtension,
  McpServerDefinition,
  OpenClawAgent,
  WorkflowDocument,
  WorkflowNodeDTO,
} from '../types/automation';
import {
  SEED_EXTENSIONS,
  SEED_MCP_SERVERS,
  SEED_OPENCLAW_AGENTS,
} from '../data/seedCatalog';

export interface OpenClawHostBridge {
  /**
   * Returns all agents available on the user's OpenClaw workspace.
   * Phase-2: `GET /api/openclaw/agents`
   */
  getAgents: () => Promise<OpenClawAgent[]>;

  /**
   * Returns installed and discoverable OpenClaw Marketplace extensions.
   * Phase-2: `GET /api/marketplace/extensions`
   */
  getMarketplaceExtensions: () => Promise<MarketplaceExtension[]>;

  /**
   * Returns configured MCP servers and their introspected tool schemas.
   * Phase-2: `GET /api/mcp/servers`
   */
  getMcpServers: () => Promise<McpServerDefinition[]>;

  /**
   * Persists a workflow document.
   * Phase-2: `POST /api/automations` (upsert by `workflow.id`)
   */
  onSaveWorkflow: (workflow: WorkflowDocument) => Promise<{ ok: boolean; savedAt: string }>;

  /**
   * Executes a single node on the backend runtime for live step testing.
   * Return `null` to fall back to the local frontend dry-run simulator.
   * Phase-2: `POST /api/automations/nodes/test`
   */
  executeNodeBackend?: (
    node: WorkflowNodeDTO,
    inputData: Record<string, unknown>
  ) => Promise<Record<string, unknown> | null>;

  /**
   * Persists extension install/uninstall state inside OpenClaw Control.
   * Phase-2: `PATCH /api/marketplace/extensions/:id`
   */
  onToggleExtension?: (extensionId: string, installed: boolean) => Promise<void>;

  /**
   * Connects/disconnects an MCP server inside OpenClaw Control.
   * Phase-2: `PATCH /api/mcp/servers/:id`
   */
  onToggleMcpServer?: (serverId: string, connected: boolean) => Promise<void>;
}

// localStorage keys retained for compatibility with the underlying OpenClaw host runtime.
const STORAGE_KEYS = {
  workflows: 'openclaw.automation.workflows.v1',
  extensions: 'openclaw.automation.installed_extensions.v1',
  mcpServers: 'openclaw.automation.connected_mcp.v1',
};

function readJsonSet(key: string, fallback: string[]): Set<string> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set(fallback);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set(fallback);
  } catch {
    return new Set(fallback);
  }
}

function writeJsonSet(key: string, set: Set<string>): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

/**
 * Default standalone adapter used during Phase-1 frontend development.
 * Replace with a real OpenClaw RPC adapter in Phase-2.
 */
export function createStandaloneHostBridge(): OpenClawHostBridge {
  return {
    async getAgents(): Promise<OpenClawAgent[]> {
      return SEED_OPENCLAW_AGENTS;
    },

    async getMarketplaceExtensions(): Promise<MarketplaceExtension[]> {
      const installedIds = readJsonSet(
        STORAGE_KEYS.extensions,
        SEED_EXTENSIONS.filter((ext) => ext.installed).map((ext) => ext.id)
      );
      return SEED_EXTENSIONS.map((ext) => ({
        ...ext,
        installed: installedIds.has(ext.id),
      }));
    },

    async getMcpServers(): Promise<McpServerDefinition[]> {
      const connectedIds = readJsonSet(
        STORAGE_KEYS.mcpServers,
        SEED_MCP_SERVERS.filter((srv) => srv.connected).map((srv) => srv.id)
      );
      return SEED_MCP_SERVERS.map((srv) => ({
        ...srv,
        connected: connectedIds.has(srv.id),
      }));
    },

    async onSaveWorkflow(workflow: WorkflowDocument) {
      const savedAt = new Date().toISOString();
      try {
        const raw = window.localStorage.getItem(STORAGE_KEYS.workflows);
        const list: WorkflowDocument[] = raw ? JSON.parse(raw) : [];
        const idx = list.findIndex((item) => item.id === workflow.id);
        const nextDoc = { ...workflow, updatedAt: savedAt };
        if (idx >= 0) {
          list[idx] = nextDoc;
        } else {
          list.unshift(nextDoc);
        }
        window.localStorage.setItem(STORAGE_KEYS.workflows, JSON.stringify(list));
      } catch {
        // Ignore storage errors gracefully
      }
      return { ok: true, savedAt };
    },

    async onToggleExtension(extensionId: string, installed: boolean) {
      const installedIds = readJsonSet(
        STORAGE_KEYS.extensions,
        SEED_EXTENSIONS.filter((ext) => ext.installed).map((ext) => ext.id)
      );
      if (installed) {
        installedIds.add(extensionId);
      } else {
        installedIds.delete(extensionId);
      }
      writeJsonSet(STORAGE_KEYS.extensions, installedIds);
    },

    async onToggleMcpServer(serverId: string, connected: boolean) {
      const connectedIds = readJsonSet(
        STORAGE_KEYS.mcpServers,
        SEED_MCP_SERVERS.filter((srv) => srv.connected).map((srv) => srv.id)
      );
      if (connected) {
        connectedIds.add(serverId);
      } else {
        connectedIds.delete(serverId);
      }
      writeJsonSet(STORAGE_KEYS.mcpServers, connectedIds);
    },
  };
}

export function ensureCleanStart(): void {
  if (typeof window === 'undefined') return;
  const marker = 'axoz.clean_start.v1';
  try {
    if (window.localStorage.getItem(marker) === '1') return;
    const legacyKeys = [
      STORAGE_KEYS.workflows,
      STORAGE_KEYS.extensions,
      STORAGE_KEYS.mcpServers,
      'openclaw.automation.folders.v1',
      'openclaw.automation.sessions.v1',
      'openclaw.automation.customNodes.v1',
      'openclaw.automation.customMcp.v1',
    ];
    for (const key of legacyKeys) {
      window.localStorage.removeItem(key);
    }
    window.localStorage.setItem(marker, '1');
  } catch {
    // Ignore storage quota/sandbox errors
  }
}

export function loadPersistedWorkflows(): WorkflowDocument[] | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.workflows);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function persistAllWorkflows(workflows: WorkflowDocument[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.workflows, JSON.stringify(workflows));
  } catch {
    // Ignore storage quota errors
  }
}
