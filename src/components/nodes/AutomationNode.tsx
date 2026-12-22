import { Handle, Position, useEdges, type NodeProps } from '@xyflow/react';
import * as Icons from 'lucide-react';
import React from 'react';
import { useAutomationStore } from '../../store/useAutomationStore';
import type { WorkflowNodeData } from '../../types/workflow';

export const AutomationNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as WorkflowNodeData;
  const edges = useEdges();
  const {
    catalog,
    openInspector,
    duplicateNode,
    deleteNode,
    executeSingleNode,
    openQuickConnect,
  } = useAutomationStore();

  const def = catalog.find((c) => c.type === nodeData.nodeType);
  const IconComponent =
    (Icons[nodeData.iconName as keyof typeof Icons] as React.ComponentType<{ size?: number }>) ||
    Icons.Box;

  const exec = nodeData.execState;
  const statusClass = exec?.status && exec.status !== 'idle' ? exec.status : '';
  const baseOutputs = def?.outputs || [{ id: 'main' }];
  const outputs =
    nodeData.settings?.onError === 'continueErrorOutput'
      ? [...baseOutputs, { id: 'error', label: 'error', color: '#ef4444' }]
      : baseOutputs;

  return (
    <div
      className={`oc-node-card ${selected ? 'selected' : ''} ${statusClass} ${nodeData.disabled ? 'disabled' : ''}`}
      onDoubleClick={() => openInspector(id)}
    >
      <div className="oc-node-bar" style={{ background: nodeData.color }} />

      {/* n8n-style Floating Quick Actions */}
      <div className="oc-node-quick nodrag">
        <button className="oc-btn oc-btn-ghost" style={{ padding: '2px 5px' }} title="Test Step" onClick={() => executeSingleNode(id)}>
          <Icons.Play size={11} color="#2dd4bf" />
        </button>
        <button className="oc-btn oc-btn-ghost" style={{ padding: '2px 5px' }} title="Inspect" onClick={() => openInspector(id)}>
          <Icons.SlidersHorizontal size={11} />
        </button>
        <button className="oc-btn oc-btn-ghost" style={{ padding: '2px 5px' }} title="Duplicate" onClick={() => duplicateNode(id)}>
          <Icons.Copy size={11} />
        </button>
        <button className="oc-btn oc-btn-ghost" style={{ padding: '2px 5px', color: '#ef4444' }} title="Delete" onClick={() => deleteNode(id)}>
          <Icons.Trash2 size={11} />
        </button>
      </div>

      {/* Input Port */}
      {(def?.inputs ?? 1) > 0 && (
        <Handle type="target" position={Position.Left} style={{ width: 11, height: 11, background: '#2c2c2c', border: '2px solid #777' }} />
      )}

      <div className="oc-node-main">
        <div className="oc-node-icon" style={{ background: `${nodeData.color}22`, color: nodeData.color }}>
          <IconComponent size={18} />
        </div>
        <div style={{ flex: 1, overflow: 'hidden' }}>
          <div className="oc-node-title">{nodeData.label}</div>
          <div className="oc-node-sub">{nodeData.subtitle}</div>
        </div>
        {nodeData.pinnedData && <Icons.Pin size={13} color="#f59e0b" />}
      </div>

      <div className="oc-node-footer">
        <span style={{ textTransform: 'uppercase' }}>{nodeData.category}</span>
        <span>
          {exec?.status === 'running' && <span style={{ color: '#2dd4bf' }}>Running...</span>}
          {exec?.status === 'success' && (
            <span style={{ color: '#10b981' }}>
              ✓ {exec.itemCount ?? 1} item • {exec.durationMs}ms
            </span>
          )}
          {exec?.status === 'error' && <span style={{ color: '#ef4444' }}>✕ Error</span>}
        </span>
      </div>

      {/* Output Handles + Quick `+` Connect Button on Unconnected Outputs */}
      {outputs.map((out, idx) => {
        const topPct = outputs.length === 1 ? 50 : ((idx + 1) / (outputs.length + 1)) * 100;
        const isConnected = edges.some((e) => e.source === id && (e.sourceHandle || 'main') === out.id);

        return (
          <React.Fragment key={out.id}>
            {out.label && (
              <span style={{ position: 'absolute', right: 12, top: `${topPct}%`, transform: 'translateY(-50%)', fontSize: 9, fontWeight: 700, color: out.color || '#a0a0a0' }}>
                {out.label}
              </span>
            )}
            <Handle
              id={out.id}
              type="source"
              position={Position.Right}
              style={{ top: `${topPct}%`, width: 11, height: 11, background: '#2c2c2c', border: `2px solid ${out.color || '#777'}` }}
            />
            {!isConnected && (
              <button
                className="oc-port-plus nodrag"
                style={{ top: `${topPct}%` }}
                title="Add & Connect Next Node"
                onClick={(e) => {
                  e.stopPropagation();
                  openQuickConnect(id, out.id);
                }}
              >
                +
              </button>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
