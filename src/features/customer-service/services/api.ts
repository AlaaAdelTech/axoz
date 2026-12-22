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
} from '../types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
  if (!res.ok || data?.ok === false) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data;
}

export const csApi = {
  getWorkspace() {
    return requestJson<{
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
    }>('/api/ui/workspace');
  },

  createCustomer(payload: Partial<CustomerRecord> & { name: string }) {
    return requestJson<{ ok: true; customer: CustomerRecord }>('/api/ui/customers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateCustomer(customerId: string, patch: Partial<CustomerRecord>) {
    return requestJson<{ ok: true; customer: CustomerRecord }>(
      `/api/ui/customers/${encodeURIComponent(customerId)}`,
      { method: 'PATCH', body: JSON.stringify(patch) }
    );
  },

  deleteCustomer(customerId: string) {
    return requestJson<{ ok: true }>(`/api/ui/customers/${encodeURIComponent(customerId)}`, {
      method: 'DELETE',
    });
  },

  addNote(customerId: string, text: string, author: string) {
    return requestJson<{ ok: true; note: CustomerNote; customer: CustomerRecord }>(
      `/api/ui/customers/${encodeURIComponent(customerId)}/notes`,
      { method: 'POST', body: JSON.stringify({ text, author }) }
    );
  },

  deleteNote(customerId: string, noteId: string) {
    return requestJson<{ ok: true; customer: CustomerRecord }>(
      `/api/ui/customers/${encodeURIComponent(customerId)}/notes/${encodeURIComponent(noteId)}`,
      { method: 'DELETE' }
    );
  },

  addAddress(
    customerId: string,
    payload: { label: string; line: string; city: string; country?: string; isDefault?: boolean }
  ) {
    return requestJson<{ ok: true; address: CustomerAddress; customer: CustomerRecord }>(
      `/api/ui/customers/${encodeURIComponent(customerId)}/addresses`,
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  deleteAddress(customerId: string, addressId: string) {
    return requestJson<{ ok: true; customer: CustomerRecord }>(
      `/api/ui/customers/${encodeURIComponent(customerId)}/addresses/${encodeURIComponent(addressId)}`,
      { method: 'DELETE' }
    );
  },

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
  ) {
    return requestJson<{ ok: true; order: CustomerOrder; customer: CustomerRecord }>(
      `/api/ui/customers/${encodeURIComponent(customerId)}/orders`,
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  updateOrder(customerId: string, orderId: string, patch: Partial<CustomerOrder>) {
    return requestJson<{ ok: true; order: CustomerOrder; customer: CustomerRecord }>(
      `/api/ui/customers/${encodeURIComponent(customerId)}/orders/${encodeURIComponent(orderId)}`,
      { method: 'PATCH', body: JSON.stringify(patch) }
    );
  },

  deleteOrder(customerId: string, orderId: string) {
    return requestJson<{ ok: true; customer: CustomerRecord }>(
      `/api/ui/customers/${encodeURIComponent(customerId)}/orders/${encodeURIComponent(orderId)}`,
      { method: 'DELETE' }
    );
  },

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
  }) {
    return requestJson<{ ok: true; conversation: ConversationRecord; customer: CustomerRecord }>(
      '/api/ui/conversations',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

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
  ) {
    return requestJson<{ ok: true; conversation: ConversationRecord }>(
      `/api/ui/conversations/${encodeURIComponent(conversationId)}`,
      { method: 'PATCH', body: JSON.stringify(patch) }
    );
  },

  addMessage(conversationId: string, payload: { type: MessageType; text: string; author?: string }) {
    return requestJson<{ ok: true; message: MessageRecord; conversation: ConversationRecord }>(
      `/api/ui/conversations/${encodeURIComponent(conversationId)}/messages`,
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  transferConversation(
    conversationId: string,
    payload: { memberId?: string; memberName: string; comment?: string; author?: string }
  ) {
    return requestJson<{ ok: true; conversation: ConversationRecord; note: MessageRecord }>(
      `/api/ui/conversations/${encodeURIComponent(conversationId)}/transfer`,
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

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
  ) {
    return requestJson<{ ok: true; message: MessageRecord; conversation: ConversationRecord }>(
      `/api/ui/conversations/${encodeURIComponent(conversationId)}/agent-reply`,
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  deleteConversation(conversationId: string) {
    return requestJson<{ ok: true }>(
      `/api/ui/conversations/${encodeURIComponent(conversationId)}`,
      { method: 'DELETE' }
    );
  },

  // Team members (OpenClaw host-compatible team structure)
  listTeamMembers() {
    return requestJson<{ ok: true; teamMembers: TeamMemberRecord[] }>('/api/ui/team');
  },

  upsertTeamMember(payload: Partial<TeamMemberRecord> & { name: string }) {
    return requestJson<{ ok: true; member: TeamMemberRecord }>('/api/ui/team', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  removeTeamMember(memberId: string) {
    return requestJson<{ ok: true }>(`/api/ui/team/${encodeURIComponent(memberId)}`, {
      method: 'DELETE',
    });
  },

  // Agents & Auto-Reply Permissions
  listAgents() {
    return requestJson<{ ok: true; agents: AgentDirectoryRecord[] }>('/api/ui/agents');
  },

  upsertAgent(payload: Partial<AgentDirectoryRecord> & { name: string }) {
    return requestJson<{ ok: true; agent: AgentDirectoryRecord }>('/api/ui/agents', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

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
  ) {
    return requestJson<{ ok: true; agent: AgentDirectoryRecord }>(
      `/api/ui/agents/${encodeURIComponent(agentId)}`,
      { method: 'PATCH', body: JSON.stringify(patch) }
    );
  },

  removeAgent(agentId: string) {
    return requestJson<{ ok: true }>(`/api/ui/agents/${encodeURIComponent(agentId)}`, {
      method: 'DELETE',
    });
  },

  // Customer Folders & Folder Settings
  createFolder(payload: {
    name: string;
    color?: string;
    customerIds?: string[];
    showCount?: boolean;
    showUnreadGlow?: boolean;
  }) {
    return requestJson<{ ok: true; folder: CustomerFolder }>('/api/ui/folders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateFolder(
    folderId: string,
    patch: {
      name?: string;
      color?: string;
      customerIds?: string[];
      showCount?: boolean | null;
      showUnreadGlow?: boolean | null;
    }
  ) {
    return requestJson<{ ok: true; folder: CustomerFolder }>(
      `/api/ui/folders/${encodeURIComponent(folderId)}`,
      { method: 'PATCH', body: JSON.stringify(patch) }
    );
  },

  deleteFolder(folderId: string) {
    return requestJson<{ ok: true }>(`/api/ui/folders/${encodeURIComponent(folderId)}`, {
      method: 'DELETE',
    });
  },

  updateFolderSettings(patch: Partial<FolderSettings>) {
    return requestJson<{ ok: true; folderSettings: FolderSettings }>('/api/ui/folder-settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  // Marketplace imported channels (metadata only — no secrets)
  importChannel(payload: Omit<ImportedChannelRecord, 'id' | 'importedAt'>) {
    return requestJson<{ ok: true; channel: ImportedChannelRecord }>('/api/ui/channels/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  removeImportedChannel(id: string) {
    return requestJson<{ ok: true }>(`/api/ui/channels/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // Human-only Agent API keys
  listAgentKeys() {
    return requestJson<{ ok: true; keys: AgentKeyMeta[] }>('/api/ui/agent-keys');
  },

  createAgentKey(name: string, scopes: AgentScope[]) {
    return requestJson<{ ok: true; key: AgentKeyMeta; token: string }>('/api/ui/agent-keys', {
      method: 'POST',
      body: JSON.stringify({ name, scopes }),
    });
  },

  updateAgentKey(keyId: string, patch: { name?: string; scopes?: AgentScope[]; enabled?: boolean }) {
    return requestJson<{ ok: true; key: AgentKeyMeta }>(
      `/api/ui/agent-keys/${encodeURIComponent(keyId)}`,
      { method: 'PATCH', body: JSON.stringify(patch) }
    );
  },

  revokeAgentKey(keyId: string) {
    return requestJson<{ ok: true }>(`/api/ui/agent-keys/${encodeURIComponent(keyId)}`, {
      method: 'DELETE',
    });
  },

  async testConnector(payload: { url: string; method: 'GET' | 'HEAD'; headers: Record<string, string> }) {
    const res = await fetch('/api/connectors/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok: boolean;
      status: number;
      statusText?: string;
      latencyMs?: number;
      error?: string | null;
    };
    return data;
  },
};
