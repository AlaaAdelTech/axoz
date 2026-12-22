import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Bot,
  Command,
  Download,
  History,
  KeyRound,
  LayoutGrid,
  Play,
  Redo2,
  Save,
  Settings,
  Sparkles,
  Store,
  Undo2,
  Upload,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { DataFlowEdge } from './components/edges/DataFlowEdge';
import { AutomationNode } from './components/nodes/AutomationNode';
import { StickyNoteNode } from './components/nodes/StickyNoteNode';
import { AgentBuilderSidebar } from './agent/components/AgentBuilderSidebar';
import { AxozMarketplaceModal } from './components/panels/AxozMarketplaceModal';
import { CanvasContextMenu, type ContextMenuState } from './components/panels/CanvasContextMenu';
import { CommandPaletteModal } from './components/panels/CommandPaletteModal';
import { CredentialsVaultModal } from './components/panels/CredentialsVaultModal';
import { ExecutionHistoryDrawer } from './components/panels/ExecutionHistoryDrawer';
import { NodeInspectorModal } from './components/panels/NodeInspectorModal';
import { ToastBanner } from './components/panels/ToastBanner';
import { WorkflowSettingsModal } from './components/panels/WorkflowSettingsModal';
import { useAutomationStore } from './store/useAutomationStore';
import './styles/openclaw-automation.css';
import type { OpenClawHostBridge } from './types/workflow';

const nodeTypes = {
  automationNode: AutomationNode,
  stickyNote: StickyNoteNode,
};

const edgeTypes = {
  dataFlow: DataFlowEdge,
};

interface AutomationStudioProps {
  hostBridge?: OpenClawHostBridge;
}

const AutomationStudioInner: React.FC<AutomationStudioProps> = ({ hostBridge }) => {
  const store = useAutomationStore();
  const { screenToFlowPosition, fitView } = useReactFlow();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [ctxMenu, setCtxMenu] = useState<ContextMenuState | null>(null);

  const activeWf = store.workflows.find((w) => w.id === store.activeWorkflowId);

  useEffect(() => {
    useAutomationStore.getState().initHostBridge(hostBridge);
  }, [hostBridge]);

  useEffect(() => {
    if (store.isAiBuilding) {
      fitView({ padding: 0.25, duration: 300 });
    }
  }, [store.nodes.length, store.isAiBuilding, fitView]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') {
        return;
      }
      const s = useAutomationStore.getState();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        e.shiftKey ? s.redo() : s.undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        s.redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        s.copySelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        s.pasteClipboard();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        s.setCommandPaletteOpen(!s.isCommandPaletteOpen);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        s.duplicateSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        s.persistWorkspace();
        s.showToast('Workflow saved', 'success');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('application/openclaw-node');
    if (!type) return;
    const def = store.catalog.find((c) => c.type === type);
    if (!def) return;
    const position = screenToFlowPosition({ x: e.clientX, y: e.clientY });
    store.addNodeFromDef(def, position);
  };

  const handleExport = () => {
    const json = store.exportActiveWorkflowJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeWf?.name || 'workflow').replace(/\s+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') store.importWorkflowJson(reader.result);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSave = async () => {
    if (hostBridge?.onSaveWorkflow && activeWf) {
      await hostBridge.onSaveWorkflow({
        ...activeWf,
        nodes: store.nodes,
        edges: store.edges,
        updatedAt: new Date().toISOString(),
      });
    }
    store.persistWorkspace();
    store.showToast('Workflow saved', 'success');
  };

  return (
    <div className="oc-auto-root">
      <header className="oc-auto-topbar">
        <div className="oc-topbar-group">
          <button
            className={`oc-btn ${store.isAxozOpen ? 'oc-btn-primary' : ''}`}
            onClick={() => store.setAxozOpen(true)}
          >
            <Store size={14} color="#2dd4bf" /> سوق Axoz (Add / MCP)
          </button>

          <select
            className="oc-wf-select"
            value={store.activeWorkflowId}
            onChange={(e) => store.switchWorkflow(e.target.value)}
          >
            {store.workflows.map((wf) => (
              <option key={wf.id} value={wf.id}>{wf.name}</option>
            ))}
          </select>

          <button className="oc-btn oc-btn-ghost" onClick={store.createWorkflow}>+ New</button>

          <input
            className="oc-wf-name"
            value={activeWf?.name || ''}
            onChange={(e) => store.renameActiveWorkflow(e.target.value)}
          />
        </div>

        <div className="oc-topbar-group">
          <button className="oc-btn oc-btn-ghost" onClick={store.undo} disabled={store.past.length === 0} title="Undo">
            <Undo2 size={14} />
          </button>
          <button className="oc-btn oc-btn-ghost" onClick={store.redo} disabled={store.future.length === 0} title="Redo">
            <Redo2 size={14} />
          </button>
          <button className="oc-btn oc-btn-ghost" onClick={() => { store.autoLayout(); setTimeout(() => fitView({ padding: 0.2 }), 50); }} title="Auto Layout">
            <LayoutGrid size={14} />
          </button>
          <button className="oc-btn oc-btn-ghost" onClick={handleExport} title="Export JSON">
            <Download size={14} />
          </button>
          <button className="oc-btn oc-btn-ghost" onClick={() => fileInputRef.current?.click()} title="Import JSON">
            <Upload size={14} />
          </button>
          <input ref={fileInputRef} type="file" accept="application/json" style={{ display: 'none' }} onChange={handleImport} />

          <button className="oc-btn oc-btn-ghost" onClick={() => store.setHistoryOpen(!store.isHistoryOpen)} title="Execution History">
            <History size={14} />
          </button>

          <div className="oc-status-pill" onClick={store.toggleActiveWorkflow}>
            <span className={`oc-dot ${activeWf?.active ? 'active' : ''}`} />
            <span>{activeWf?.active ? 'Active' : 'Inactive'}</span>
          </div>

          <button className="oc-btn" onClick={handleSave}>
            <Save size={13} /> Save
          </button>

          <button className="oc-btn oc-btn-primary" disabled={store.isRunning} onClick={store.executeActiveWorkflow}>
            <Play size={13} /> {store.isRunning ? 'Running...' : 'Execute'}
          </button>

          <button
            className={`oc-btn ${store.isAiSidebarOpen ? 'oc-btn-primary' : ''}`}
            onClick={() => store.setAiSidebarOpen(!store.isAiSidebarOpen)}
          >
            {store.isAiBuilding ? <Sparkles size={14} /> : <Bot size={14} />} Agent Chat
          </button>

          <button className="oc-btn oc-btn-ghost" onClick={() => store.setCommandPaletteOpen(true)} title="Command Palette (Ctrl+K)">
            <Command size={14} /> Ctrl+K
          </button>
          <button className="oc-btn oc-btn-ghost" onClick={() => store.setCredentialsOpen(true)} title="Credentials Vault">
            <KeyRound size={14} />
          </button>
          <button className="oc-btn oc-btn-ghost" onClick={() => store.setSettingsOpen(true)} title="Workflow Settings & $vars">
            <Settings size={14} />
          </button>
        </div>
      </header>

      <div className="oc-auto-workspace">
        <div
          className="oc-canvas-wrap"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
        >
          <ReactFlow
            nodes={store.nodes}
            edges={store.edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodesChange={store.onNodesChange}
            onEdgesChange={store.onEdgesChange}
            onConnect={store.onConnect}
            onPaneContextMenu={(e) => {
              e.preventDefault();
              setCtxMenu({ x: e.clientX, y: e.clientY });
            }}
            onNodeContextMenu={(e, node) => {
              e.preventDefault();
              setCtxMenu({ x: e.clientX, y: e.clientY, nodeId: node.id });
            }}
            onPaneClick={() => setCtxMenu(null)}
            snapToGrid
            snapGrid={[16, 16]}
            fitView
            deleteKeyCode={['Backspace', 'Delete']}
          >
            <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="#333333" />
            <Controls />
            <MiniMap nodeColor="#2dd4bf" maskColor="rgba(20, 20, 20, 0.7)" />
          </ReactFlow>

          <ExecutionHistoryDrawer />
        </div>

        {store.isAiSidebarOpen && <AgentBuilderSidebar />}
      </div>

      {/* Full Axoz Marketplace Modal */}
      <AxozMarketplaceModal />

      {/* 3-Pane Node Editor Modal */}
      <NodeInspectorModal />

      {/* n8n-Parity Modals */}
      <CommandPaletteModal />
      <CredentialsVaultModal />
      <WorkflowSettingsModal />

      <CanvasContextMenu menu={ctxMenu} onClose={() => setCtxMenu(null)} />
      <ToastBanner />
    </div>
  );
};

export const AutomationStudio: React.FC<AutomationStudioProps> = (props) => (
  <ReactFlowProvider>
    <AutomationStudioInner {...props} />
  </ReactFlowProvider>
);

export default AutomationStudio;
