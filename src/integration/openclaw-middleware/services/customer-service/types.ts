import type {
  AgentDirectoryRecord,
  AgentKeyMeta,
  AgentScope,
  AutoReplyScope,
  ChannelId,
  ConversationPriority,
  ConversationRecord,
  ConversationStatus,
  CustomerAddress,
  CustomerFolder,
  CustomerNote,
  CustomerOrder,
  CustomerRecord,
  FolderSettings,
  ImportedChannelRecord,
  MessageRecord,
  MessageType,
  OrderStatus,
  TeamMemberRecord,
} from '../../../../features/customer-service/types.ts';
import type { OpenClawDisposer, OpenClawHostSnapshot } from '../../types.ts';

export const CS_SERVICE_ID = 'customer-service';
export const CS_SERVICE_VERSION = '1.0.0';
export const CS_OPENCLAW_PLUGIN_ID = 'customer-service';
export const CS_OPENCLAW_PAGE_ID = 'customer-service';
export const CS_OPENCLAW_HTTP_PREFIX = '/api/customer-service';
export const CS_STANDALONE_HTTP_PREFIX = '/api/ui';
export const CS_OPENCLAW_EVENT_CHANGED = 'customer-service.changed';

export const CS_OPENCLAW_RPC_METHODS = {
  workspaceGet: 'customer-service.workspace.get',
  customersCreate: 'customer-service.customers.create',
  customersUpdate: 'customer-service.customers.update',
  customersDelete: 'customer-service.customers.delete',
  conversationsCreate: 'customer-service.conversations.create',
  conversationsUpdate: 'customer-service.conversations.update',
  conversationsDelete: 'customer-service.conversations.delete',
  messagesAdd: 'customer-service.messages.add',
  conversationsTransfer: 'customer-service.conversations.transfer',
  conversationsAgentReply: 'customer-service.conversations.agentReply',
  foldersCreate: 'customer-service.folders.create',
  foldersUpdate: 'customer-service.folders.update',
  foldersDelete: 'customer-service.folders.delete',
  folderSettingsUpdate: 'customer-service.folderSettings.update',
  teamList: 'customer-service.team.list',
  agentsList: 'customer-service.agents.list',
} as const;

export interface CustomerServiceWorkspacePayload {
  ok: true;
  customers: CustomerRecord[];
  conversations: ConversationRecord[];
  importedChannels: ImportedChannelRecord[];
  teamMembers: TeamMemberRecord[];
  agents: AgentDirectoryRecord[];
  folders: CustomerFolder[];
  folderSettings: FolderSettings;
  updatedAt: string;
  updatedBy: string;
}

export interface CustomerServiceConnectorTestResult {
  ok: boolean;
  status: number;
  statusText?: string;
  latencyMs?: number;
  error?: string | null;
}

export interface CustomerServiceHostContext {
  mode: OpenClawHostSnapshot['mode'];
  locale: string;
  connected: boolean;
  canRead: boolean;
  canWrite: boolean;
  canAdmin: boolean;
  hostAgents: AgentDirectoryRecord[];
  hostSessionCount: number;
}

export interface CustomerServiceClient {
  readonly mode: OpenClawHostSnapshot['mode'];
  readonly apiPrefix: string;
  getWorkspace(): Promise<CustomerServiceWorkspacePayload>;
  createCustomer(payload: Partial<CustomerRecord> & { name: string }): Promise<{ ok: true; customer: CustomerRecord }>;
  updateCustomer(customerId: string, patch: Partial<CustomerRecord>): Promise<{ ok: true; customer: CustomerRecord }>;
  deleteCustomer(customerId: string): Promise<{ ok: true }>;
  addNote(customerId: string, text: string, author: string): Promise<{ ok: true; note: CustomerNote; customer: CustomerRecord }>;
  deleteNote(customerId: string, noteId: string): Promise<{ ok: true; customer: CustomerRecord }>;
  addAddress(
    customerId: string,
    payload: { label: string; line: string; city: string; country?: string; isDefault?: boolean }
  ): Promise<{ ok: true; address: CustomerAddress; customer: CustomerRecord }>;
  deleteAddress(customerId: string, addressId: string): Promise<{ ok: true; customer: CustomerRecord }>;
  addOrder(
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
  ): Promise<{ ok: true; order: CustomerOrder; customer: CustomerRecord }>;
  updateOrder(customerId: string, orderId: string, patch: Partial<CustomerOrder>): Promise<{ ok: true; order: CustomerOrder; customer: CustomerRecord }>;
  deleteOrder(customerId: string, orderId: string): Promise<{ ok: true; customer: CustomerRecord }>;
  createConversation(payload: {
    customerId?: string;
    customerName?: string;
    phone?: string;
    email?: string;
    city?: string;
    channel: ChannelId;
    initialMessage?: string;
    initialType?: 'customer' | 'agent';
    priority?: ConversationPriority;
  }): Promise<{ ok: true; conversation: ConversationRecord; customer: CustomerRecord }>;
  updateConversation(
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
  ): Promise<{ ok: true; conversation: ConversationRecord }>;
  addMessage(conversationId: string, payload: { type: MessageType; text: string; author?: string }): Promise<{ ok: true; message: MessageRecord; conversation: ConversationRecord }>;
  transferConversation(
    conversationId: string,
    payload: { memberId?: string; memberName: string; comment?: string; author?: string }
  ): Promise<{ ok: true; conversation: ConversationRecord; note: MessageRecord }>;
  addAgentReply(
    conversationId: string,
    payload: {
      text: string;
      agentId?: string;
      agentName: string;
      internalAgentName?: string;
      operatorName?: string;
      autoReplied?: boolean;
      approvedBy?: string;
    }
  ): Promise<{ ok: true; message: MessageRecord; conversation: ConversationRecord }>;
  deleteConversation(conversationId: string): Promise<{ ok: true }>;
  listTeamMembers(): Promise<{ ok: true; teamMembers: TeamMemberRecord[] }>;
  upsertTeamMember(payload: Partial<TeamMemberRecord> & { name: string }): Promise<{ ok: true; member: TeamMemberRecord }>;
  removeTeamMember(memberId: string): Promise<{ ok: true }>;
  listAgents(): Promise<{ ok: true; agents: AgentDirectoryRecord[] }>;
  upsertAgent(payload: Partial<AgentDirectoryRecord> & { name: string }): Promise<{ ok: true; agent: AgentDirectoryRecord }>;
  updateAgentPermissions(
    agentId: string,
    patch: {
      autoReplyScope?: AutoReplyScope;
      conversationId?: string;
      enabled?: boolean;
      name?: string;
      internalName?: string;
      role?: string;
    }
  ): Promise<{ ok: true; agent: AgentDirectoryRecord }>;
  removeAgent(agentId: string): Promise<{ ok: true }>;
  createFolder(payload: {
    name: string;
    color?: string;
    customerIds?: string[];
    showCount?: boolean;
    showUnreadGlow?: boolean;
  }): Promise<{ ok: true; folder: CustomerFolder }>;
  updateFolder(
    folderId: string,
    patch: {
      name?: string;
      color?: string;
      customerIds?: string[];
      showCount?: boolean | null;
      showUnreadGlow?: boolean | null;
    }
  ): Promise<{ ok: true; folder: CustomerFolder }>;
  deleteFolder(folderId: string): Promise<{ ok: true }>;
  updateFolderSettings(patch: Partial<FolderSettings>): Promise<{ ok: true; folderSettings: FolderSettings }>;
  importChannel(payload: Omit<ImportedChannelRecord, 'id' | 'importedAt'>): Promise<{ ok: true; channel: ImportedChannelRecord }>;
  removeImportedChannel(id: string): Promise<{ ok: true }>;
  listAgentKeys(): Promise<{ ok: true; keys: AgentKeyMeta[] }>;
  createAgentKey(name: string, scopes: AgentScope[]): Promise<{ ok: true; key: AgentKeyMeta; token: string }>;
  updateAgentKey(keyId: string, patch: { name?: string; scopes?: AgentScope[]; enabled?: boolean }): Promise<{ ok: true; key: AgentKeyMeta }>;
  revokeAgentKey(keyId: string): Promise<{ ok: true }>;
  testConnector(payload: { url: string; method: 'GET' | 'HEAD'; headers: Record<string, string> }): Promise<CustomerServiceConnectorTestResult>;
  onWorkspaceChanged(listener: (payload: unknown) => void): OpenClawDisposer;
  getHostContext(): CustomerServiceHostContext;
}

export interface CustomerServiceModuleOptions {
  /** Override HTTP prefix (defaults to `/api/customer-service` when hosted in OpenClaw, `/api/ui` standalone) */
  apiPrefix?: string;
  /** Prefer OpenClaw Gateway RPC methods for core read/write ops when hosted */
  preferRpc?: boolean;
  /** Navigation label shown inside OpenClaw Control UI sidebar */
  navigationLabel?: string;
  /** Sidebar ordering inside OpenClaw Control UI */
  navigationOrder?: number;
  /** Whether to register Control UI page & navigation automatically on activation */
  registerControlUi?: boolean;
}
