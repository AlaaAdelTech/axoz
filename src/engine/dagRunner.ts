/**
 * @file src/engine/dagRunner.ts
 * @description Pure topological DAG execution engine for frontend dry-runs.
 *
 * Phase-2 Integration Note:
 * When `hostBridge.executeNodeBackend` is wired, each node executes remotely
 * on the underlying OpenClaw Control workers and streams `onStepComplete` updates via WebSocket.
 */

import type {
  ExecutionRunRecord,
  ExecutionStepLog,
  NodeDefinition,
  NodeExecutionStatus,
  WorkflowEdgeDTO,
  WorkflowNodeDTO,
} from '../types/automation';
import { getNodeDefinition } from '../registry/nodeRegistry';
import { evaluateCondition, evaluateTemplate } from './expressionEngine';

export interface TopologicalPlanResult {
  order: string[];
  hasCycle: boolean;
}

/**
 * Computes deterministic topological execution order using Kahn's algorithm.
 * Sticky notes are excluded from execution.
 */
export function buildTopologicalOrder(
  nodes: WorkflowNodeDTO[],
  edges: WorkflowEdgeDTO[]
): TopologicalPlanResult {
  const execNodes = nodes.filter((n) => n.type !== 'stickyNote');
  const validIds = new Set(execNodes.map((n) => n.id));
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const node of execNodes) {
    inDegree.set(node.id, 0);
    adjacency.set(node.id, []);
  }

  for (const edge of edges) {
    if (!validIds.has(edge.source) || !validIds.has(edge.target)) continue;
    adjacency.get(edge.source)!.push(edge.target);
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const node of execNodes) {
    if ((inDegree.get(node.id) ?? 0) === 0) {
      queue.push(node.id);
    }
  }

  const order: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    order.push(current);
    for (const nextId of adjacency.get(current) ?? []) {
      const nextDeg = (inDegree.get(nextId) ?? 1) - 1;
      inDegree.set(nextId, nextDeg);
      if (nextDeg === 0) queue.push(nextId);
    }
  }

  return {
    order,
    hasCycle: order.length < execNodes.length,
  };
}

export function simulateNodeExecution(
  node: WorkflowNodeDTO,
  def: NodeDefinition | undefined,
  inputJson: Record<string, unknown>,
  nodeOutputsByLabel: Record<string, Record<string, unknown>>
): {
  output: Record<string, unknown>;
  activeBranchHandle?: string;
  durationMs: number;
  items: number;
  status: NodeExecutionStatus;
} {
  if (node.data.pinnedOutput) {
    return {
      output: node.data.pinnedOutput,
      durationMs: 12,
      items: 1,
      status: 'success',
    };
  }

  const ctx = { currentJson: inputJson, nodeOutputsByLabel };
  const params = node.data.params ?? {};

  // Deterministic pseudo-duration based on node type for realistic playback feel
  const baseDuration =
    node.data.nodeType === 'aiAgent'
      ? 640
      : node.data.nodeType === 'httpRequest'
      ? 290
      : node.data.nodeType === 'waitNode'
      ? Math.min(Number(params.durationMs ?? 500), 1200)
      : node.data.nodeType.startsWith('mcp:')
      ? 340
      : 140;

  if (node.data.nodeType === 'ifCondition') {
    const matched = evaluateCondition(
      params.leftValue,
      String(params.operator ?? 'eq'),
      params.rightValue,
      ctx
    );
    return {
      output: {
        ...inputJson,
        conditionMatched: matched,
        branch: matched ? 'true' : 'false',
      },
      activeBranchHandle: matched ? 'true' : 'false',
      durationMs: 38,
      items: 1,
      status: 'success',
    };
  }

  if (node.data.nodeType === 'switchNode') {
    const resolvedVal = evaluateTemplate(params.field, ctx).trim();
    const case0 = String(params.case0Value ?? '').trim();
    const case1 = String(params.case1Value ?? '').trim();
    const activeBranchHandle =
      resolvedVal === case0
        ? 'case_0'
        : resolvedVal === case1
        ? 'case_1'
        : 'fallback';
    return {
      output: {
        ...inputJson,
        matchedRoute: activeBranchHandle,
        routedValue: resolvedVal,
      },
      activeBranchHandle,
      durationMs: 42,
      items: 1,
      status: 'success',
    };
  }

  if (node.data.nodeType === 'codeTransform') {
    const amount = Number(inputJson.amount ?? 0);
    return {
      output: {
        ...inputJson,
        transformed: true,
        tier: amount >= 5000 ? 'VIP' : 'Standard',
        processedAt: new Date().toISOString(),
      },
      durationMs: 65,
      items: 1,
      status: 'success',
    };
  }

  const baseMock = def?.mockOutput ?? { ok: true, nodeType: node.data.nodeType };
  const resolvedMock: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(baseMock)) {
    resolvedMock[k] = typeof v === 'string' ? evaluateTemplate(v, ctx) : v;
  }

  const mergedOutput =
    def?.category === 'trigger'
      ? resolvedMock
      : {
          ...inputJson,
          ...resolvedMock,
          _executedBy: node.data.label,
        };

  return {
    output: mergedOutput,
    durationMs: baseDuration,
    items: 1,
    status: 'success',
  };
}

export interface RunDagCallbacks {
  onNodeStart: (nodeId: string) => void;
  onNodeFinish: (
    nodeId: string,
    status: NodeExecutionStatus,
    output: Record<string, unknown> | null,
    durationMs: number,
    items: number,
    error?: string | null
  ) => void;
  onEdgeActivate: (edgeId: string, status: NodeExecutionStatus, itemCount: number) => void;
  onStepLogged: (step: ExecutionStepLog) => void;
  shouldAbort?: () => boolean;
}

export function validateWorkflowDocumentJson(rawText: string): {
  ok: boolean;
  error?: string;
  data?: { name?: string; nodes: WorkflowNodeDTO[]; edges: WorkflowEdgeDTO[] };
} {
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'يجب أن يكون المحتوى كائن JSON صالحاً.' };
    }
    if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
      return { ok: false, error: 'يجب أن يحتوي JSON على مصفوفتي nodes و edges.' };
    }
    return {
      ok: true,
      data: {
        name: typeof parsed.name === 'string' ? parsed.name : undefined,
        nodes: parsed.nodes,
        edges: parsed.edges,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذّر تحليل JSON.',
    };
  }
}

export async function runDagSimulation(options: {
  workflowId: string;
  workflowName: string;
  trigger: ExecutionRunRecord['trigger'];
  nodes: WorkflowNodeDTO[];
  edges: WorkflowEdgeDTO[];
  catalog: NodeDefinition[];
  executeNodeBackend?: (
    node: WorkflowNodeDTO,
    inputData: Record<string, unknown>
  ) => Promise<Record<string, unknown> | null>;
  stepDelayMs?: number;
  callbacks: RunDagCallbacks;
}): Promise<ExecutionRunRecord> {
  const {
    workflowId,
    workflowName,
    trigger,
    nodes,
    edges,
    catalog,
    executeNodeBackend,
    stepDelayMs = 420,
    callbacks,
  } = options;

  const startedAt = new Date().toISOString();
  const runId = `run_${Date.now().toString(36)}`;
  const plan = buildTopologicalOrder(nodes, edges);
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const outputsByNodeId = new Map<string, Record<string, unknown>>();
  const outputsByLabel: Record<string, Record<string, unknown>> = {};
  const skippedNodeIds = new Set<string>();
  const steps: ExecutionStepLog[] = [];
  let totalDurationMs = 0;

  if (plan.hasCycle) {
    return {
      id: runId,
      workflowId,
      workflowName,
      trigger,
      status: 'error',
      startedAt,
      finishedAt: new Date().toISOString(),
      totalDurationMs: 0,
      steps: [],
    };
  }

  for (let i = 0; i < plan.order.length; i += 1) {
    if (callbacks.shouldAbort?.()) {
      return {
        id: runId,
        workflowId,
        workflowName,
        trigger,
        status: 'cancelled',
        startedAt,
        finishedAt: new Date().toISOString(),
        totalDurationMs,
        steps,
      };
    }

    const nodeId = plan.order[i];
    const node = nodeMap.get(nodeId);
    if (!node) continue;

    if (node.data.disabled || skippedNodeIds.has(nodeId)) {
      const status: NodeExecutionStatus = 'skipped';
      callbacks.onNodeFinish(nodeId, status, null, 0, 0);
      const step: ExecutionStepLog = {
        stepIndex: steps.length + 1,
        nodeId,
        nodeLabel: node.data.label,
        nodeType: node.data.nodeType,
        status,
        startedAt: new Date().toISOString(),
        durationMs: 0,
        inputItems: 0,
        outputItems: 0,
      };
      steps.push(step);
      callbacks.onStepLogged(step);
      continue;
    }

    // Collect merged input payload from incoming edges
    const incomingEdges = edges.filter((e) => e.target === nodeId);
    let inputPayload: Record<string, unknown> = {};
    for (const inEdge of incomingEdges) {
      const parentOut = outputsByNodeId.get(inEdge.source);
      if (parentOut) {
        inputPayload = { ...inputPayload, ...parentOut };
      }
    }

    callbacks.onNodeStart(nodeId);
    await new Promise((resolve) => setTimeout(resolve, stepDelayMs));

    const def = getNodeDefinition(node.data.nodeType, catalog);
    let stepOutput: Record<string, unknown>;
    let durationMs: number;
    let activeBranchHandle: string | undefined;
    let status: NodeExecutionStatus = 'success';
    let errorMsg: string | null = null;

    try {
      const remoteResult = executeNodeBackend
        ? await executeNodeBackend(node, inputPayload)
        : null;

      if (remoteResult) {
        stepOutput = remoteResult;
        durationMs = 180;
      } else {
        const sim = simulateNodeExecution(node, def, inputPayload, outputsByLabel);
        stepOutput = sim.output;
        durationMs = sim.durationMs;
        activeBranchHandle = sim.activeBranchHandle;
        status = sim.status;
      }
    } catch (err) {
      status = 'error';
      errorMsg = err instanceof Error ? err.message : 'فشل تنفيذ العقدة';
      stepOutput = {};
      durationMs = 90;
    }

    totalDurationMs += durationMs;
    outputsByNodeId.set(nodeId, stepOutput);
    outputsByLabel[node.data.label] = stepOutput;

    callbacks.onNodeFinish(nodeId, status, stepOutput, durationMs, 1, errorMsg);

    // Propagate active/skipped state along outgoing edges
    const outgoingEdges = edges.filter((e) => e.source === nodeId);
    for (const outEdge of outgoingEdges) {
      const isInactiveBranch =
        activeBranchHandle !== undefined &&
        Boolean(outEdge.sourceHandle) &&
        outEdge.sourceHandle !== activeBranchHandle;

      if (isInactiveBranch) {
        callbacks.onEdgeActivate(outEdge.id, 'skipped', 0);
        // Only skip target if it has no other active incoming edges
        const otherIncoming = edges.filter(
          (e) => e.target === outEdge.target && e.id !== outEdge.id
        );
        if (otherIncoming.length === 0) {
          skippedNodeIds.add(outEdge.target);
        }
      } else {
        callbacks.onEdgeActivate(outEdge.id, status, 1);
      }
    }

    const step: ExecutionStepLog = {
      stepIndex: steps.length + 1,
      nodeId,
      nodeLabel: node.data.label,
      nodeType: node.data.nodeType,
      status,
      startedAt: new Date().toISOString(),
      durationMs,
      inputItems: incomingEdges.length > 0 ? 1 : 0,
      outputItems: status === 'error' ? 0 : 1,
      inputPreview: inputPayload,
      outputPreview: stepOutput,
      error: errorMsg,
    };
    steps.push(step);
    callbacks.onStepLogged(step);
  }

  const hasError = steps.some((s) => s.status === 'error');
  return {
    id: runId,
    workflowId,
    workflowName,
    trigger,
    status: hasError ? 'error' : 'success',
    startedAt,
    finishedAt: new Date().toISOString(),
    totalDurationMs,
    steps,
  };
}
