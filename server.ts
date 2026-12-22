/**
 * @file server.ts
 * @description Full-stack Express server for Axoz Customer Service Hub (SaaS).
 *
 * Security model:
 *   - `/api/ui/*`            Operator UI endpoints (including key issuance, scope editing, revocation, marketplace import).
 *   - `/api/v1/*`            Exclusive Agent REST API protected by SHA-256 hashed keys + per-route RBAC scope checks.
 *                            Agents are STRICTLY FORBIDDEN from creating, listing, editing, or deleting API keys.
 *   - `/api/connectors/test` Hardened outbound health-check proxy (blocks loopback, private, metadata, IPv6-mapped hosts).
 */

import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { validateOutboundUrl } from './engine/core/validator.ts';
import {
  HttpError,
  WorkspaceStore,
  type AgentScope,
  type AuthenticatedAgent,
} from './server/workspaceStore.ts';

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const CONNECTOR_TEST_TIMEOUT_MS = 8000;

const workspaceStore = new WorkspaceStore();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

function extractApiToken(req: Request): string {
  const xApiKey = req.header('x-api-key');
  if (xApiKey && xApiKey.trim()) return xApiKey.trim();
  const auth = req.header('authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

function isBlockedIpAddress(ip: string): boolean {
  const normalized = ip.toLowerCase().startsWith('::ffff:') ? ip.slice(7) : ip.toLowerCase();
  const version = net.isIP(normalized);
  if (version === 4) {
    const [a, b] = normalized.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (version === 6) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('fe80:')) return true;
    return false;
  }
  return true;
}

async function resolveAndValidateTarget(
  rawUrl: string
): Promise<{ ok: true; url: URL } | { ok: false; reason: string }> {
  const check = validateOutboundUrl(rawUrl);
  if (!check.ok) return check;

  const host = check.url.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host)) {
    if (isBlockedIpAddress(host)) {
      return { ok: false, reason: 'Blocked private or loopback IP address.' };
    }
    return check;
  }

  try {
    const records = await dns.lookup(host, { all: true, verbatim: true });
    if (!records.length) {
      return { ok: false, reason: 'Host could not be resolved.' };
    }
    for (const record of records) {
      if (isBlockedIpAddress(record.address)) {
        return { ok: false, reason: 'Target host resolves to a restricted network address.' };
      }
    }
  } catch {
    return { ok: false, reason: 'Could not resolve target hostname.' };
  }

  return check;
}

const DISALLOWED_PROXY_HEADERS = new Set([
  'host',
  'content-length',
  'transfer-encoding',
  'connection',
  'cookie',
  'origin',
  'referer',
]);

function sanitizeProxyHeaders(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>).slice(0, 16)) {
    const lower = key.trim().toLowerCase();
    if (!lower || lower.length > 80) continue;
    if (DISALLOWED_PROXY_HEADERS.has(lower)) continue;
    if (!/^[a-z0-9-]+$/.test(lower)) continue;
    if (typeof value === 'string' && value.length <= 2048 && !/[\r\n]/.test(value)) {
      result[key.trim()] = value;
    }
  }
  return result;
}

function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

// ── Outbound Connector Connectivity Tester ──────────────────────────────────
app.post(
  '/api/connectors/test',
  asyncHandler(async (req, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ ok: false, status: 0, error: 'URL is required', via: 'server' });
      return;
    }

    const validation = await resolveAndValidateTarget(rawUrl);
    if (!validation.ok) {
      res.status(400).json({ ok: false, status: 0, error: validation.reason, via: 'server' });
      return;
    }

    const method = String(req.body?.method || 'GET').toUpperCase() === 'HEAD' ? 'HEAD' : 'GET';
    const headers = sanitizeProxyHeaders(req.body?.headers);

    const startedAt = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CONNECTOR_TEST_TIMEOUT_MS);

    try {
      const upstream = await fetch(validation.url, {
        method,
        headers,
        redirect: 'manual',
        signal: controller.signal,
      });

      const latencyMs = Math.round(performance.now() - startedAt);
      const isRedirect = upstream.status >= 300 && upstream.status < 400;
      const ok = upstream.ok;

      res.json({
        ok,
        status: upstream.status,
        statusText: upstream.statusText,
        latencyMs,
        error: ok
          ? null
          : isRedirect
            ? `Redirected (HTTP ${upstream.status}) — verify the exact endpoint URL`
            : `HTTP ${upstream.status}`,
        via: 'server',
      });
    } catch (error) {
      const message =
        error instanceof Error && error.name === 'AbortError'
          ? 'Request timed out'
          : error instanceof Error
            ? error.message
            : 'Connection failed';
      res.status(502).json({
        ok: false,
        status: 0,
        latencyMs: Math.round(performance.now() - startedAt),
        error: message,
        via: 'server',
      });
    } finally {
      clearTimeout(timer);
    }
  })
);

// ── Human-only UI Agent Key Management (NEVER exposed on /api/v1/*) ─────────
app.get(
  '/api/ui/agent-keys',
  asyncHandler(async (_req, res) => {
    const keys = await workspaceStore.listAgentKeysMeta();
    res.json({ ok: true, keys });
  })
);

app.post(
  '/api/ui/agent-keys',
  asyncHandler(async (req, res) => {
    const created = await workspaceStore.createAgentKey(req.body?.name, req.body?.scopes);
    res.status(201).json({
      ok: true,
      key: created.meta,
      token: created.token, // Returned once only
    });
  })
);

app.patch(
  '/api/ui/agent-keys/:id',
  asyncHandler(async (req, res) => {
    const updated = await workspaceStore.updateAgentKey(String(req.params.id), {
      name: req.body?.name,
      scopes: req.body?.scopes,
      enabled: req.body?.enabled,
    });
    if (!updated) {
      res.status(404).json({ ok: false, error: 'Key not found' });
      return;
    }
    res.json({ ok: true, key: updated });
  })
);

app.delete(
  '/api/ui/agent-keys/:id',
  asyncHandler(async (req, res) => {
    const removed = await workspaceStore.revokeAgentKey(String(req.params.id));
    if (!removed) {
      res.status(404).json({ ok: false, error: 'Key not found' });
      return;
    }
    res.json({ ok: true });
  })
);

// ── Human-only Marketplace Channel Import/Remove on UI ──────────────────────
app.post(
  '/api/ui/channels/import',
  asyncHandler(async (req, res) => {
    const rawBase = typeof req.body?.apiBaseUrl === 'string' ? req.body.apiBaseUrl.trim() : '';
    if (rawBase) {
      const check = validateOutboundUrl(rawBase);
      if (!check.ok) {
        res.status(400).json({ ok: false, error: check.reason });
        return;
      }
    }
    const channel = await workspaceStore.importChannel(req.body ?? {}, 'ui');
    res.status(201).json({ ok: true, channel });
  })
);

app.delete(
  '/api/ui/channels/:id',
  asyncHandler(async (req, res) => {
    const removed = await workspaceStore.removeImportedChannel(String(req.params.id), 'ui');
    if (!removed) {
      res.status(404).json({ ok: false, error: 'Channel not found' });
      return;
    }
    res.json({ ok: true });
  })
);

// ── Team Members (OpenClaw host-compatible team structure) ──────────────────
app.get(
  '/api/ui/team',
  asyncHandler(async (_req, res) => {
    const teamMembers = await workspaceStore.listTeamMembers();
    res.json({ ok: true, teamMembers });
  })
);

app.post(
  '/api/ui/team',
  asyncHandler(async (req, res) => {
    const member = await workspaceStore.upsertTeamMember(req.body ?? {}, 'ui');
    res.status(201).json({ ok: true, member });
  })
);

app.delete(
  '/api/ui/team/:id',
  asyncHandler(async (req, res) => {
    const removed = await workspaceStore.removeTeamMember(String(req.params.id), 'ui');
    if (!removed) {
      res.status(404).json({ ok: false, error: 'Team member not found' });
      return;
    }
    res.json({ ok: true });
  })
);

// ── Agent Directory & Auto-Reply Permissions ────────────────────────────────
app.get(
  '/api/ui/agents',
  asyncHandler(async (_req, res) => {
    const agents = await workspaceStore.listAgents();
    res.json({ ok: true, agents });
  })
);

app.post(
  '/api/ui/agents',
  asyncHandler(async (req, res) => {
    const agent = await workspaceStore.upsertAgent(req.body ?? {}, 'ui');
    res.status(201).json({ ok: true, agent });
  })
);

app.patch(
  '/api/ui/agents/:id',
  asyncHandler(async (req, res) => {
    const updated = await workspaceStore.updateAgentPermissions(
      String(req.params.id),
      req.body ?? {},
      'ui'
    );
    if (!updated) {
      res.status(404).json({ ok: false, error: 'Agent not found' });
      return;
    }
    res.json({ ok: true, agent: updated });
  })
);

app.delete(
  '/api/ui/agents/:id',
  asyncHandler(async (req, res) => {
    const removed = await workspaceStore.removeAgent(String(req.params.id), 'ui');
    if (!removed) {
      res.status(404).json({ ok: false, error: 'Agent not found' });
      return;
    }
    res.json({ ok: true });
  })
);

// ── Customer Folders & Folder Settings ──────────────────────────────────────
app.get(
  '/api/ui/folders',
  asyncHandler(async (_req, res) => {
    const data = await workspaceStore.listFolders();
    res.json({ ok: true, ...data });
  })
);

app.post(
  '/api/ui/folders',
  asyncHandler(async (req, res) => {
    const folder = await workspaceStore.createFolder(req.body ?? {}, 'ui');
    res.status(201).json({ ok: true, folder });
  })
);

app.patch(
  '/api/ui/folders/:id',
  asyncHandler(async (req, res) => {
    const folder = await workspaceStore.updateFolder(
      String(req.params.id),
      req.body ?? {},
      'ui'
    );
    if (!folder) {
      res.status(404).json({ ok: false, error: 'Folder not found' });
      return;
    }
    res.json({ ok: true, folder });
  })
);

app.delete(
  '/api/ui/folders/:id',
  asyncHandler(async (req, res) => {
    const removed = await workspaceStore.deleteFolder(String(req.params.id), 'ui');
    if (!removed) {
      res.status(404).json({ ok: false, error: 'Folder not found' });
      return;
    }
    res.json({ ok: true });
  })
);

app.patch(
  '/api/ui/folder-settings',
  asyncHandler(async (req, res) => {
    const folderSettings = await workspaceStore.updateFolderSettings(req.body ?? {}, 'ui');
    res.json({ ok: true, folderSettings });
  })
);

// ── Shared Data Router mounted at /api/ui and scoped /api/v1 ────────────────
function createDataRouter(options: {
  enforceScopes: boolean;
  getActor: (req: Request, res: Response) => string;
}) {
  const router = express.Router();

  const guard = (scope: AgentScope) => (req: Request, res: Response, next: NextFunction) => {
    if (!options.enforceScopes) {
      next();
      return;
    }
    const agent = res.locals.authenticatedAgent as AuthenticatedAgent | undefined;
    if (!agent || !agent.scopes.includes(scope)) {
      res.status(403).json({
        ok: false,
        error: `Missing required scope "${scope}". Ask the user to grant this permission in Axoz → Agent Keys.`,
        requiredScope: scope,
      });
      return;
    }
    next();
  };

  // Workspace snapshot (filtered by granted scopes on /api/v1)
  router.get(
    '/workspace',
    guard('customers:read'),
    asyncHandler(async (_req, res) => {
      const snapshot = await workspaceStore.getSnapshot();
      if (!options.enforceScopes) {
        res.json({ ok: true, ...snapshot });
        return;
      }
      const agent = res.locals.authenticatedAgent as AuthenticatedAgent;
      res.json({
        ok: true,
        customers: snapshot.customers,
        conversations: agent.scopes.includes('conversations:read') ? snapshot.conversations : [],
        importedChannels: agent.scopes.includes('channels:read') ? snapshot.importedChannels : [],
        updatedAt: snapshot.updatedAt,
      });
    })
  );

  // Imported marketplace channels (read-only metadata)
  router.get(
    '/channels',
    guard('channels:read'),
    asyncHandler(async (_req, res) => {
      const channels = await workspaceStore.listImportedChannels();
      res.json({ ok: true, channels });
    })
  );

  // Cross-customer orders listing
  router.get(
    '/orders',
    guard('orders:read'),
    asyncHandler(async (_req, res) => {
      const snapshot = await workspaceStore.getSnapshot();
      const orders = snapshot.customers.flatMap((c) =>
        (c.orders ?? []).map((order) => ({
          ...order,
          customerId: c.id,
          customerName: c.name,
        }))
      );
      res.json({ ok: true, orders });
    })
  );

  // Customers
  router.get(
    '/customers',
    guard('customers:read'),
    asyncHandler(async (_req, res) => {
      const snapshot = await workspaceStore.getSnapshot();
      res.json({ ok: true, customers: snapshot.customers });
    })
  );

  router.post(
    '/customers',
    guard('customers:write'),
    asyncHandler(async (req, res) => {
      const customer = await workspaceStore.createCustomer(
        req.body ?? {},
        options.getActor(req, res)
      );
      res.status(201).json({ ok: true, customer });
    })
  );

  router.get(
    '/customers/:id',
    guard('customers:read'),
    asyncHandler(async (req, res) => {
      const snapshot = await workspaceStore.getSnapshot();
      const customer = snapshot.customers.find((c) => c.id === req.params.id);
      if (!customer) {
        res.status(404).json({ ok: false, error: 'Customer not found' });
        return;
      }
      res.json({ ok: true, customer });
    })
  );

  // Full unified customer profile endpoint
  router.get(
    '/customers/:id/profile',
    guard('customers:read'),
    asyncHandler(async (req, res) => {
      const profile = await workspaceStore.getUnifiedCustomerProfile(String(req.params.id));
      if (!profile) {
        res.status(404).json({ ok: false, error: 'Customer not found' });
        return;
      }
      res.json({ ok: true, profile });
    })
  );

  router.patch(
    '/customers/:id',
    guard('customers:write'),
    asyncHandler(async (req, res) => {
      const customer = await workspaceStore.updateCustomer(
        String(req.params.id),
        req.body ?? {},
        options.getActor(req, res)
      );
      if (!customer) {
        res.status(404).json({ ok: false, error: 'Customer not found' });
        return;
      }
      res.json({ ok: true, customer });
    })
  );

  router.delete(
    '/customers/:id',
    guard('customers:delete'),
    asyncHandler(async (req, res) => {
      const removed = await workspaceStore.deleteCustomer(
        String(req.params.id),
        options.getActor(req, res)
      );
      if (!removed) {
        res.status(404).json({ ok: false, error: 'Customer not found' });
        return;
      }
      res.json({ ok: true });
    })
  );

  // Notes
  router.post(
    '/customers/:id/notes',
    guard('notes:write'),
    asyncHandler(async (req, res) => {
      const result = await workspaceStore.addNote(
        String(req.params.id),
        req.body ?? {},
        options.getActor(req, res)
      );
      if (!result) {
        res.status(404).json({ ok: false, error: 'Customer not found' });
        return;
      }
      res.status(201).json({ ok: true, ...result });
    })
  );

  router.delete(
    '/customers/:id/notes/:noteId',
    guard('notes:write'),
    asyncHandler(async (req, res) => {
      const customer = await workspaceStore.deleteNote(
        String(req.params.id),
        String(req.params.noteId),
        options.getActor(req, res)
      );
      if (!customer) {
        res.status(404).json({ ok: false, error: 'Customer not found' });
        return;
      }
      res.json({ ok: true, customer });
    })
  );

  // Addresses
  router.post(
    '/customers/:id/addresses',
    guard('addresses:write'),
    asyncHandler(async (req, res) => {
      const result = await workspaceStore.addAddress(
        String(req.params.id),
        req.body ?? {},
        options.getActor(req, res)
      );
      if (!result) {
        res.status(404).json({ ok: false, error: 'Customer not found' });
        return;
      }
      res.status(201).json({ ok: true, ...result });
    })
  );

  router.delete(
    '/customers/:id/addresses/:addressId',
    guard('addresses:write'),
    asyncHandler(async (req, res) => {
      const customer = await workspaceStore.deleteAddress(
        String(req.params.id),
        String(req.params.addressId),
        options.getActor(req, res)
      );
      if (!customer) {
        res.status(404).json({ ok: false, error: 'Customer not found' });
        return;
      }
      res.json({ ok: true, customer });
    })
  );

  // Orders per customer
  router.get(
    '/customers/:id/orders',
    guard('orders:read'),
    asyncHandler(async (req, res) => {
      const snapshot = await workspaceStore.getSnapshot();
      const customer = snapshot.customers.find((c) => c.id === req.params.id);
      if (!customer) {
        res.status(404).json({ ok: false, error: 'Customer not found' });
        return;
      }
      res.json({ ok: true, orders: customer.orders ?? [] });
    })
  );

  router.post(
    '/customers/:id/orders',
    guard('orders:write'),
    asyncHandler(async (req, res) => {
      const result = await workspaceStore.addOrder(
        String(req.params.id),
        req.body ?? {},
        options.getActor(req, res)
      );
      if (!result) {
        res.status(404).json({ ok: false, error: 'Customer not found' });
        return;
      }
      res.status(201).json({ ok: true, ...result });
    })
  );

  router.patch(
    '/customers/:id/orders/:orderId',
    guard('orders:write'),
    asyncHandler(async (req, res) => {
      const result = await workspaceStore.updateOrder(
        String(req.params.id),
        String(req.params.orderId),
        req.body ?? {},
        options.getActor(req, res)
      );
      if (!result) {
        res.status(404).json({ ok: false, error: 'Order or customer not found' });
        return;
      }
      res.json({ ok: true, ...result });
    })
  );

  router.delete(
    '/customers/:id/orders/:orderId',
    guard('orders:write'),
    asyncHandler(async (req, res) => {
      const customer = await workspaceStore.deleteOrder(
        String(req.params.id),
        String(req.params.orderId),
        options.getActor(req, res)
      );
      if (!customer) {
        res.status(404).json({ ok: false, error: 'Customer not found' });
        return;
      }
      res.json({ ok: true, customer });
    })
  );

  // Conversations
  router.get(
    '/conversations',
    guard('conversations:read'),
    asyncHandler(async (_req, res) => {
      const snapshot = await workspaceStore.getSnapshot();
      res.json({ ok: true, conversations: snapshot.conversations });
    })
  );

  router.get(
    '/conversations/:id',
    guard('conversations:read'),
    asyncHandler(async (req, res) => {
      const snapshot = await workspaceStore.getSnapshot();
      const conversation = snapshot.conversations.find((c) => c.id === req.params.id);
      if (!conversation) {
        res.status(404).json({ ok: false, error: 'Conversation not found' });
        return;
      }
      res.json({ ok: true, conversation });
    })
  );

  router.post(
    '/conversations',
    guard('conversations:write'),
    asyncHandler(async (req, res) => {
      const result = await workspaceStore.createConversation(
        req.body ?? {},
        options.getActor(req, res)
      );
      res.status(201).json({ ok: true, ...result });
    })
  );

  router.patch(
    '/conversations/:id',
    guard('conversations:write'),
    asyncHandler(async (req, res) => {
      const conversation = await workspaceStore.updateConversation(
        String(req.params.id),
        req.body ?? {},
        options.getActor(req, res)
      );
      if (!conversation) {
        res.status(404).json({ ok: false, error: 'Conversation not found' });
        return;
      }
      res.json({ ok: true, conversation });
    })
  );

  router.post(
    '/conversations/:id/messages',
    guard('conversations:write'),
    asyncHandler(async (req, res) => {
      const result = await workspaceStore.addMessage(
        String(req.params.id),
        req.body ?? {},
        options.getActor(req, res)
      );
      if (!result) {
        res.status(404).json({ ok: false, error: 'Conversation not found' });
        return;
      }
      res.status(201).json({ ok: true, ...result });
    })
  );

  router.post(
    '/conversations/:id/transfer',
    guard('conversations:write'),
    asyncHandler(async (req, res) => {
      const result = await workspaceStore.transferConversation(
        String(req.params.id),
        req.body ?? {},
        options.getActor(req, res)
      );
      if (!result) {
        res.status(404).json({ ok: false, error: 'Conversation not found' });
        return;
      }
      res.status(201).json({ ok: true, ...result });
    })
  );

  router.post(
    '/conversations/:id/agent-reply',
    guard('conversations:write'),
    asyncHandler(async (req, res) => {
      const result = await workspaceStore.addAgentReply(
        String(req.params.id),
        req.body ?? {},
        options.getActor(req, res)
      );
      if (!result) {
        res.status(404).json({ ok: false, error: 'Conversation not found' });
        return;
      }
      res.status(201).json({ ok: true, ...result });
    })
  );

  router.delete(
    '/conversations/:id',
    guard('conversations:write'),
    asyncHandler(async (req, res) => {
      const removed = await workspaceStore.deleteConversation(
        String(req.params.id),
        options.getActor(req, res)
      );
      if (!removed) {
        res.status(404).json({ ok: false, error: 'Conversation not found' });
        return;
      }
      res.json({ ok: true });
    })
  );

  return router;
}

app.use(
  '/api/ui',
  createDataRouter({
    enforceScopes: false,
    getActor: (req) => {
      const headerAuthor = req.header('x-axoz-operator');
      return headerAuthor && headerAuthor.trim() ? headerAuthor.trim().slice(0, 80) : 'ui';
    },
  })
);

// Authenticated + strictly scoped agent routes (/api/v1/*)
app.use(
  '/api/v1',
  asyncHandler(async (req, res, next) => {
    const token = extractApiToken(req);
    const agent = await workspaceStore.authenticateAgentToken(token);
    if (!agent) {
      res.status(401).json({
        ok: false,
        error:
          'Invalid, paused, or missing Agent API key. Ask the user to create or enable a key in Axoz → Agent Keys.',
      });
      return;
    }
    res.locals.authenticatedAgent = agent;
    next();
  }),
  // Explicitly block agents from ever managing keys
  (req, res, next) => {
    if (req.path === '/agent-keys' || req.path.startsWith('/agent-keys/')) {
      res.status(403).json({
        ok: false,
        error:
          'Agents are strictly prohibited from creating, listing, modifying, or revoking API keys. Guide the user to perform this action in Axoz → Agent Keys.',
      });
      return;
    }
    next();
  },
  createDataRouter({
    enforceScopes: true,
    getActor: (_req, res) =>
      String((res.locals.authenticatedAgent as AuthenticatedAgent | undefined)?.name || 'agent'),
  })
);

app.use('/api', (_req, res) => {
  res.status(404).json({ ok: false, error: 'API endpoint not found' });
});

app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  const statusCode =
    err instanceof HttpError
      ? err.statusCode
      : typeof (err as { status?: number })?.status === 'number'
        ? (err as { status: number }).status
        : 500;

  if (req.path.startsWith('/api')) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(statusCode).json({ ok: false, error: message });
    return;
  }
  next(err);
});

async function startServer() {
  await workspaceStore.load();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`Axoz Customer Service Hub listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Axoz Customer Service Hub server:', err);
  process.exit(1);
});
