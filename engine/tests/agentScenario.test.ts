import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createAxozEngine,
  createEngineHostBridge,
  type EngineEvent,
  type McpServerSpec,
  type PlatformExtensionManifest,
} from '../index.ts';

function buildFixtureEngine() {
  const sentMessages: Array<{ channel: string; message: string }> = [];
  const mcpCalls: Array<{ server: string; tool: string; args: Record<string, unknown> }> = [];

  const platformExtensions: PlatformExtensionManifest[] = [
    {
      id: 'ext-slack',
      name: 'Slack Messenger',
      vendor: 'Axoz Official',
      description: 'Send alerts directly through the host platform Slack extension.',
      category: 'communication',
      version: '2.4.1',
      icon: 'MessageSquare',
      accentColor: '#4a154b',
      installed: true,
      verified: true,
      rating: 4.9,
      installsLabel: '18.4k',
      parameters: [
        { key: 'channel', label: 'Channel', type: 'string', defaultValue: '#ops', required: true },
        { key: 'message', label: 'Message', type: 'textarea', defaultValue: '', required: true, supportsExpression: true },
      ],
      defaultParams: { channel: '#vip-orders', message: 'Alert' },
      mockOutput: { ok: true, dryRunSlack: true },
      execute: async (params) => {
        const channel = String(params.channel);
        const message = String(params.message);
        sentMessages.push({ channel, message });
        return { slackDelivered: true, channel, message };
      },
    },
    {
      id: 'ext-uninstalled',
      name: 'Disabled Extension',
      vendor: 'Axoz Official',
      description: 'Should NOT appear in NodeRegistry until installed.',
      category: 'crm',
      version: '1.0.0',
      icon: 'Users',
      accentColor: '#ea580c',
      installed: false,
      verified: true,
      rating: 4.5,
      installsLabel: '1k',
      parameters: [],
      defaultParams: {},
    },
  ];

  const mcpServers: McpServerSpec[] = [
    {
      id: 'mcp-postgres',
      name: 'PostgreSQL MCP',
      transport: 'sse',
      endpoint: 'mcp://internal.openclaw/postgres',
      description: 'Store and query orders via MCP.',
      vendor: 'Axoz MCP Hub',
      connected: true,
      version: '1.4.0',
      icon: 'Database',
      accentColor: '#0d9488',
      tools: [
        {
          name: 'insert_order',
          displayName: 'MCP: Insert Order',
          description: 'Inserts a standard order record.',
          inputSchema: {
            orderId: { type: 'string', label: 'Order ID', required: true, defaultValue: '' },
            tier: { type: 'string', label: 'Tier', defaultValue: 'Standard' },
          },
          mockOutput: { rowInserted: true },
        },
      ],
    },
  ];

  const engine = createAxozEngine({
    initialExtensions: platformExtensions,
    initialMcpServers: mcpServers,
    mcpInvoker: async ({ server, tool, arguments: args }) => {
      mcpCalls.push({ server: server.id, tool: tool.name, args });
      return { rowInserted: true, persistedOrderId: args.orderId, tier: args.tier };
    },
    invokeAgent: async ({ agentId, context }) => {
      const amount = Number(context.amount ?? 0);
      return {
        decision: amount >= 5000 ? 'fast_track' : 'standard_queue',
        priority: amount >= 5000 ? 'high' : 'normal',
        reviewedBy: agentId,
      };
    },
  });

  return { engine, sentMessages, mcpCalls };
}

describe('E2E Agent Automation Builder Scenarios', () => {
  it('Agent discovers platform extensions + MCP tools, builds a branching workflow directly, and executes VIP + Standard paths', async () => {
    const { engine, sentMessages, mcpCalls } = buildFixtureEngine();
    const events: EngineEvent[] = [];
    engine.eventBus.subscribe((e) => events.push(e));

    // Step 1: Agent inspects unified capabilities (NO separate marketplace; uninstalled extensions excluded)
    const capabilities = engine.agentBuilder.getAvailableCapabilities();
    const types = capabilities.map((c) => c.type);
    assert.ok(types.includes('ext:ext-slack'), 'Installed platform extension must be exposed');
    assert.ok(!types.includes('ext:ext-uninstalled'), 'Uninstalled extension must NOT be exposed');
    assert.ok(types.includes('mcp:mcp-postgres:insert_order'), 'Connected MCP tool must be exposed');

    // Step 2: Agent builds and executes workflow for a VIP order (amount = 14500)
    const vipResult = await engine.agentBuilder.buildAndRun(
      {
        agentId: 'agent-architect',
        workflowId: 'wf-agent-orders',
        workflowName: 'Agent Built Order Triage',
        operations: [
          { op: 'addNode', id: 'n_hook', nodeType: 'webhookTrigger', label: 'Order Webhook' },
          {
            op: 'addNode',
            id: 'n_transform',
            nodeType: 'codeTransform',
            label: 'Compute Tier',
            params: { code: '// tier calculation' },
          },
          {
            op: 'addNode',
            id: 'n_ai',
            nodeType: 'aiAgent',
            label: 'Triage Agent',
            params: { agentId: 'agent-data', prompt: 'Review order {{ $json.orderId }}' },
          },
          {
            op: 'addNode',
            id: 'n_if',
            nodeType: 'ifCondition',
            label: 'Is VIP?',
            params: { leftValue: '{{ $json.amount }}', operator: 'gte', rightValue: '5000' },
          },
          {
            op: 'addNode',
            id: 'n_slack',
            nodeType: 'ext:ext-slack',
            label: 'Notify VIP Slack',
            params: {
              channel: '#vip-orders',
              message: 'VIP order {{ $json.orderId }} ({{ $json.tier }}) decision={{ $json.decision }}',
            },
          },
          {
            op: 'addNode',
            id: 'n_pg',
            nodeType: 'mcp:mcp-postgres:insert_order',
            label: 'Persist Standard Order',
            params: {
              orderId: '{{ $json.orderId }}',
              tier: '{{ $json.tier }}',
            },
          },
          { op: 'connect', source: 'n_hook', target: 'n_transform' },
          { op: 'connect', source: 'n_transform', target: 'n_ai' },
          { op: 'connect', source: 'n_ai', target: 'n_if' },
          { op: 'connect', source: 'n_if', sourceHandle: 'true', target: 'n_slack', label: 'True' },
          { op: 'connect', source: 'n_if', sourceHandle: 'false', target: 'n_pg', label: 'False' },
        ],
      },
      {
        initialInput: { orderId: 'ORD-VIP-100', amount: 14500 },
      }
    );

    assert.equal(vipResult.build.ok, true);
    assert.equal(vipResult.build.appliedOperations, 11);
    assert.ok(vipResult.run);
    assert.equal(vipResult.run.status, 'success');
    assert.equal(sentMessages.length, 1);
    assert.equal(sentMessages[0].channel, '#vip-orders');
    assert.match(sentMessages[0].message, /ORD-VIP-100/);
    assert.match(sentMessages[0].message, /VIP/);
    assert.match(sentMessages[0].message, /fast_track/);
    assert.equal(mcpCalls.length, 0, 'MCP standard branch must be skipped for VIP order');
    assert.equal(vipResult.run.steps.find((s) => s.nodeId === 'n_pg')?.status, 'skipped');

    // Step 3: Re-run the exact Agent-built workflow for a Standard order (amount = 800)
    const standardRun = await engine.executeWorkflowById('wf-agent-orders', {
      trigger: 'webhook',
      initialInput: { orderId: 'ORD-STD-202', amount: 800 },
    });
    assert.equal(standardRun.status, 'success');
    assert.equal(standardRun.steps.find((s) => s.nodeId === 'n_slack')?.status, 'skipped');
    assert.equal(mcpCalls.length, 1);
    assert.equal(mcpCalls[0].args.orderId, 'ORD-STD-202');
    assert.equal(mcpCalls[0].args.tier, 'Standard');

    // Verify full real-time streaming event lifecycle fired
    const eventTypes = new Set(events.map((e) => e.type));
    assert.ok(eventTypes.has('agent:mutated'));
    assert.ok(eventTypes.has('run:queued'));
    assert.ok(eventTypes.has('run:started'));
    assert.ok(eventTypes.has('node:started'));
    assert.ok(eventTypes.has('node:completed'));
    assert.ok(eventTypes.has('edge:activated'));
    assert.ok(eventTypes.has('run:completed'));

    // Verify run history persisted in storage
    const history = await engine.storage.runs.listByWorkflow('wf-agent-orders');
    assert.equal(history.length, 2);

    engine.shutdown();
  });

  it('rejects invalid agent graphs atomically (unknown node, cycle, unsafe URL) and accepts repaired graph', async () => {
    const { engine } = buildFixtureEngine();

    // Bad graph attempt
    const badBuild = await engine.agentBuilder.applyOperations({
      agentId: 'agent-ops',
      workflowId: 'wf-repair-demo',
      operations: [
        { op: 'addNode', id: 'a', nodeType: 'httpRequest', label: 'Bad SSRF Call', params: { url: 'http://127.0.0.1:9999/secret' } },
        { op: 'addNode', id: 'b', nodeType: 'nonexistent.tool', label: 'Unknown' },
        { op: 'connect', source: 'a', target: 'b' },
        { op: 'connect', source: 'b', target: 'a' },
      ],
    });

    assert.equal(badBuild.ok, false);
    assert.equal(badBuild.appliedOperations, 0);
    const codes = new Set(badBuild.validationIssues.map((i) => i.code));
    assert.ok(codes.has('UNSAFE_HTTP_URL'));
    assert.ok(codes.has('UNKNOWN_NODE_TYPE'));
    assert.ok(codes.has('DAG_CYCLE_DETECTED'));
    assert.equal(await engine.getWorkflow('wf-repair-demo'), null, 'Invalid graph must not be persisted');

    // Agent repairs graph based on validation issues
    const repaired = await engine.agentBuilder.buildAndRun(
      {
        agentId: 'agent-ops',
        workflowId: 'wf-repair-demo',
        operations: [
          { op: 'addNode', id: 'a', nodeType: 'webhookTrigger', label: 'Safe Start' },
          { op: 'addNode', id: 'b', nodeType: 'httpRequest', label: 'Safe Public API', params: { url: 'https://api.example.com/status' } },
          { op: 'connect', source: 'a', target: 'b' },
        ],
      },
      { dryRun: true }
    );

    assert.equal(repaired.build.ok, true);
    assert.equal(repaired.run?.status, 'success');
    engine.shutdown();
  });

  it('connects cleanly through createEngineHostBridge and toggles extensions/MCP dynamically', async () => {
    const { engine, sentMessages } = buildFixtureEngine();
    const bridge = createEngineHostBridge(engine, [
      {
        id: 'agent-architect',
        name: 'مهندس التدفقات',
        role: 'Workflow Architect',
        description: 'Builds Axoz workflows',
        model: 'openclaw/orchestrator-pro',
        capabilities: ['DAG', 'MCP'],
        color: '#14866d',
        available: true,
        runtimeKey: 'openclaw.agents.workflow_architect',
      },
    ]);

    assert.equal((await bridge.getAgents()).length, 1);
    assert.equal((await bridge.getMarketplaceExtensions()).length, 2);
    assert.equal((await bridge.getMcpServers()).length, 1);

    // Enable previously uninstalled platform extension dynamically
    await bridge.onToggleExtension('ext-uninstalled', true);
    assert.ok(engine.registry.getDefinition('ext:ext-uninstalled'));

    // Disconnect MCP server dynamically -> tool removed immediately
    await bridge.onToggleMcpServer('mcp-postgres', false);
    assert.equal(engine.registry.getDefinition('mcp:mcp-postgres:insert_order'), undefined);

    // Execute single node directly via hostBridge
    const singleOut = await bridge.executeNodeBackend(
      {
        id: 'test-slack',
        type: 'automationNode',
        position: { x: 0, y: 0 },
        data: {
          label: 'Slack',
          nodeType: 'ext:ext-slack',
          params: { channel: '#ops', message: 'Bridge test OK' },
          settings: {
            retryOnFail: false,
            maxRetries: 0,
            retryDelayMs: 0,
            timeoutMs: 5000,
            continueOnFail: false,
            alwaysOutputData: false,
            notes: '',
          },
        },
      },
      { event: 'deploy.ok' }
    );
    assert.equal(singleOut.slackDelivered, true);
    assert.equal(sentMessages.length, 1);

    engine.shutdown();
  });
});
