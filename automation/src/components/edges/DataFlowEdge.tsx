import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react';
import { Plus, X } from 'lucide-react';
import React from 'react';
import { useAutomationStore } from '../../store/useAutomationStore';
import type { WorkflowEdgeData } from '../../types/workflow';

export const DataFlowEdge: React.FC<EdgeProps> = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  sourceHandleId,
  data,
  selected,
}) => {
  const edgeData = data as WorkflowEdgeData | undefined;
  const { deleteEdge, openEdgeInsert } = useAutomationStore();

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const isError = sourceHandleId === 'error' || edgeData?.isErrorBranch;
  const stroke = edgeData?.isRunning
    ? '#2dd4bf'
    : isError
    ? '#ef4444'
    : edgeData?.isSuccess
    ? '#10b981'
    : selected
    ? '#2dd4bf'
    : '#525252';

  return (
    <>
      <BaseEdge
        path={edgePath}
        style={{
          stroke,
          strokeWidth: selected || edgeData?.isRunning ? 2.6 : 2,
          strokeDasharray: edgeData?.isRunning ? '6 4' : undefined,
        }}
      />
      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: 'all',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
          }}
          className="nodrag nopan oc-edge-controls"
        >
          {edgeData?.itemCount !== undefined && (
            <span className="oc-edge-count">
              {edgeData.itemCount} {edgeData.itemCount === 1 ? 'item' : 'items'}
            </span>
          )}
          <button
            className="oc-edge-btn"
            title="Insert node between"
            onClick={() => openEdgeInsert(id)}
          >
            <Plus size={10} />
          </button>
          {selected && (
            <button
              className="oc-edge-btn danger"
              title="Remove connection"
              onClick={() => deleteEdge(id)}
            >
              <X size={10} />
            </button>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
};
