import type { IncomingMessage, ServerResponse } from 'node:http';
import type { WorkspaceStore } from '../../../server/workspaceStore.ts';
import {
  CS_OPENCLAW_HTTP_PREFIX,
  CS_OPENCLAW_RPC_METHODS,
} from '../../../src/integration/openclaw-middleware/services/customer-service/types.ts';

export type OpenClawGatewayScope = 'operator.read' | 'operator.write';

export interface OpenClawGatewayResponder {
  (ok: boolean, payload?: unknown, error?: { code: string; message: string }): void;
}

export interface OpenClawPluginApiLike {
  registerHttpRoute(params: {
    path: string;
    auth: 'gateway' | 'plugin';
    match?: 'exact' | 'prefix';
    gatewayRuntimeScopeSurface?: 'write-default' | 'trusted-operator';
    handler: (req: IncomingMessage, res: ServerResponse) => Promise<boolean | void> | boolean | void;
  }): void;
  registerGatewayMethod(
    method: string,
    handler: (ctx: {
      params?: Record<string, unknown>;
      respond: OpenClawGatewayResponder;
    }) => unknown,
    opts?: { scope?: OpenClawGatewayScope }
  ): void;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(payload);
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let bytes = 0;
  const MAX_BYTES = 1024 * 1024;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytes += buf.length;
    if (bytes > MAX_BYTES) {
      throw new Error('Request body exceeds 1 MB limit');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  const parsed = JSON.parse(raw) as unknown;
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
}

function safeParam(segment: string | undefined): string {
  return decodeURIComponent(segment ?? '');
}

/**
 * Registers all Customer Service HTTP routes (`/api/customer-service/*`) and
 * OpenClaw Gateway RPC methods (`customer-service.*`) on any OpenClaw plugin API
 * without touching OpenClaw core files.
 */
export function registerCustomerServiceBackend(
  api: OpenClawPluginApiLike,
  store: WorkspaceStore
): void {
  // 1) Gateway RPC methods (standard operator.read / operator.write scopes)
  const handleRpc =
    (
      fn: (params: Record<string, unknown>) => Promise<unknown>
    ) =>
    async (ctx: { params?: Record<string, unknown>; respond: OpenClawGatewayResponder }) => {
      try {
        const result = await fn(ctx.params ?? {});
        ctx.respond(true, result);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Internal error';
        ctx.respond(false, undefined, { code: 'INVALID_REQUEST', message });
      }
    };

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.workspaceGet,
    handleRpc(async () => ({ ok: true, ...(await store.getSnapshot()) })),
    { scope: 'operator.read' }
  );

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.customersCreate,
    handleRpc(async (params) => ({
      ok: true,
      customer: await store.createCustomer(params, 'openclaw-rpc'),
    })),
    { scope: 'operator.write' }
  );

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.customersUpdate,
    handleRpc(async (params) => {
      const customerId = String(params.customerId ?? '');
      const patch = (params.patch ?? {}) as Record<string, unknown>;
      const customer = await store.updateCustomer(customerId, patch, 'openclaw-rpc');
      if (!customer) throw new Error('Customer not found');
      return { ok: true, customer };
    }),
    { scope: 'operator.write' }
  );

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.customersDelete,
    handleRpc(async (params) => {
      const ok = await store.deleteCustomer(String(params.customerId ?? ''), 'openclaw-rpc');
      if (!ok) throw new Error('Customer not found');
      return { ok: true };
    }),
    { scope: 'operator.write' }
  );

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.conversationsCreate,
    handleRpc(async (params) => ({
      ok: true,
      ...(await store.createConversation(params, 'openclaw-rpc')),
    })),
    { scope: 'operator.write' }
  );

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.conversationsUpdate,
    handleRpc(async (params) => {
      const conversationId = String(params.conversationId ?? '');
      const patch = (params.patch ?? {}) as Record<string, unknown>;
      const conversation = await store.updateConversation(conversationId, patch, 'openclaw-rpc');
      if (!conversation) throw new Error('Conversation not found');
      return { ok: true, conversation };
    }),
    { scope: 'operator.write' }
  );

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.conversationsDelete,
    handleRpc(async (params) => {
      const ok = await store.deleteConversation(String(params.conversationId ?? ''), 'openclaw-rpc');
      if (!ok) throw new Error('Conversation not found');
      return { ok: true };
    }),
    { scope: 'operator.write' }
  );

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.messagesAdd,
    handleRpc(async (params) => {
      const conversationId = String(params.conversationId ?? '');
      const result = await store.addMessage(conversationId, params, 'openclaw-rpc');
      if (!result) throw new Error('Conversation not found');
      return { ok: true, ...result };
    }),
    { scope: 'operator.write' }
  );

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.conversationsTransfer,
    handleRpc(async (params) => {
      const conversationId = String(params.conversationId ?? '');
      const result = await store.transferConversation(conversationId, params, 'openclaw-rpc');
      if (!result) throw new Error('Conversation not found');
      return { ok: true, ...result };
    }),
    { scope: 'operator.write' }
  );

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.conversationsAgentReply,
    handleRpc(async (params) => {
      const conversationId = String(params.conversationId ?? '');
      const result = await store.addAgentReply(conversationId, params, 'openclaw-rpc');
      if (!result) throw new Error('Conversation not found');
      return { ok: true, ...result };
    }),
    { scope: 'operator.write' }
  );

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.foldersCreate,
    handleRpc(async (params) => ({
      ok: true,
      folder: await store.createFolder(params, 'openclaw-rpc'),
    })),
    { scope: 'operator.write' }
  );

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.foldersUpdate,
    handleRpc(async (params) => {
      const folderId = String(params.folderId ?? '');
      const patch = (params.patch ?? {}) as Record<string, unknown>;
      const folder = await store.updateFolder(folderId, patch, 'openclaw-rpc');
      if (!folder) throw new Error('Folder not found');
      return { ok: true, folder };
    }),
    { scope: 'operator.write' }
  );

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.foldersDelete,
    handleRpc(async (params) => {
      const ok = await store.deleteFolder(String(params.folderId ?? ''), 'openclaw-rpc');
      if (!ok) throw new Error('Folder not found');
      return { ok: true };
    }),
    { scope: 'operator.write' }
  );

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.folderSettingsUpdate,
    handleRpc(async (params) => {
      const patch = (params.patch ?? params) as Record<string, unknown>;
      const folderSettings = await store.updateFolderSettings(patch, 'openclaw-rpc');
      return { ok: true, folderSettings };
    }),
    { scope: 'operator.write' }
  );

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.teamList,
    handleRpc(async () => ({ ok: true, teamMembers: await store.listTeamMembers() })),
    { scope: 'operator.read' }
  );

  api.registerGatewayMethod(
    CS_OPENCLAW_RPC_METHODS.agentsList,
    handleRpc(async () => ({ ok: true, agents: await store.listAgents() })),
    { scope: 'operator.read' }
  );

  // 2) Plugin HTTP prefix route (`/api/customer-service/*`) protected by OpenClaw gateway auth
  api.registerHttpRoute({
    path: CS_OPENCLAW_HTTP_PREFIX,
    auth: 'gateway',
    match: 'prefix',
    gatewayRuntimeScopeSurface: 'write-default',
    handler: async (req, res) => {
      const method = (req.method ?? 'GET').toUpperCase();
      const rawUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (!rawUrl.pathname.startsWith(CS_OPENCLAW_HTTP_PREFIX)) {
        return false;
      }
      const subPath = rawUrl.pathname.slice(CS_OPENCLAW_HTTP_PREFIX.length) || '/';
      const parts = subPath.split('/').filter(Boolean);

      try {
        // GET /workspace
        if (method === 'GET' && subPath === '/workspace') {
          sendJson(res, 200, { ok: true, ...(await store.getSnapshot()) });
          return true;
        }

        // /customers
        if (parts[0] === 'customers' && parts.length === 1 && method === 'POST') {
          const body = await readJsonBody(req);
          sendJson(res, 201, { ok: true, customer: await store.createCustomer(body, 'openclaw-http') });
          return true;
        }
        if (parts[0] === 'customers' && parts.length === 2) {
          const cid = safeParam(parts[1]);
          if (method === 'PATCH') {
            const customer = await store.updateCustomer(cid, await readJsonBody(req), 'openclaw-http');
            sendJson(res, customer ? 200 : 404, customer ? { ok: true, customer } : { ok: false, error: 'Not found' });
            return true;
          }
          if (method === 'DELETE') {
            const ok = await store.deleteCustomer(cid, 'openclaw-http');
            sendJson(res, ok ? 200 : 404, ok ? { ok: true } : { ok: false, error: 'Not found' });
            return true;
          }
        }

        // /folders
        if (parts[0] === 'folders' && parts.length === 1) {
          if (method === 'GET') {
            sendJson(res, 200, { ok: true, ...(await store.listFolders()) });
            return true;
          }
          if (method === 'POST') {
            const folder = await store.createFolder(await readJsonBody(req), 'openclaw-http');
            sendJson(res, 201, { ok: true, folder });
            return true;
          }
        }
        if (parts[0] === 'folders' && parts.length === 2) {
          const fid = safeParam(parts[1]);
          if (method === 'PATCH') {
            const folder = await store.updateFolder(fid, await readJsonBody(req), 'openclaw-http');
            sendJson(res, folder ? 200 : 404, folder ? { ok: true, folder } : { ok: false, error: 'Not found' });
            return true;
          }
          if (method === 'DELETE') {
            const ok = await store.deleteFolder(fid, 'openclaw-http');
            sendJson(res, ok ? 200 : 404, ok ? { ok: true } : { ok: false, error: 'Not found' });
            return true;
          }
        }

        // /folder-settings
        if (subPath === '/folder-settings' && method === 'PATCH') {
          const folderSettings = await store.updateFolderSettings(await readJsonBody(req), 'openclaw-http');
          sendJson(res, 200, { ok: true, folderSettings });
          return true;
        }

        // /conversations
        if (parts[0] === 'conversations' && parts.length === 1 && method === 'POST') {
          const created = await store.createConversation(await readJsonBody(req), 'openclaw-http');
          sendJson(res, 201, { ok: true, ...created });
          return true;
        }

        // /team & /agents
        if (subPath === '/team' && method === 'GET') {
          sendJson(res, 200, { ok: true, teamMembers: await store.listTeamMembers() });
          return true;
        }
        if (subPath === '/agents' && method === 'GET') {
          sendJson(res, 200, { ok: true, agents: await store.listAgents() });
          return true;
        }

        sendJson(res, 404, { ok: false, error: `Unknown Customer Service route: ${method} ${subPath}` });
        return true;
      } catch (err) {
        sendJson(res, 400, {
          ok: false,
          error: err instanceof Error ? err.message : 'Bad request',
        });
        return true;
      }
    },
  });
}
