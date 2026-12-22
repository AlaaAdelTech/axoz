import type {
  AutomationEdge,
  AutomationNode,
  INodeExecutionData,
  NodeExecutionState,
  OpenClawHostBridge,
  WorkflowDocument,
  WorkflowNodeData,
} from '../types/workflow';
import { getByPath, resolveExpressionValue } from './expressionEngine';

export interface RunnerCallbacks {
  onNodeStart: (nodeId: string) => void;
  onNodeFinish: (
    nodeId: string,
    result: NodeExecutionState,
    routedHandles: string[]
  ) => void;
}

export interface DagRunOptions {
  variables: Record<string, string>;
  hostBridge?: OpenClawHostBridge;
  workflows?: WorkflowDocument[];
  depth?: number;
}

/**
 * Normalizes arbitrary JSON inputs (single object or array) into standard n8n `INodeExecutionData[]`.
 */
function normalizeToItems(raw: unknown): INodeExecutionData[] {
  if (Array.isArray(raw)) {
    return raw.map((entry, idx) =>
      entry && typeof entry === 'object' && 'json' in (entry as Record<string, unknown>)
        ? (entry as INodeExecutionData)
        : { json: (entry as Record<string, unknown>) ?? { value: entry }, pairedItem: { item: idx } }
    );
  }
  if (raw && typeof raw === 'object') {
    return [{ json: raw as Record<string, unknown>, pairedItem: { item: 0 } }];
  }
  return [{ json: { value: raw }, pairedItem: { item: 0 } }];
}

/**
 * Executes a single isolated node (n8n "Test Step") using supplied input items.
 */
export async function runSingleNodeStep(
  node: AutomationNode,
  inputItems: INodeExecutionData[],
  nodeOutputs: Record<string, INodeExecutionData[]>,
  options: DagRunOptions
): Promise<{
  outputsByHandle: Record<string, INodeExecutionData[]>;
  errorMessage?: string;
}> {
  const data = node.data as WorkflowNodeData;
  const p = data.params || {};
  const ctxBase = { nodeOutputs, variables: options.variables };

  if (data.pinnedData && data.pinnedData.length > 0) {
    await sleep(120);
    return { outputsByHandle: { main: data.pinnedData } };
  }

  if (options.hostBridge?.executeNodeBackend) {
    const out = await options.hostBridge.executeNodeBackend(node, inputItems);
    return { outputsByHandle: { main: out } };
  }

  switch (data.nodeType) {
    case 'trigger_manual':
    case 'trigger_webhook':
    case 'trigger_schedule':
    case 'trigger_error': {
      await sleep(140);
      if (typeof p.samplePayload === 'string' && p.samplePayload.trim()) {
        return { outputsByHandle: { main: normalizeToItems(JSON.parse(p.samplePayload)) } };
      }
      return {
        outputsByHandle: {
          main: inputItems.length > 0 ? inputItems : [{ json: { triggeredAt: new Date().toISOString() } }],
        },
      };
    }

    case 'logic_if': {
      await sleep(120);
      const trueItems: INodeExecutionData[] = [];
      const falseItems: INodeExecutionData[] = [];
      const op = String(p.operator || 'equals');

      inputItems.forEach((item, itemIndex) => {
        const ctx = { ...ctxBase, currentJson: item.json, itemIndex };
        const left = resolveExpressionValue(p.leftValue, ctx);
        const right = resolveExpressionValue(p.rightValue, ctx);
        let passed = false;

        if (op === 'equals') passed = String(left ?? '') === String(right ?? '');
        else if (op === 'not_equals') passed = String(left ?? '') !== String(right ?? '');
        else if (op === 'contains') passed = String(left ?? '').includes(String(right ?? ''));
        else if (op === 'gt') passed = Number(left) > Number(right);
        else if (op === 'lt') passed = Number(left) < Number(right);
        else if (op === 'exists') passed = left !== undefined && left !== null && String(left).trim() !== '';

        (passed ? trueItems : falseItems).push(item);
      });

      return { outputsByHandle: { true: trueItems, false: falseItems } };
    }

    case 'logic_switch': {
      await sleep(120);
      const c0: INodeExecutionData[] = [];
      const c1: INodeExecutionData[] = [];
      const def: INodeExecutionData[] = [];

      inputItems.forEach((item, itemIndex) => {
        const ctx = { ...ctxBase, currentJson: item.json, itemIndex };
        const val = String(resolveExpressionValue(p.expression, ctx) ?? '');
        if (val === String(p.case0Value ?? '')) c0.push(item);
        else if (val === String(p.case1Value ?? '')) c1.push(item);
        else def.push(item);
      });

      return { outputsByHandle: { case_0: c0, case_1: c1, default: def } };
    }

    case 'logic_loop': {
      await sleep(140);
      const batchSize = Math.max(1, Number(p.batchSize) || 1);
      const firstBatch = inputItems.slice(0, batchSize);
      return { outputsByHandle: { loop: firstBatch, done: inputItems } };
    }

    case 'logic_wait': {
      const ms = Math.min(3000, Math.max(40, Number(p.amount) || 300));
      await sleep(ms);
      return { outputsByHandle: { main: inputItems } };
    }

    case 'logic_subworkflow': {
      await sleep(150);
      const targetId = String(p.workflowId || '').trim();
      const depth = options.depth || 0;
      if (depth >= 5) {
        throw new Error('Sub-workflow nesting limit exceeded');
      }
      const targetWf = options.workflows?.find(
        (w) => w.id === targetId || w.name.toLowerCase() === targetId.toLowerCase()
      );
      if (!targetId || !targetWf) {
        throw new Error(`Sub-workflow "${targetId || '(empty workflowId)'}" not found`);
      }

      const subResults = await runWorkflowDag(
        targetWf.nodes,
        targetWf.edges,
        { onNodeStart: () => {}, onNodeFinish: () => {} },
        { ...options, depth: depth + 1 }
      );

      const subNodes = targetWf.nodes.filter((n) => n.type !== 'stickyNote');
      const outgoing = new Set(targetWf.edges.map((e) => e.source));
      const sinkIds = subNodes.filter((n) => !outgoing.has(n.id)).map((n) => n.id);
      let outItems: INodeExecutionData[] = [];
      sinkIds.forEach((id) => {
        const state = subResults[id];
        if (state?.status === 'success') outItems.push(...(state.outputItems || []));
      });
      if (outItems.length === 0) {
        const lastOk = [...subNodes]
          .reverse()
          .map((n) => subResults[n.id])
          .find((st) => st?.status === 'success');
        outItems = lastOk?.outputItems || [];
      }

      return { outputsByHandle: { main: outItems.length > 0 ? outItems : inputItems } };
    }

    case 'data_filter': {
      await sleep(100);
      const expected = String(p.equalsValue ?? '');
      const filtered = inputItems.filter((item, itemIndex) => {
        const ctx = { ...ctxBase, currentJson: item.json, itemIndex };
        return String(resolveExpressionValue(p.field, ctx) ?? '') === expected;
      });
      return { outputsByHandle: { main: filtered } };
    }

    case 'data_sort': {
      await sleep(100);
      const field = String(p.field || 'id');
      const dir = p.direction === 'desc' ? -1 : 1;
      const sorted = [...inputItems].sort((a, b) => {
        const va = getByPath(a.json, field);
        const vb = getByPath(b.json, field);
        return String(va ?? '').localeCompare(String(vb ?? ''), undefined, { numeric: true }) * dir;
      });
      return { outputsByHandle: { main: sorted } };
    }

    case 'data_aggregate': {
      await sleep(100);
      const dest = String(p.destinationField || 'items');
      return {
        outputsByHandle: {
          main: [{ json: { [dest]: inputItems.map((i) => i.json), count: inputItems.length } }],
        },
      };
    }

    case 'data_limit': {
      await sleep(90);
      const max = Math.max(1, Number(p.maxItems) || 5);
      return { outputsByHandle: { main: inputItems.slice(0, max) } };
    }

    case 'action_set': {
      await sleep(110);
      const keepOnly = Boolean(p.keepOnlySet);
      const out = inputItems.map((item, itemIndex) => {
        const ctx = { ...ctxBase, currentJson: item.json, itemIndex };
        const raw = String(resolveExpressionValue(p.fieldsJson, ctx) || '{}');
        const mapped = JSON.parse(raw) as Record<string, unknown>;
        return {
          json: keepOnly ? mapped : { ...item.json, ...mapped },
          pairedItem: { item: itemIndex },
        };
      });
      return { outputsByHandle: { main: out } };
    }

    case 'action_code': {
      await sleep(130);
      const code = String(p.code || 'return items;');
      const fn = new Function('items', '$json', '$vars', code);
      const res = fn(inputItems, inputItems[0]?.json || {}, options.variables);
      return { outputsByHandle: { main: normalizeToItems(res) } };
    }

    case 'action_http': {
      await sleep(220);
      const out = inputItems.map((item, itemIndex) => {
        const ctx = { ...ctxBase, currentJson: item.json, itemIndex };
        const url = String(resolveExpressionValue(p.url, ctx) || '');
        if (url === 'error://test') {
          throw new Error('Simulated HTTP 500 Internal Server Error');
        }
        return {
          json: {
            statusCode: 200,
            method: p.method || 'GET',
            url: url || '(dry-run — no URL configured)',
            receivedItem: item.json,
          },
          pairedItem: { item: itemIndex },
        };
      });
      return { outputsByHandle: { main: out } };
    }

    default: {
      await sleep(200);
      const out = inputItems.map((item, idx) => ({
        json: {
          ...item.json,
          _executedBy: data.label,
          _nodeType: data.nodeType,
          _mode: 'frontend-simulation',
        },
        pairedItem: { item: idx },
      }));
      return { outputsByHandle: { main: out } };
    }
  }
}

/**
 * Full Topological DAG Workflow Runner supporting multi-branch routing,
 * error output branches, and multi-item payload propagation.
 */
export async function runWorkflowDag(
  nodes: AutomationNode[],
  edges: AutomationEdge[],
  callbacks: RunnerCallbacks,
  options: DagRunOptions
): Promise<Record<string, NodeExecutionState>> {
  const results: Record<string, NodeExecutionState> = {};
  const labelOutputMap: Record<string, INodeExecutionData[]> = {};
  const workflowNodes = nodes.filter((n) => n.type !== 'stickyNote');

  const incomingCounts = new Map<string, number>();
  workflowNodes.forEach((n) => incomingCounts.set(n.id, 0));
  edges.forEach((e) => incomingCounts.set(e.target, (incomingCounts.get(e.target) || 0) + 1));

  const roots = workflowNodes.filter((n) => {
    const d = n.data as WorkflowNodeData;
    return d.category === 'trigger' || (incomingCounts.get(n.id) ?? 0) === 0;
  });

  const queue: Array<{ nodeId: string; items: INodeExecutionData[] }> = roots.map((r) => ({
    nodeId: r.id,
    items: [{ json: { triggeredAt: new Date().toISOString() } }],
  }));

  const visited = new Set<string>();

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current.nodeId)) continue;
    visited.add(current.nodeId);

    const node = workflowNodes.find((n) => n.id === current.nodeId);
    if (!node) continue;
    const data = node.data as WorkflowNodeData;

    if (data.disabled) {
      const passState: NodeExecutionState = {
        status: 'success',
        durationMs: 0,
        inputItems: current.items,
        outputItems: current.items,
        itemCount: current.items.length,
      };
      results[node.id] = passState;
      callbacks.onNodeFinish(node.id, passState, ['main']);
      edges
        .filter((e) => e.source === node.id)
        .forEach((e) => queue.push({ nodeId: e.target, items: current.items }));
      continue;
    }

    callbacks.onNodeStart(node.id);
    const t0 = performance.now();

    try {
      const { outputsByHandle } = await runSingleNodeStep(node, current.items, labelOutputMap, options);
      const durationMs = Math.max(1, Math.round(performance.now() - t0));

      const primaryItems =
        outputsByHandle.main ||
        outputsByHandle.true ||
        outputsByHandle.done ||
        Object.values(outputsByHandle).flat();

      const routedHandles = Object.entries(outputsByHandle)
        .filter(([, arr]) => arr.length > 0)
        .map(([handleId]) => handleId);

      const okState: NodeExecutionState = {
        status: 'success',
        durationMs,
        inputItems: current.items,
        outputItems: primaryItems,
        itemCount: primaryItems.length,
      };

      results[node.id] = okState;
      labelOutputMap[data.label] = primaryItems;
      callbacks.onNodeFinish(node.id, okState, routedHandles);

      // Enqueue downstream nodes matching populated output handles
      edges
        .filter((e) => e.source === node.id && e.sourceHandle !== 'error')
        .forEach((edge) => {
          const handleKey = edge.sourceHandle || 'main';
          const branchItems = outputsByHandle[handleKey] || [];
          if (branchItems.length > 0 || data.settings.alwaysOutputData) {
            queue.push({ nodeId: edge.target, items: branchItems });
          }
        });
    } catch (err) {
      const durationMs = Math.max(1, Math.round(performance.now() - t0));
      const errorMessage = err instanceof Error ? err.message : 'Node execution failed';
      const errorItems: INodeExecutionData[] = current.items.map((it) => ({
        json: { ...it.json, error: errorMessage },
      }));

      const failState: NodeExecutionState = {
        status: 'error',
        durationMs,
        inputItems: current.items,
        errorOutputItems: errorItems,
        errorMessage,
        itemCount: errorItems.length,
      };
      results[node.id] = failState;

      if (data.settings.onError === 'continueErrorOutput') {
        callbacks.onNodeFinish(node.id, failState, ['error']);
        edges
          .filter((e) => e.source === node.id && e.sourceHandle === 'error')
          .forEach((edge) => queue.push({ nodeId: edge.target, items: errorItems }));
      } else if (data.settings.onError === 'continueRegularOutput') {
        callbacks.onNodeFinish(node.id, failState, ['main']);
        edges
          .filter((e) => e.source === node.id && e.sourceHandle !== 'error')
          .forEach((edge) => queue.push({ nodeId: edge.target, items: errorItems }));
      } else {
        callbacks.onNodeFinish(node.id, failState, []);
        break;
      }
    }
  }

  return results;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
