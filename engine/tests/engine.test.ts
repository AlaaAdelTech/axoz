import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AxozEventBus,
  AxozJobQueue,
  DEFAULT_ENGINE_NODE_SETTINGS,
  applyDeclarativeTransform,
  createAxozEngine,
  evaluateCondition,
  evaluateTemplate,
  planDagExecution,
  safeGetByPath,
  validateOutboundUrl,
  type EngineNodeDTO,
  type EngineWorkflow,
} from '../index.ts';

function makeNode(
  id: string,
  nodeType: string,
  label = id,
  params: Record<string, unknown> = {},
  settings: Partial<EngineNodeDTO['data']['settings']> = {}
): EngineNodeDTO {
  return {
    id,
    type: 'automationNode',
    position: { x: 0, y: 0 },
    data: {
      label,
      nodeType,
      params,
      settings: { ...DEFAULT_ENGINE_NODE_SETTINGS, ...settings },
    },
  };
}

function makeWorkflow(
  id: string,
  nodes: EngineNodeDTO[],
  edges: EngineWorkflow['edges']
): EngineWorkflow {
  const now = new Date().toISOString();
  return {
    id,
    name: `Workflow ${id}`,
    description: 'Test workflow',
    active: true,
    version: 1,
    tags: ['test'],
    createdAt: now,
    updatedAt: now,
    nodes,
    edges,
  };
}

describe('Axoz Core Planner', () => {
  it('computes topological order, parallel waves, and ignores sticky notes', () => {
    const nodes: EngineNodeDTO[] = [
      makeNode('start', 'webhookTrigger'),
      makeNode('b1', 'setFields'),
      makeNode('b2', 'setFields'),
      makeNode('merge', 'mergeNode'),
      {
        id: 'note1',
        type: 'stickyNote',
        position: { x: 0, y: 0 },
        data: {
          label: 'Note',
          nodeType: 'stickyNote',
          params: {},
          settings: { ...DEFAULT_ENGINE_NODE_SETTINGS },
        },
      },
    ];
    const edges = [
      { id: 'e1', source: 'start', target: 'b1' },
      { id: 'e2', source: 'start', target: 'b2' },
      { id: 'e3', source: 'b1', target: 'merge' },
      { id: 'e4', source: 'b2', target: 'merge' },
    ];
    const plan = planDagExecution(nodes, edges);
    assert.equal(plan.hasCycle, false);
    assert.deepEqual(plan.entryNodeIds, ['start']);
    assert.deepEqual(plan.waves, [['start'], ['b1', 'b2'], ['merge']]);
    assert.equal(plan.order.includes('note1'), false);
  });

  it('detects directed cycles and reports cycleNodeIds', () => {
    const nodes = [makeNode('a', 'setFields'), makeNode('b', 'setFields')];
    const edges = [
      { id: 'e1', source: 'a', target: 'b' },
      { id: 'e2', source: 'b', target: 'a' },
    ];
    const plan = planDagExecution(nodes, edges);
    assert.equal(plan.hasCycle, true);
    assert.deepEqual(plan.cycleNodeIds.sort(), ['a', 'b']);
  });
});

describe('Axoz Safe Expressions & Sandbox', () => {
  it('resolves $json, $node, and blocks prototype pollution keys', () => {
    const ctx = {
      currentJson: { amount: 2500, customer: { tier: 'gold' } },
      nodeOutputsByLabel: { Trigger: { orderId: 'ORD-7' } },
      nodeOutputsById: { n1: { orderId: 'ORD-7' } },
      env: { REGION: 'riyadh' },
    };
    assert.equal(
      evaluateTemplate('{{ $node["Trigger"].json.orderId }}/{{ $json.customer.tier }}/{{ $env.REGION }}', ctx),
      'ORD-7/gold/riyadh'
    );
    assert.equal(safeGetByPath(ctx.currentJson, '__proto__.polluted'), undefined);
    assert.equal(safeGetByPath(ctx.currentJson, 'constructor.name'), undefined);
    assert.equal(evaluateCondition('{{ $json.amount }}', 'gte', '2000', ctx), true);
    assert.equal(evaluateCondition('hello world', 'not_contains', 'xyz', ctx), true);
    assert.equal(evaluateCondition('{{ $json.missing }}', 'empty', '', ctx), true);
  });

  it('applies declarative transforms without eval and strips forbidden keys', () => {
    const item = { name: 'axoz', total: '42', dropMe: true };
    const ctx = { currentJson: item, nodeOutputsByLabel: {}, nodeOutputsById: {} };
    const out = applyDeclarativeTransform(
      item,
      [
        { target: 'nameUpper', from: 'name', op: 'upper' },
        { target: 'totalNum', from: 'total', op: 'number' },
        { target: 'dropMe', op: 'delete' },
        { target: '__proto__', value: 'hack', op: 'template' },
      ],
      ctx
    );
    assert.equal(out.nameUpper, 'AXOZ');
    assert.equal(out.totalNum, 42);
    assert.equal('dropMe' in out, false);
    assert.equal(Object.prototype.hasOwnProperty.call(out, '__proto__'), false);
  });
});

describe('Axoz Security Guardrails (URLs & Validation)', () => {
  it('blocks loopback, metadata, RFC1918 private IPs, and non-http schemes', () => {
    assert.equal(validateOutboundUrl('http://localhost:8080/x').ok, false);
    assert.equal(validateOutboundUrl('http://127.0.0.1/admin').ok, false);
    assert.equal(validateOutboundUrl('http://169.254.169.254/latest/meta-data').ok, false);
    assert.equal(validateOutboundUrl('http://10.0.0.5/internal').ok, false);
    assert.equal(validateOutboundUrl('http://192.168.1.10/router').ok, false);
    assert.equal(validateOutboundUrl('file:///etc/passwd').ok, false);
    assert.equal(validateOutboundUrl('https://api.example.com/v1/ok').ok, true);
  });

  it('enforces allowedHosts allowlist when configured', () => {
    const ok = validateOutboundUrl('https://hooks.slack.com/services/1', {
      allowedHosts: ['slack.com'],
    });
    const blocked = validateOutboundUrl('https://evil.example.org/steal', {
      allowedHosts: ['slack.com'],
    });
    assert.equal(ok.ok, true);
    assert.equal(blocked.ok, false);
  });
});

describe('Axoz Runtime: EventBus, JobQueue, Scheduler & Runner Policies', () => {
  it('isolates failing EventBus listeners', () => {
    const bus = new AxozEventBus();
    let seen = 0;
    bus.subscribe(() => {
      throw new Error('broken listener');
    });
    bus.on('registry:updated', () => {
      seen += 1;
    });
    bus.emit({ type: 'registry:updated', nodeCount: 1, timestamp: new Date().toISOString() });
    assert.equal(seen, 1);
  });

  it('enforces maxConcurrency in JobQueue', async () => {
    const queue = new AxozJobQueue(2);
    let active = 0;
    let maxObserved = 0;

    const runTask = () =>
      queue.enqueue('job', async () => {
        active += 1;
        maxObserved = Math.max(maxObserved, active);
        await new Promise((r) => setTimeout(r, 25));
        active -= 1;
        return 'ok';
      });

    const results = await Promise.all([runTask(), runTask(), runTask(), runTask(), runTask()]);
    assert.equal(results.length, 5);
    assert.ok(maxObserved <= 2, `Expected maxObserved <= 2, got ${maxObserved}`);
  });

  it('retries failing nodes with backoff and respects continueOnFail & timeout', async () => {
    const engine = createAxozEngine();
    let attempts = 0;

    engine.registerCustomNode(
      {
        type: 'custom.flaky',
        name: 'Flaky',
        shortDesc: 'Fails twice then succeeds',
        category: 'action',
        source: 'custom',
        icon: 'Zap',
        accentColor: '#14866d',
        inputs: 1,
        outputs: [{ id: 'out', label: 'out' }],
        parameters: [],
        defaultParams: {},
      },
      async () => {
        attempts += 1;
        if (attempts < 3) throw new Error(`transient error ${attempts}`);
        return { output: { recovered: true, attempts }, items: 1 };
      }
    );

    engine.registerCustomNode(
      {
        type: 'custom.slow',
        name: 'Slow',
        shortDesc: 'Exceeds timeout',
        category: 'action',
        source: 'custom',
        icon: 'Clock',
        accentColor: '#dc2626',
        inputs: 1,
        outputs: [{ id: 'out', label: 'out' }],
        parameters: [],
        defaultParams: {},
      },
      async () => {
        await new Promise((r) => setTimeout(r, 400));
        return { output: { slow: true }, items: 1 };
      }
    );

    const retryEvents: number[] = [];
    engine.eventBus.on('node:retrying', (e) => retryEvents.push(e.attempt));

    const wf = makeWorkflow(
      'wf-resilience',
      [
        makeNode('t1', 'webhookTrigger', 'Start'),
        makeNode('flaky', 'custom.flaky', 'Flaky', {}, { retryOnFail: true, maxRetries: 2, retryDelayMs: 5 }),
        makeNode('slow', 'custom.slow', 'Slow', {}, { timeoutMs: 60, continueOnFail: true }),
      ],
      [
        { id: 'e1', source: 't1', target: 'flaky' },
        { id: 'e2', source: 'flaky', target: 'slow' },
      ]
    );

    const run = await engine.executeWorkflow(wf);
    assert.equal(run.status, 'success');
    assert.deepEqual(retryEvents, [1, 2]);
    const flakyStep = run.steps.find((s) => s.nodeId === 'flaky');
    assert.equal(flakyStep?.attempts, 3);
    assert.equal(flakyStep?.outputPreview?.recovered, true);

    const slowStep = run.steps.find((s) => s.nodeId === 'slow');
    assert.equal(slowStep?.status, 'warning');
    assert.match(String(slowStep?.error), /timed out/i);

    engine.shutdown();
  });

  it('routes Switch, Filter, SetFields, Wait, and splitInBatches accurately', async () => {
    const engine = createAxozEngine();
    const wf = makeWorkflow(
      'wf-logic',
      [
        makeNode('start', 'webhookTrigger', 'Start'),
        makeNode('set', 'setFields', 'Normalize', { mode: 'merge', assignments: '{"priority":"high","items":[1,2,3]}' }),
        makeNode('sw', 'switchNode', 'Route Priority', { field: '{{ $json.priority }}', case0Value: 'high', case1Value: 'normal' }),
        makeNode('flt', 'filterNode', 'Filter High', { field: '{{ $json.priority }}', operator: 'eq', value: 'high' }),
        makeNode('wait', 'waitNode', 'Short Wait', { durationMs: 5 }),
        makeNode('batch', 'splitInBatches', 'Batch', { batchSize: 2 }),
        makeNode('other', 'setFields', 'Normal Path', { assignments: '{"route":"normal"}' }),
      ],
      [
        { id: 'e1', source: 'start', target: 'set' },
        { id: 'e2', source: 'set', target: 'sw' },
        { id: 'e3', source: 'sw', sourceHandle: 'case_0', target: 'flt' },
        { id: 'e4', source: 'sw', sourceHandle: 'case_1', target: 'other' },
        { id: 'e5', source: 'flt', sourceHandle: 'kept', target: 'wait' },
        { id: 'e6', source: 'wait', target: 'batch' },
      ]
    );

    const run = await engine.executeWorkflow(wf, { initialInput: { orderId: 'ORD-9' } });
    assert.equal(run.status, 'success');
    assert.equal(run.steps.find((s) => s.nodeId === 'other')?.status, 'skipped');
    assert.equal(run.steps.find((s) => s.nodeId === 'batch')?.outputPreview?.batchCount, 2);
    assert.equal(run.steps.find((s) => s.nodeId === 'batch')?.outputPreview?.remaining, 1);

    engine.shutdown();
  });

  it('triggers scheduled workflows and cleans up on shutdown', async () => {
    const engine = createAxozEngine();
    const wf = makeWorkflow('wf-sched', [makeNode('t1', 'scheduleTrigger', 'Cron')], []);
    await engine.saveWorkflow(wf);

    let tickRuns = 0;
    engine.eventBus.on('run:completed', () => {
      tickRuns += 1;
    });

    engine.scheduleInterval(wf.id, 60);
    assert.equal(engine.scheduler.list().length, 1);

    await new Promise((r) => setTimeout(r, 150));
    engine.shutdown();

    assert.ok(tickRuns >= 1, `Expected scheduler to fire at least once, got ${tickRuns}`);
    assert.equal(engine.scheduler.list().length, 0);
  });
});
