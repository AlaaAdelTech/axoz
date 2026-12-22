import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';
import {
  registerCustomerServiceBackend,
  type OpenClawGatewayScope,
  type OpenClawPluginApiLike,
} from '../../../openclaw-extension/customer-service/src/gatewayHandler.ts';
import { WorkspaceStore } from '../../../server/workspaceStore.ts';
import {
  OPENCLAW_UPSTREAM_REF,
  createOpenClawMiddleware,
  type OpenClawControlUiHostLike,
} from './index.ts';
import {
  CS_OPENCLAW_HTTP_PREFIX,
  CS_OPENCLAW_RPC_METHODS,
  CS_SERVICE_ID,
  buildCustomerServiceHostContext,
  createCustomerServiceClient,
  mapOpenClawAgentsToDirectory,
} from './services/customer-service/index.ts';

function createMockHost(overrides: Partial<OpenClawControlUiHostLike> = {}): {
  host: OpenClawControlUiHostLike;
  controller: AbortController;
  rpcCalls: Array<{ method: string; params?: Record<string, unknown> }>;
  pages: string[];
  navs: string[];
  toasts: string[];
} {
  const controller = new AbortController();
  const rpcCalls: Array<{ method: string; params?: Record<string, unknown> }> = [];
  const pages: string[] = [];
  const navs: string[] = [];
  const toasts: string[] = [];
  const listeners = new Set<() => void>();

  const host: OpenClawControlUiHostLike = {
    apiVersion: 1,
    pluginId: 'customer-service',
    signal: controller.signal,
    basePath: '/openclaw',
    locale: 'ar',
    connection: {
      connected: true,
      canRead: true,
      canWrite: true,
      canGrant: false,
      canAdmin: true,
      assistantAgentId: 'support-main',
    },
    agents: {
      rows: [
        { id: 'support-main', name: 'Support Bot', description: 'Tier 1 Support' },
        { id: 'billing-1', identity: { name: 'Billing Agent', role: 'Billing Specialist' } },
      ],
    },
    sessions: {
      rows: [{ key: 's-1', agentId: 'support-main', label: 'VIP Inquiry' }],
    },
    redact: (text) => text.replace(/secret_\w+/g, '[REDACTED]'),
    request: async <T = unknown>(method: string, params?: Record<string, unknown>): Promise<T> => {
      rpcCalls.push({ method, params });
      return { ok: true, customers: [], conversations: [], importedChannels: [], teamMembers: [], agents: [], folders: [], folderSettings: { showContactCount: true, showUnreadGlow: true }, updatedAt: '', updatedBy: 'mock' } as T;
    },
    onEvent: () => () => {},
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    ui: {
      showToast: (toast) => {
        toasts.push(toast.message);
      },
      registerPage: (page) => {
        pages.push(page.id);
        return () => {};
      },
      registerNavigation: (item) => {
        navs.push(item.id);
        return () => {};
      },
    },
    ...overrides,
  };

  return { host, controller, rpcCalls, pages, navs, toasts };
}

test('OpenClaw middleware validates ControlUiHost apiVersion and links lifecycle to AbortSignal', () => {
  const { host: badHost } = createMockHost({ apiVersion: 99 });
  assert.throws(() => createOpenClawMiddleware({ host: badHost }), /Unsupported OpenClaw ControlUiHost apiVersion 99/);

  const { host, controller, toasts } = createMockHost();
  const mw = createOpenClawMiddleware({ host });
  assert.equal(mw.upstreamRef.commit, OPENCLAW_UPSTREAM_REF.commit);
  assert.equal(mw.mode, 'openclaw-host');
  assert.equal(mw.redact('token secret_12345'), 'token [REDACTED]');

  mw.notify('Connected');
  assert.deepEqual(toasts, ['Connected']);

  let disposed = false;
  mw.registerService({
    id: 'dummy-svc',
    version: '1.0.0',
    apiPrefix: '/api/dummy',
    rpcNamespace: 'dummy',
    activate: () => ({
      api: { ready: true },
      dispose: () => {
        disposed = true;
      },
    }),
  });
  assert.deepEqual(mw.listServices(), ['dummy-svc']);

  controller.abort();
  assert.equal(disposed, true);
  assert.deepEqual(mw.listServices(), []);
});

test('Dedicated Customer Service layer maps OpenClaw agents and routes RPC vs basePath HTTP calls', async () => {
  const { host, rpcCalls } = createMockHost();
  const mw = createOpenClawMiddleware({ host });

  const mapped = mapOpenClawAgentsToDirectory(host.agents?.rows ?? []);
  assert.equal(mapped.length, 2);
  assert.equal(mapped[0]?.source, 'host');
  assert.equal(mapped[1]?.name, 'Billing Agent');

  const ctx = buildCustomerServiceHostContext(mw.getHostSnapshot());
  assert.equal(ctx.hostSessionCount, 1);
  assert.equal(ctx.hostAgents.length, 2);

  // RPC-preferred hosted client
  const fetchedUrls: string[] = [];
  const rpcMw = createOpenClawMiddleware({
    host,
    fetchImpl: async (input) => {
      fetchedUrls.push(String(input));
      return new Response(JSON.stringify({ ok: true, keys: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });
  const client = createCustomerServiceClient(rpcMw, { preferRpc: true });

  await client.getWorkspace();
  assert.equal(rpcCalls[0]?.method, CS_OPENCLAW_RPC_METHODS.workspaceGet);

  await client.listAgentKeys();
  assert.equal(fetchedUrls[0], `/openclaw${CS_OPENCLAW_HTTP_PREFIX}/agent-keys`);

  // Standalone HTTP mode
  const standaloneUrls: string[] = [];
  const standaloneMw = createOpenClawMiddleware({
    pluginId: CS_SERVICE_ID,
    fetchImpl: async (input) => {
      standaloneUrls.push(String(input));
      return new Response(JSON.stringify({ ok: true, teamMembers: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });
  const standaloneClient = createCustomerServiceClient(standaloneMw);
  await standaloneClient.listTeamMembers();
  assert.equal(standaloneUrls[0], '/api/ui/team');
});

test('OpenClaw backend extension registers scoped Gateway RPC methods and /api/customer-service prefix route', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'axoz-oc-ext-'));
  try {
    const store = new WorkspaceStore(path.join(dir, 'workspace.json'));
    const rpcHandlers = new Map<
      string,
      { handler: (ctx: { params?: Record<string, unknown>; respond: (ok: boolean, payload?: unknown, error?: { code: string; message: string }) => void }) => unknown; scope?: OpenClawGatewayScope }
    >();
    const registeredRoutes: Array<Parameters<OpenClawPluginApiLike['registerHttpRoute']>[0]> = [];

    const fakeApi: OpenClawPluginApiLike = {
      registerHttpRoute(params) {
        registeredRoutes.push(params);
      },
      registerGatewayMethod(method, handler, opts) {
        rpcHandlers.set(method, { handler, scope: opts?.scope });
      },
    };

    registerCustomerServiceBackend(fakeApi, store);

    const registeredRoute = registeredRoutes[0];
    assert.ok(registeredRoute);
    assert.equal(registeredRoute.path, CS_OPENCLAW_HTTP_PREFIX);
    assert.equal(registeredRoute.auth, 'gateway');
    assert.equal(registeredRoute.match, 'prefix');

    assert.equal(rpcHandlers.get(CS_OPENCLAW_RPC_METHODS.workspaceGet)?.scope, 'operator.read');
    assert.equal(rpcHandlers.get(CS_OPENCLAW_RPC_METHODS.customersCreate)?.scope, 'operator.write');
    assert.equal(rpcHandlers.get(CS_OPENCLAW_RPC_METHODS.foldersCreate)?.scope, 'operator.write');

    // Invoke RPC customer create
    let createdCustomerId = '';
    await rpcHandlers.get(CS_OPENCLAW_RPC_METHODS.customersCreate)?.handler({
      params: { name: 'Laila Mansour', phone: '+201000000099' },
      respond: (ok, payload) => {
        assert.equal(ok, true);
        createdCustomerId = ((payload as { customer: { id: string } }).customer.id);
      },
    });
    assert.ok(createdCustomerId);

    // Invoke HTTP prefix route GET /api/customer-service/workspace
    const req = Object.assign(Readable.from([]), {
      method: 'GET',
      url: `${CS_OPENCLAW_HTTP_PREFIX}/workspace`,
    }) as unknown as IncomingMessage;

    let statusCode = 0;
    let body = '';
    const res = {
      setHeader() {},
      set statusCode(code: number) {
        statusCode = code;
      },
      get statusCode() {
        return statusCode;
      },
      end(chunk: string) {
        body += chunk;
      },
    } as unknown as ServerResponse;

    const handled = await registeredRoute.handler(req, res);
    assert.equal(handled, true);
    assert.equal(statusCode, 200);
    const parsed = JSON.parse(body) as { ok: boolean; customers: Array<{ id: string; name: string }> };
    assert.equal(parsed.ok, true);
    assert.equal(parsed.customers[0]?.id, createdCustomerId);
    assert.equal(parsed.customers[0]?.name, 'Laila Mansour');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('OpenClaw plugin manifest conforms to openclaw.plugin.json structure', async () => {
  const raw = await readFile(
    path.resolve('openclaw-extension/customer-service/openclaw.plugin.json'),
    'utf8'
  );
  const manifest = JSON.parse(raw) as {
    id: string;
    categories: string[];
    uiCapabilities: string[];
    configSchema: { type: string; additionalProperties: boolean };
    controlUi: { entry: string; navigationIcon: string };
  };
  assert.equal(manifest.id, 'customer-service');
  assert.ok(manifest.categories.includes('inbox-collaboration'));
  assert.deepEqual(manifest.uiCapabilities, ['page', 'navigation']);
  assert.equal(manifest.configSchema.type, 'object');
  assert.equal(manifest.configSchema.additionalProperties, false);
  assert.equal(manifest.controlUi.entry, 'dist/control-ui/customer-service/index.js');
  assert.equal(manifest.controlUi.navigationIcon, 'assets/navigation.svg');
});
