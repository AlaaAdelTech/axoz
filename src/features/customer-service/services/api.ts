import { getActiveCustomerServiceClient } from '../../../integration/openclaw-middleware/services/customer-service/index.ts';
import type {
  AgentDirectoryRecord,
  AgentScope,
  AutoReplyScope,
  ChannelId,
  ConversationPriority,
  ConversationStatus,
  CustomerOrder,
  CustomerRecord,
  FolderSettings,
  ImportedChannelRecord,
  MessageType,
  OrderStatus,
  TeamMemberRecord,
} from '../types';

/**
 * Thin compatibility facade kept for existing Customer Service UI modules.
 *
 * Every request is routed exclusively through the dedicated Customer Service
 * integration layer inside the generic OpenClaw middleware:
 *   UI -> csApi -> OpenClaw Middleware -> Customer Service Layer
 *        -> (OpenClaw Gateway RPC / plugin HTTP route  OR  standalone Express)
 */
export const csApi = {
  getWorkspace: () => getActiveCustomerServiceClient().getWorkspace(),
  createCustomer: (payload: Partial<CustomerRecord> & { name: string }) =>
    getActiveCustomerServiceClient().createCustomer(payload),
  updateCustomer: (customerId: string, patch: Partial<CustomerRecord>) =>
    getActiveCustomerServiceClient().updateCustomer(customerId, patch),
  deleteCustomer: (customerId: string) =>
    getActiveCustomerServiceClient().deleteCustomer(customerId),
  addNote: (customerId: string, text: string, author: string) =>
    getActiveCustomerServiceClient().addNote(customerId, text, author),
  deleteNote: (customerId: string, noteId: string) =>
    getActiveCustomerServiceClient().deleteNote(customerId, noteId),
  addAddress: (
    customerId: string,
    payload: { label: string; line: string; city: string; country?: string; isDefault?: boolean }
  ) => getActiveCustomerServiceClient().addAddress(customerId, payload),
  deleteAddress: (customerId: string, addressId: string) =>
    getActiveCustomerServiceClient().deleteAddress(customerId, addressId),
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
  ) => getActiveCustomerServiceClient().addOrder(customerId, payload),
  updateOrder: (customerId: string, orderId: string, patch: Partial<CustomerOrder>) =>
    getActiveCustomerServiceClient().updateOrder(customerId, orderId, patch),
  deleteOrder: (customerId: string, orderId: string) =>
    getActiveCustomerServiceClient().deleteOrder(customerId, orderId),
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
  }) => getActiveCustomerServiceClient().createConversation(payload),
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
  ) => getActiveCustomerServiceClient().updateConversation(conversationId, patch),
  addMessage: (conversationId: string, payload: { type: MessageType; text: string; author?: string }) =>
    getActiveCustomerServiceClient().addMessage(conversationId, payload),
  transferConversation: (
    conversationId: string,
    payload: { memberId?: string; memberName: string; comment?: string; author?: string }
  ) => getActiveCustomerServiceClient().transferConversation(conversationId, payload),
  addAgentReply: (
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
  ) => getActiveCustomerServiceClient().addAgentReply(conversationId, payload),
  deleteConversation: (conversationId: string) =>
    getActiveCustomerServiceClient().deleteConversation(conversationId),
  listTeamMembers: () => getActiveCustomerServiceClient().listTeamMembers(),
  upsertTeamMember: (payload: Partial<TeamMemberRecord> & { name: string }) =>
    getActiveCustomerServiceClient().upsertTeamMember(payload),
  removeTeamMember: (memberId: string) =>
    getActiveCustomerServiceClient().removeTeamMember(memberId),
  listAgents: () => getActiveCustomerServiceClient().listAgents(),
  upsertAgent: (payload: Partial<AgentDirectoryRecord> & { name: string }) =>
    getActiveCustomerServiceClient().upsertAgent(payload),
  updateAgentPermissions: (
    agentId: string,
    patch: {
      autoReplyScope?: AutoReplyScope;
      conversationId?: string;
      enabled?: boolean;
      name?: string;
      internalName?: string;
      role?: string;
    }
  ) => getActiveCustomerServiceClient().updateAgentPermissions(agentId, patch),
  removeAgent: (agentId: string) => getActiveCustomerServiceClient().removeAgent(agentId),
  createFolder: (payload: {
    name: string;
    color?: string;
    customerIds?: string[];
    showCount?: boolean;
    showUnreadGlow?: boolean;
  }) => getActiveCustomerServiceClient().createFolder(payload),
  updateFolder: (
    folderId: string,
    patch: {
      name?: string;
      color?: string;
      customerIds?: string[];
      showCount?: boolean | null;
      showUnreadGlow?: boolean | null;
    }
  ) => getActiveCustomerServiceClient().updateFolder(folderId, patch),
  deleteFolder: (folderId: string) => getActiveCustomerServiceClient().deleteFolder(folderId),
  updateFolderSettings: (patch: Partial<FolderSettings>) =>
    getActiveCustomerServiceClient().updateFolderSettings(patch),
  importChannel: (payload: Omit<ImportedChannelRecord, 'id' | 'importedAt'>) =>
    getActiveCustomerServiceClient().importChannel(payload),
  removeImportedChannel: (id: string) =>
    getActiveCustomerServiceClient().removeImportedChannel(id),
  listAgentKeys: () => getActiveCustomerServiceClient().listAgentKeys(),
  createAgentKey: (name: string, scopes: AgentScope[]) =>
    getActiveCustomerServiceClient().createAgentKey(name, scopes),
  updateAgentKey: (keyId: string, patch: { name?: string; scopes?: AgentScope[]; enabled?: boolean }) =>
    getActiveCustomerServiceClient().updateAgentKey(keyId, patch),
  revokeAgentKey: (keyId: string) => getActiveCustomerServiceClient().revokeAgentKey(keyId),
  testConnector: (payload: { url: string; method: 'GET' | 'HEAD'; headers: Record<string, string> }) =>
    getActiveCustomerServiceClient().testConnector(payload),
};
