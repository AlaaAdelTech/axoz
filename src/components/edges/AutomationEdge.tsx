import React, { useState } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type EdgeProps,
} from '@xyflow/react';
import { Plus, X } from 'lucide-react';
import { useAutomationStore } from '../../store/useAutomationStore';
import type { NodeExecutionStatus } from '../../types/automation';

export const AutomationEdge: React.FC<EdgeProps> = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  label,
  data,
  selected,
}) => {
  const [hovered, setHovered] = useState(false);
  const catalog = useAutomationStore((s) => s.catalog);
  const isReplaying = useAutomationStore((s) => s.isReplaying);
  const insertNodeBetweenEdge = useAutomationStore((s) => s.insertNodeBetweenEdge);
  const deleteEdge = useAutomationStore((s) => s.deleteEdge);

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 14,
  });

  const status = (data?.status as NodeExecutionStatus | undefined) ?? 'idle';
  const itemCount = data?.itemCount as number | undefined;

  const strokeColor =
    status === 'running'
      ? 'var(--oc-accent-bright)'
      : status === 'success'
      ? '#16a34a'
      : status === 'error'
      ? '#dc2626'
      : status === 'skipped'
      ? 'var(--oc-border-subtle)'
      : selected || hovered
      ? 'var(--oc-accent-bright)'
      : 'var(--oc-border-strong)';

  const handleInsert = (e: React.MouseEvent) => {
    e.stopPropagation();
    const transformDef =
      catalog.find((c) => c.type === 'codeTransform') ??
      catalog.find((c) => c.type === 'httpRequest') ??
      catalog[0];
    if (transformDef) {
      insertNodeBetweenEdge(id, transformDef);
    }
  };

  return (
    <g
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Wide invisible hit target for effortless hover */}
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={18}
        className="cursor-pointer"
      />
      <BaseEdge
        id={id}
        path={edgePath}
        className={status === 'running' ? 'oc-edge-running' : undefined}
        style={{
          stroke: strokeColor,
          strokeWidth: selected || hovered || status === 'running' ? 2.4 : 1.75,
        }}
      />

      {/* Animated SVG data-packet dot during execution or replay */}
      {status === 'running' && (
        <circle r="4" fill="#2dd4bf" opacity="0.95">
          <animateMotion dur="0.9s" repeatCount="indefinite" path={edgePath} />
        </circle>
      )}
      {status === 'success' && isReplaying && (
        <circle r="3" fill="#22c55e" opacity="0.85">
          <animateMotion dur="1.3s" repeatCount="indefinite" path={edgePath} />
        </circle>
      )}

      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: 'all',
          }}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          className="nodrag nopan flex items-center gap-1"
        >
          {(label || (typeof itemCount === 'number' && itemCount > 0)) && !hovered && (
            <span className="rounded border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-panel)] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--oc-text-secondary)]">
              {label ? String(label) : ''}
              {label && typeof itemCount === 'number' && itemCount > 0 ? ' · ' : ''}
              {typeof itemCount === 'number' && itemCount > 0 ? `${itemCount} item` : ''}
            </span>
          )}

          {(hovered || selected) && (
            <div className="oc-animate-in flex items-center gap-0.5 rounded-full border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] p-0.5 shadow-[var(--oc-shadow-md)]">
              <button
                type="button"
                aria-label="إدراج عقدة في منتصف الرابط"
                title="إدراج عقدة تحويل هنا"
                onClick={handleInsert}
                className="flex h-5 w-5 items-center justify-center rounded-full text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-accent-bright)]"
              >
                <Plus size={11} />
              </button>
              <button
                type="button"
                aria-label="حذف الرابط"
                title="حذف الرابط"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteEdge(id);
                }}
                className="flex h-5 w-5 items-center justify-center rounded-full text-[var(--oc-text-secondary)] hover:bg-[#dc2626]/15 hover:text-[#dc2626]"
              >
                <X size={11} />
              </button>
            </div>
          )}
        </div>
      </EdgeLabelRenderer>
    </g>
  );
};
