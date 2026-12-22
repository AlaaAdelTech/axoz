import type { OpenClawMiddleware } from '../../types.ts';
import { buildCustomerServiceHostContext } from './hostSync.ts';
import {
  CS_OPENCLAW_EVENT_CHANGED,
  CS_OPENCLAW_HTTP_PREFIX,
  CS_OPENCLAW_RPC_METHODS,
  CS_STANDALONE_HTTP_PREFIX,
  type CustomerServiceClient,
  type CustomerServiceConnectorTestResult,
  type CustomerServiceModuleOptions,
  type CustomerServiceWorkspacePayload,
} from './types.ts';

function enc(id: string): string {
  return encodeURIComponent(id);
}

/**
 * Dedicated Customer Service client adapter sitting strictly inside the
 * OpenClaw integration middleware layer.
 *
 * Dual-mode routing:
 *   - Inside OpenClaw (`openclaw-host`): uses Gateway RPC (`customer-service.*`)
 *     for primary operations when `preferRpc` is enabled, and OpenClaw's plugin
 *     HTTP prefix (`/api/customer-service/*`) scoped under `host.basePath`.
 *   - Standalone (`standalone-http`): routes cleanly to local Express (`/api/ui/*`).
 */
export function createCustomerServiceClient(
  middleware: OpenClawMiddleware,
  options: CustomerServiceModuleOptions = {}
): CustomerServiceClient {
  const isHosted = middleware.mode === 'openclaw-host';
  const apiPrefix =
    options.apiPrefix ?? (isHosted ? CS_OPENCLAW_HTTP_PREFIX : CS_STANDALONE_HTTP_PREFIX);
  const preferRpc = Boolean(options.preferRpc && middleware.transport.supportsRpc);
  const connectorsTestPath = isHosted
    ? `${CS_OPENCLAW_HTTP_PREFIX}/connectors/test`
    : '/api/connectors/test';

  const http = middleware.transport.requestHttp.bind(middleware.transport);
  const rpc = middleware.transport.requestRpc.bind(middleware.transport);

  return {
    mode: middleware.mode,
    apiPrefix,

    getWorkspace() {
      if (preferRpc) {
        return rpc<CustomerServiceWorkspacePayload>(CS_OPENCLAW_RPC_METHODS.workspaceGet);
      }
      return http<CustomerServiceWorkspacePayload>(`${apiPrefix}/workspace`);
    },

    createCustomer(payload) {
      if (preferRpc) {
        return rpc(CS_OPENCLAW_RPC_METHODS.customersCreate, { ...payload });
      }
      return http(`${apiPrefix}/customers`, { method: 'POST', body: payload });
    },

    updateCustomer(customerId, patch) {
      if (preferRpc) {
        return rpc(CS_OPENCLAW_RPC_METHODS.customersUpdate, { customerId, patch });
      }
      return http(`${apiPrefix}/customers/${enc(customerId)}`, {
        method: 'PATCH',
        body: patch,
      });
    },

    deleteCustomer(customerId) {
      if (preferRpc) {
        return rpc(CS_OPENCLAW_RPC_METHODS.customersDelete, { customerId });
      }
      return http(`${apiPrefix}/customers/${enc(customerId)}`, { method: 'DELETE' });
    },

    addNote(customerId, text, author) {
      return http(`${apiPrefix}/customers/${enc(customerId)}/notes`, {
        method: 'POST',
        body: { text, author },
      });
    },

    deleteNote(customerId, noteId) {
      return http(`${apiPrefix}/customers/${enc(customerId)}/notes/${enc(noteId)}`, {
        method: 'DELETE',
      });
    },

    addAddress(customerId, payload) {
      return http(`${apiPrefix}/customers/${enc(customerId)}/addresses`, {
        method: 'POST',
        body: payload,
      });
    },

    deleteAddress(customerId, addressId) {
      return http(`${apiPrefix}/customers/${enc(customerId)}/addresses/${enc(addressId)}`, {
        method: 'DELETE',
      });
    },

    addOrder(customerId, payload) {
      return http(`${apiPrefix}/customers/${enc(customerId)}/orders`, {
        method: 'POST',
        body: payload,
      });
    },

    updateOrder(customerId, orderId, patch) {
      return http(`${apiPrefix}/customers/${enc(customerId)}/orders/${enc(orderId)}`, {
        method: 'PATCH',
        body: patch,
      });
    },

    deleteOrder(customerId, orderId) {
      return http(`${apiPrefix}/customers/${enc(customerId)}/orders/${enc(orderId)}`, {
        method: 'DELETE',
      });
    },

    createConversation(payload) {
      if (preferRpc) {
        return rpc(CS_OPENCLAW_RPC_METHODS.conversationsCreate, { ...payload });
      }
      return http(`${apiPrefix}/conversations`, { method: 'POST', body: payload });
    },

    updateConversation(conversationId, patch) {
      if (preferRpc) {
        return rpc(CS_OPENCLAW_RPC_METHODS.conversationsUpdate, { conversationId, patch });
      }
      return http(`${apiPrefix}/conversations/${enc(conversationId)}`, {
        method: 'PATCH',
        body: patch,
      });
    },

    addMessage(conversationId, payload) {
      if (preferRpc) {
        return rpc(CS_OPENCLAW_RPC_METHODS.messagesAdd, { conversationId, ...payload });
      }
      return http(`${apiPrefix}/conversations/${enc(conversationId)}/messages`, {
        method: 'POST',
        body: payload,
      });
    },

    transferConversation(conversationId, payload) {
      if (preferRpc) {
        return rpc(CS_OPENCLAW_RPC_METHODS.conversationsTransfer, { conversationId, ...payload });
      }
      return http(`${apiPrefix}/conversations/${enc(conversationId)}/transfer`, {
        method: 'POST',
        body: payload,
      });
    },

    addAgentReply(conversationId, payload) {
      if (preferRpc) {
        return rpc(CS_OPENCLAW_RPC_METHODS.conversationsAgentReply, { conversationId, ...payload });
      }
      return http(`${apiPrefix}/conversations/${enc(conversationId)}/agent-reply`, {
        method: 'POST',
        body: payload,
      });
    },

    deleteConversation(conversationId) {
      if (preferRpc) {
        return rpc(CS_OPENCLAW_RPC_METHODS.conversationsDelete, { conversationId });
      }
      return http(`${apiPrefix}/conversations/${enc(conversationId)}`, { method: 'DELETE' });
    },

    listTeamMembers() {
      if (preferRpc) {
        return rpc(CS_OPENCLAW_RPC_METHODS.teamList);
      }
      return http(`${apiPrefix}/team`);
    },

    upsertTeamMember(payload) {
      return http(`${apiPrefix}/team`, { method: 'POST', body: payload });
    },

    removeTeamMember(memberId) {
      return http(`${apiPrefix}/team/${enc(memberId)}`, { method: 'DELETE' });
    },

    listAgents() {
      if (preferRpc) {
        return rpc(CS_OPENCLAW_RPC_METHODS.agentsList);
      }
      return http(`${apiPrefix}/agents`);
    },

    upsertAgent(payload) {
      return http(`${apiPrefix}/agents`, { method: 'POST', body: payload });
    },

    updateAgentPermissions(agentId, patch) {
      return http(`${apiPrefix}/agents/${enc(agentId)}`, { method: 'PATCH', body: patch });
    },

    removeAgent(agentId) {
      return http(`${apiPrefix}/agents/${enc(agentId)}`, { method: 'DELETE' });
    },

    createFolder(payload) {
      if (preferRpc) {
        return rpc(CS_OPENCLAW_RPC_METHODS.foldersCreate, { ...payload });
      }
      return http(`${apiPrefix}/folders`, { method: 'POST', body: payload });
    },

    updateFolder(folderId, patch) {
      if (preferRpc) {
        return rpc(CS_OPENCLAW_RPC_METHODS.foldersUpdate, { folderId, patch });
      }
      return http(`${apiPrefix}/folders/${enc(folderId)}`, { method: 'PATCH', body: patch });
    },

    deleteFolder(folderId) {
      if (preferRpc) {
        return rpc(CS_OPENCLAW_RPC_METHODS.foldersDelete, { folderId });
      }
      return http(`${apiPrefix}/folders/${enc(folderId)}`, { method: 'DELETE' });
    },

    updateFolderSettings(patch) {
      if (preferRpc) {
        return rpc(CS_OPENCLAW_RPC_METHODS.folderSettingsUpdate, { patch });
      }
      return http(`${apiPrefix}/folder-settings`, { method: 'PATCH', body: patch });
    },

    importChannel(payload) {
      return http(`${apiPrefix}/channels/import`, { method: 'POST', body: payload });
    },

    removeImportedChannel(id) {
      return http(`${apiPrefix}/channels/${enc(id)}`, { method: 'DELETE' });
    },

    listAgentKeys() {
      return http(`${apiPrefix}/agent-keys`);
    },

    createAgentKey(name, scopes) {
      return http(`${apiPrefix}/agent-keys`, { method: 'POST', body: { name, scopes } });
    },

    updateAgentKey(keyId, patch) {
      return http(`${apiPrefix}/agent-keys/${enc(keyId)}`, { method: 'PATCH', body: patch });
    },

    revokeAgentKey(keyId) {
      return http(`${apiPrefix}/agent-keys/${enc(keyId)}`, { method: 'DELETE' });
    },

    async testConnector(payload) {
      try {
        return await http<CustomerServiceConnectorTestResult>(connectorsTestPath, {
          method: 'POST',
          body: payload,
        });
      } catch (err) {
        const error = err as Error & { status?: number };
        return {
          ok: false,
          status: error.status ?? 0,
          error: error.message || 'Connector check failed',
        };
      }
    },

    onWorkspaceChanged(listener) {
      return middleware.transport.onEvent(CS_OPENCLAW_EVENT_CHANGED, listener);
    },

    getHostContext() {
      return buildCustomerServiceHostContext(middleware.getHostSnapshot());
    },
  };
}
