import {
  Copy,
  LayoutGrid,
  Play,
  Plus,
  Power,
  SlidersHorizontal,
  StickyNote,
  Trash2,
} from 'lucide-react';
import React from 'react';
import { useAutomationStore } from '../../store/useAutomationStore';
import type { WorkflowNodeData } from '../../types/workflow';

export interface ContextMenuState {
  x: number;
  y: number;
  nodeId?: string;
}

interface CanvasContextMenuProps {
  menu: ContextMenuState | null;
  onClose: () => void;
}

/**
 * n8n-style Right-Click Context Menu for both Canvas background and individual Nodes.
 */
export const CanvasContextMenu: React.FC<CanvasContextMenuProps> = ({ menu, onClose }) => {
  const {
    nodes,
    setCommandPaletteOpen,
    addStickyNote,
    autoLayout,
    openInspector,
    executeSingleNode,
    duplicateNode,
    deleteNode,
    updateNodeData,
  } = useAutomationStore();

  if (!menu) return null;

  const targetNode = menu.nodeId ? nodes.find((n) => n.id === menu.nodeId) : undefined;
  const nodeData = targetNode?.type !== 'stickyNote' ? (targetNode?.data as WorkflowNodeData | undefined) : undefined;

  return (
    <div
      className="oc-context-menu"
      style={{ left: menu.x, top: menu.y }}
      onMouseLeave={onClose}
    >
      {menu.nodeId && targetNode ? (
        <>
          {nodeData && (
            <>
              <button className="oc-ctx-item" onClick={() => { executeSingleNode(targetNode.id); onClose(); }}>
                <Play size={13} color="#2dd4bf" /> Test Step
              </button>
              <button className="oc-ctx-item" onClick={() => { openInspector(targetNode.id); onClose(); }}>
                <SlidersHorizontal size={13} /> Open Inspector
              </button>
              <button
                className="oc-ctx-item"
                onClick={() => {
                  updateNodeData(targetNode.id, { disabled: !nodeData.disabled });
                  onClose();
                }}
              >
                <Power size={13} /> {nodeData.disabled ? 'Enable Node' : 'Disable Node'}
              </button>
            </>
          )}
          <button className="oc-ctx-item" onClick={() => { duplicateNode(targetNode.id); onClose(); }}>
            <Copy size={13} /> Duplicate
          </button>
          <div className="oc-ctx-sep" />
          <button className="oc-ctx-item danger" onClick={() => { deleteNode(targetNode.id); onClose(); }}>
            <Trash2 size={13} /> Delete Node
          </button>
        </>
      ) : (
        <>
          <button className="oc-ctx-item" onClick={() => { setCommandPaletteOpen(true); onClose(); }}>
            <Plus size={13} color="#2dd4bf" /> Add Node (Ctrl+K)
          </button>
          <button className="oc-ctx-item" onClick={() => { addStickyNote(); onClose(); }}>
            <StickyNote size={13} color="#f59e0b" /> Add Sticky Note
          </button>
          <button className="oc-ctx-item" onClick={() => { autoLayout(); onClose(); }}>
            <LayoutGrid size={13} /> Auto-Layout DAG
          </button>
        </>
      )}
    </div>
  );
};
