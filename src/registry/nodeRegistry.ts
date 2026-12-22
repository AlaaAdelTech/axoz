import type {
  McpServerDescriptor,
  NodeDefinition,
  OpenClawExtensionItem,
} from '../types/workflow';

import { N8N_CORE_NODES } from './n8nCoreNodes';

export const CORE_NODES: NodeDefinition[] = N8N_CORE_NODES;

export const DEFAULT_OPENCLAW_EXTENSIONS: OpenClawExtensionItem[] = [
  {
    id: 'ext_openclaw_session_reply',
    name: 'OpenClaw Session Reply',
    description: 'Send structured or streamed output back to an active OpenClaw session',
    version: '1.2.0',
    author: 'OpenClaw Core',
    installed: true,
    iconName: 'MessageSquare',
    paramsSchema: [
      { key: 'sessionId', label: 'Target Session ID', type: 'string', supportsExpression: true, defaultValue: '{{ $json.sessionId }}', placeholder: 'Leave empty for current session' },
      { key: 'message', label: 'Response Content', type: 'textarea', supportsExpression: true, defaultValue: '{{ $json.output }}' }
    ]
  },
  {
    id: 'ext_openclaw_kb',
    name: 'OpenClaw Knowledge Base',
    description: 'Query indexed workspace notes and vector memory',
    version: '1.0.4',
    author: 'OpenClaw Core',
    installed: true,
    iconName: 'BookOpen',
    paramsSchema: [
      { key: 'query', label: 'Search Query', type: 'string', supportsExpression: true, defaultValue: '{{ $json.query }}' },
      { key: 'topK', label: 'Top Results', type: 'number', defaultValue: 5 }
    ]
  },
  {
    id: 'ext_openclaw_browser',
    name: 'OpenClaw Browser Skill',
    description: 'Navigate, extract DOM, or capture screenshots cleanly',
    version: '0.9.2',
    author: 'OpenClaw Community',
    installed: false,
    iconName: 'Compass',
    paramsSchema: [
      { key: 'url', label: 'Target URL', type: 'string', supportsExpression: true, defaultValue: '' },
      { key: 'action', label: 'Action', type: 'select', defaultValue: 'extract', options: [{ label: 'Extract Text', value: 'extract' }, { label: 'Screenshot', value: 'screenshot' }] }
    ]
  }
];

/** Default MCP Servers (Replaced dynamically via HostBridge.getMcpServers in Phase 2) */
export const DEFAULT_MCP_SERVERS: McpServerDescriptor[] = [
  {
    id: 'mcp_filesystem',
    name: 'Filesystem MCP',
    transport: 'stdio',
    endpoint: 'npx @modelcontextprotocol/server-filesystem ./workspace',
    connected: true,
    tools: [
      {
        name: 'read_file',
        description: 'Read complete contents of a file from workspace',
        inputSchema: { path: { type: 'string', description: 'Relative file path', required: true } }
      },
      {
        name: 'write_file',
        description: 'Create or overwrite a file in workspace',
        inputSchema: {
          path: { type: 'string', description: 'Relative file path', required: true },
          content: { type: 'string', description: 'File contents', required: true }
        }
      }
    ]
  },
  {
    id: 'mcp_github',
    name: 'GitHub MCP',
    transport: 'streamable-http',
    endpoint: 'http://localhost:3100/mcp/github',
    connected: false,
    tools: [
      {
        name: 'create_issue',
        description: 'Open a new issue in a repository',
        inputSchema: {
          repo: { type: 'string', description: 'owner/repo', required: true },
          title: { type: 'string', description: 'Issue title', required: true },
          body: { type: 'string', description: 'Issue markdown body' }
        }
      }
    ]
  }
];

export function extensionToNodeDef(ext: OpenClawExtensionItem): NodeDefinition {
  return {
    type: `oc_${ext.id}`,
    label: ext.name,
    description: ext.description,
    category: 'openclaw',
    iconName: ext.iconName || 'Puzzle',
    color: '#10b981',
    inputs: 1,
    outputs: [{ id: 'main' }],
    paramsSchema: ext.paramsSchema,
    source: 'openclaw-marketplace',
    installed: ext.installed
  };
}

export function mcpToolToNodeDef(server: McpServerDescriptor, toolName: string): NodeDefinition | null {
  const tool = server.tools.find((t) => t.name === toolName);
  if (!tool) return null;

  const paramsSchema = Object.entries(tool.inputSchema).map(([key, spec]) => ({
    key,
    label: key,
    type: 'string' as const,
    supportsExpression: true,
    placeholder: spec.description || '',
    defaultValue: ''
  }));

  return {
    type: `mcp_${server.id}__${tool.name}`,
    label: `${tool.name}`,
    description: `[${server.name}] ${tool.description}`,
    category: 'mcp',
    iconName: 'Plug',
    color: '#c084fc',
    inputs: 1,
    outputs: [{ id: 'main' }],
    paramsSchema,
    source: 'mcp',
    mcpServerId: server.id,
    mcpToolName: tool.name,
    installed: server.connected
  };
}

export function buildAllNodeDefinitions(
  extensions: OpenClawExtensionItem[],
  mcpServers: McpServerDescriptor[]
): NodeDefinition[] {
  const extNodes = extensions.filter((e) => e.installed).map(extensionToNodeDef);
  const mcpNodes: NodeDefinition[] = [];
  mcpServers.forEach((srv) => {
    srv.tools.forEach((tool) => {
      const def = mcpToolToNodeDef(srv, tool.name);
      if (def) mcpNodes.push(def);
    });
  });
  return [...CORE_NODES, ...extNodes, ...mcpNodes];
}
