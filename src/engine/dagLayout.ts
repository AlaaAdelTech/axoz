/**
 * @file src/engine/dagLayout.ts
 * @description Automatic Left-to-Right DAG layout powered by `@dagrejs/dagre`.
 */

import dagre from '@dagrejs/dagre';
import type { WorkflowEdgeDTO, WorkflowNodeDTO } from '../types/automation';

const NODE_WIDTH = 248;
const NODE_HEIGHT = 96;

export function autoLayoutWorkflow(
  nodes: WorkflowNodeDTO[],
  edges: WorkflowEdgeDTO[],
  direction: 'LR' | 'TB' = 'LR'
): WorkflowNodeDTO[] {
  const graph = new dagre.graphlib.Graph();
  graph.setDefaultEdgeLabel(() => ({}));
  graph.setGraph({
    rankdir: direction,
    nodesep: 68,
    ranksep: 108,
    marginx: 40,
    marginy: 40,
  });

  const layoutable = nodes.filter((n) => n.type !== 'stickyNote');
  const validIds = new Set(layoutable.map((n) => n.id));

  for (const node of layoutable) {
    graph.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }
  for (const edge of edges) {
    if (validIds.has(edge.source) && validIds.has(edge.target)) {
      graph.setEdge(edge.source, edge.target);
    }
  }

  dagre.layout(graph);

  return nodes.map((node) => {
    if (node.type === 'stickyNote') return node;
    const pos = graph.node(node.id);
    if (!pos) return node;
    return {
      ...node,
      position: {
        x: Math.round(pos.x - NODE_WIDTH / 2),
        y: Math.round(pos.y - NODE_HEIGHT / 2),
      },
    };
  });
}
