/**
 * @file src/store/useAutomationStore.ts
 * @description Centralized Zustand store for Axoz Automation Studio (built on the OpenClaw host contract) with:
 *   - Multi-workflow management + localStorage persistence
 *   - 30-step Undo/Redo snapshot history
 *   - Unified dynamic Node Registry (Core + Axoz Extensions + MCP Tools)
 *   - Live Execution Monitor & Step Replay state
 *   - UI modal/drawer/selection coordination
 */

import { create } from 'zustand';
import {
  DEFAULT_NODE_SETTINGS,
  type ExecutionRunRecord,
  type ExecutionStepLog,
  type MarketplaceExtension,
  type McpServerDefinition,
  type NodeDefinition,
  type NodeExecutionStatus,
  type OpenClawAgent,
  type WorkflowDocument,
  type WorkflowEdgeDTO,
  type WorkflowFolder,
  type WorkflowNodeDTO,
} from '../types/automation';
import type { ParsedImportedWorkflow } from '../utils/workflowFolders';
import {
  createStandaloneHostBridge,
  ensureCleanStart,
  loadPersistedWorkflows,
  persistAllWorkflows,
  type OpenClawHostBridge,
} from '../adapters/openclawHostBridge';
import { buildUnifiedNodeCatalog, getNodeDefinition } from '../registry/nodeRegistry';
import { autoLayoutWorkflow } from '../engine/dagLayout';
import { runDagSimulation } from '../engine/dagRunner';

interface GraphSnapshot {
  nodes: WorkflowNodeDTO[];
  edges: WorkflowEdgeDTO[];
}

// Theme identifier type & 'openclaw' default key are preserved for OpenClaw host CSS/token compatibility.
export type OpenClawThemeMode = 'openclaw' | 'obsidian' | 'slate' | 'midnight' | 'nord' | 'light';
export type CopilotDockMode = 'left' | 'right' | 'floating';
export type LayoutDirection = 'LR' | 'TB';

// localStorage keys retained for compatibility with existing OpenClaw host deployments.
const PREFS_STORAGE_KEY = 'openclaw.automation.prefs.v2';
const CUSTOM_NODES_STORAGE_KEY = 'openclaw.automation.customNodes.v1';
const CUSTOM_MCP_STORAGE_KEY = 'openclaw.automation.customMcp.v1';
const FOLDERS_STORAGE_KEY = 'openclaw.automation.folders.v1';

// Run once before initial storage reads to purge legacy pre-seeded demo records.
ensureCleanStart();

interface StudioPrefs {
  themeMode: OpenClawThemeMode;
  copilotDock: CopilotDockMode;
  copilotWidth: number;
  copilotCollapsed: boolean;
  layoutDirection: LayoutDirection;
}

const DEFAULT_PREFS: StudioPrefs = {
  themeMode: 'openclaw', // Underlying OpenClaw default token set displayed as "Axoz (الافتراضية)"
  copilotDock: 'left',
  copilotWidth: 368,
  copilotCollapsed: false,
  layoutDirection: 'LR',
};

const VALID_THEMES: OpenClawThemeMode[] = ['openclaw', 'obsidian', 'slate', 'midnight', 'nord', 'light'];

function loadStudioPrefs(): StudioPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<StudioPrefs>;
    const themeMode: OpenClawThemeMode =
      parsed.themeMode && VALID_THEMES.includes(parsed.themeMode)
        ? parsed.themeMode
        : DEFAULT_PREFS.themeMode;
    const copilotDock: CopilotDockMode =
      parsed.copilotDock === 'left' || parsed.copilotDock === 'right' || parsed.copilotDock === 'floating'
        ? parsed.copilotDock
        : DEFAULT_PREFS.copilotDock;
    const copilotWidth =
      typeof parsed.copilotWidth === 'number'
        ? Math.min(620, Math.max(300, Math.round(parsed.copilotWidth)))
        : DEFAULT_PREFS.copilotWidth;
    const layoutDirection: LayoutDirection =
      parsed.layoutDirection === 'TB' || parsed.layoutDirection === 'LR'
        ? parsed.layoutDirection
        : DEFAULT_PREFS.layoutDirection;
    return {
      themeMode,
      copilotDock,
      copilotWidth,
      copilotCollapsed: Boolean(parsed.copilotCollapsed),
      layoutDirection,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function saveStudioPrefs(prefs: StudioPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

function loadCustomNodes(): NodeDefinition[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_NODES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as NodeDefinition[]) : [];
  } catch {
    return [];
  }
}

function saveCustomNodes(list: NodeDefinition[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_NODES_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

function loadCustomMcpServers(): McpServerDefinition[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_MCP_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as McpServerDefinition[]) : [];
  } catch {
    return [];
  }
}

function saveCustomMcpServers(list: McpServerDefinition[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_MCP_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

function loadWorkflowFolders(): WorkflowFolder[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FOLDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WorkflowFolder[]) : [];
  } catch {
    return [];
  }
}

function saveWorkflowFolders(folders: WorkflowFolder[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FOLDERS_STORAGE_KEY, JSON.stringify(folders));
  } catch {
    // Ignore storage quota errors
  }
}

export interface ToastNotice {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
}

export interface AutomationState {
  hostBridge: OpenClawHostBridge;
  workflows: WorkflowDocument[];
  folders: WorkflowFolder[];
  activeWorkflowId: string;
  past: GraphSnapshot[];
  future: GraphSnapshot[];
  clipboardNode: WorkflowNodeDTO | null;

  // Dynamic host data sourced from the underlying OpenClaw Host Bridge
  agents: OpenClawAgent[];
  extensions: MarketplaceExtension[];
  mcpServers: McpServerDefinition[];
  customNodeDefs: NodeDefinition[];
  catalog: NodeDefinition[];

  // Execution State
  isExecuting: boolean;
  abortRequested: boolean;
  executionHistory: ExecutionRunRecord[];
  activeRunId: string | null;
  focusedStepNodeId: string | null;
  isReplaying: boolean;

  // UI Visibility & Host-Adaptive Preferences
  isNodeDrawerOpen: boolean;
  isCopilotOpen: boolean;
  isRegistryOpen: boolean;
  isCommandPaletteOpen: boolean;
  isJsonModalOpen: boolean;
  isExecutionConsoleOpen: boolean;
  isCanvasLocked: boolean;
  snapToGrid: boolean;
  themeMode: OpenClawThemeMode;
  copilotDock: CopilotDockMode;
  copilotWidth: number;
  copilotCollapsed: boolean;
  layoutDirection: LayoutDirection;
  confirmDeleteWorkflowId: string | null;
  confirmDeleteFolderId: string | null;
  jsonModalMode: 'workflow' | 'folder';
  jsonModalTargetFolderId: string | null;
  inspectedNodeId: string | null;
  pendingFocusNodeId: string | null;
  toast: ToastNotice | null;

  // Actions
  init: (customBridge?: OpenClawHostBridge) => Promise<void>;
  getActiveWorkflow: () => WorkflowDocument | undefined;
  setActiveWorkflow: (id: string) => void;
  createWorkflow: (name?: string, folderId?: string | null) => void;
  duplicateWorkflow: (id: string) => void;
  deleteWorkflow: (id: string) => void;
  renameActiveWorkflow: (name: string) => void;
  toggleActiveWorkflowEnabled: () => void;
  saveActiveWorkflow: () => Promise<void>;
  importWorkflowJson: (
    name: string | undefined,
    nodes: WorkflowNodeDTO[],
    edges: WorkflowEdgeDTO[],
    options?: { createNew?: boolean; folderId?: string | null }
  ) => void;

  // Folder Management & Bulk Import
  createFolder: (name: string, color?: string) => WorkflowFolder | null;
  renameFolder: (folderId: string, name: string) => void;
  toggleFolderCollapsed: (folderId: string) => void;
  deleteFolder: (folderId: string) => void;
  moveWorkflowToFolder: (workflowId: string, folderId: string | null) => void;
  importFolderWorkflows: (
    folderName: string,
    workflows: ParsedImportedWorkflow[],
    folderColor?: string
  ) => WorkflowFolder | null;
  openJsonModal: (mode: 'workflow' | 'folder', targetFolderId?: string | null) => void;

  // Graph mutations (with undo/redo snapshots)
  pushSnapshot: () => void;
  undo: () => void;
  redo: () => void;
  setNodes: (nodes: WorkflowNodeDTO[], recordHistory?: boolean) => void;
  setEdges: (edges: WorkflowEdgeDTO[], recordHistory?: boolean) => void;
  addNodeFromDef: (def: NodeDefinition, position?: { x: number; y: number }, connectFrom?: { sourceId: string; sourceHandle?: string }) => WorkflowNodeDTO;
  addStickyNote: (position?: { x: number; y: number }) => void;
  updateNodeData: (nodeId: string, patch: Partial<WorkflowNodeDTO['data']>, recordHistory?: boolean) => void;
  deleteNode: (nodeId: string) => void;
  duplicateNode: (nodeId: string) => void;
  copyNode: (nodeId: string) => void;
  pasteNode: () => void;
  deleteEdge: (edgeId: string) => void;
  insertNodeBetweenEdge: (edgeId: string, def: NodeDefinition) => void;
  applyAutoLayout: (direction?: 'LR' | 'TB') => void;
  clearRuntimeStatuses: () => void;

  // Registry / Host / Developer updates
  toggleExtensionInstall: (extensionId: string) => Promise<void>;
  toggleMcpServerConnection: (serverId: string) => Promise<void>;
  addCustomNodeDef: (def: NodeDefinition) => void;
  deleteCustomNodeDef: (type: string) => void;
  addCustomMcpServer: (server: McpServerDefinition) => void;

  // Execution Actions
  runWorkflow: (trigger?: ExecutionRunRecord['trigger']) => Promise<void>;
  stopWorkflow: () => void;
  testSingleNode: (nodeId: string) => Promise<void>;
  replayRun: (runId: string) => Promise<void>;
  selectRunRecord: (runId: string) => void;
  focusNodeOnCanvas: (nodeId: string) => void;
  clearPendingFocusNode: () => void;

  // UI toggles
  setUiFlag: (
    key:
      | 'isNodeDrawerOpen'
      | 'isCopilotOpen'
      | 'isRegistryOpen'
      | 'isCommandPaletteOpen'
      | 'isJsonModalOpen'
      | 'isExecutionConsoleOpen'
      | 'isCanvasLocked'
      | 'snapToGrid',
    value: boolean
  ) => void;
  setThemeMode: (mode: OpenClawThemeMode) => void;
  setCopilotDock: (dock: CopilotDockMode) => void;
  setCopilotWidth: (width: number) => void;
  setCopilotCollapsed: (collapsed: boolean) => void;
  setLayoutDirection: (dir: LayoutDirection) => void;
  setConfirmDeleteWorkflowId: (id: string | null) => void;
  setConfirmDeleteFolderId: (id: string | null) => void;
  setInspectedNodeId: (nodeId: string | null) => void;
  showToast: (message: string, tone?: ToastNotice['tone']) => void;
  dismissToast: () => void;
}

const MAX_HISTORY = 30;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

function cloneGraph(wf: WorkflowDocument): GraphSnapshot {
  return {
    nodes: JSON.parse(JSON.stringify(wf.nodes)),
    edges: JSON.parse(JSON.stringify(wf.edges)),
  };
}

function makeInitialWorkflows(): WorkflowDocument[] {
  const persisted = typeof window !== 'undefined' ? loadPersistedWorkflows() : null;
  return persisted ?? [];
}

export const useAutomationStore = create<AutomationState>((set, get) => ({
  hostBridge: createStandaloneHostBridge(),
  workflows: [],
  folders: loadWorkflowFolders(),
  activeWorkflowId: '',
  past: [],
  future: [],
  clipboardNode: null,

  agents: [],
  extensions: [],
  mcpServers: [],
  customNodeDefs: loadCustomNodes(),
  catalog: buildUnifiedNodeCatalog([], [], loadCustomNodes()),

  isExecuting: false,
  abortRequested: false,
  executionHistory: [],
  activeRunId: null,
  focusedStepNodeId: null,
  isReplaying: false,

  isNodeDrawerOpen: false,
  isCopilotOpen: true,
  isRegistryOpen: false,
  isCommandPaletteOpen: false,
  isJsonModalOpen: false,
  isExecutionConsoleOpen: false,
  isCanvasLocked: false,
  snapToGrid: true,
  themeMode: loadStudioPrefs().themeMode,
  copilotDock: loadStudioPrefs().copilotDock,
  copilotWidth: loadStudioPrefs().copilotWidth,
  copilotCollapsed: loadStudioPrefs().copilotCollapsed,
  layoutDirection: loadStudioPrefs().layoutDirection,
  confirmDeleteWorkflowId: null,
  confirmDeleteFolderId: null,
  jsonModalMode: 'workflow',
  jsonModalTargetFolderId: null,
  inspectedNodeId: null,
  pendingFocusNodeId: null,
  toast: null,

  async init(customBridge) {
    const bridge = customBridge ?? createStandaloneHostBridge();
    const initialWorkflows = customBridge ? [] : makeInitialWorkflows();

    const [agents, extensions, hostMcpServers] = await Promise.all([
      bridge.getAgents(),
      bridge.getMarketplaceExtensions(),
      bridge.getMcpServers(),
    ]);
    const customNodes = loadCustomNodes();
    const customMcp = loadCustomMcpServers();
    const mcpServers = [...hostMcpServers, ...customMcp];
    const catalog = buildUnifiedNodeCatalog(extensions, mcpServers, customNodes);

    set({
      hostBridge: bridge,
      workflows: initialWorkflows,
      activeWorkflowId: initialWorkflows[0]?.id ?? '',
      agents,
      extensions,
      mcpServers,
      customNodeDefs: customNodes,
      catalog,
    });
  },

  getActiveWorkflow() {
    const { workflows, activeWorkflowId } = get();
    return workflows.find((w) => w.id === activeWorkflowId) ?? workflows[0];
  },

  setActiveWorkflow(id) {
    set({
      activeWorkflowId: id,
      past: [],
      future: [],
      inspectedNodeId: null,
      focusedStepNodeId: null,
    });
  },

  createWorkflow(name, folderId = null) {
    const now = new Date().toISOString();
    const id = `wf_${Date.now().toString(36)}`;
    const nextWf: WorkflowDocument = {
      id,
      name: name?.trim() || `تدفق جديد ${get().workflows.length + 1}`,
      description: '',
      active: false,
      version: 1,
      tags: [],
      createdAt: now,
      updatedAt: now,
      nodes: [],
      edges: [],
      folderId: folderId ?? null,
      defaultAgentId: get().agents[0]?.id,
    };
    const nextList = [nextWf, ...get().workflows];
    persistAllWorkflows(nextList);
    set({
      workflows: nextList,
      activeWorkflowId: id,
      past: [],
      future: [],
      inspectedNodeId: null,
    });
    get().showToast(`تم إنشاء "${nextWf.name}"`, 'success');
  },

  duplicateWorkflow(id) {
    const src = get().workflows.find((w) => w.id === id);
    if (!src) return;
    const now = new Date().toISOString();
    const copy: WorkflowDocument = {
      ...JSON.parse(JSON.stringify(src)),
      id: `wf_${Date.now().toString(36)}`,
      name: `${src.name} (نسخة)`,
      active: false,
      createdAt: now,
      updatedAt: now,
    };
    const nextList = [copy, ...get().workflows];
    persistAllWorkflows(nextList);
    set({ workflows: nextList, activeWorkflowId: copy.id, past: [], future: [] });
    get().showToast('تم نسخ التدفق', 'success');
  },

  deleteWorkflow(id) {
    const { workflows, activeWorkflowId } = get();
    const nextList = workflows.filter((w) => w.id !== id);
    persistAllWorkflows(nextList);
    set({
      workflows: nextList,
      activeWorkflowId: activeWorkflowId === id ? (nextList[0]?.id ?? '') : activeWorkflowId,
      past: [],
      future: [],
      inspectedNodeId: null,
      focusedStepNodeId: null,
    });
    get().showToast('تم حذف التدفق', 'info');
  },

  renameActiveWorkflow(name) {
    const active = get().getActiveWorkflow();
    if (!active) return;
    const nextList = get().workflows.map((w) =>
      w.id === active.id ? { ...w, name, updatedAt: new Date().toISOString() } : w
    );
    persistAllWorkflows(nextList);
    set({ workflows: nextList });
  },

  toggleActiveWorkflowEnabled() {
    const active = get().getActiveWorkflow();
    if (!active) {
      get().showToast('أنشئ تدفقاً أولاً', 'info');
      return;
    }
    const nextState = !active.active;
    const nextList = get().workflows.map((w) =>
      w.id === active.id
        ? { ...w, active: nextState, updatedAt: new Date().toISOString() }
        : w
    );
    persistAllWorkflows(nextList);
    set({ workflows: nextList });
    get().showToast(
      nextState ? 'تم تفعيل التدفق' : 'تم إيقاف التدفق',
      nextState ? 'success' : 'info'
    );
  },

  async saveActiveWorkflow() {
    const active = get().getActiveWorkflow();
    if (!active) {
      get().showToast('لا يوجد تدفق نشط للحفظ', 'info');
      return;
    }
    const result = await get().hostBridge.onSaveWorkflow(active);
    if (result.ok) {
      const nextList = get().workflows.map((w) =>
        w.id === active.id ? { ...w, updatedAt: result.savedAt } : w
      );
      set({ workflows: nextList });
      get().showToast('تم حفظ التدفق بنجاح', 'success');
    } else {
      get().showToast('تعذّر حفظ التدفق', 'error');
    }
  },

  importWorkflowJson(name, nodes, edges, options) {
    const now = new Date().toISOString();
    const active = get().getActiveWorkflow();
    if (options?.createNew || !active) {
      const id = `wf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const nextWf: WorkflowDocument = {
        id,
        name: name?.trim() || `تدفق مستورد ${get().workflows.length + 1}`,
        description: '',
        active: false,
        version: 1,
        tags: ['مستورد'],
        createdAt: now,
        updatedAt: now,
        nodes,
        edges,
        folderId: options?.folderId ?? null,
        defaultAgentId: get().agents[0]?.id,
      };
      const nextList = [nextWf, ...get().workflows];
      persistAllWorkflows(nextList);
      set({
        workflows: nextList,
        activeWorkflowId: id,
        past: [],
        future: [],
        inspectedNodeId: null,
      });
      get().showToast(`تم استيراد "${nextWf.name}" كتدفق جديد`, 'success');
      return;
    }
    get().pushSnapshot();
    const nextList = get().workflows.map((w) =>
      w.id === active.id
        ? {
            ...w,
            name: name ?? w.name,
            nodes,
            edges,
            folderId: options && 'folderId' in options ? options.folderId : w.folderId,
            updatedAt: now,
          }
        : w
    );
    persistAllWorkflows(nextList);
    set({ workflows: nextList });
    get().showToast('تم استيراد مخطط JSON بنجاح', 'success');
  },

  createFolder(name, color = '#14866d') {
    const cleanName = name.trim();
    if (!cleanName) return null;
    const now = new Date().toISOString();
    const folder: WorkflowFolder = {
      id: `fld_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name: cleanName,
      color,
      collapsed: false,
      createdAt: now,
      updatedAt: now,
    };
    const nextFolders = [folder, ...get().folders];
    saveWorkflowFolders(nextFolders);
    set({ folders: nextFolders });
    get().showToast(`تم إنشاء مجلد "${cleanName}"`, 'success');
    return folder;
  },

  renameFolder(folderId, name) {
    const cleanName = name.trim();
    if (!cleanName) return;
    const nextFolders = get().folders.map((f) =>
      f.id === folderId ? { ...f, name: cleanName, updatedAt: new Date().toISOString() } : f
    );
    saveWorkflowFolders(nextFolders);
    set({ folders: nextFolders });
  },

  toggleFolderCollapsed(folderId) {
    const nextFolders = get().folders.map((f) =>
      f.id === folderId ? { ...f, collapsed: !f.collapsed } : f
    );
    saveWorkflowFolders(nextFolders);
    set({ folders: nextFolders });
  },

  deleteFolder(folderId) {
    const nextFolders = get().folders.filter((f) => f.id !== folderId);
    const nextWorkflows = get().workflows.map((w) =>
      w.folderId === folderId ? { ...w, folderId: null } : w
    );
    saveWorkflowFolders(nextFolders);
    persistAllWorkflows(nextWorkflows);
    set({ folders: nextFolders, workflows: nextWorkflows });
    get().showToast('تم حذف المجلد ونقل تدفقاته إلى الرئيسية', 'info');
  },

  moveWorkflowToFolder(workflowId, folderId) {
    const nextWorkflows = get().workflows.map((w) =>
      w.id === workflowId
        ? { ...w, folderId, updatedAt: new Date().toISOString() }
        : w
    );
    persistAllWorkflows(nextWorkflows);
    set({ workflows: nextWorkflows });
    const targetName = folderId
      ? get().folders.find((f) => f.id === folderId)?.name
      : null;
    get().showToast(
      targetName ? `تم نقل التدفق إلى "${targetName}"` : 'تم إرجاع التدفق إلى بدون مجلد',
      'success'
    );
  },

  importFolderWorkflows(folderName, importedList, folderColor = '#14866d') {
    if (importedList.length === 0) return null;
    const now = new Date().toISOString();
    const cleanName = folderName.trim() || 'فولدر مستورد';
    const folder: WorkflowFolder = {
      id: `fld_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name: cleanName,
      color: folderColor,
      collapsed: false,
      createdAt: now,
      updatedAt: now,
    };
    const defaultAgentId = get().agents[0]?.id;
    const createdWorkflows: WorkflowDocument[] = importedList.map((item, idx) => ({
      id: `wf_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      name: item.name || `تدفق مستورد ${idx + 1}`,
      description: item.description ?? 'تم استيراده ضمن مجلد.',
      active: Boolean(item.active),
      version: 1,
      tags: item.tags && item.tags.length > 0 ? item.tags : ['مستورد'],
      createdAt: now,
      updatedAt: now,
      nodes: item.nodes,
      edges: item.edges,
      folderId: folder.id,
      defaultAgentId,
    }));

    const nextFolders = [folder, ...get().folders];
    const nextWorkflows = [...createdWorkflows, ...get().workflows];
    saveWorkflowFolders(nextFolders);
    persistAllWorkflows(nextWorkflows);
    set({
      folders: nextFolders,
      workflows: nextWorkflows,
      activeWorkflowId: createdWorkflows[0].id,
      past: [],
      future: [],
      inspectedNodeId: null,
    });
    get().showToast(
      `تم استيراد مجلد "${cleanName}" (${createdWorkflows.length} تدفق)`,
      'success'
    );
    return folder;
  },

  openJsonModal(mode, targetFolderId = null) {
    set({
      isJsonModalOpen: true,
      jsonModalMode: mode,
      jsonModalTargetFolderId: targetFolderId,
    });
  },

  pushSnapshot() {
    const active = get().getActiveWorkflow();
    if (!active) return;
    const nextPast = [...get().past, cloneGraph(active)].slice(-MAX_HISTORY);
    set({ past: nextPast, future: [] });
  },

  undo() {
    const { past, future, activeWorkflowId, workflows } = get();
    const current = get().getActiveWorkflow();
    if (past.length === 0 || !current) return;
    const previous = past[past.length - 1];
    const nextList = workflows.map((w) =>
      w.id === activeWorkflowId
        ? { ...w, nodes: previous.nodes, edges: previous.edges }
        : w
    );
    persistAllWorkflows(nextList);
    set({
      workflows: nextList,
      past: past.slice(0, -1),
      future: [cloneGraph(current), ...future].slice(0, MAX_HISTORY),
    });
  },

  redo() {
    const { past, future, activeWorkflowId, workflows } = get();
    const current = get().getActiveWorkflow();
    if (future.length === 0 || !current) return;
    const nextSnap = future[0];
    const nextList = workflows.map((w) =>
      w.id === activeWorkflowId
        ? { ...w, nodes: nextSnap.nodes, edges: nextSnap.edges }
        : w
    );
    persistAllWorkflows(nextList);
    set({
      workflows: nextList,
      past: [...past, cloneGraph(current)].slice(-MAX_HISTORY),
      future: future.slice(1),
    });
  },

  setNodes(nodes, recordHistory = false) {
    const active = get().getActiveWorkflow();
    if (!active) return;
    if (recordHistory) get().pushSnapshot();
    const nextList = get().workflows.map((w) =>
      w.id === active.id ? { ...w, nodes } : w
    );
    persistAllWorkflows(nextList);
    set({ workflows: nextList });
  },

  setEdges(edges, recordHistory = false) {
    const active = get().getActiveWorkflow();
    if (!active) return;
    if (recordHistory) get().pushSnapshot();
    const nextList = get().workflows.map((w) =>
      w.id === active.id ? { ...w, edges } : w
    );
    persistAllWorkflows(nextList);
    set({ workflows: nextList });
  },

  addNodeFromDef(def, position, connectFrom) {
    let active = get().getActiveWorkflow();
    if (!active) {
      get().createWorkflow();
      active = get().getActiveWorkflow()!;
    }
    get().pushSnapshot();
    const count = active.nodes.filter((n) => n.type !== 'stickyNote').length;
    const fallbackPos = {
      x: 160 + (count % 5) * 260,
      y: 160 + Math.floor(count / 5) * 140,
    };

    const newNode: WorkflowNodeDTO = {
      id: `n_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`,
      type: 'automationNode',
      position: position ?? fallbackPos,
      data: {
        label: def.name,
        nodeType: def.type,
        params: JSON.parse(JSON.stringify(def.defaultParams)),
        settings: { ...DEFAULT_NODE_SETTINGS },
      },
    };

    const nextEdges = [...active.edges];
    if (connectFrom) {
      nextEdges.push({
        id: `e_${Date.now().toString(36)}`,
        source: connectFrom.sourceId,
        sourceHandle: connectFrom.sourceHandle ?? 'out',
        target: newNode.id,
        targetHandle: 'in',
        label:
          connectFrom.sourceHandle === 'true'
            ? 'True'
            : connectFrom.sourceHandle === 'false'
            ? 'False'
            : undefined,
      });
    }

    const nextList = get().workflows.map((w) =>
      w.id === active.id
        ? {
            ...w,
            nodes: [...w.nodes, newNode],
            edges: nextEdges,
            updatedAt: new Date().toISOString(),
          }
        : w
    );
    persistAllWorkflows(nextList);
    set({ workflows: nextList });
    return newNode;
  },

  addStickyNote(position) {
    let active = get().getActiveWorkflow();
    if (!active) {
      get().createWorkflow();
      active = get().getActiveWorkflow()!;
    }
    get().pushSnapshot();
    const existingNotes = active.nodes.filter((n) => n.type === 'stickyNote').length;
    const flowNodes = active.nodes.filter((n) => n.type !== 'stickyNote');
    const minY = flowNodes.length > 0 ? Math.min(...flowNodes.map((n) => n.position.y)) : 140;
    const smartPos = {
      x: 240 + (existingNotes % 3) * 280,
      y: Math.max(-180, minY - 175) + Math.floor(existingNotes / 3) * 40,
    };
    const note: WorkflowNodeDTO = {
      id: `note_${Date.now().toString(36)}`,
      type: 'stickyNote',
      position: position ?? smartPos,
      data: {
        label: 'ملاحظة',
        nodeType: 'stickyNote',
        params: {},
        settings: { ...DEFAULT_NODE_SETTINGS },
        noteTitle: 'ملاحظة هندسية',
        noteText: 'أضف ملاحظة توضيحية حول منطق هذا القسم...',
        noteTone: 'amber',
        noteCollapsed: false,
      },
    };
    const nextList = get().workflows.map((w) =>
      w.id === active.id ? { ...w, nodes: [...w.nodes, note] } : w
    );
    persistAllWorkflows(nextList);
    set({ workflows: nextList });
  },

  updateNodeData(nodeId, patch, recordHistory = false) {
    if (recordHistory) get().pushSnapshot();
    const activeId = get().activeWorkflowId;
    const nextList = get().workflows.map((w) => {
      if (w.id !== activeId) return w;
      return {
        ...w,
        nodes: w.nodes.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n
        ),
      };
    });
    persistAllWorkflows(nextList);
    set({ workflows: nextList });
  },

  deleteNode(nodeId) {
    get().pushSnapshot();
    const activeId = get().activeWorkflowId;
    const nextList = get().workflows.map((w) =>
      w.id === activeId
        ? {
            ...w,
            nodes: w.nodes.filter((n) => n.id !== nodeId),
            edges: w.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
          }
        : w
    );
    persistAllWorkflows(nextList);
    set({
      workflows: nextList,
      inspectedNodeId: get().inspectedNodeId === nodeId ? null : get().inspectedNodeId,
    });
  },

  duplicateNode(nodeId) {
    const active = get().getActiveWorkflow();
    const src = active?.nodes.find((n) => n.id === nodeId);
    if (!active || !src) return;
    get().pushSnapshot();
    const copy: WorkflowNodeDTO = {
      ...JSON.parse(JSON.stringify(src)),
      id: `n_${Date.now().toString(36)}`,
      position: { x: src.position.x + 48, y: src.position.y + 48 },
      data: {
        ...JSON.parse(JSON.stringify(src.data)),
        label: `${src.data.label} (نسخة)`,
        runtimeStatus: 'idle',
      },
    };
    const nextList = get().workflows.map((w) =>
      w.id === active.id ? { ...w, nodes: [...w.nodes, copy] } : w
    );
    persistAllWorkflows(nextList);
    set({ workflows: nextList });
    get().showToast('تم تكرار العقدة', 'info');
  },

  copyNode(nodeId) {
    const src = get().getActiveWorkflow()?.nodes.find((n) => n.id === nodeId);
    if (!src) return;
    set({ clipboardNode: JSON.parse(JSON.stringify(src)) });
    get().showToast('تم نسخ العقدة للحافظة', 'info');
  },

  pasteNode() {
    const clip = get().clipboardNode;
    const active = get().getActiveWorkflow();
    if (!clip || !active) return;
    get().pushSnapshot();
    const pasted: WorkflowNodeDTO = {
      ...JSON.parse(JSON.stringify(clip)),
      id: `n_${Date.now().toString(36)}`,
      position: { x: clip.position.x + 60, y: clip.position.y + 60 },
      data: {
        ...JSON.parse(JSON.stringify(clip.data)),
        runtimeStatus: 'idle',
      },
    };
    const nextList = get().workflows.map((w) =>
      w.id === active.id ? { ...w, nodes: [...w.nodes, pasted] } : w
    );
    persistAllWorkflows(nextList);
    set({ workflows: nextList });
  },

  deleteEdge(edgeId) {
    get().pushSnapshot();
    const activeId = get().activeWorkflowId;
    const nextList = get().workflows.map((w) =>
      w.id === activeId ? { ...w, edges: w.edges.filter((e) => e.id !== edgeId) } : w
    );
    persistAllWorkflows(nextList);
    set({ workflows: nextList });
  },

  insertNodeBetweenEdge(edgeId, def) {
    const active = get().getActiveWorkflow();
    const edge = active?.edges.find((e) => e.id === edgeId);
    if (!active || !edge) return;
    const src = active.nodes.find((n) => n.id === edge.source);
    const tgt = active.nodes.find((n) => n.id === edge.target);
    if (!src || !tgt) return;

    get().pushSnapshot();
    const midPos = {
      x: Math.round((src.position.x + tgt.position.x) / 2),
      y: Math.round((src.position.y + tgt.position.y) / 2),
    };
    const midNode: WorkflowNodeDTO = {
      id: `n_${Date.now().toString(36)}`,
      type: 'automationNode',
      position: midPos,
      data: {
        label: def.name,
        nodeType: def.type,
        params: JSON.parse(JSON.stringify(def.defaultParams)),
        settings: { ...DEFAULT_NODE_SETTINGS },
      },
    };
    const remainingEdges = active.edges.filter((e) => e.id !== edgeId);
    const newEdges: WorkflowEdgeDTO[] = [
      ...remainingEdges,
      {
        id: `e_${Date.now().toString(36)}_a`,
        source: edge.source,
        sourceHandle: edge.sourceHandle ?? 'out',
        target: midNode.id,
        targetHandle: 'in',
        label: edge.label,
      },
      {
        id: `e_${Date.now().toString(36)}_b`,
        source: midNode.id,
        sourceHandle: def.outputs[0]?.id ?? 'out',
        target: edge.target,
        targetHandle: edge.targetHandle ?? 'in',
      },
    ];
    const nextList = get().workflows.map((w) =>
      w.id === active.id
        ? { ...w, nodes: [...w.nodes, midNode], edges: newEdges }
        : w
    );
    persistAllWorkflows(nextList);
    set({ workflows: nextList });
    get().showToast(`تم إدراج "${def.name}" بين العقدتين`, 'success');
  },

  applyAutoLayout(direction = 'LR') {
    const active = get().getActiveWorkflow();
    if (!active) return;
    get().pushSnapshot();
    const laidOut = autoLayoutWorkflow(active.nodes, active.edges, direction);
    const nextList = get().workflows.map((w) =>
      w.id === active.id ? { ...w, nodes: laidOut } : w
    );
    persistAllWorkflows(nextList);
    set({ workflows: nextList });
    get().showToast('تم ترتيب المخطط تلقائياً', 'info');
  },

  clearRuntimeStatuses() {
    const activeId = get().activeWorkflowId;
    const nextList = get().workflows.map((w) =>
      w.id === activeId
        ? {
            ...w,
            nodes: w.nodes.map((n) => ({
              ...n,
              data: {
                ...n.data,
                runtimeStatus: 'idle' as NodeExecutionStatus,
                runtimeDurationMs: undefined,
                runtimeError: null,
                runtimeItems: undefined,
              },
            })),
            edges: w.edges.map((e) => ({
              ...e,
              data: { ...e.data, status: 'idle' as NodeExecutionStatus, itemCount: undefined },
            })),
          }
        : w
    );
    set({ workflows: nextList, focusedStepNodeId: null });
  },

  async toggleExtensionInstall(extensionId) {
    const { extensions, mcpServers, hostBridge } = get();
    const target = extensions.find((e) => e.id === extensionId);
    if (!target) return;
    const nextInstalled = !target.installed;
    await hostBridge.onToggleExtension?.(extensionId, nextInstalled);
    const nextExtensions = extensions.map((e) =>
      e.id === extensionId ? { ...e, installed: nextInstalled } : e
    );
    set({
      extensions: nextExtensions,
      catalog: buildUnifiedNodeCatalog(nextExtensions, mcpServers, get().customNodeDefs),
    });
    get().showToast(
      nextInstalled
        ? `تم تثبيت إضافة "${target.name}" وإضافتها للمكتبة`
        : `تم إلغاء تثبيت "${target.name}"`,
      nextInstalled ? 'success' : 'info'
    );
  },

  async toggleMcpServerConnection(serverId) {
    const { extensions, mcpServers, hostBridge, customNodeDefs } = get();
    const target = mcpServers.find((s) => s.id === serverId);
    if (!target) return;
    const nextConnected = !target.connected;
    await hostBridge.onToggleMcpServer?.(serverId, nextConnected);
    const nextMcp = mcpServers.map((s) =>
      s.id === serverId ? { ...s, connected: nextConnected } : s
    );
    set({
      mcpServers: nextMcp,
      catalog: buildUnifiedNodeCatalog(extensions, nextMcp, customNodeDefs),
    });
    get().showToast(
      nextConnected
        ? `تم ربط خادم MCP "${target.name}"`
        : `تم فصل خادم MCP "${target.name}"`,
      nextConnected ? 'success' : 'info'
    );
  },

  addCustomNodeDef(def) {
    const nextCustom = [def, ...get().customNodeDefs.filter((n) => n.type !== def.type)];
    saveCustomNodes(nextCustom);
    set({
      customNodeDefs: nextCustom,
      catalog: buildUnifiedNodeCatalog(get().extensions, get().mcpServers, nextCustom),
    });
    get().showToast(`تم تسجيل العقدة المخصصة "${def.name}"`, 'success');
  },

  deleteCustomNodeDef(type) {
    const nextCustom = get().customNodeDefs.filter((n) => n.type !== type);
    saveCustomNodes(nextCustom);
    set({
      customNodeDefs: nextCustom,
      catalog: buildUnifiedNodeCatalog(get().extensions, get().mcpServers, nextCustom),
    });
    get().showToast('تمت إزالة العقدة المخصصة', 'info');
  },

  addCustomMcpServer(server) {
    const existingCustom = loadCustomMcpServers().filter((s) => s.id !== server.id);
    const nextCustomMcp = [server, ...existingCustom];
    saveCustomMcpServers(nextCustomMcp);
    const nextMcp = [server, ...get().mcpServers.filter((s) => s.id !== server.id)];
    set({
      mcpServers: nextMcp,
      catalog: buildUnifiedNodeCatalog(get().extensions, nextMcp, get().customNodeDefs),
    });
    get().showToast(`تمت إضافة خادم MCP "${server.name}"`, 'success');
  },

  async runWorkflow(trigger = 'manual') {
    if (get().isExecuting) return;
    const active = get().getActiveWorkflow();
    if (!active || active.nodes.filter((n) => n.type !== 'stickyNote').length === 0) {
      get().showToast('أضف عقدة واحدة على الأقل قبل التشغيل', 'error');
      return;
    }

    get().clearRuntimeStatuses();
    const runStubId = `run_${Date.now().toString(36)}`;
    const liveRun: ExecutionRunRecord = {
      id: runStubId,
      workflowId: active.id,
      workflowName: active.name,
      trigger,
      status: 'running',
      startedAt: new Date().toISOString(),
      totalDurationMs: 0,
      steps: [],
    };

    set({
      isExecuting: true,
      abortRequested: false,
      isExecutionConsoleOpen: true,
      activeRunId: runStubId,
      executionHistory: [liveRun, ...get().executionHistory].slice(0, 20),
    });

    const finalRun = await runDagSimulation({
      workflowId: active.id,
      workflowName: active.name,
      trigger,
      nodes: active.nodes,
      edges: active.edges,
      catalog: get().catalog,
      executeNodeBackend: get().hostBridge.executeNodeBackend,
      stepDelayMs: 420,
      callbacks: {
        shouldAbort: () => get().abortRequested,
        onNodeStart(nodeId) {
          get().updateNodeData(nodeId, { runtimeStatus: 'running' });
          set({ focusedStepNodeId: nodeId });
        },
        onNodeFinish(nodeId, status, output, durationMs, items, error) {
          get().updateNodeData(nodeId, {
            runtimeStatus: status,
            runtimeOutput: output,
            runtimeDurationMs: durationMs,
            runtimeItems: items,
            runtimeError: error ?? null,
          });
        },
        onEdgeActivate(edgeId, status, itemCount) {
          const curId = get().activeWorkflowId;
          set({
            workflows: get().workflows.map((w) =>
              w.id === curId
                ? {
                    ...w,
                    edges: w.edges.map((e) =>
                      e.id === edgeId
                        ? { ...e, data: { ...e.data, status, itemCount } }
                        : e
                    ),
                  }
                : w
            ),
          });
        },
        onStepLogged(step: ExecutionStepLog) {
          set({
            executionHistory: get().executionHistory.map((r) =>
              r.id === runStubId
                ? {
                    ...r,
                    steps: [...r.steps, step],
                    totalDurationMs: r.totalDurationMs + step.durationMs,
                  }
                : r
            ),
          });
        },
      },
    });

    set({
      isExecuting: false,
      abortRequested: false,
      executionHistory: get().executionHistory.map((r) =>
        r.id === runStubId ? { ...finalRun, id: runStubId } : r
      ),
    });

    get().showToast(
      finalRun.status === 'success'
        ? `اكتمل التشغيل بنجاح (${finalRun.totalDurationMs}ms)`
        : finalRun.status === 'cancelled'
        ? 'تم إيقاف التشغيل'
        : 'انتهى التشغيل بوجود أخطاء',
      finalRun.status === 'success' ? 'success' : finalRun.status === 'cancelled' ? 'info' : 'error'
    );
  },

  stopWorkflow() {
    set({ abortRequested: true });
  },

  async testSingleNode(nodeId) {
    const active = get().getActiveWorkflow();
    const node = active?.nodes.find((n) => n.id === nodeId);
    if (!active || !node) return;
    get().updateNodeData(nodeId, { runtimeStatus: 'running' });

    const incoming = active.edges.filter((e) => e.target === nodeId);
    let inputJson: Record<string, unknown> = {};
    for (const edge of incoming) {
      const parent = active.nodes.find((n) => n.id === edge.source);
      if (parent?.data.runtimeOutput) {
        inputJson = { ...inputJson, ...parent.data.runtimeOutput };
      }
    }

    const def = getNodeDefinition(node.data.nodeType, get().catalog);
    const { simulateNodeExecution } = await import('../engine/dagRunner');
    await new Promise((r) => setTimeout(r, 260));
    const labels: Record<string, Record<string, unknown>> = {};
    active.nodes.forEach((n) => {
      if (n.data.runtimeOutput) labels[n.data.label] = n.data.runtimeOutput;
    });
    const sim = simulateNodeExecution(node, def, inputJson, labels);
    get().updateNodeData(nodeId, {
      runtimeStatus: sim.status,
      runtimeOutput: sim.output,
      runtimeDurationMs: sim.durationMs,
      runtimeItems: sim.items,
      runtimeError: null,
    });
    get().showToast(`تم اختبار "${node.data.label}" (${sim.durationMs}ms)`, 'success');
  },

  async replayRun(runId) {
    const run = get().executionHistory.find((r) => r.id === runId);
    if (!run || get().isReplaying || get().isExecuting) return;
    set({ isReplaying: true, activeRunId: runId });
    get().clearRuntimeStatuses();

    for (const step of run.steps) {
      if (!get().isReplaying) break;
      get().focusNodeOnCanvas(step.nodeId);
      set({ focusedStepNodeId: step.nodeId });
      get().updateNodeData(step.nodeId, { runtimeStatus: 'running' });
      await new Promise((r) => setTimeout(r, 380));
      get().updateNodeData(step.nodeId, {
        runtimeStatus: step.status,
        runtimeOutput: step.outputPreview ?? null,
        runtimeDurationMs: step.durationMs,
        runtimeItems: step.outputItems,
      });
    }
    set({ isReplaying: false });
    get().showToast('انتهت إعادة عرض التشغيل', 'info');
  },

  selectRunRecord(runId) {
    set({ activeRunId: runId });
  },

  focusNodeOnCanvas(nodeId) {
    set({ pendingFocusNodeId: nodeId, focusedStepNodeId: nodeId });
  },

  clearPendingFocusNode() {
    set({ pendingFocusNodeId: null });
  },

  setUiFlag(key, value) {
    if (key === 'isCopilotOpen' && value) {
      const next = { isCopilotOpen: true, copilotCollapsed: false };
      set(next);
      const s = get();
      saveStudioPrefs({
        themeMode: s.themeMode,
        copilotDock: s.copilotDock,
        copilotWidth: s.copilotWidth,
        copilotCollapsed: false,
        layoutDirection: s.layoutDirection,
      });
      return;
    }
    set({ [key]: value } as Partial<AutomationState>);
  },

  setThemeMode(mode) {
    set({ themeMode: mode });
    const s = get();
    saveStudioPrefs({
      themeMode: mode,
      copilotDock: s.copilotDock,
      copilotWidth: s.copilotWidth,
      copilotCollapsed: s.copilotCollapsed,
      layoutDirection: s.layoutDirection,
    });
  },

  setCopilotDock(dock) {
    set({ copilotDock: dock, copilotCollapsed: false, isCopilotOpen: true });
    const s = get();
    saveStudioPrefs({
      themeMode: s.themeMode,
      copilotDock: dock,
      copilotWidth: s.copilotWidth,
      copilotCollapsed: false,
      layoutDirection: s.layoutDirection,
    });
  },

  setCopilotWidth(width) {
    const clamped = Math.min(620, Math.max(300, Math.round(width)));
    set({ copilotWidth: clamped });
    const s = get();
    saveStudioPrefs({
      themeMode: s.themeMode,
      copilotDock: s.copilotDock,
      copilotWidth: clamped,
      copilotCollapsed: s.copilotCollapsed,
      layoutDirection: s.layoutDirection,
    });
  },

  setCopilotCollapsed(collapsed) {
    set({ copilotCollapsed: collapsed, isCopilotOpen: true });
    const s = get();
    saveStudioPrefs({
      themeMode: s.themeMode,
      copilotDock: s.copilotDock,
      copilotWidth: s.copilotWidth,
      copilotCollapsed: collapsed,
      layoutDirection: s.layoutDirection,
    });
  },

  setLayoutDirection(dir) {
    set({ layoutDirection: dir });
    const s = get();
    saveStudioPrefs({
      themeMode: s.themeMode,
      copilotDock: s.copilotDock,
      copilotWidth: s.copilotWidth,
      copilotCollapsed: s.copilotCollapsed,
      layoutDirection: dir,
    });
  },

  setConfirmDeleteWorkflowId(id) {
    set({ confirmDeleteWorkflowId: id });
  },

  setConfirmDeleteFolderId(id) {
    set({ confirmDeleteFolderId: id });
  },

  setInspectedNodeId(nodeId) {
    set({ inspectedNodeId: nodeId });
  },

  showToast(message, tone = 'info') {
    if (toastTimer) clearTimeout(toastTimer);
    const id = String(Date.now());
    set({ toast: { id, message, tone } });
    toastTimer = setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 3200);
  },

  dismissToast() {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: null });
  },
}));
