/**
 * @file src/data/seedCatalog.ts
 * @description Empty default catalog arrays for Axoz Agents, Extensions,
 * and MCP Servers (powered by the underlying OpenClaw host contract).
 *
 * At runtime, real items are supplied via `OpenClawHostBridge` calls
 * (`getAgents`, `getMarketplaceExtensions`, `getMcpServers`) or added
 * manually by the user/developer inside the Registry modal.
 */

import type {
  MarketplaceExtension,
  McpServerDefinition,
  OpenClawAgent,
} from '../types/automation';

// Export names and types stay tied to the underlying OpenClaw host contract.
export const SEED_OPENCLAW_AGENTS: OpenClawAgent[] = [];

export const SEED_EXTENSIONS: MarketplaceExtension[] = [];

export const SEED_MCP_SERVERS: McpServerDefinition[] = [];
