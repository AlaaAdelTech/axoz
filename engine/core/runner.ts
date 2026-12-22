/**
 * @file engine/core/runner.ts
 * @description Core DAG Execution Runner for the internal Axoz Automation Engine.
 *
 * Capabilities:
 *   - Deterministic topological execution via `planDagExecution`
 *   - Per-node retry with linear/exponential backoff & timeout via `AbortController`
 *   - `continueOnFail`, `disabled`, and `pinnedOutput` handling
 *   - Conditional branch propagation & automatic inactive branch skipping
 *   - Safe outbound HTTP helper with SSRF validation
 *   - Live event streaming through `AxozEventBus`
 *   - Single-node test execution helper (`executeSingleNode`)
 */

import { resolveParams } from './expressions.ts';
import { planDagExecution } from './planner.ts';
import { validateOutboundUrl } from './validator.ts';
import type {
  EngineExecutionStatus,
  EngineNodeDTO,
  EngineRunRecord,
  EngineStepLog,
  EngineTriggerKind,
  EngineWorkflow,
  ExpressionContext,
  NodeExecutionContext,
  NodeHandlerResult,
  RegisteredNodeEntry,
  SecurityPolicy,
} from './types.ts';
import type { AxozEventBus } from '../runtime/eventBus.ts';

function nowIso(): string {
  return new Date().toISOString();
}

function generateId(prefix: string): string {
  const rand =
    typeof globalThis.crypto !== 'undefined' && 'randomUUID' in globalThis.crypto
      ? globalThis.crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Execution aborted.'));
    };
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timer);
        reject(new Error('Execution aborted.'));
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

function createSafeFetch(policy: SecurityPolicy): (url: string, init: RequestInit) => Promise<Response> {
  return async (url: string, init: RequestInit) => {
    const check = validateOutboundUrl(url, policy);
    if (!check.ok) {
      throw new Error(check.reason);
    }
    return fetch(check.url.toString(), init);
  };
}

export interface RunnerDependencies {
  getRegisteredNode: (nodeType: string) => RegisteredNodeEntry | undefined;
  eventBus?: AxozEventBus;
  securityPolicy?: SecurityPolicy;
  getSecret?: (name: string) => string | undefined;
  invokeAgent?: NodeExecutionContext['invokeAgent'];
}

export interface ExecuteWorkflowOptions {
  trigger?: EngineTriggerKind;
  initialInput?: Record<string, unknown>;
  dryRun?: boolean;
  signal?: AbortSignal;
  env?: Record<string, string | undefined>;
}

export class AxozDagRunner {
  private readonly deps: RunnerDependencies;

  constructor(deps: RunnerDependencies) {
    this.deps = deps;
  }

  private async runNodeWithPolicy(
    entry: RegisteredNodeEntry | undefined,
    baseCtx: Omit<NodeExecutionContext, 'signal' | 'params'>,
    node: EngineNodeDTO,
    parentSignal?: AbortSignal
  ): Promise<{ result: NodeHandlerResult; attempts: number }> {
    if (node.data.pinnedOutput) {
      return {
        attempts: 1,
        result: {
          output: node.data.pinnedOutput,
          items: 1,
          status: 'success',
        },
      };
    }

    if (!entry) {
      throw new Error(`No handler registered for node type "${node.data.nodeType}".`);
    }

    const policy = this.deps.securityPolicy ?? {};
    const maxRetriesCap = policy.maxNodeRetries ?? 5;
    const maxTimeoutCap = policy.maxNodeTimeoutMs ?? 60_000;

    const maxRetries = node.data.settings.retryOnFail
      ? Math.min(maxRetriesCap, Math.max(0, node.data.settings.maxRetries ?? 0))
      : 0;
    const retryDelayMs = Math.max(0, node.data.settings.retryDelayMs ?? 200);
    const timeoutMs = Math.min(
      maxTimeoutCap,
      Math.max(50, node.data.settings.timeoutMs ?? 15_000)
    );

    const resolvedParams = resolveParams(
      { ...entry.definition.defaultParams, ...node.data.params },
      baseCtx.expressionContext
    );

    let lastError: Error | null = null;
    for (let attempt = 1; attempt <= maxRetries + 1; attempt += 1) {
      if (parentSignal?.aborted) {
        throw new Error('Execution aborted.');
      }

      this.deps.eventBus?.emit({
        type: 'node:started',
        runId: baseCtx.runId,
        workflowId: baseCtx.workflowId,
        nodeId: node.id,
        nodeLabel: node.data.label,
        attempt,
        timestamp: nowIso(),
      });

      const controller = new AbortController();
      const timeoutTimer = setTimeout(() => controller.abort(new Error(`Node timed out after ${timeoutMs}ms.`)), timeoutMs);
      const onParentAbort = () => controller.abort(new Error('Execution aborted.'));
      parentSignal?.addEventListener('abort', onParentAbort, { once: true });

      try {
        const result = await Promise.race<NodeHandlerResult>([
          Promise.resolve(
            entry.handler({
              ...baseCtx,
              params: resolvedParams,
              signal: controller.signal,
            })
          ),
          new Promise<never>((_resolve, reject) => {
            controller.signal.addEventListener(
              'abort',
              () => {
                const reason = controller.signal.reason;
                reject(reason instanceof Error ? reason : new Error(`Node timed out after ${timeoutMs}ms.`));
              },
              { once: true }
            );
          }),
        ]);

        clearTimeout(timeoutTimer);
        parentSignal?.removeEventListener('abort', onParentAbort);
        return { result, attempts: attempt };
      } catch (err) {
        clearTimeout(timeoutTimer);
        parentSignal?.removeEventListener('abort', onParentAbort);
        lastError = err instanceof Error ? err : new Error(String(err));

        if (attempt <= maxRetries && !parentSignal?.aborted) {
          const backoff = retryDelayMs * attempt;
          this.deps.eventBus?.emit({
            type: 'node:retrying',
            runId: baseCtx.runId,
            workflowId: baseCtx.workflowId,
            nodeId: node.id,
            attempt,
            delayMs: backoff,
            error: lastError.message,
            timestamp: nowIso(),
          });
          await sleep(backoff, parentSignal);
        }
      }
    }

    throw lastError ?? new Error('Node execution failed.');
  }

  async executeWorkflow(
    workflow: EngineWorkflow,
    options: ExecuteWorkflowOptions = {}
  ): Promise<EngineRunRecord> {
    const runId = generateId('run');
    const trigger = options.trigger ?? 'manual';
    const startedAt = nowIso();
    const dryRun = options.dryRun ?? false;
    const plan = planDagExecution(workflow.nodes, workflow.edges);

    if (plan.hasCycle) {
      const failedRun: EngineRunRecord = {
        id: runId,
        workflowId: workflow.id,
        workflowName: workflow.name,
        trigger,
        status: 'error',
        startedAt,
        finishedAt: nowIso(),
        totalDurationMs: 0,
        steps: [],
        error: `Cycle detected involving nodes: ${plan.cycleNodeIds.join(', ')}`,
      };
      this.deps.eventBus?.emit({ type: 'run:failed', run: failedRun, timestamp: nowIso() });
      return failedRun;
    }

    this.deps.eventBus?.emit({
      type: 'run:started',
      runId,
      workflowId: workflow.id,
      workflowName: workflow.name,
      trigger,
      timestamp: startedAt,
    });

    const nodeMap = new Map(workflow.nodes.map((n) => [n.id, n]));
    const outputsByNodeId = new Map<string, Record<string, unknown>>();
    const outputsByIdObj: Record<string, Record<string, unknown>> = {};
    const outputsByLabel: Record<string, Record<string, unknown>> = {};
    const activeIncomingCount = new Map<string, number>();
    const totalIncomingCount = new Map<string, number>();
    const steps: EngineStepLog[] = [];
    let totalDurationMs = 0;

    for (const edge of workflow.edges) {
      totalIncomingCount.set(edge.target, (totalIncomingCount.get(edge.target) ?? 0) + 1);
    }

    const safeFetch = createSafeFetch(this.deps.securityPolicy ?? {});
    const getSecret = this.deps.getSecret ?? (() => undefined);

    for (const nodeId of plan.order) {
      if (options.signal?.aborted) {
        const cancelledRun: EngineRunRecord = {
          id: runId,
          workflowId: workflow.id,
          workflowName: workflow.name,
          trigger,
          status: 'cancelled',
          startedAt,
          finishedAt: nowIso(),
          totalDurationMs,
          steps,
        };
        this.deps.eventBus?.emit({ type: 'run:cancelled', run: cancelledRun, timestamp: nowIso() });
        return cancelledRun;
      }

      const node = nodeMap.get(nodeId);
      if (!node) continue;

      const expectedIncoming = totalIncomingCount.get(nodeId) ?? 0;
      const receivedActiveIncoming = activeIncomingCount.get(nodeId) ?? 0;
      const isBranchSkipped = expectedIncoming > 0 && receivedActiveIncoming === 0;

      if (node.data.disabled || isBranchSkipped) {
        const skippedStep: EngineStepLog = {
          stepIndex: steps.length + 1,
          nodeId: node.id,
          nodeLabel: node.data.label,
          nodeType: node.data.nodeType,
          status: 'skipped',
          startedAt: nowIso(),
          durationMs: 0,
          attempts: 0,
          inputItems: 0,
          outputItems: 0,
        };
        steps.push(skippedStep);
        this.deps.eventBus?.emit({
          type: 'node:completed',
          runId,
          workflowId: workflow.id,
          step: skippedStep,
          timestamp: nowIso(),
        });

        for (const outEdge of workflow.edges.filter((e) => e.source === nodeId)) {
          this.deps.eventBus?.emit({
            type: 'edge:activated',
            runId,
            workflowId: workflow.id,
            edgeId: outEdge.id,
            status: 'skipped',
            itemCount: 0,
            timestamp: nowIso(),
          });
        }
        continue;
      }

      const incomingEdges = workflow.edges.filter((e) => e.target === nodeId);
      let inputPayload: Record<string, unknown> =
        incomingEdges.length === 0 && options.initialInput ? { ...options.initialInput } : {};

      for (const inEdge of incomingEdges) {
        const parentOut = outputsByNodeId.get(inEdge.source);
        if (parentOut) {
          inputPayload = { ...inputPayload, ...parentOut };
        }
      }

      const expressionContext: ExpressionContext = {
        currentJson: inputPayload,
        nodeOutputsByLabel: outputsByLabel,
        nodeOutputsById: outputsByIdObj,
        env: options.env,
      };

      const entry = this.deps.getRegisteredNode(node.data.nodeType);
      const stepStartMs = Date.now();
      const stepStartedAt = nowIso();
      let stepStatus: EngineExecutionStatus = 'success';
      let output: Record<string, unknown> = {};
      let activeBranchHandle: string | undefined;
      let items = 1;
      let attempts = 1;
      let errorMsg: string | null = null;

      try {
        const execution = await this.runNodeWithPolicy(
          entry,
          {
            runId,
            workflowId: workflow.id,
            node,
            definition: entry?.definition,
            input: inputPayload,
            expressionContext,
            dryRun,
            getSecret,
            safeFetch,
            invokeAgent: this.deps.invokeAgent,
          },
          node,
          options.signal
        );
        attempts = execution.attempts;
        output = execution.result.output;
        activeBranchHandle = execution.result.activeBranchHandle;
        items = execution.result.items ?? 1;
        stepStatus = execution.result.status ?? 'success';
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : String(err);
        if (node.data.settings.continueOnFail) {
          stepStatus = 'warning';
          output = { ...inputPayload, _error: errorMsg };
          items = 1;
        } else {
          stepStatus = 'error';
          output = {};
          items = 0;
        }
      }

      const durationMs = Math.max(0, Date.now() - stepStartMs);
      totalDurationMs += durationMs;

      if (stepStatus !== 'error') {
        outputsByNodeId.set(nodeId, output);
        outputsByIdObj[nodeId] = output;
        outputsByLabel[node.data.label] = output;
      }

      const stepLog: EngineStepLog = {
        stepIndex: steps.length + 1,
        nodeId: node.id,
        nodeLabel: node.data.label,
        nodeType: node.data.nodeType,
        status: stepStatus,
        startedAt: stepStartedAt,
        durationMs,
        attempts,
        inputItems: incomingEdges.length > 0 || options.initialInput ? 1 : 0,
        outputItems: items,
        activeBranchHandle,
        inputPreview: inputPayload,
        outputPreview: output,
        error: errorMsg,
      };
      steps.push(stepLog);

      this.deps.eventBus?.emit({
        type: stepStatus === 'error' ? 'node:failed' : 'node:completed',
        runId,
        workflowId: workflow.id,
        step: stepLog,
        timestamp: nowIso(),
      });

      const outgoingEdges = workflow.edges.filter((e) => e.source === nodeId);
      for (const outEdge of outgoingEdges) {
        const isInactiveBranch =
          stepStatus === 'error' ||
          (activeBranchHandle !== undefined &&
            Boolean(outEdge.sourceHandle) &&
            outEdge.sourceHandle !== activeBranchHandle);

        if (isInactiveBranch) {
          this.deps.eventBus?.emit({
            type: 'edge:activated',
            runId,
            workflowId: workflow.id,
            edgeId: outEdge.id,
            status: 'skipped',
            itemCount: 0,
            timestamp: nowIso(),
          });
        } else {
          activeIncomingCount.set(
            outEdge.target,
            (activeIncomingCount.get(outEdge.target) ?? 0) + 1
          );
          this.deps.eventBus?.emit({
            type: 'edge:activated',
            runId,
            workflowId: workflow.id,
            edgeId: outEdge.id,
            status: stepStatus,
            itemCount: items,
            timestamp: nowIso(),
          });
        }
      }
    }

    const hasError = steps.some((s) => s.status === 'error');
    const finalRun: EngineRunRecord = {
      id: runId,
      workflowId: workflow.id,
      workflowName: workflow.name,
      trigger,
      status: hasError ? 'error' : 'success',
      startedAt,
      finishedAt: nowIso(),
      totalDurationMs,
      steps,
      error: hasError ? steps.find((s) => s.status === 'error')?.error ?? null : null,
    };

    this.deps.eventBus?.emit({
      type: hasError ? 'run:failed' : 'run:completed',
      run: finalRun,
      timestamp: nowIso(),
    });

    return finalRun;
  }

  async executeSingleNode(
    node: EngineNodeDTO,
    input: Record<string, unknown> = {},
    options: { dryRun?: boolean; env?: Record<string, string | undefined> } = {}
  ): Promise<NodeHandlerResult> {
    const entry = this.deps.getRegisteredNode(node.data.nodeType);
    const { result } = await this.runNodeWithPolicy(
      entry,
      {
        runId: generateId('test'),
        workflowId: 'single-node-test',
        node,
        definition: entry?.definition,
        input,
        expressionContext: {
          currentJson: input,
          nodeOutputsById: {},
          nodeOutputsByLabel: {},
          env: options.env,
        },
        dryRun: options.dryRun ?? true,
        getSecret: this.deps.getSecret ?? (() => undefined),
        safeFetch: createSafeFetch(this.deps.securityPolicy ?? {}),
        invokeAgent: this.deps.invokeAgent,
      },
      node
    );
    return result;
  }
}
