import dagre from '@dagrejs/dagre';
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type EdgeChange,
  type NodeChange,
} from '@xyflow/react';
import { create } from 'zustand';
import { orchestrateAgentAction } from '../agent/services/agentOrchestrator';
import type { AgentFolder, AgentSession } from '../agent/types/agent.types';
import { runSingleNodeStep, runWorkflowDag } from '../engine/dagRunner';
import {
  DEFAULT_AGENT_SKILLS,
  DEFAULT_AXOZ_BLUEPRINTS,
  DEFAULT_OPENCLAW_AGENTS,
} from '../registry/axozCatalog';
import {
  buildAllNodeDefinitions,
  DEFAULT_MCP_SERVERS,
  DEFAULT_OPENCLAW_EXTENSIONS,
} from '../registry/nodeRegistry';
import { loadPersistedState, savePersistedState } from '../services/persistenceService';
import type {
  AgentSkillDescriptor,
  AutomationEdge,
  AutomationNode,
  AxozBlueprintTemplate,
  CredentialItem,
  ExecutionRecord,
  McpServerDescriptor,
  NodeBehaviorSettings,
  NodeDefinition,
  OpenClawAgentProfile,
  OpenClawExtensionItem,
  OpenClawHostBridge,
  StickyNoteData,
  WorkflowDocument,
  WorkflowNodeData,
  WorkflowSettings,
  WorkflowVariable,
} from '../types/workflow';

interface Snapshot {
  nodes: AutomationNode[];
  edges: AutomationEdge[];
}

export interface ToastNotice {
  message: string;
  type: 'success' | 'error' | 'info';
}

interface AutomationStore {
  workflows: WorkflowDocument[];
  activeWorkflowId: string;
  nodes: AutomationNode[];
  edges: AutomationEdge[];

  past: Snapshot[];
  future: Snapshot[];
  clipboard: AutomationNode[];

  selectedNodeId: string | null;
  inspectorTab: 'parameters' | 'settings';
  isAxozOpen: boolean;
  isAiSidebarOpen: boolean;
  isHistoryOpen: boolean;
  isCommandPaletteOpen: boolean;
  isCredentialsOpen: boolean;
  isSettingsOpen: boolean;
  pendingEdgeInsertId: string | null;
  pendingPortConnect: { nodeId: string; handleId: string } | null;

  toast: ToastNotice | null;
  showToast: (message: string, type?: ToastNotice['type']) => void;

  isRunning: boolean;
  executions: ExecutionRecord[];
  selectedExecutionId: string | null;

  credentials: CredentialItem[];
  variables: WorkflowVariable[];

  extensions: OpenClawExtensionItem[];
  mcpServers: McpServerDescriptor[];
  blueprints: AxozBlueprintTemplate[];
  catalog: NodeDefinition[];

  agents: OpenClawAgentProfile[];
  skillsCatalog: AgentSkillDescriptor[];
  agentFolders: AgentFolder[];
  aiSessions: AgentSession[];
  activeAiSessionId: string;
  isAiBuilding: boolean;

  hostBridge?: OpenClawHostBridge;
  initHostBridge: (bridge?: OpenClawHostBridge) => Promise<void>;
  persistWorkspace: () => void;

  // Canvas & History
  onNodesChange: (changes: NodeChange<AutomationNode>[]) => void;
  onEdgesChange: (changes: EdgeChange<AutomationEdge>[]) => void;
  onConnect: (connection: Connection) => void;
  pushHistory: () => void;
  undo: () => void;
  redo: () => void;
  copySelected: () => void;
  pasteClipboard: () => void;
  duplicateSelected: () => void;
  duplicateNode: (nodeId: string) => void;
  deleteNode: (nodeId: string) => void;
  deleteEdge: (edgeId: string) => void;
  autoLayout: () => void;

  // Edge Insert & Quick Connect
  openEdgeInsert: (edgeId: string) => void;
  openQuickConnect: (nodeId: string, handleId: string) => void;
  insertNodeOnEdge: (edgeId: string, def: NodeDefinition) => void;
  addAndConnectFromNode: (sourceId: string, handleId: string, def: NodeDefinition) => void;

  // Workflows & Settings
  createWorkflow: () => void;
  switchWorkflow: (id: string) => void;
  renameActiveWorkflow: (name: string) => void;
  toggleActiveWorkflow: () => void;
  updateWorkflowSettings: (patch: Partial<WorkflowSettings>) => void;
  importBlueprint: (bp: AxozBlueprintTemplate) => void;
  exportActiveWorkflowJson: () => string;
  importWorkflowJson: (raw: string) => boolean;

  // Node CRUD
  addNodeFromDef: (def: NodeDefinition, position?: { x: number; y: number }) => string;
  addStickyNote: (position?: { x: number; y: number }) => void;
  updateNodeData: (nodeId: string, patch: Partial<WorkflowNodeData>) => void;
  updateStickyNote: (nodeId: string, patch: Partial<StickyNoteData>) => void;

  // Panels & Modals
  openInspector: (nodeId: string) => void;
  closeInspector: () => void;
  setInspectorTab: (tab: 'parameters' | 'settings') => void;
  setAxozOpen: (open: boolean) => void;
  setAiSidebarOpen: (open: boolean) => void;
  setHistoryOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setCredentialsOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setSelectedExecutionId: (id: string | null) => void;

  // Credentials & Variables
  addCredential: (cred: CredentialItem) => void;
  deleteCredential: (id: string) => void;
  addVariable: (v: WorkflowVariable) => void;
  deleteVariable: (id: string) => void;

  // Axoz & MCP
  toggleInstallExtension: (extId: string) => void;
  addMcpServer: (server: McpServerDescriptor) => void;
  toggleMcpConnection: (serverId: string) => void;

  // Execution
  executeActiveWorkflow: () => Promise<void>;
  executeSingleNode: (nodeId: string) => Promise<void>;
  loadExecutionIntoCanvas: (executionId: string) => void;

  // Agent Folders & Sessions
  createAgentFolder: (name: string) => void;
  toggleFolderCollapse: (folderId: string) => void;
  moveSessionToFolder: (sessionId: string, folderId: string) => void;
  createAiSession: () => void;
  switchAiSession: (sessionId: string) => void;
  deleteAiSession: (sessionId: string) => void;
  setSessionAgent: (agentId: string) => void;
  toggleSessionSkill: (skillId: string) => void;
  setSessionCustomContext: (context: string) => void;
  setSessionIncludeCanvas: (include: boolean) => void;
  setSessionModel: (model: string) => void;
  setSessionReasoning: (level: 'Low' | 'Medium' | 'High') => void;
  sendAiPrompt: (prompt: string) => Promise<void>;
}

const DEFAULT_NODE_SETTINGS: NodeBehaviorSettings = {
  onError: 'stopWorkflow',
  retryOnFail: false,
  maxRetries: 2,
  waitBetweenTriesMs: 1000,
  timeoutMs: 30000,
  alwaysOutputData: false,
  notes: '',
};

const DEFAULT_WF_SETTINGS: WorkflowSettings = {
  timezone: 'UTC',
  executionTimeoutSec: 300,
  saveExecutionProgress: true,
  errorWorkflowId: '',
};

const initialTriggerNode: AutomationNode = {
  id: 'node_start_1',
  type: 'automationNode',
  position: { x: 140, y: 180 },
  data: {
    nodeType: 'trigger_manual',
    label: 'Manual Trigger',
    subtitle: 'Start workflow manually or via Agent',
    category: 'trigger',
    color: '#f59e0b',
    iconName: 'Play',
    params: { samplePayload: '[\n  { "id": 1, "status": "ok" }\n]' },
    settings: { ...DEFAULT_NODE_SETTINGS },
    pinnedData: null,
  },
};

const defaultWorkflow: WorkflowDocument = {
  id: 'wf_1',
  name: 'Untitled Automation',
  active: false,
  updatedAt: new Date().toISOString(),
  nodes: [initialTriggerNode],
  edges: [],
  settings: { ...DEFAULT_WF_SETTINGS },
};

const defaultFolders: AgentFolder[] = [
  { id: 'folder_general', name: 'General Automations', collapsed: false, createdAt: new Date().toISOString() },
  { id: 'folder_mcp', name: 'MCP & Integrations', collapsed: false, createdAt: new Date().toISOString() },
];

function makeNewAiSession(index: number, agent = DEFAULT_OPENCLAW_AGENTS[0]): AgentSession {
  return {
    id: `chat_${Date.now()}_${index}`,
    folderId: 'folder_general',
    title: `Conversation ${index}`,
    updatedAt: new Date().toLocaleTimeString(),
    agentId: agent.id,
    model: 'deepseek-v4.1-flash-1017',
    reasoning: 'Medium',
    enabledSkillIds: [...agent.defaultSkillIds],
    customContext: '',
    includeCanvasContext: true,
    messages: [
      {
        id: `welcome_${Date.now()}`,
        role: 'assistant',
        agentName: agent.name,
        content: 'Ready to build or optimize your automation.',
        timestamp: new Date().toLocaleTimeString(),
      },
    ],
  };
}

const persisted = loadPersistedState();
const bootWorkflows = persisted?.workflows?.length ? persisted.workflows : [defaultWorkflow];
const bootActiveWfId = persisted?.activeWorkflowId || bootWorkflows[0].id;
const bootActiveWf = bootWorkflows.find((w) => w.id === bootActiveWfId) || bootWorkflows[0];
const bootSessions = persisted?.aiSessions?.length ? persisted.aiSessions : [makeNewAiSession(1)];
const bootActiveSessionId = persisted?.activeAiSessionId || bootSessions[0].id;
const bootMcps = persisted?.mcpServers?.length ? persisted.mcpServers : DEFAULT_MCP_SERVERS;

export const useAutomationStore = create<AutomationStore>((set, get) => ({
  workflows: bootWorkflows,
  activeWorkflowId: bootActiveWf.id,
  nodes: bootActiveWf.nodes,
  edges: bootActiveWf.edges,

  past: [],
  future: [],
  clipboard: [],

  selectedNodeId: null,
  inspectorTab: 'parameters',
  isAxozOpen: false,
  isAiSidebarOpen: true,
  isHistoryOpen: false,
  isCommandPaletteOpen: false,
  isCredentialsOpen: false,
  isSettingsOpen: false,
  pendingEdgeInsertId: null,
  pendingPortConnect: null,

  toast: null,
  showToast: (message, type = 'info') => {
    set({ toast: { message, type } });
    setTimeout(() => {
      if (get().toast?.message === message) set({ toast: null });
    }, 2600);
  },

  isRunning: false,
  executions: [],
  selectedExecutionId: null,

  credentials: persisted?.credentials || [],
  variables: persisted?.variables || [],

  extensions: DEFAULT_OPENCLAW_EXTENSIONS,
  mcpServers: bootMcps,
  blueprints: DEFAULT_AXOZ_BLUEPRINTS,
  catalog: buildAllNodeDefinitions(DEFAULT_OPENCLAW_EXTENSIONS, bootMcps),

  agents: DEFAULT_OPENCLAW_AGENTS,
  skillsCatalog: DEFAULT_AGENT_SKILLS,
  agentFolders: persisted?.agentFolders?.length ? persisted.agentFolders : defaultFolders,
  aiSessions: bootSessions,
  activeAiSessionId: bootActiveSessionId,
  isAiBuilding: false,

  persistWorkspace: () => {
    const s = get();
    const syncedWorkflows = s.workflows.map((w) =>
      w.id === s.activeWorkflowId
        ? { ...w, nodes: s.nodes, edges: s.edges, updatedAt: new Date().toISOString() }
        : w
    );
    savePersistedState({
      workflows: syncedWorkflows,
      activeWorkflowId: s.activeWorkflowId,
      credentials: s.credentials,
      variables: s.variables,
      mcpServers: s.mcpServers,
      agentFolders: s.agentFolders,
      aiSessions: s.aiSessions,
      activeAiSessionId: s.activeAiSessionId,
    });
  },

  initHostBridge: async (bridge) => {
    set({ hostBridge: bridge });
    if (!bridge) return;
    const [exts, mcps, agents, skills, bps, creds] = await Promise.all([
      bridge.getMarketplaceExtensions ? bridge.getMarketplaceExtensions() : Promise.resolve(get().extensions),
      bridge.getMcpServers ? bridge.getMcpServers() : Promise.resolve(get().mcpServers),
      bridge.getAgents ? bridge.getAgents() : Promise.resolve(get().agents),
      bridge.getAgentSkills ? bridge.getAgentSkills() : Promise.resolve(get().skillsCatalog),
      bridge.getBlueprints ? bridge.getBlueprints() : Promise.resolve(get().blueprints),
      bridge.getCredentials ? bridge.getCredentials() : Promise.resolve(get().credentials),
    ]);
    set({
      extensions: exts,
      mcpServers: mcps,
      agents,
      skillsCatalog: skills,
      blueprints: bps,
      credentials: creds,
      catalog: buildAllNodeDefinitions(exts, mcps),
    });
  },

  pushHistory: () => {
    const { nodes, edges, past } = get();
    set({
      past: [...past.slice(-29), { nodes: structuredClone(nodes), edges: structuredClone(edges) }],
      future: [],
    });
  },

  undo: () => {
    const { past, future, nodes, edges } = get();
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    set({
      nodes: prev.nodes,
      edges: prev.edges,
      past: past.slice(0, -1),
      future: [{ nodes: structuredClone(nodes), edges: structuredClone(edges) }, ...future],
    });
    get().persistWorkspace();
  },

  redo: () => {
    const { past, future, nodes, edges } = get();
    if (future.length === 0) return;
    const next = future[0];
    set({
      nodes: next.nodes,
      edges: next.edges,
      past: [...past, { nodes: structuredClone(nodes), edges: structuredClone(edges) }],
      future: future.slice(1),
    });
    get().persistWorkspace();
  },

  onNodesChange: (changes) => {
    set((s) => ({ nodes: applyNodeChanges(changes, s.nodes) }));
    get().persistWorkspace();
  },

  onEdgesChange: (changes) => {
    set((s) => ({ edges: applyEdgeChanges(changes, s.edges) }));
    get().persistWorkspace();
  },

  onConnect: (connection) => {
    get().pushHistory();
    set((s) => ({
      edges: addEdge(
        {
          ...connection,
          id: `e_${Date.now()}`,
          type: 'dataFlow',
          data: { isErrorBranch: connection.sourceHandle === 'error' },
        },
        s.edges
      ),
    }));
    get().persistWorkspace();
  },

  copySelected: () => {
    const selected = get().nodes.filter((n) => n.selected);
    if (selected.length > 0) {
      set({ clipboard: structuredClone(selected) });
      get().showToast(`Copied ${selected.length} node(s)`, 'info');
    }
  },

  pasteClipboard: () => {
    const { clipboard } = get();
    if (clipboard.length === 0) return;
    get().pushHistory();
    const clones = clipboard.map((n, idx) => ({
      ...structuredClone(n),
      id: `node_${Date.now()}_${idx}`,
      position: { x: n.position.x + 40, y: n.position.y + 40 },
      selected: true,
    }));
    set((s) => ({ nodes: [...s.nodes.map((n) => ({ ...n, selected: false })), ...clones] }));
    get().persistWorkspace();
  },

  duplicateSelected: () => {
    const selected = get().nodes.filter((n) => n.selected);
    if (selected.length === 0) return;
    get().pushHistory();
    const clones = selected.map((n, idx) => ({
      ...structuredClone(n),
      id: `node_${Date.now()}_${idx}`,
      position: { x: n.position.x + 45, y: n.position.y + 45 },
      selected: true,
    }));
    set((s) => ({ nodes: [...s.nodes.map((n) => ({ ...n, selected: false })), ...clones] }));
    get().persistWorkspace();
  },

  duplicateNode: (nodeId) => {
    const target = get().nodes.find((n) => n.id === nodeId);
    if (!target) return;
    get().pushHistory();
    const clone: AutomationNode = {
      ...structuredClone(target),
      id: `node_${Date.now()}`,
      position: { x: target.position.x + 45, y: target.position.y + 45 },
      selected: true,
    };
    set((s) => ({ nodes: [...s.nodes, clone] }));
    get().persistWorkspace();
  },

  deleteNode: (nodeId) => {
    get().pushHistory();
    set((s) => ({
      nodes: s.nodes.filter((n) => n.id !== nodeId),
      edges: s.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
      selectedNodeId: s.selectedNodeId === nodeId ? null : s.selectedNodeId,
    }));
    get().persistWorkspace();
  },

  deleteEdge: (edgeId) => {
    get().pushHistory();
    set((s) => ({ edges: s.edges.filter((e) => e.id !== edgeId) }));
    get().persistWorkspace();
  },

  autoLayout: () => {
    const { nodes, edges } = get();
    get().pushHistory();
    const g = new dagre.graphlib.Graph();
    g.setDefaultEdgeLabel(() => ({}));
    g.setGraph({ rankdir: 'LR', nodesep: 65, ranksep: 115 });
    nodes.forEach((n) => {
      if (n.type !== 'stickyNote') g.setNode(n.id, { width: 245, height: 105 });
    });
    edges.forEach((e) => g.setEdge(e.source, e.target));
    dagre.layout(g);
    set({
      nodes: nodes.map((n) => {
        if (n.type === 'stickyNote') return n;
        const pos = g.node(n.id);
        return pos ? { ...n, position: { x: pos.x - 122, y: pos.y - 52 } } : n;
      }),
    });
    get().persistWorkspace();
  },

  openEdgeInsert: (edgeId) =>
    set({ pendingEdgeInsertId: edgeId, pendingPortConnect: null, isCommandPaletteOpen: true }),

  openQuickConnect: (nodeId, handleId) =>
    set({ pendingPortConnect: { nodeId, handleId }, pendingEdgeInsertId: null, isCommandPaletteOpen: true }),

  insertNodeOnEdge: (edgeId, def) => {
    const edge = get().edges.find((e) => e.id === edgeId);
    if (!edge) return;
    const src = get().nodes.find((n) => n.id === edge.source);
    const tgt = get().nodes.find((n) => n.id === edge.target);
    const midPos =
      src && tgt
        ? { x: (src.position.x + tgt.position.x) / 2, y: (src.position.y + tgt.position.y) / 2 }
        : undefined;
    const newNodeId = get().addNodeFromDef(def, midPos);
    set((s) => ({
      edges: [
        ...s.edges.filter((e) => e.id !== edgeId),
        { id: `e_${Date.now()}_a`, source: edge.source, sourceHandle: edge.sourceHandle, target: newNodeId, type: 'dataFlow', data: {} },
        { id: `e_${Date.now()}_b`, source: newNodeId, sourceHandle: 'main', target: edge.target, targetHandle: edge.targetHandle, type: 'dataFlow', data: {} },
      ],
      pendingEdgeInsertId: null,
    }));
    get().persistWorkspace();
  },

  addAndConnectFromNode: (sourceId, handleId, def) => {
    const src = get().nodes.find((n) => n.id === sourceId);
    const pos = src ? { x: src.position.x + 310, y: src.position.y } : undefined;
    const newNodeId = get().addNodeFromDef(def, pos);
    set((s) => ({
      edges: [
        ...s.edges,
        { id: `e_${Date.now()}`, source: sourceId, sourceHandle: handleId, target: newNodeId, type: 'dataFlow', data: {} },
      ],
      pendingPortConnect: null,
    }));
    get().persistWorkspace();
  },

  createWorkflow: () => {
    const { workflows, activeWorkflowId, nodes, edges } = get();
    const updatedList = workflows.map((w) =>
      w.id === activeWorkflowId ? { ...w, nodes, edges, updatedAt: new Date().toISOString() } : w
    );
    const id = `wf_${Date.now()}`;
    const blank: WorkflowDocument = {
      id,
      name: `Automation ${workflows.length + 1}`,
      active: false,
      updatedAt: new Date().toISOString(),
      nodes: [{ ...structuredClone(initialTriggerNode), id: `node_${Date.now()}` }],
      edges: [],
      settings: { ...DEFAULT_WF_SETTINGS },
    };
    set({
      workflows: [...updatedList, blank],
      activeWorkflowId: id,
      nodes: blank.nodes,
      edges: [],
      selectedNodeId: null,
      past: [],
      future: [],
    });
    get().persistWorkspace();
  },

  switchWorkflow: (id) => {
    const { workflows, activeWorkflowId, nodes, edges } = get();
    if (id === activeWorkflowId) return;
    const saved = workflows.map((w) =>
      w.id === activeWorkflowId ? { ...w, nodes, edges, updatedAt: new Date().toISOString() } : w
    );
    const next = saved.find((w) => w.id === id);
    if (!next) return;
    set({
      workflows: saved,
      activeWorkflowId: id,
      nodes: next.nodes,
      edges: next.edges,
      selectedNodeId: null,
      past: [],
      future: [],
    });
    get().persistWorkspace();
  },

  renameActiveWorkflow: (name) => {
    set((s) => ({
      workflows: s.workflows.map((w) => (w.id === s.activeWorkflowId ? { ...w, name } : w)),
    }));
    get().persistWorkspace();
  },

  toggleActiveWorkflow: () => {
    set((s) => ({
      workflows: s.workflows.map((w) => (w.id === s.activeWorkflowId ? { ...w, active: !w.active } : w)),
    }));
    get().persistWorkspace();
  },

  updateWorkflowSettings: (patch) => {
    set((s) => ({
      workflows: s.workflows.map((w) =>
        w.id === s.activeWorkflowId ? { ...w, settings: { ...w.settings, ...patch } } : w
      ),
    }));
    get().persistWorkspace();
  },

  importBlueprint: (bp) => {
    get().pushHistory();
    set((s) => ({
      nodes: structuredClone(bp.nodes),
      edges: structuredClone(bp.edges),
      isAxozOpen: false,
      workflows: s.workflows.map((w) => (w.id === s.activeWorkflowId ? { ...w, name: bp.title } : w)),
    }));
    get().persistWorkspace();
    get().showToast(`Blueprint "${bp.title}" loaded`, 'success');
  },

  exportActiveWorkflowJson: () => {
    const wf = get().workflows.find((w) => w.id === get().activeWorkflowId);
    return JSON.stringify(
      { name: wf?.name || 'Untitled', settings: wf?.settings || DEFAULT_WF_SETTINGS, nodes: get().nodes, edges: get().edges },
      null,
      2
    );
  },

  importWorkflowJson: (raw) => {
    try {
      const parsed = JSON.parse(raw) as { name?: string; nodes?: AutomationNode[]; edges?: AutomationEdge[] };
      if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
        get().showToast('Invalid workflow JSON format', 'error');
        return false;
      }
      get().pushHistory();
      set((s) => ({
        nodes: parsed.nodes!,
        edges: parsed.edges!,
        workflows: s.workflows.map((w) =>
          w.id === s.activeWorkflowId && parsed.name ? { ...w, name: parsed.name } : w
        ),
      }));
      get().persistWorkspace();
      get().showToast('Workflow imported successfully', 'success');
      return true;
    } catch {
      get().showToast('Failed to parse JSON file', 'error');
      return false;
    }
  },

  addNodeFromDef: (def, position) => {
    get().pushHistory();
    const id = `node_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const defaults: Record<string, unknown> = {};
    def.paramsSchema.forEach((f) => {
      if (f.defaultValue !== undefined) defaults[f.key] = f.defaultValue;
    });
    const count = get().nodes.length;
    const pos = position || { x: 180 + (count % 4) * 70, y: 140 + (count % 3) * 60 };
    const newNode: AutomationNode = {
      id,
      type: 'automationNode',
      position: pos,
      data: {
        nodeType: def.type,
        label: def.label,
        subtitle: def.description,
        category: def.category,
        color: def.color,
        iconName: def.iconName,
        params: defaults,
        settings: { ...DEFAULT_NODE_SETTINGS },
        pinnedData: null,
      },
    };
    set((s) => ({ nodes: [...s.nodes, newNode] }));
    get().persistWorkspace();
    return id;
  },

  addStickyNote: (position) => {
    get().pushHistory();
    const note: AutomationNode = {
      id: `note_${Date.now()}`,
      type: 'stickyNote',
      position: position || { x: 240, y: 90 },
      data: { text: 'Add workflow documentation or notes here...', color: 'amber' },
    };
    set((s) => ({ nodes: [...s.nodes, note] }));
    get().persistWorkspace();
  },

  updateNodeData: (nodeId, patch) => {
    set((s) => ({
      nodes: s.nodes.map((n) => (n.id === nodeId ? { ...n, data: { ...(n.data as WorkflowNodeData), ...patch } } : n)),
    }));
    get().persistWorkspace();
  },

  updateStickyNote: (nodeId, patch) => {
    set((s) => ({
      nodes: s.nodes.map((n) => (n.id === nodeId ? { ...n, data: { ...(n.data as StickyNoteData), ...patch } } : n)),
    }));
    get().persistWorkspace();
  },

  openInspector: (nodeId) => set({ selectedNodeId: nodeId, inspectorTab: 'parameters' }),
  closeInspector: () => set({ selectedNodeId: null }),
  setInspectorTab: (tab) => set({ inspectorTab: tab }),
  setAxozOpen: (open) => set({ isAxozOpen: open }),
  setAiSidebarOpen: (open) => set({ isAiSidebarOpen: open }),
  setHistoryOpen: (open) => set({ isHistoryOpen: open }),
  setCommandPaletteOpen: (open) =>
    set({
      isCommandPaletteOpen: open,
      pendingEdgeInsertId: open ? get().pendingEdgeInsertId : null,
      pendingPortConnect: open ? get().pendingPortConnect : null,
    }),
  setCredentialsOpen: (open) => set({ isCredentialsOpen: open }),
  setSettingsOpen: (open) => set({ isSettingsOpen: open }),
  setSelectedExecutionId: (id) => set({ selectedExecutionId: id }),

  addCredential: (cred) => {
    set((s) => ({ credentials: [...s.credentials, cred] }));
    get().persistWorkspace();
  },
  deleteCredential: (id) => {
    set((s) => ({ credentials: s.credentials.filter((c) => c.id !== id) }));
    get().persistWorkspace();
  },
  addVariable: (v) => {
    set((s) => ({ variables: [...s.variables, v] }));
    get().persistWorkspace();
  },
  deleteVariable: (id) => {
    set((s) => ({ variables: s.variables.filter((x) => x.id !== id) }));
    get().persistWorkspace();
  },

  toggleInstallExtension: (extId) => {
    const nextExts = get().extensions.map((e) => (e.id === extId ? { ...e, installed: !e.installed } : e));
    set({ extensions: nextExts, catalog: buildAllNodeDefinitions(nextExts, get().mcpServers) });
  },
  addMcpServer: (server) => {
    const nextServers = [...get().mcpServers, server];
    set({ mcpServers: nextServers, catalog: buildAllNodeDefinitions(get().extensions, nextServers) });
    get().persistWorkspace();
  },
  toggleMcpConnection: (serverId) => {
    const nextServers = get().mcpServers.map((srv) =>
      srv.id === serverId ? { ...srv, connected: !srv.connected } : srv
    );
    set({ mcpServers: nextServers, catalog: buildAllNodeDefinitions(get().extensions, nextServers) });
    get().persistWorkspace();
  },

  executeActiveWorkflow: async () => {
    const { isRunning, nodes, edges, activeWorkflowId, workflows, variables, hostBridge } = get();
    if (isRunning) return;
    const varsMap = Object.fromEntries(variables.map((v) => [v.key, v.value]));

    set({
      isRunning: true,
      nodes: nodes.map((n) =>
        n.type === 'stickyNote' ? n : { ...n, data: { ...(n.data as WorkflowNodeData), execState: { status: 'idle' } } }
      ),
      edges: edges.map((e) => ({ ...e, data: { ...e.data, isRunning: false, isSuccess: false, itemCount: undefined } })),
    });

    const t0 = performance.now();
    const nodeResults = await runWorkflowDag(
      get().nodes,
      get().edges,
      {
        onNodeStart: (nodeId) => {
          set((s) => ({
            nodes: s.nodes.map((n) =>
              n.id === nodeId ? { ...n, data: { ...(n.data as WorkflowNodeData), execState: { status: 'running' } } } : n
            ),
            edges: s.edges.map((e) => (e.target === nodeId ? { ...e, data: { ...e.data, isRunning: true } } : e)),
          }));
        },
        onNodeFinish: (nodeId, result, routedHandles) => {
          set((s) => ({
            nodes: s.nodes.map((n) =>
              n.id === nodeId ? { ...n, data: { ...(n.data as WorkflowNodeData), execState: result } } : n
            ),
            edges: s.edges.map((e) => {
              if (e.source === nodeId && routedHandles.includes(e.sourceHandle || 'main')) {
                return { ...e, data: { ...e.data, isRunning: false, isSuccess: true, itemCount: result.itemCount || 1 } };
              }
              if (e.target === nodeId) {
                return { ...e, data: { ...e.data, isRunning: false } };
              }
              return e;
            }),
          }));
        },
      },
      {
        variables: varsMap,
        hostBridge,
        workflows: workflows.map((w) =>
          w.id === activeWorkflowId ? { ...w, nodes, edges, updatedAt: new Date().toISOString() } : w
        ),
      }
    );

    const hasError = Object.values(nodeResults).some((r) => r.status === 'error');
    const wf = workflows.find((w) => w.id === activeWorkflowId);
    const durationMs = Math.round(performance.now() - t0);

    const record: ExecutionRecord = {
      id: `exec_${Date.now()}`,
      workflowId: activeWorkflowId,
      workflowName: wf?.name || 'Untitled',
      startedAt: new Date().toLocaleTimeString(),
      durationMs,
      status: hasError ? 'error' : 'success',
      triggerType: 'Manual',
      nodeResults,
    };

    set((s) => ({
      isRunning: false,
      executions: [record, ...s.executions.slice(0, 24)],
      selectedExecutionId: record.id,
    }));
    get().showToast(
      hasError ? `Execution finished with errors (${durationMs}ms)` : `Workflow executed in ${durationMs}ms`,
      hasError ? 'error' : 'success'
    );
  },

  executeSingleNode: async (nodeId) => {
    const { nodes, edges, variables, hostBridge } = get();
    const node = nodes.find((n) => n.id === nodeId);
    if (!node || node.type === 'stickyNote') return;

    const parentEdge = edges.find((e) => e.target === nodeId);
    const parentNode = parentEdge ? nodes.find((n) => n.id === parentEdge.source) : undefined;
    const parentOutput = (parentNode?.data as WorkflowNodeData | undefined)?.execState?.outputItems;
    const inputItems = parentOutput || (node.data as WorkflowNodeData).execState?.inputItems || [{ json: { test: true } }];

    set((s) => ({
      nodes: s.nodes.map((n) =>
        n.id === nodeId ? { ...n, data: { ...(n.data as WorkflowNodeData), execState: { status: 'running' } } } : n
      ),
    }));

    const t0 = performance.now();
    try {
      const varsMap = Object.fromEntries(variables.map((v) => [v.key, v.value]));
      const { outputsByHandle } = await runSingleNodeStep(node, inputItems, {}, { variables: varsMap, hostBridge });
      const out = Object.values(outputsByHandle).flat();
      set((s) => ({
        nodes: s.nodes.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                data: {
                  ...(n.data as WorkflowNodeData),
                  execState: {
                    status: 'success',
                    durationMs: Math.max(1, Math.round(performance.now() - t0)),
                    inputItems,
                    outputItems: out,
                    itemCount: out.length,
                  },
                },
              }
            : n
        ),
      }));
    } catch (err) {
      set((s) => ({
        nodes: s.nodes.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                data: {
                  ...(n.data as WorkflowNodeData),
                  execState: {
                    status: 'error',
                    durationMs: Math.max(1, Math.round(performance.now() - t0)),
                    inputItems,
                    errorMessage: err instanceof Error ? err.message : 'Step failed',
                  },
                },
              }
            : n
        ),
      }));
    }
  },

  loadExecutionIntoCanvas: (executionId) => {
    const rec = get().executions.find((e) => e.id === executionId);
    if (!rec) return;
    set((s) => ({
      selectedExecutionId: executionId,
      nodes: s.nodes.map((n) => {
        if (n.type === 'stickyNote') return n;
        const execState = rec.nodeResults[n.id];
        return execState ? { ...n, data: { ...(n.data as WorkflowNodeData), execState } } : n;
      }),
    }));
    get().showToast('Loaded execution snapshot into canvas', 'info');
  },

  createAgentFolder: (name) => {
    set((s) => ({
      agentFolders: [
        ...s.agentFolders,
        { id: `folder_${Date.now()}`, name, collapsed: false, createdAt: new Date().toISOString() },
      ],
    }));
    get().persistWorkspace();
  },
  toggleFolderCollapse: (folderId) => {
    set((s) => ({
      agentFolders: s.agentFolders.map((f) => (f.id === folderId ? { ...f, collapsed: !f.collapsed } : f)),
    }));
    get().persistWorkspace();
  },
  moveSessionToFolder: (sessionId, folderId) => {
    set((s) => ({
      aiSessions: s.aiSessions.map((c) => (c.id === sessionId ? { ...c, folderId } : c)),
    }));
    get().persistWorkspace();
  },

  createAiSession: () => {
    const { aiSessions, agents } = get();
    const s = makeNewAiSession(aiSessions.length + 1, agents[0]);
    set({ aiSessions: [s, ...aiSessions], activeAiSessionId: s.id });
    get().persistWorkspace();
  },
  switchAiSession: (sessionId) => {
    set({ activeAiSessionId: sessionId });
    get().persistWorkspace();
  },
  deleteAiSession: (sessionId) => {
    const { aiSessions, activeAiSessionId, agents } = get();
    const remaining = aiSessions.filter((s) => s.id !== sessionId);
    if (remaining.length === 0) {
      const fresh = makeNewAiSession(1, agents[0]);
      set({ aiSessions: [fresh], activeAiSessionId: fresh.id });
    } else {
      set({
        aiSessions: remaining,
        activeAiSessionId: activeAiSessionId === sessionId ? remaining[0].id : activeAiSessionId,
      });
    }
    get().persistWorkspace();
  },
  setSessionAgent: (agentId) => {
    const agent = get().agents.find((a) => a.id === agentId);
    if (!agent) return;
    set((s) => ({
      aiSessions: s.aiSessions.map((c) =>
        c.id === s.activeAiSessionId
          ? { ...c, agentId: agent.id, enabledSkillIds: [...agent.defaultSkillIds] }
          : c
      ),
    }));
    get().persistWorkspace();
  },
  toggleSessionSkill: (skillId) => {
    set((s) => ({
      aiSessions: s.aiSessions.map((c) => {
        if (c.id !== s.activeAiSessionId) return c;
        const has = c.enabledSkillIds.includes(skillId);
        return {
          ...c,
          enabledSkillIds: has ? c.enabledSkillIds.filter((id) => id !== skillId) : [...c.enabledSkillIds, skillId],
        };
      }),
    }));
    get().persistWorkspace();
  },
  setSessionCustomContext: (customContext) => {
    set((s) => ({
      aiSessions: s.aiSessions.map((c) => (c.id === s.activeAiSessionId ? { ...c, customContext } : c)),
    }));
    get().persistWorkspace();
  },
  setSessionIncludeCanvas: (includeCanvasContext) => {
    set((s) => ({
      aiSessions: s.aiSessions.map((c) => (c.id === s.activeAiSessionId ? { ...c, includeCanvasContext } : c)),
    }));
    get().persistWorkspace();
  },
  setSessionModel: (model) => {
    set((s) => ({
      aiSessions: s.aiSessions.map((c) => (c.id === s.activeAiSessionId ? { ...c, model } : c)),
    }));
    get().persistWorkspace();
  },
  setSessionReasoning: (reasoning) => {
    set((s) => ({
      aiSessions: s.aiSessions.map((c) => (c.id === s.activeAiSessionId ? { ...c, reasoning } : c)),
    }));
    get().persistWorkspace();
  },

  sendAiPrompt: async (prompt) => {
    const { isAiBuilding, catalog, activeAiSessionId, aiSessions, agents, nodes, edges } = get();
    const session = aiSessions.find((s) => s.id === activeAiSessionId);
    if (!prompt.trim() || isAiBuilding || !session) return;

    const activeAgent = agents.find((a) => a.id === session.agentId) || agents[0];
    const autoTitle =
      session.messages.length <= 1 ? prompt.slice(0, 32) + (prompt.length > 32 ? '...' : '') : session.title;

    set((s) => ({
      isAiBuilding: true,
      aiSessions: s.aiSessions.map((c) =>
        c.id === activeAiSessionId
          ? {
              ...c,
              title: autoTitle,
              updatedAt: new Date().toLocaleTimeString(),
              messages: [
                ...c.messages,
                { id: `msg_${Date.now()}`, role: 'user', content: prompt, timestamp: new Date().toLocaleTimeString() },
              ],
            }
          : c
      ),
    }));

    const contextPrefix = session.customContext ? ` [Context: ${session.customContext}]` : '';
    const result = orchestrateAgentAction(prompt + contextPrefix, catalog, nodes, edges);

    get().pushHistory();
    if (result.replaceCanvas) {
      set({ nodes: [], edges: [], selectedNodeId: null });
    }

    const assistantId = `msg_ai_${Date.now()}`;
    set((s) => ({
      aiSessions: s.aiSessions.map((c) =>
        c.id === activeAiSessionId
          ? {
              ...c,
              messages: [
                ...c.messages,
                {
                  id: assistantId,
                  role: 'assistant',
                  agentName: activeAgent.name,
                  modelUsed: session.model,
                  content: 'Executing architectural plan on canvas...',
                  steps: [],
                  timestamp: new Date().toLocaleTimeString(),
                },
              ],
            }
          : c
      ),
    }));

    for (let i = 0; i < result.nodesToAdd.length; i++) {
      await new Promise((r) => setTimeout(r, 340));
      const node = result.nodesToAdd[i];
      const stepLog = result.steps[i] || `Added node: ${(node.data as WorkflowNodeData).label}`;
      set((s) => ({
        nodes: [...s.nodes, node],
        aiSessions: s.aiSessions.map((c) =>
          c.id === activeAiSessionId
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantId ? { ...m, steps: [...(m.steps || []), stepLog] } : m
                ),
              }
            : c
        ),
      }));
    }

    for (const edge of result.edgesToAdd) {
      await new Promise((r) => setTimeout(r, 140));
      set((s) => ({ edges: [...s.edges, edge] }));
    }

    get().autoLayout();
    set((s) => ({
      isAiBuilding: false,
      aiSessions: s.aiSessions.map((c) =>
        c.id === activeAiSessionId
          ? {
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantId
                  ? { ...m, content: result.summary, builtNodesCount: result.nodesToAdd.length }
                  : m
              ),
            }
          : c
      ),
    }));
    get().persistWorkspace();
  },
}));
