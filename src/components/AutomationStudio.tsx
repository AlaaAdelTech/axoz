import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addEdge,
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeChangeset,
  type Node,
  type NodeChangeset,
} from '@xyflow/react';
import {
  AlertTriangle,
  Copy,
  Play,
  Plus,
  Power,
  Settings2,
  Trash2,
  Upload,
  Workflow,
} from 'lucide-react';
// Types inherited from the underlying OpenClaw host integration contract.
import type { OpenClawHostBridge } from '../adapters/openclawHostBridge';
import { useAutomationStore, type OpenClawThemeMode } from '../store/useAutomationStore';
import { getNodeDefinition } from '../registry/nodeRegistry';
import type { WorkflowEdgeDTO, WorkflowNodeDTO } from '../types/automation';
import { AutomationNode } from './nodes/AutomationNode';
import { StickyNoteNode } from './nodes/StickyNoteNode';
import { AutomationEdge } from './edges/AutomationEdge';
import { StudioTopBar } from './toolbar/StudioTopBar';
import { AddNodeDrawer } from './drawers/AddNodeDrawer';
import { ExecutionConsoleDrawer } from './drawers/ExecutionConsoleDrawer';
import { BottomRightDeck } from './canvas/BottomRightDeck';
import { AiCopilotSidebar } from '../features/copilot';
import { NodeInspectorModal } from './modals/NodeInspectorModal';
import { RegistryModal } from './modals/RegistryModal';
import { CommandPaletteModal } from './modals/CommandPaletteModal';
import { JsonTransferModal } from './modals/JsonTransferModal';

const NODE_TYPES = {
  automationNode: AutomationNode,
  stickyNote: StickyNoteNode,
};

const EDGE_TYPES = {
  automationEdge: AutomationEdge,
};

interface ContextMenuState {
  x: number;
  y: number;
  nodeId: string;
}

const StudioCanvasInner: React.FC = () => {
  const { screenToFlowPosition, setCenter, fitView } = useReactFlow();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const workflows = useAutomationStore((s) => s.workflows);
  const activeWorkflowId = useAutomationStore((s) => s.activeWorkflowId);
  const setNodes = useAutomationStore((s) => s.setNodes);
  const setEdges = useAutomationStore((s) => s.setEdges);
  const addNodeFromDef = useAutomationStore((s) => s.addNodeFromDef);
  const catalog = useAutomationStore((s) => s.catalog);
  const isCanvasLocked = useAutomationStore((s) => s.isCanvasLocked);
  const snapToGrid = useAutomationStore((s) => s.snapToGrid);
  const pendingFocusNodeId = useAutomationStore((s) => s.pendingFocusNodeId);
  const clearPendingFocusNode = useAutomationStore((s) => s.clearPendingFocusNode);
  const setInspectedNodeId = useAutomationStore((s) => s.setInspectedNodeId);
  const duplicateNode = useAutomationStore((s) => s.duplicateNode);
  const deleteNode = useAutomationStore((s) => s.deleteNode);
  const updateNodeData = useAutomationStore((s) => s.updateNodeData);
  const testSingleNode = useAutomationStore((s) => s.testSingleNode);
  const undo = useAutomationStore((s) => s.undo);
  const redo = useAutomationStore((s) => s.redo);
  const saveActiveWorkflow = useAutomationStore((s) => s.saveActiveWorkflow);
  const createWorkflow = useAutomationStore((s) => s.createWorkflow);
  const openJsonModal = useAutomationStore((s) => s.openJsonModal);
  const setUiFlag = useAutomationStore((s) => s.setUiFlag);

  const activeWorkflow = useMemo(
    () => workflows.find((w) => w.id === activeWorkflowId) ?? workflows[0],
    [workflows, activeWorkflowId]
  );

  // Focus camera smoothly when clicking a step in the Bottom-Right Deck or Console
  useEffect(() => {
    if (!pendingFocusNodeId || !activeWorkflow) return;
    const target = activeWorkflow.nodes.find((n) => n.id === pendingFocusNodeId);
    if (target) {
      setCenter(target.position.x + 126, target.position.y + 44, {
        zoom: 1.05,
        duration: 320,
      });
    }
    clearPendingFocusNode();
  }, [pendingFocusNodeId, activeWorkflow, setCenter, clearPendingFocusNode]);

  const copilotDock = useAutomationStore((s) => s.copilotDock);
  const copilotCollapsed = useAutomationStore((s) => s.copilotCollapsed);

  // Refit gently when switching workflows or changing Agent Builder dock/collapse layout
  useEffect(() => {
    const id = setTimeout(() => fitView({ padding: 0.22, duration: 240 }), 90);
    return () => clearTimeout(id);
  }, [activeWorkflowId, copilotDock, copilotCollapsed, fitView]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setUiFlag('isCommandPaletteOpen', true);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveActiveWorkflow();
        return;
      }
      if (inEditable) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo, saveActiveWorkflow, setUiFlag]);

  const rfNodes = useMemo(
    () => (activeWorkflow?.nodes ?? []) as unknown as Node[],
    [activeWorkflow?.nodes]
  );

  const rfEdges = useMemo<Edge[]>(
    () =>
      (activeWorkflow?.edges ?? []).map((e) => ({
        ...e,
        type: 'automationEdge',
      })) as unknown as Edge[],
    [activeWorkflow?.edges]
  );

  const onNodesChange = useCallback(
    (changes: NodeChangeset<Node>) => {
      const next = changes.applyTo(rfNodes) as unknown as WorkflowNodeDTO[];
      const hasRemoval = changes.getByType('remove').length > 0;
      setNodes(next, hasRemoval);
    },
    [rfNodes, setNodes]
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChangeset<Edge>) => {
      const next = changes.applyTo(rfEdges).map((edge) => ({
        id: edge.id,
        source: edge.source,
        sourceHandle: edge.sourceHandle,
        target: edge.target,
        targetHandle: edge.targetHandle,
        label: typeof edge.label === 'string' ? edge.label : undefined,
        data: edge.data as WorkflowEdgeDTO['data'],
      }));
      const hasRemoval = changes.getByType('remove').length > 0;
      setEdges(next, hasRemoval);
    },
    [rfEdges, setEdges]
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      const label =
        connection.sourceHandle === 'true'
          ? 'True'
          : connection.sourceHandle === 'false'
          ? 'False'
          : undefined;
      const merged = addEdge(
        {
          ...connection,
          id: `e_${Date.now().toString(36)}`,
          label,
        },
        rfEdges
      );
      setEdges(
        merged.map((edge) => ({
          id: edge.id,
          source: edge.source,
          sourceHandle: edge.sourceHandle,
          target: edge.target,
          targetHandle: edge.targetHandle,
          label: typeof edge.label === 'string' ? edge.label : undefined,
          data: edge.data as WorkflowEdgeDTO['data'],
        })),
        true
      );
    },
    [rfEdges, setEdges]
  );

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      // Drag-and-drop MIME type preserved to match AddNodeDrawer and the OpenClaw host contract.
      const nodeType = e.dataTransfer.getData('application/openclaw-node');
      if (!nodeType) return;
      const def = getNodeDefinition(nodeType, catalog);
      if (!def) return;
      const position = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      addNodeFromDef(def, position);
    },
    [catalog, screenToFlowPosition, addNodeFromDef]
  );

  const contextNode = contextMenu
    ? activeWorkflow?.nodes.find((n) => n.id === contextMenu.nodeId)
    : undefined;

  return (
    <div
      ref={wrapperRef}
      dir="ltr"
      data-testid="automation-canvas"
      className="relative h-full w-full flex-1 overflow-hidden bg-[var(--oc-bg-canvas)] transition-colors duration-200"
      onClick={() => setContextMenu(null)}
    >
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onNodeContextMenu={(e, node) => {
          e.preventDefault();
          setContextMenu({ x: e.clientX, y: e.clientY, nodeId: node.id });
        }}
        onPaneClick={() => setContextMenu(null)}
        nodesDraggable={!isCanvasLocked}
        nodesConnectable={!isCanvasLocked}
        snapToGrid={snapToGrid}
        snapGrid={[16, 16]}
        fitView
        fitViewOptions={{ padding: 0.28 }}
        minZoom={0.25}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={22}
          size={1.25}
          color="var(--oc-dot-grid)"
        />
        <BottomRightDeck />
      </ReactFlow>

      {/* Clean Empty Canvas State */}
      {(!activeWorkflow || rfNodes.length === 0) && (
        <div
          dir="rtl"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6"
        >
          <div className="pointer-events-auto flex max-w-[380px] flex-col items-center rounded-2xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-panel)]/92 px-6 py-7 text-center shadow-[var(--oc-shadow-lg)] backdrop-blur-md">
            <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--oc-accent-border)] bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]">
              <Workflow size={22} />
            </div>
            <h2 className="text-[15px] font-bold text-[var(--oc-text-primary)]">
              {!activeWorkflow ? 'لا توجد تدفقات بعد' : 'مساحة العمل فارغة'}
            </h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--oc-text-secondary)]">
              {!activeWorkflow
                ? 'ابدأ بإنشاء تدفق أتمتة فارغ جديد أو استورد تدفقاً أو مجلداً جاهزاً بصيغة JSON.'
                : 'أضف أول عقدة من مكتبة العقد للبدء في بناء مخطط الأتمتة الخاص بك.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {!activeWorkflow ? (
                <>
                  <button
                    type="button"
                    onClick={() => createWorkflow()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--oc-accent)] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[var(--oc-accent-hover)]"
                  >
                    <Plus size={14} />
                    <span>تدفق جديد</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openJsonModal('workflow')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] px-3.5 text-[12.5px] font-medium text-[var(--oc-text-primary)] transition-colors hover:border-[var(--oc-accent-border)] hover:text-[var(--oc-accent-bright)]"
                  >
                    <Upload size={13} />
                    <span>استيراد JSON</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setUiFlag('isNodeDrawerOpen', true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--oc-accent)] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[var(--oc-accent-hover)]"
                >
                  <Plus size={14} />
                  <span>إضافة أول عقدة</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Right-click Node Context Menu */}
      {contextMenu && contextNode && (
        <div
          dir="rtl"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
          className="oc-animate-in fixed z-50 flex min-w-[180px] flex-col gap-0.5 rounded-xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] p-1.5 shadow-[var(--oc-shadow-lg)]"
        >
          <button
            type="button"
            onClick={() => {
              setInspectedNodeId(contextNode.id);
              setContextMenu(null);
            }}
            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] text-[var(--oc-text-primary)] hover:bg-[var(--oc-bg-hover)]"
          >
            <Settings2 size={13} />
            <span>تعديل الإعدادات</span>
          </button>
          <button
            type="button"
            onClick={() => {
              testSingleNode(contextNode.id);
              setContextMenu(null);
            }}
            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] text-[var(--oc-text-primary)] hover:bg-[var(--oc-bg-hover)]"
          >
            <Play size={13} />
            <span>اختبار هذه الخطوة</span>
          </button>
          <button
            type="button"
            onClick={() => {
              duplicateNode(contextNode.id);
              setContextMenu(null);
            }}
            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] text-[var(--oc-text-primary)] hover:bg-[var(--oc-bg-hover)]"
          >
            <Copy size={13} />
            <span>تكرار</span>
          </button>
          <button
            type="button"
            onClick={() => {
              updateNodeData(
                contextNode.id,
                { disabled: !contextNode.data.disabled },
                true
              );
              setContextMenu(null);
            }}
            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] text-[var(--oc-text-primary)] hover:bg-[var(--oc-bg-hover)]"
          >
            <Power size={13} />
            <span>{contextNode.data.disabled ? 'تفعيل' : 'تعطيل'}</span>
          </button>
          <div className="my-1 h-px bg-[var(--oc-border-subtle)]" />
          <button
            type="button"
            onClick={() => {
              deleteNode(contextNode.id);
              setContextMenu(null);
            }}
            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] text-[#ef4444] hover:bg-[#dc2626]/15 hover:text-[#dc2626]"
          >
            <Trash2 size={13} />
            <span>حذف العقدة</span>
          </button>
        </div>
      )}
    </div>
  );
};

export interface AutomationStudioProps {
  /**
   * Optional OpenClaw Host Integration Adapter (underlying runtime powering Axoz).
   * Omit in standalone frontend mode to use the default localStorage adapter.
   */
  hostBridge?: OpenClawHostBridge;
  /**
   * Optional Host-driven theme mode (bound to the underlying OpenClaw theme contract).
   * Pass from the OpenClaw host so Axoz adapts automatically when themes switch.
   */
  theme?: OpenClawThemeMode;
}

export const AutomationStudio: React.FC<AutomationStudioProps> = ({ hostBridge, theme }) => {
  const init = useAutomationStore((s) => s.init);
  const toast = useAutomationStore((s) => s.toast);
  const themeMode = useAutomationStore((s) => s.themeMode);
  const setThemeMode = useAutomationStore((s) => s.setThemeMode);
  const copilotDock = useAutomationStore((s) => s.copilotDock);
  const workflows = useAutomationStore((s) => s.workflows);
  const folders = useAutomationStore((s) => s.folders);
  const confirmDeleteWorkflowId = useAutomationStore((s) => s.confirmDeleteWorkflowId);
  const setConfirmDeleteWorkflowId = useAutomationStore((s) => s.setConfirmDeleteWorkflowId);
  const deleteWorkflow = useAutomationStore((s) => s.deleteWorkflow);
  const confirmDeleteFolderId = useAutomationStore((s) => s.confirmDeleteFolderId);
  const setConfirmDeleteFolderId = useAutomationStore((s) => s.setConfirmDeleteFolderId);
  const deleteFolder = useAutomationStore((s) => s.deleteFolder);

  useEffect(() => {
    init(hostBridge);
  }, [init, hostBridge]);

  useEffect(() => {
    if (theme) {
      setThemeMode(theme);
    }
  }, [theme, setThemeMode]);

  const workflowToDelete = confirmDeleteWorkflowId
    ? workflows.find((w) => w.id === confirmDeleteWorkflowId)
    : null;
  const folderToDelete = confirmDeleteFolderId
    ? folders.find((f) => f.id === confirmDeleteFolderId)
    : null;

  return (
    <div
      data-oc-theme={themeMode}
      className="oc-auto-root relative flex h-screen w-screen flex-col overflow-hidden bg-[var(--oc-bg-canvas)] text-[var(--oc-text-primary)]"
    >
      <StudioTopBar />

      <div dir="rtl" className="flex min-h-0 flex-1 overflow-hidden">
        {/* RTL Start (Right Edge): Copilot when docked right */}
        {copilotDock === 'right' && <AiCopilotSidebar />}

        {/* Add Nodes Drawer when open */}
        <AddNodeDrawer />

        {/* Center: Workflow Canvas + Bottom Execution Console */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <ReactFlowProvider>
            <StudioCanvasInner />
          </ReactFlowProvider>
          <ExecutionConsoleDrawer />
        </main>

        {/* RTL End (Left Edge): Copilot when docked left (default) */}
        {copilotDock === 'left' && <AiCopilotSidebar />}
      </div>

      {/* Floating Detachable Copilot Window */}
      {copilotDock === 'floating' && <AiCopilotSidebar />}

      {/* Modals */}
      <NodeInspectorModal />
      <RegistryModal />
      <CommandPaletteModal />
      <JsonTransferModal />

      {/* In-app Workflow Delete Confirmation Modal (never window.confirm) */}
      {workflowToDelete && (
        <div
          dir="rtl"
          role="alertdialog"
          aria-modal="true"
          data-testid="confirm-delete-modal"
          aria-labelledby="oc-del-title"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setConfirmDeleteWorkflowId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="oc-animate-in w-full max-w-[390px] rounded-2xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-panel)] p-5 shadow-[var(--oc-shadow-lg)]"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#dc2626]/15 text-[#ef4444]">
                <AlertTriangle size={18} />
              </div>
              <div className="min-w-0">
                <h3
                  id="oc-del-title"
                  className="text-[14px] font-semibold text-[var(--oc-text-primary)]"
                >
                  تأكيد حذف التدفق
                </h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--oc-text-secondary)]">
                  هل أنت متأكد من حذف التدفق{' '}
                  <strong className="text-[var(--oc-text-primary)]">
                    "{workflowToDelete.name}"
                  </strong>
                  ؟ لا يمكن التراجع عن هذا الإجراء.
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteWorkflowId(null)}
                className="h-8 rounded-lg border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] px-3.5 text-[12px] font-medium text-[var(--oc-text-primary)] hover:bg-[var(--oc-bg-hover)]"
              >
                إلغاء
              </button>
              <button
                type="button"
                data-testid="confirm-delete-btn"
                onClick={() => {
                  deleteWorkflow(workflowToDelete.id);
                  setConfirmDeleteWorkflowId(null);
                }}
                className="h-8 rounded-lg bg-[#dc2626] px-4 text-[12px] font-semibold text-white hover:bg-[#b91c1c]"
              >
                حذف نهائي
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-app Folder Delete Confirmation Modal */}
      {folderToDelete && (
        <div
          dir="rtl"
          role="alertdialog"
          aria-modal="true"
          data-testid="confirm-delete-folder-modal"
          aria-labelledby="oc-del-folder-title"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setConfirmDeleteFolderId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="oc-animate-in w-full max-w-[390px] rounded-2xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-panel)] p-5 shadow-[var(--oc-shadow-lg)]"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#d97706]/15 text-[#f59e0b]">
                <AlertTriangle size={18} />
              </div>
              <div className="min-w-0">
                <h3
                  id="oc-del-folder-title"
                  className="text-[14px] font-semibold text-[var(--oc-text-primary)]"
                >
                  تأكيد حذف المجلد
                </h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--oc-text-secondary)]">
                  سيتم حذف المجلد{' '}
                  <strong className="text-[var(--oc-text-primary)]">
                    "{folderToDelete.name}"
                  </strong>{' '}
                  فقط، وستبقى جميع التدفقات الموجودة بداخله محفوظة في القائمة الرئيسية.
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteFolderId(null)}
                className="h-8 rounded-lg border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] px-3.5 text-[12px] font-medium text-[var(--oc-text-primary)] hover:bg-[var(--oc-bg-hover)]"
              >
                إلغاء
              </button>
              <button
                type="button"
                data-testid="confirm-delete-folder-btn"
                onClick={() => {
                  deleteFolder(folderToDelete.id);
                  setConfirmDeleteFolderId(null);
                }}
                className="h-8 rounded-lg bg-[#dc2626] px-4 text-[12px] font-semibold text-white hover:bg-[#b91c1c]"
              >
                حذف المجلد
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transient Feedback Toast */}
      {toast && (
        <div
          dir="rtl"
          role="status"
          aria-live="polite"
          className={`oc-animate-in pointer-events-none fixed top-[66px] left-1/2 z-[75] -translate-x-1/2 rounded-xl border px-4 py-2 text-[12px] font-medium shadow-[var(--oc-shadow-lg)] ${
            toast.tone === 'success'
              ? 'border-[#16a34a]/50 bg-[#17281e] text-[#86efac]'
              : toast.tone === 'error'
              ? 'border-[#dc2626]/50 bg-[#2a1719] text-[#fca5a5]'
              : 'border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] text-[var(--oc-text-primary)]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};
