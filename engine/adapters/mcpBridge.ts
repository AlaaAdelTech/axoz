/**
 * @file engine/adapters/mcpBridge.ts
 * @description MCP (Model Context Protocol) Bridge for Axoz Engine.
 *
 * Maps connected MCP server tools directly into runnable DAG nodes
 * (`mcp:<serverId>:<toolName>`), generating parameter schemas automatically.
 *
 * Phase-2 Integration Note:
 * Wire `McpToolInvoker` to `@modelcontextprotocol/sdk` Client over stdio/HTTP/SSE
 * managed by the underlying OpenClaw Host Gateway.
 */

import type {
  EngineNodeDefinition,
  EngineParameterSchema,
  NodeExecutionContext,
} from '../core/types.ts';
import type { AxozNodeRegistry } from '../registry/nodeRegistry.ts';

export interface McpToolSpec {
  name: string;
  displayName: string;
  description: string;
  inputSchema: Record<
    string,
    {
      type: 'string' | 'number' | 'boolean' | 'json';
      label: string;
      required?: boolean;
      placeholder?: string;
      defaultValue?: unknown;
    }
  >;
  mockOutput?: Record<string, unknown>;
}

export interface McpServerSpec {
  id: string;
  name: string;
  transport: 'stdio' | 'sse' | 'http';
  endpoint: string;
  description: string;
  vendor: string;
  connected: boolean;
  version: string;
  icon: string;
  accentColor: string;
  tools: McpToolSpec[];
}

export type McpToolInvoker = (request: {
  server: McpServerSpec;
  tool: McpToolSpec;
  arguments: Record<string, unknown>;
  signal: AbortSignal;
}) => Promise<Record<string, unknown>>;

export function mcpToolToDefinition(
  server: McpServerSpec,
  tool: McpToolSpec
): EngineNodeDefinition {
  const parameters: EngineParameterSchema[] = Object.entries(tool.inputSchema).map(
    ([key, spec]) => ({
      key,
      label: spec.label,
      type: spec.type,
      required: spec.required,
      placeholder: spec.placeholder,
      defaultValue: spec.defaultValue,
      supportsExpression: spec.type === 'string' || spec.type === 'json',
    })
  );

  const defaultParams: Record<string, unknown> = {};
  for (const [key, spec] of Object.entries(tool.inputSchema)) {
    defaultParams[key] = spec.defaultValue ?? '';
  }

  return {
    type: `mcp:${server.id}:${tool.name}`,
    name: tool.displayName,
    shortDesc: tool.description,
    category: 'mcp',
    source: 'mcp',
    providerId: server.id,
    toolName: tool.name,
    icon: server.icon,
    accentColor: server.accentColor,
    inputs: 1,
    outputs: [{ id: 'out', label: 'MCP Out' }],
    parameters,
    defaultParams,
    mockOutput: tool.mockOutput,
    version: server.version,
  };
}

export class AxozMcpBridge {
  private readonly servers = new Map<string, McpServerSpec>();
  private readonly registry: AxozNodeRegistry;
  private invoker?: McpToolInvoker;

  constructor(registry: AxozNodeRegistry, invoker?: McpToolInvoker) {
    this.registry = registry;
    this.invoker = invoker;
  }

  setInvoker(invoker: McpToolInvoker): void {
    this.invoker = invoker;
  }

  syncServers(servers: McpServerSpec[]): void {
    this.servers.clear();
    this.registry.unregisterByPrefix('mcp:');

    const entries = [];
    for (const server of servers) {
      this.servers.set(server.id, server);
      if (!server.connected) continue;

      for (const tool of server.tools) {
        const definition = mcpToolToDefinition(server, tool);
        entries.push({
          definition,
          handler: async (ctx: NodeExecutionContext) => {
            if (this.invoker) {
              const out = await this.invoker({
                server,
                tool,
                arguments: ctx.params,
                signal: ctx.signal,
              });
              return { output: { ...ctx.input, ...out, _mcpTool: `${server.id}:${tool.name}` }, items: 1 };
            }

            return {
              output: {
                ...ctx.input,
                ...(tool.mockOutput ?? { ok: true }),
                _mcpTool: `${server.id}:${tool.name}`,
                _mcpArgs: ctx.params,
              },
              items: 1,
            };
          },
        });
      }
    }

    if (entries.length > 0) {
      this.registry.registerMany(entries);
    }
  }

  setConnected(serverId: string, connected: boolean): McpServerSpec | null {
    const server = this.servers.get(serverId);
    if (!server) return null;
    server.connected = connected;
    this.syncServers(Array.from(this.servers.values()));
    return server;
  }

  listServers(): McpServerSpec[] {
    return Array.from(this.servers.values());
  }

  listConnectedTools(): EngineNodeDefinition[] {
    return this.registry.listBySource('mcp');
  }
}
