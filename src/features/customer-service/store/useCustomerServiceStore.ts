import { create } from 'zustand';
import {
  buildChannelTestRequest,
  createInitialConnectorState,
  isChannelConfigured,
} from '../connectorsCatalog';
import { t } from '../i18n';
import {
  readHostAgents,
  readHostTeamMembers,
  resolveHostPlatformSettings,
  type HostPlatformSettings,
} from '../platformSync';
import { generateAgentSideChatReply, generateAiSuggestion } from '../services/aiAgent';
import { csApi } from '../services/api';
import type {
  AgentDirectoryRecord,
  AgentSideChatMessage,
  AiMode,
  AutoReplyScope,
  ChannelId,
  ConnectorState,
  ConversationPriority,
  ConversationRecord,
  ConversationStatus,
  CustomerFolder,
  CustomerRecord,
  FolderSettings,
  ImportedChannelRecord,
  Locale,
  MessageType,
  OrderStatus,
  PaneConfig,
  PaneDock,
  PaneId,
  SettingsTab,
  TeamMemberRecord,
  ThemeMode,
  TimeFormat,
  ToastItem,
  WorkspaceView,
} from '../types';

const UI_STATE_KEY = 'axoz.cs.layout.v2';

export const DEFAULT_PANES: PaneConfig[] = [
  { id: 'inbox', open: true, dock: 'left', size: 300, maximized: false },
  { id: 'chat', open: true, dock: 'main', size: 0, maximized: false },
  { id: 'agentChat', open: true, dock: 'right', size: 350, maximized: false },
  { id: 'customerProfile', open: false, dock: 'right', size: 360, maximized: false },
  { id: 'orders', open: false, dock: 'bottom', size: 280, maximized: false },
  { id: 'connectors', open: false, dock: 'bottom', size: 300, maximized: false },
  { id: 'apiKeys', open: false, dock: 'bottom', size: 300, maximized: false },
];

function cloneDefaultPanes(): PaneConfig[] {
  return DEFAULT_PANES.map((p) => ({ ...p }));
}

function readLayoutPrefs(): { panes?: PaneConfig[] } {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(UI_STATE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { panes?: Partial<PaneConfig>[] };
    if (!Array.isArray(parsed?.panes)) return {};
    const merged = DEFAULT_PANES.map((def) => {
      const saved = parsed.panes?.find((p) => p.id === def.id);
      if (!saved) return { ...def };
      const dock: PaneDock =
        saved.dock === 'left' ||
        saved.dock === 'right' ||
        saved.dock === 'bottom' ||
        saved.dock === 'main'
          ? saved.dock
          : def.dock;
      const size =
        typeof saved.size === 'number' && Number.isFinite(saved.size)
          ? Math.max(180, Math.min(saved.size, 820))
          : def.size;
      const weight =
        typeof saved.weight === 'number' && Number.isFinite(saved.weight) && saved.weight > 0
          ? Math.max(0.2, Math.min(saved.weight, 10))
          : 1;
      return {
        ...def,
        open: typeof saved.open === 'boolean' ? saved.open : def.open,
        dock,
        size,
        weight,
        maximized: Boolean(saved.maximized),
      };
    });
    return { panes: merged };
  } catch {
    return {};
  }
}

function writeLayoutPrefs(panes: PaneConfig[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(UI_STATE_KEY, JSON.stringify({ panes }));
  } catch {
    // Ignore storage errors
  }
}

const initialHost = resolveHostPlatformSettings();
const initialLayout = readLayoutPrefs();

interface CustomerServiceState {
  // Host-synchronized platform settings (NEVER overridden by duplicate local buttons)
  themeMode: ThemeMode;
  locale: Locale;
  timeFormat: TimeFormat;
  operatorName: string;

  // Module navigation & smart exclusive customer scoping
  activeView: WorkspaceView;
  activeSettingsTab: SettingsTab;
  selectedConversationId: string | null;
  selectedCustomerId: string | null;
  /** 'exclusive' when viewing Customers while inside an open conversation */
  customerScopeMode: 'all' | 'exclusive';
  /** 'exclusive' when viewing Orders while inside an open conversation */
  ordersScopeMode: 'all' | 'exclusive';

  // Customer Folders & badge/glow indicator settings
  folders: CustomerFolder[];
  folderSettings: FolderSettings;
  activeFolderId: string | null;

  // Dockable multi-pane workspace
  panes: PaneConfig[];
  inboxCollapsed: boolean;
  agentCollapsed: boolean;

  // Composer & AI side-chat state
  aiMode: AiMode;
  aiInstruction: string;
  replyDraft: string;
  replyMode: 'reply' | 'note';
  activeSideAgentId: string | null;
  sideChatByConversation: Record<string, AgentSideChatMessage[]>;

  // Server-backed workspace data (clean empty start)
  customers: CustomerRecord[];
  conversations: ConversationRecord[];
  importedChannels: ImportedChannelRecord[];
  teamMembers: TeamMemberRecord[];
  agents: AgentDirectoryRecord[];
  loading: boolean;
  hydrated: boolean;
  loadError: string | null;

  // Session-only connector health & credential state (secrets never persisted to localStorage)
  connectorStates: Record<string, ConnectorState>;
  testingConnectors: Record<string, boolean>;

  // Toasts
  toasts: ToastItem[];

  // Actions
  applyHostSettings: (settings: HostPlatformSettings) => void;
  setActiveView: (view: WorkspaceView) => void;
  openSettings: (tab?: SettingsTab) => void;
  setActiveSettingsTab: (tab: SettingsTab) => void;
  showAllCustomers: () => void;
  showAllOrders: () => void;
  selectConversation: (id: string | null) => void;
  exitConversation: () => void;
  openCustomerProfile: (customerId: string, exclusive?: boolean) => void;
  closeCustomerProfile: () => void;

  // Folder actions
  setActiveFolderId: (folderId: string | null) => void;
  createFolder: (payload: {
    name: string;
    color?: string;
    customerIds?: string[];
    showCount?: boolean;
    showUnreadGlow?: boolean;
  }) => Promise<CustomerFolder | null>;
  updateFolder: (
    folderId: string,
    patch: {
      name?: string;
      color?: string;
      customerIds?: string[];
      showCount?: boolean | null;
      showUnreadGlow?: boolean | null;
    }
  ) => Promise<CustomerFolder | null>;
  deleteFolder: (folderId: string) => Promise<boolean>;
  toggleCustomerInFolder: (folderId: string, customerId: string) => Promise<boolean>;
  updateFolderSettings: (patch: Partial<FolderSettings>) => Promise<boolean>;

  // Pane actions
  toggleInbox: () => void;
  toggleAgent: () => void;
  openPane: (id: PaneId, dock?: PaneDock) => void;
  closePane: (id: PaneId) => void;
  togglePane: (id: PaneId) => void;
  setPaneDock: (id: PaneId, dock: PaneDock) => void;
  setPaneSize: (id: PaneId, size: number) => void;
  setPairWeights: (firstId: PaneId, firstWeight: number, secondId: PaneId, secondWeight: number) => void;
  togglePaneMaximize: (id: PaneId) => void;
  resetPanesLayout: () => void;

  // Composer & side-chat actions
  setAiMode: (mode: AiMode) => void;
  setAiInstruction: (text: string) => void;
  setReplyDraft: (text: string) => void;
  setReplyMode: (mode: 'reply' | 'note') => void;
  openAgentSideChat: (agentId?: string) => void;
  setActiveSideAgentId: (agentId: string | null) => void;
  sendSideChatMessage: (conversationId: string, prompt: string, agentId?: string) => void;
  setSideChatDraftStatus: (
    conversationId: string,
    messageId: string,
    status: 'pending' | 'approved' | 'discarded'
  ) => void;
  clearSideChat: (conversationId: string) => void;

  pushToast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;

  // Data CRUD
  hydrateWorkspace: () => Promise<void>;
  createCustomer: (payload: Partial<CustomerRecord> & { name: string }) => Promise<CustomerRecord | null>;
  updateCustomer: (customerId: string, patch: Partial<CustomerRecord>) => Promise<CustomerRecord | null>;
  deleteCustomer: (customerId: string) => Promise<boolean>;
  addNote: (customerId: string, text: string) => Promise<boolean>;
  deleteNote: (customerId: string, noteId: string) => Promise<boolean>;
  addAddress: (
    customerId: string,
    payload: { label: string; line: string; city: string; country?: string; isDefault?: boolean }
  ) => Promise<boolean>;
  deleteAddress: (customerId: string, addressId: string) => Promise<boolean>;
  addOrder: (
    customerId: string,
    payload: {
      itemName: string;
      variant?: string;
      qty?: number;
      total: number;
      currency?: string;
      status?: OrderStatus;
      tracking?: string | null;
      channel?: string;
      eta?: string;
    }
  ) => Promise<boolean>;
  updateOrderStatus: (customerId: string, orderId: string, status: OrderStatus) => Promise<boolean>;
  deleteOrder: (customerId: string, orderId: string) => Promise<boolean>;

  createConversation: (payload: {
    customerId?: string;
    customerName?: string;
    phone?: string;
    email?: string;
    city?: string;
    channel: ChannelId;
    initialMessage?: string;
    initialType?: 'customer' | 'agent';
    priority?: ConversationPriority;
  }) => Promise<ConversationRecord | null>;
  updateConversation: (
    conversationId: string,
    patch: {
      status?: ConversationStatus;
      priority?: ConversationPriority;
      assignee?: string;
      assigneeId?: string;
      assignedAgentId?: string;
      autoReplyAgentId?: string;
      unread?: number;
    }
  ) => Promise<boolean>;
  sendMessage: (conversationId: string, text: string, type: MessageType) => Promise<boolean>;
  transferConversation: (
    conversationId: string,
    payload: { memberId?: string; memberName: string; comment?: string }
  ) => Promise<boolean>;
  sendAgentReply: (
    conversationId: string,
    payload: {
      text: string;
      agentId?: string;
      agentName: string;
      internalAgentName?: string;
      autoReplied?: boolean;
    }
  ) => Promise<boolean>;
  deleteConversation: (conversationId: string) => Promise<boolean>;

  // Team & Agent Directory
  upsertTeamMember: (payload: Partial<TeamMemberRecord> & { name: string }) => Promise<TeamMemberRecord | null>;
  removeTeamMember: (memberId: string) => Promise<boolean>;
  upsertAgent: (payload: Partial<AgentDirectoryRecord> & { name: string }) => Promise<AgentDirectoryRecord | null>;
  updateAgentAutoReply: (
    agentId: string,
    scope: AutoReplyScope,
    conversationId?: string
  ) => Promise<boolean>;
  removeAgent: (agentId: string) => Promise<boolean>;

  // Marketplace channels & tests
  importChannel: (payload: Omit<ImportedChannelRecord, 'id' | 'importedAt'>) => Promise<boolean>;
  removeImportedChannel: (id: string) => Promise<boolean>;
  saveConnectorConfig: (id: string, config: Record<string, string>) => void;
  disconnectConnector: (id: string) => void;
  testConnector: (channel: ImportedChannelRecord, overrideConfig?: Record<string, string>) => Promise<boolean>;
  testAllConfiguredConnectors: () => Promise<void>;
}

const initialPanes = initialLayout.panes ?? cloneDefaultPanes();
const isPaneOpen = (panes: PaneConfig[], id: PaneId) => Boolean(panes.find((p) => p.id === id)?.open);

export const useCustomerServiceStore = create<CustomerServiceState>((set, get) => ({
  themeMode: initialHost.themeMode,
  locale: initialHost.locale,
  timeFormat: initialHost.timeFormat,
  operatorName: initialHost.operatorName,

  activeView: 'inbox',
  activeSettingsTab: 'agents',
  selectedConversationId: null,
  selectedCustomerId: null,
  customerScopeMode: 'all',
  ordersScopeMode: 'all',

  folders: [],
  folderSettings: {
    showContactCount: true,
    showUnreadGlow: true,
  },
  activeFolderId: null,

  panes: initialPanes,
  inboxCollapsed: !isPaneOpen(initialPanes, 'inbox'),
  agentCollapsed: !isPaneOpen(initialPanes, 'agentChat'),

  aiMode: 'suggest',
  aiInstruction: '',
  replyDraft: '',
  replyMode: 'reply',
  activeSideAgentId: null,
  sideChatByConversation: {},

  customers: [],
  conversations: [],
  importedChannels: [],
  teamMembers: [],
  agents: [],
  loading: false,
  hydrated: false,
  loadError: null,

  connectorStates: {},
  testingConnectors: {},
  toasts: [],

  applyHostSettings: (settings) => {
    set({
      themeMode: settings.themeMode,
      locale: settings.locale,
      timeFormat: settings.timeFormat,
      operatorName: settings.operatorName,
    });
  },

  setActiveView: (nextView) => {
    const { selectedConversationId, conversations } = get();
    const activeConv = selectedConversationId
      ? conversations.find((c) => c.id === selectedConversationId) ?? null
      : null;

    // Exclusive customer lock: as long as a conversation is open (user hasn't exited),
    // switching to Customers (even after visiting Orders or another tab) ALWAYS brings up
    // ONLY that conversation's customer profile.
    if (nextView === 'customers' && activeConv) {
      set({
        activeView: 'customers',
        selectedCustomerId: activeConv.customerId,
        customerScopeMode: 'exclusive',
      });
      return;
    }

    // Similarly, when viewing Orders while inside a conversation, keep it scoped
    // to that conversation's customer (user can click "View all orders" if desired).
    if (nextView === 'orders' && activeConv) {
      set({
        activeView: 'orders',
        selectedCustomerId: activeConv.customerId,
        customerScopeMode: 'exclusive',
        ordersScopeMode: 'exclusive',
      });
      return;
    }

    if (nextView === 'inbox') {
      set({ activeView: 'inbox' });
      return;
    }

    // Legacy direct views redirect smoothly into Settings tabs if opened
    if (nextView === 'connectors') {
      set({ activeView: 'settings', activeSettingsTab: 'channels' });
      return;
    }
    if (nextView === 'apiKeys') {
      set({ activeView: 'settings', activeSettingsTab: 'apiKeys' });
      return;
    }

    set({
      activeView: nextView,
      ...(nextView === 'customers'
        ? { selectedCustomerId: null, customerScopeMode: 'all' }
        : nextView === 'orders'
          ? { ordersScopeMode: 'all' }
          : {}),
    });
  },

  openSettings: (tab) => {
    set((state) => ({
      activeView: 'settings',
      activeSettingsTab: tab ?? state.activeSettingsTab,
    }));
  },

  setActiveSettingsTab: (activeSettingsTab) => {
    set({ activeView: 'settings', activeSettingsTab });
  },

  showAllCustomers: () => {
    set({ activeView: 'customers', selectedCustomerId: null, customerScopeMode: 'all' });
  },

  showAllOrders: () => {
    set({ activeView: 'orders', ordersScopeMode: 'all' });
  },

  selectConversation: (selectedConversationId) => {
    const conv = selectedConversationId
      ? get().conversations.find((c) => c.id === selectedConversationId) ?? null
      : null;
    set({
      selectedConversationId,
      replyMode: 'reply',
      selectedCustomerId: conv ? conv.customerId : null,
      customerScopeMode: conv ? 'exclusive' : 'all',
      ordersScopeMode: conv ? 'exclusive' : 'all',
    });
    if (selectedConversationId && conv && conv.unread > 0) {
      void get().updateConversation(selectedConversationId, { unread: 0 });
    }
  },

  exitConversation: () => {
    set({
      selectedConversationId: null,
      selectedCustomerId: null,
      customerScopeMode: 'all',
      ordersScopeMode: 'all',
      activeView: 'inbox',
      replyMode: 'reply',
    });
  },

  openCustomerProfile: (customerId, exclusive = false) => {
    set({
      activeView: 'customers',
      selectedCustomerId: customerId,
      customerScopeMode: exclusive ? 'exclusive' : 'all',
    });
  },

  closeCustomerProfile: () => {
    const { customerScopeMode, selectedConversationId } = get();
    if (customerScopeMode === 'exclusive' && selectedConversationId) {
      set({ activeView: 'inbox' });
      return;
    }
    set({ selectedCustomerId: null, customerScopeMode: 'all' });
  },

  // ── Folder Actions ─────────────────────────────────────────────────────────
  setActiveFolderId: (activeFolderId) => set({ activeFolderId }),

  createFolder: async (payload) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.createFolder(payload);
      set((state) => ({ folders: [...state.folders, res.folder] }));
      pushToast(t(locale, 'toast.folderCreated'), 'success');
      return res.folder;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return null;
    }
  },

  updateFolder: async (folderId, patch) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.updateFolder(folderId, patch);
      set((state) => ({
        folders: state.folders.map((f) => (f.id === folderId ? res.folder : f)),
      }));
      pushToast(t(locale, 'toast.folderUpdated'), 'success');
      return res.folder;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return null;
    }
  },

  deleteFolder: async (folderId) => {
    const { locale, pushToast } = get();
    try {
      await csApi.deleteFolder(folderId);
      set((state) => ({
        folders: state.folders.filter((f) => f.id !== folderId),
        activeFolderId: state.activeFolderId === folderId ? null : state.activeFolderId,
      }));
      pushToast(t(locale, 'toast.folderDeleted'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  toggleCustomerInFolder: async (folderId, customerId) => {
    const folder = get().folders.find((f) => f.id === folderId);
    if (!folder) return false;
    const exists = folder.customerIds.includes(customerId);
    const nextIds = exists
      ? folder.customerIds.filter((id) => id !== customerId)
      : [...folder.customerIds, customerId];
    const updated = await get().updateFolder(folderId, { customerIds: nextIds });
    return Boolean(updated);
  },

  updateFolderSettings: async (patch) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.updateFolderSettings(patch);
      set({ folderSettings: res.folderSettings });
      pushToast(t(locale, 'toast.saved'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  // ── Pane Layout Actions ────────────────────────────────────────────────────
  toggleInbox: () => {
    get().togglePane('inbox');
  },

  toggleAgent: () => {
    get().togglePane('agentChat');
  },

  openPane: (id, dock) => {
    const panes = get().panes.map((p) =>
      p.id === id ? { ...p, open: true, ...(dock ? { dock } : {}) } : p
    );
    set({
      panes,
      inboxCollapsed: !isPaneOpen(panes, 'inbox'),
      agentCollapsed: !isPaneOpen(panes, 'agentChat'),
    });
    writeLayoutPrefs(panes);
  },

  closePane: (id) => {
    if (id === 'chat') return; // Main chat stays anchored
    const panes = get().panes.map((p) =>
      p.id === id ? { ...p, open: false, maximized: false } : p
    );
    set({
      panes,
      inboxCollapsed: !isPaneOpen(panes, 'inbox'),
      agentCollapsed: !isPaneOpen(panes, 'agentChat'),
    });
    writeLayoutPrefs(panes);
  },

  togglePane: (id) => {
    const current = get().panes.find((p) => p.id === id);
    if (!current) return;
    if (current.open) {
      get().closePane(id);
    } else {
      get().openPane(id);
    }
  },

  setPaneDock: (id, dock) => {
    const panes = get().panes.map((p) => {
      if (p.id !== id) return p;
      const defaultSize = dock === 'bottom' ? 280 : 340;
      const size =
        p.dock === 'bottom' && dock !== 'bottom'
          ? 340
          : p.dock !== 'bottom' && dock === 'bottom'
            ? 280
            : p.size || defaultSize;
      return { ...p, open: true, dock, size, maximized: false };
    });
    set({ panes });
    writeLayoutPrefs(panes);
  },

  setPaneSize: (id, size) => {
    const clamped = Math.max(180, Math.min(Math.round(size), 820));
    const panes = get().panes.map((p) => (p.id === id ? { ...p, size: clamped } : p));
    set({ panes });
    writeLayoutPrefs(panes);
  },

  setPairWeights: (firstId, firstWeight, secondId, secondWeight) => {
    const safeFirst = Math.max(0.25, Math.min(firstWeight, 10));
    const safeSecond = Math.max(0.25, Math.min(secondWeight, 10));
    const panes = get().panes.map((p) =>
      p.id === firstId
        ? { ...p, weight: safeFirst }
        : p.id === secondId
          ? { ...p, weight: safeSecond }
          : p
    );
    set({ panes });
    writeLayoutPrefs(panes);
  },

  togglePaneMaximize: (id) => {
    const panes = get().panes.map((p) =>
      p.id === id ? { ...p, open: true, maximized: !p.maximized } : { ...p, maximized: false }
    );
    set({ panes });
    writeLayoutPrefs(panes);
  },

  resetPanesLayout: () => {
    const panes = cloneDefaultPanes();
    set({ panes, inboxCollapsed: false, agentCollapsed: false });
    writeLayoutPrefs(panes);
  },

  // ── Composer & Agent Side-Chat ─────────────────────────────────────────────
  setAiMode: (aiMode) => set({ aiMode }),
  setAiInstruction: (aiInstruction) => set({ aiInstruction }),
  setReplyDraft: (replyDraft) => set({ replyDraft }),
  setReplyMode: (replyMode) => set({ replyMode }),

  openAgentSideChat: (agentId) => {
    set((state) => ({
      activeView: 'inbox',
      activeSideAgentId: agentId ?? state.activeSideAgentId ?? state.agents[0]?.id ?? null,
    }));
    get().openPane('agentChat');
  },

  setActiveSideAgentId: (activeSideAgentId) => set({ activeSideAgentId }),

  sendSideChatMessage: (conversationId, prompt, agentId) => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    const { agents, activeSideAgentId, conversations, customers, locale } = get();
    const resolvedAgent =
      (agentId ? agents.find((a) => a.id === agentId) : undefined) ??
      (activeSideAgentId ? agents.find((a) => a.id === activeSideAgentId) : undefined) ??
      agents[0] ??
      null;
    const conv = conversations.find((c) => c.id === conversationId) ?? null;
    const customer = conv ? customers.find((c) => c.id === conv.customerId) ?? null : null;

    const agentName = resolvedAgent?.name || (locale === 'ar' ? 'المساعد' : 'Assistant');
    const resolvedAgentId = resolvedAgent?.id || 'default';
    const nowIso = new Date().toISOString();

    const userEntry: AgentSideChatMessage = {
      id: `sc-u-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      role: 'user',
      agentId: resolvedAgentId,
      agentName,
      text: trimmed,
      createdAt: nowIso,
    };

    const reply = generateAgentSideChatReply({
      prompt: trimmed,
      agentName,
      customer,
      conversation: conv,
      locale,
    });

    const agentEntry: AgentSideChatMessage = {
      id: `sc-a-${Date.now() + 1}-${Math.random().toString(36).slice(2, 5)}`,
      role: 'agent',
      agentId: resolvedAgentId,
      agentName,
      text: reply.text,
      draftReply: reply.draftReply,
      draftStatus: 'pending',
      rationale: reply.rationale,
      sources: reply.sources,
      extractedOrder: reply.extractedOrder,
      createdAt: new Date().toISOString(),
    };

    set((state) => ({
      activeSideAgentId: resolvedAgent?.id ?? state.activeSideAgentId,
      sideChatByConversation: {
        ...state.sideChatByConversation,
        [conversationId]: [
          ...(state.sideChatByConversation[conversationId] ?? []),
          userEntry,
          agentEntry,
        ],
      },
    }));
  },

  setSideChatDraftStatus: (conversationId, messageId, status) => {
    set((state) => ({
      sideChatByConversation: {
        ...state.sideChatByConversation,
        [conversationId]: (state.sideChatByConversation[conversationId] ?? []).map((m) =>
          m.id === messageId ? { ...m, draftStatus: status } : m
        ),
      },
    }));
  },

  clearSideChat: (conversationId) => {
    set((state) => ({
      sideChatByConversation: {
        ...state.sideChatByConversation,
        [conversationId]: [],
      },
    }));
  },

  pushToast: (message, tone = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((state) => ({ toasts: [...state.toasts.slice(-3), { id, message, tone }] }));
    window.setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) }));
    }, 3400);
  },

  dismissToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) }));
  },

  // ── Hydration & Sync with OpenClaw Host Team/Agents ────────────────────────
  hydrateWorkspace: async () => {
    set({ loading: true, loadError: null });
    try {
      const data = await csApi.getWorkspace();
      const currentSelected = get().selectedConversationId;
      const stillExists =
        currentSelected && data.conversations.some((c) => c.id === currentSelected);

      // Merge any host-provided OpenClaw/Axoz team members & agents (never overwrites workspace edits)
      const hostTeam = readHostTeamMembers();
      const mergedTeam = [...(data.teamMembers ?? [])];
      for (const ht of hostTeam) {
        if (!mergedTeam.some((m) => m.id === ht.id || m.handle === ht.handle)) {
          mergedTeam.push({
            ...ht,
            color: ht.color || '#14866d',
            source: 'host',
          });
        }
      }

      const hostAgents = readHostAgents();
      const mergedAgents = [...(data.agents ?? [])];
      for (const ha of hostAgents) {
        if (!mergedAgents.some((a) => a.id === ha.id)) {
          mergedAgents.push({
            ...ha,
            autoReplyScope: 'off',
            autoReplyConversations: [],
            source: 'host',
          });
        }
      }

      const nextStates: Record<string, ConnectorState> = { ...get().connectorStates };
      for (const ch of data.importedChannels) {
        if (!nextStates[ch.id]) {
          nextStates[ch.id] = createInitialConnectorState(ch);
        }
      }

      set({
        customers: data.customers.map((c) => ({
          ...c,
          customFields: Array.isArray(c.customFields) ? c.customFields : [],
        })),
        conversations: data.conversations,
        importedChannels: data.importedChannels,
        teamMembers: mergedTeam,
        agents: mergedAgents,
        folders: Array.isArray(data.folders) ? data.folders : [],
        folderSettings: data.folderSettings ?? {
          showContactCount: true,
          showUnreadGlow: true,
        },
        activeSideAgentId: get().activeSideAgentId ?? mergedAgents[0]?.id ?? null,
        connectorStates: nextStates,
        selectedConversationId: stillExists ? currentSelected : null,
        loading: false,
        hydrated: true,
      });
    } catch (error) {
      set({
        loading: false,
        hydrated: true,
        loadError: error instanceof Error ? error.message : 'Unable to reach workspace server',
      });
    }
  },

  createCustomer: async (payload) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.createCustomer(payload);
      set((state) => ({ customers: [res.customer, ...state.customers] }));
      pushToast(t(locale, 'toast.created'), 'success');
      return res.customer;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return null;
    }
  },

  updateCustomer: async (customerId, patch) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.updateCustomer(customerId, patch);
      set((state) => ({
        customers: state.customers.map((c) => (c.id === customerId ? res.customer : c)),
      }));
      pushToast(t(locale, 'toast.saved'), 'success');
      return res.customer;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return null;
    }
  },

  deleteCustomer: async (customerId) => {
    const { locale, pushToast } = get();
    try {
      await csApi.deleteCustomer(customerId);
      set((state) => {
        const nextConvs = state.conversations.filter((c) => c.customerId !== customerId);
        return {
          customers: state.customers.filter((c) => c.id !== customerId),
          conversations: nextConvs,
          folders: state.folders.map((f) => ({
            ...f,
            customerIds: f.customerIds.filter((id) => id !== customerId),
          })),
          selectedCustomerId: state.selectedCustomerId === customerId ? null : state.selectedCustomerId,
          selectedConversationId:
            state.selectedConversationId && !nextConvs.some((c) => c.id === state.selectedConversationId)
              ? null
              : state.selectedConversationId,
        };
      });
      pushToast(t(locale, 'toast.deleted'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  addNote: async (customerId, text) => {
    const { locale, operatorName, pushToast } = get();
    try {
      const res = await csApi.addNote(customerId, text, operatorName);
      set((state) => ({
        customers: state.customers.map((c) => (c.id === customerId ? res.customer : c)),
      }));
      pushToast(t(locale, 'toast.saved'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  deleteNote: async (customerId, noteId) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.deleteNote(customerId, noteId);
      set((state) => ({
        customers: state.customers.map((c) => (c.id === customerId ? res.customer : c)),
      }));
      pushToast(t(locale, 'toast.deleted'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  addAddress: async (customerId, payload) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.addAddress(customerId, payload);
      set((state) => ({
        customers: state.customers.map((c) => (c.id === customerId ? res.customer : c)),
      }));
      pushToast(t(locale, 'toast.saved'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  deleteAddress: async (customerId, addressId) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.deleteAddress(customerId, addressId);
      set((state) => ({
        customers: state.customers.map((c) => (c.id === customerId ? res.customer : c)),
      }));
      pushToast(t(locale, 'toast.deleted'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  addOrder: async (customerId, payload) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.addOrder(customerId, payload);
      set((state) => ({
        customers: state.customers.map((c) => (c.id === customerId ? res.customer : c)),
      }));
      pushToast(t(locale, 'toast.created'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  updateOrderStatus: async (customerId, orderId, status) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.updateOrder(customerId, orderId, { status });
      set((state) => ({
        customers: state.customers.map((c) => (c.id === customerId ? res.customer : c)),
      }));
      pushToast(t(locale, 'toast.saved'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  deleteOrder: async (customerId, orderId) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.deleteOrder(customerId, orderId);
      set((state) => ({
        customers: state.customers.map((c) => (c.id === customerId ? res.customer : c)),
      }));
      pushToast(t(locale, 'toast.deleted'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  createConversation: async (payload) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.createConversation(payload);
      set((state) => {
        const exists = state.customers.some((c) => c.id === res.customer.id);
        return {
          customers: exists ? state.customers : [res.customer, ...state.customers],
          conversations: [res.conversation, ...state.conversations],
          selectedConversationId: res.conversation.id,
          selectedCustomerId: res.customer.id,
          customerScopeMode: 'exclusive',
          ordersScopeMode: 'exclusive',
          activeView: 'inbox',
        };
      });
      pushToast(t(locale, 'toast.created'), 'success');
      return res.conversation;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return null;
    }
  },

  updateConversation: async (conversationId, patch) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.updateConversation(conversationId, patch);
      set((state) => ({
        conversations: state.conversations.map((c) => (c.id === conversationId ? res.conversation : c)),
      }));
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  sendMessage: async (conversationId, text, type) => {
    const { locale, operatorName, pushToast, agents, customers } = get();
    try {
      const res = await csApi.addMessage(conversationId, {
        text,
        type,
        ...(type === 'note' || type === 'agent' ? { author: operatorName } : {}),
      });
      set((state) => ({
        conversations: state.conversations.map((c) => (c.id === conversationId ? res.conversation : c)),
      }));

      // Auto-reply trigger when a customer message arrives and an agent is authorized
      if (type === 'customer') {
        const autoAgent =
          agents.find(
            (a) =>
              a.autoReplyScope === 'global' ||
              (a.autoReplyScope === 'conversation' && a.autoReplyConversations.includes(conversationId))
          ) ??
          agents.find((a) => a.autoReplyConversations.includes(conversationId)) ??
          null;

        if (autoAgent) {
          const customer = customers.find((c) => c.id === res.conversation.customerId) ?? null;
          const draft = generateAiSuggestion({
            customer,
            conversation: res.conversation,
            locale,
            mode: 'suggest',
          }).draft;
          if (draft.trim()) {
            await get().sendAgentReply(conversationId, {
              text: draft,
              agentId: autoAgent.id,
              agentName: autoAgent.name,
              internalAgentName: autoAgent.internalName,
              autoReplied: true,
            });
          }
        }
      }

      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  transferConversation: async (conversationId, payload) => {
    const { locale, operatorName, pushToast } = get();
    try {
      const res = await csApi.transferConversation(conversationId, {
        ...payload,
        author: operatorName,
      });
      set((state) => ({
        conversations: state.conversations.map((c) => (c.id === conversationId ? res.conversation : c)),
      }));
      pushToast(t(locale, 'toast.transferred', { name: payload.memberName }), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  sendAgentReply: async (conversationId, payload) => {
    const { locale, operatorName, pushToast } = get();
    try {
      const res = await csApi.addAgentReply(conversationId, {
        ...payload,
        operatorName,
        approvedBy: payload.autoReplied ? undefined : operatorName,
      });
      set((state) => ({
        conversations: state.conversations.map((c) => (c.id === conversationId ? res.conversation : c)),
      }));
      pushToast(
        t(
          locale,
          payload.autoReplied ? 'toast.agentAutoReplied' : 'toast.agentReplied',
          { name: payload.agentName }
        ),
        'success'
      );
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  deleteConversation: async (conversationId) => {
    const { locale, pushToast } = get();
    try {
      await csApi.deleteConversation(conversationId);
      set((state) => {
        const next = state.conversations.filter((c) => c.id !== conversationId);
        return {
          conversations: next,
          selectedConversationId:
            state.selectedConversationId === conversationId ? next[0]?.id ?? null : state.selectedConversationId,
        };
      });
      pushToast(t(locale, 'toast.deleted'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  // ── Team & Agent Directory ─────────────────────────────────────────────────
  upsertTeamMember: async (payload) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.upsertTeamMember(payload);
      set((state) => {
        const exists = state.teamMembers.some((m) => m.id === res.member.id);
        return {
          teamMembers: exists
            ? state.teamMembers.map((m) => (m.id === res.member.id ? res.member : m))
            : [...state.teamMembers, res.member],
        };
      });
      pushToast(t(locale, 'toast.memberAdded'), 'success');
      return res.member;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return null;
    }
  },

  removeTeamMember: async (memberId) => {
    const { locale, pushToast } = get();
    try {
      await csApi.removeTeamMember(memberId);
      set((state) => ({
        teamMembers: state.teamMembers.filter((m) => m.id !== memberId),
      }));
      pushToast(t(locale, 'toast.deleted'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  upsertAgent: async (payload) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.upsertAgent(payload);
      set((state) => {
        const exists = state.agents.some((a) => a.id === res.agent.id);
        return {
          agents: exists
            ? state.agents.map((a) => (a.id === res.agent.id ? res.agent : a))
            : [...state.agents, res.agent],
          activeSideAgentId: state.activeSideAgentId ?? res.agent.id,
        };
      });
      pushToast(t(locale, 'toast.agentAdded'), 'success');
      return res.agent;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return null;
    }
  },

  updateAgentAutoReply: async (agentId, scope, conversationId) => {
    const { locale, pushToast } = get();
    try {
      const patch =
        scope === 'conversation' && conversationId
          ? { autoReplyScope: scope, conversationId, enabled: true }
          : scope === 'off' && conversationId
            ? { autoReplyScope: 'off' as AutoReplyScope, conversationId, enabled: false }
            : { autoReplyScope: scope };

      const res = await csApi.updateAgentPermissions(agentId, patch);
      set((state) => ({
        agents: state.agents.map((a) => (a.id === agentId ? res.agent : a)),
      }));
      pushToast(t(locale, 'toast.saved'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  removeAgent: async (agentId) => {
    const { locale, pushToast } = get();
    try {
      await csApi.removeAgent(agentId);
      set((state) => {
        const next = state.agents.filter((a) => a.id !== agentId);
        return {
          agents: next,
          activeSideAgentId:
            state.activeSideAgentId === agentId ? next[0]?.id ?? null : state.activeSideAgentId,
        };
      });
      pushToast(t(locale, 'toast.deleted'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  // ── Marketplace Channels ───────────────────────────────────────────────────
  importChannel: async (payload) => {
    const { locale, pushToast } = get();
    try {
      const res = await csApi.importChannel(payload);
      set((state) => {
        const exists = state.importedChannels.some((c) => c.id === res.channel.id);
        return {
          importedChannels: exists
            ? state.importedChannels
            : [res.channel, ...state.importedChannels],
          connectorStates: {
            ...state.connectorStates,
            [res.channel.id]:
              state.connectorStates[res.channel.id] ?? createInitialConnectorState(res.channel),
          },
        };
      });
      pushToast(t(locale, 'toast.imported'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  removeImportedChannel: async (id) => {
    const { locale, pushToast } = get();
    try {
      await csApi.removeImportedChannel(id);
      set((state) => {
        const nextStates = { ...state.connectorStates };
        delete nextStates[id];
        return {
          importedChannels: state.importedChannels.filter((c) => c.id !== id),
          connectorStates: nextStates,
        };
      });
      pushToast(t(locale, 'toast.deleted'), 'success');
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
      return false;
    }
  },

  saveConnectorConfig: (id, config) => {
    set((state) => ({
      connectorStates: {
        ...state.connectorStates,
        [id]: {
          ...(state.connectorStates[id] ?? {
            status: 'disconnected',
            lastCheckedAt: null,
            lastLatencyMs: null,
            lastStatus: null,
            lastError: null,
          }),
          config: { ...config },
        },
      },
    }));
  },

  disconnectConnector: (id) => {
    const ch = get().importedChannels.find((c) => c.id === id);
    if (!ch) return;
    set((state) => ({
      connectorStates: {
        ...state.connectorStates,
        [id]: createInitialConnectorState(ch),
      },
    }));
  },

  testConnector: async (channel, overrideConfig) => {
    const { locale, pushToast } = get();
    const config = overrideConfig ?? get().connectorStates[channel.id]?.config ?? {};

    if (!isChannelConfigured(channel, config)) {
      pushToast(t(locale, 'connectors.requiredHint'), 'error');
      return false;
    }

    set((state) => ({
      testingConnectors: { ...state.testingConnectors, [channel.id]: true },
      connectorStates: {
        ...state.connectorStates,
        [channel.id]: {
          ...(state.connectorStates[channel.id] ?? createInitialConnectorState(channel)),
          config: { ...config },
        },
      },
    }));

    try {
      const reqPayload = buildChannelTestRequest(channel, config);
      const res = await csApi.testConnector(reqPayload);
      const now = new Date().toISOString();
      set((state) => ({
        testingConnectors: { ...state.testingConnectors, [channel.id]: false },
        connectorStates: {
          ...state.connectorStates,
          [channel.id]: {
            ...state.connectorStates[channel.id],
            config: { ...config },
            status: res.ok ? 'connected' : 'error',
            lastCheckedAt: now,
            lastLatencyMs: res.latencyMs ?? null,
            lastStatus: res.status ?? null,
            lastError: res.ok ? null : res.error || `HTTP ${res.status}`,
          },
        },
      }));
      if (res.ok) {
        pushToast(t(locale, 'toast.testOk', { name: channel.name, ms: res.latencyMs ?? 0 }), 'success');
      } else {
        pushToast(
          t(locale, 'toast.testFailed', { name: channel.name, error: res.error || `HTTP ${res.status}` }),
          'error'
        );
      }
      return res.ok;
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Network error';
      set((state) => ({
        testingConnectors: { ...state.testingConnectors, [channel.id]: false },
        connectorStates: {
          ...state.connectorStates,
          [channel.id]: {
            ...state.connectorStates[channel.id],
            status: 'error',
            lastCheckedAt: new Date().toISOString(),
            lastLatencyMs: null,
            lastStatus: 0,
            lastError: errMsg,
          },
        },
      }));
      pushToast(t(locale, 'toast.testFailed', { name: channel.name, error: errMsg }), 'error');
      return false;
    }
  },

  testAllConfiguredConnectors: async () => {
    const { importedChannels, connectorStates, testConnector } = get();
    const configured = importedChannels.filter((ch) =>
      isChannelConfigured(ch, connectorStates[ch.id]?.config ?? {})
    );
    await Promise.all(configured.map((ch) => testConnector(ch)));
  },
}));
