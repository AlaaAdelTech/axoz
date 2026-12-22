/**
 * @file engine/core/planner.ts
 * @description Deterministic DAG planner using Kahn's topological sort.
 * Excludes non-executable `stickyNote` annotations, detects cycles,
 * and computes execution waves (levels) suitable for parallel optimization.
 */

import type { EngineEdgeDTO, EngineNodeDTO } from './types.ts';

export interface DagPlan {
  /** Strictly ordered list of executable node IDs. */
  order: string[];
  /** Parallel execution waves (nodes within the same wave share no dependencies). */
  waves: string[][];
  /** True if the workflow graph contains a cycle and cannot execute safely. */
  hasCycle: boolean;
  /** IDs of nodes trapped inside or blocked by a cycle. */
  cycleNodeIds: string[];
  /** Trigger / root nodes with zero incoming edges. */
  entryNodeIds: string[];
}

export function planDagExecution(nodes: EngineNodeDTO[], edges: EngineEdgeDTO[]): DagPlan {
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

  const entryNodeIds: string[] = [];
  for (const node of execNodes) {
    if ((inDegree.get(node.id) ?? 0) === 0) {
      entryNodeIds.push(node.id);
    }
  }

  let currentWave = [...entryNodeIds];
  const order: string[] = [];
  const waves: string[][] = [];

  while (currentWave.length > 0) {
    waves.push(currentWave);
    const nextWave: string[] = [];

    for (const current of currentWave) {
      order.push(current);
      for (const targetId of adjacency.get(current) ?? []) {
        const nextDeg = (inDegree.get(targetId) ?? 1) - 1;
        inDegree.set(targetId, nextDeg);
        if (nextDeg === 0) {
          nextWave.push(targetId);
        }
      }
    }

    currentWave = nextWave;
  }

  const visited = new Set(order);
  const cycleNodeIds = execNodes
    .filter((n) => !visited.has(n.id))
    .map((n) => n.id);

  return {
    order,
    waves,
    hasCycle: cycleNodeIds.length > 0,
    cycleNodeIds,
    entryNodeIds,
  };
}
