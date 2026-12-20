#!/usr/bin/env node
/**
 * Standalone server for the customer-service add-on.
 *
 * Arabic documentation:
 * - يخدم ملفات الواجهة فقط داخل مجلد customer-service دون اعتماديات خارجية.
 * - يخزّن بيانات العملاء والمحادثات في `data/workspace.json` ليتشاركها الوكلاء
 *   والواجهة، مع مفاتيح API ثابتة للوكلاء من `config/agent-keys.json`.
 * - مسارات الواجهة `/api/ui/*` لا تحتاج مفتاحاً على localhost.
 * - مسارات الوكلاء `/api/v1/*` تتطلب `Authorization: Bearer <key>` أو `X-API-Key`.
 * - يوفّر أيضاً `POST /api/connectors/test` لفحص اتصال الخدمات الخارجية.
 *
 * English documentation:
 * - Serves only the customer-service UI files with zero dependencies.
 * - Persists customers and conversations in `data/workspace.json` so the UI and
 *   agents share one source of truth, using fixed API keys from
 *   `config/agent-keys.json`.
 * - UI routes `/api/ui/*` need no key on localhost.
 * - Agent routes `/api/v1/*` require `Authorization: Bearer <key>` or `X-API-Key`.
 * - Also exposes `POST /api/connectors/test` for real external health checks.
 */
import { createServer } from "node:http";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CUSTOMERS, CONVERSATIONS } from "./src/data/mock-data.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "workspace.json");
const KEYS_FILE = path.join(ROOT, "config", "agent-keys.json");
const MAX_BODY_BYTES = 256 * 1024;
const TEST_TIMEOUT_MS = 8000;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
};

function parseArgs(argv) {
  let port = Number(process.env.PORT || 5180);
  let host = process.env.HOST || "127.0.0.1";
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--port" && argv[i + 1]) port = Number(argv[++i]);
    if (argv[i] === "--host" && argv[i + 1]) host = argv[++i];
  }
  return { port, host };
}

const { port, host } = parseArgs(process.argv.slice(2));

function safePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const normalized = path.normalize(decoded).replace(/^(\.\.[/\\])+/, "");
  const resolved = path.resolve(ROOT, `.${normalized.startsWith("/") ? normalized : `/${normalized}`}`);
  if (resolved !== ROOT && !resolved.startsWith(`${ROOT}${path.sep}`)) return null;
  return resolved;
}

function writeJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

async function readJsonBody(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error("Request body too large");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Invalid JSON body");
    error.statusCode = 400;
    throw error;
  }
}

// ── Persistent workspace store ───────────────────────────────────────────────
let storeCache = null;
let writeQueue = Promise.resolve();

function seedStore() {
  return {
    version: 1,
    customers: structuredClone(CUSTOMERS),
    conversations: structuredClone(CONVERSATIONS),
    updatedAt: new Date().toISOString(),
    updatedBy: "seed",
  };
}

async function loadStore() {
  if (storeCache) return storeCache;
  try {
    const raw = await readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.customers) && Array.isArray(parsed?.conversations)) {
      storeCache = parsed;
      return storeCache;
    }
  } catch {
    // File does not exist yet or is unreadable; fall back to seed data.
  }
  storeCache = seedStore();
  await persistStore("seed");
  return storeCache;
}

function persistStore(actor = "system") {
  writeQueue = writeQueue.then(async () => {
    if (!storeCache) return;
    storeCache.updatedAt = new Date().toISOString();
    storeCache.updatedBy = actor;
    await mkdir(DATA_DIR, { recursive: true });
    const tmp = `${DATA_FILE}.${process.pid}.tmp`;
    await writeFile(tmp, `${JSON.stringify(storeCache, null, 2)}\n`, "utf8");
    await rename(tmp, DATA_FILE);
  });
  return writeQueue;
}

async function loadAgentKeys() {
  try {
    const raw = await readFile(KEYS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.keys)) return parsed.keys;
  } catch {
    // Invalid or missing config: agents will be unable to authenticate.
  }
  return [];
}

function findAgentByToken(req) {
  const authorization = String(req.headers.authorization || "");
  const bearer = authorization.toLowerCase().startsWith("bearer ")
    ? authorization.slice(7).trim()
    : "";
  const token = String(req.headers["x-api-key"] || bearer || "").trim();
  if (!token) return null;
  return { token };
}

async function authenticateAgent(req) {
  const candidate = findAgentByToken(req);
  if (!candidate) return null;
  const keys = await loadAgentKeys();
  return keys.find((item) => item.key === candidate.token) || null;
}

// ── Validation / normalization helpers ───────────────────────────────────────
const CUSTOMER_FIELDS = [
  "name",
  "phone",
  "email",
  "city",
  "country",
  "language",
  "timezone",
  "tier",
  "joinedAt",
  "color",
  "channels",
  "tags",
  "addresses",
  "consents",
  "notes",
  "orders",
  "timeline",
];

function toText(value, fallback = "") {
  return value == null ? fallback : String(value).trim();
}

function toList(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    return value
      .split(/[,،\n]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function sanitizeCustomerPatch(body = {}) {
  const patch = {};
  for (const key of CUSTOMER_FIELDS) {
    if (!(key in body)) continue;
    if (key === "tags") patch.tags = toList(body.tags);
    else if (["channels", "addresses", "notes", "orders", "timeline"].includes(key)) {
      patch[key] = Array.isArray(body[key]) ? body[key] : [];
    } else if (key === "consents") {
      patch.consents = {
        marketing: Boolean(body.consents?.marketing),
        whatsapp: Boolean(body.consents?.whatsapp),
        email: Boolean(body.consents?.email),
      };
    } else {
      patch[key] = toText(body[key]);
    }
  }
  return patch;
}

function createCustomerFromBody(body = {}) {
  const name = toText(body.name);
  if (!name) {
    const error = new Error("Customer name is required");
    error.statusCode = 400;
    throw error;
  }
  const now = new Date();
  const patch = sanitizeCustomerPatch(body);
  return {
    id: toText(body.id) || `c-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name,
    phone: patch.phone || "",
    email: patch.email || "",
    city: patch.city || "",
    country: patch.country || "",
    language: patch.language || "",
    timezone: patch.timezone || "",
    joinedAt: patch.joinedAt || now.toISOString().slice(0, 10),
    tier: patch.tier || "عادي",
    color: patch.color || "",
    channels: patch.channels || [],
    tags: patch.tags || [],
    addresses: patch.addresses || [],
    consents: patch.consents || { marketing: false, whatsapp: true, email: false },
    notes: patch.notes || [],
    orders: patch.orders || [],
    timeline: patch.timeline || [],
  };
}

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function currentTime() {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(new Date());
}

function findCustomer(store, id) {
  return store.customers.find((item) => item.id === id) || null;
}

// ── Agent / UI data API ──────────────────────────────────────────────────────
async function handleDataApi(req, res, prefix, segments, actor) {
  const method = req.method || "GET";
  const store = await loadStore();
  const [resource, id, sub, subId] = segments;

  if (resource === "agent-keys" && prefix === "ui") {
    if (method !== "GET") return writeJson(res, 405, { ok: false, error: "Method not allowed" });
    const keys = await loadAgentKeys();
    return writeJson(res, 200, {
      keys: keys.map(({ id: keyId, name, role, key }) => ({ id: keyId, name, role, key })),
      baseUrl: "/api/v1",
    });
  }

  if (resource === "workspace" && method === "GET") {
    return writeJson(res, 200, {
      ok: true,
      customers: store.customers,
      conversations: store.conversations,
      updatedAt: store.updatedAt,
      updatedBy: store.updatedBy,
    });
  }

  if (resource === "customers") {
    // Collection
    if (!id) {
      if (method === "GET") {
        const query = String(new URL(req.url || "/", "http://local").searchParams.get("q") || "")
          .trim()
          .toLowerCase();
        const customers = query
          ? store.customers.filter((customer) =>
              [customer.name, customer.phone, customer.email, customer.city, ...(customer.tags || [])]
                .filter(Boolean)
                .join(" ")
                .toLowerCase()
                .includes(query),
            )
          : store.customers;
        return writeJson(res, 200, { ok: true, customers });
      }
      if (method === "POST") {
        const body = await readJsonBody(req);
        const customer = createCustomerFromBody(body);
        store.customers.unshift(customer);
        await persistStore(actor);
        return writeJson(res, 201, { ok: true, customer });
      }
      return writeJson(res, 405, { ok: false, error: "Method not allowed" });
    }

    const customer = findCustomer(store, id);
    if (!customer) return writeJson(res, 404, { ok: false, error: "Customer not found" });

    // Customer resource
    if (!sub) {
      if (method === "GET") return writeJson(res, 200, { ok: true, customer });
      if (method === "PATCH" || method === "PUT") {
        const body = await readJsonBody(req);
        const patch = sanitizeCustomerPatch(body);
        if (patch.name !== undefined && !patch.name) {
          return writeJson(res, 400, { ok: false, error: "Customer name is required" });
        }
        Object.assign(customer, patch);
        await persistStore(actor);
        return writeJson(res, 200, { ok: true, customer });
      }
      if (method === "DELETE") {
        store.customers = store.customers.filter((item) => item.id !== id);
        await persistStore(actor);
        return writeJson(res, 200, { ok: true, deleted: id });
      }
      return writeJson(res, 405, { ok: false, error: "Method not allowed" });
    }

    // Notes
    if (sub === "notes") {
      if (method === "POST" && !subId) {
        const body = await readJsonBody(req);
        const text = toText(body.text);
        if (!text) return writeJson(res, 400, { ok: false, error: "Note text is required" });
        const note = {
          id: makeId("note"),
          author: toText(body.author) || String(actor || "agent"),
          at: toText(body.at) || new Date().toISOString(),
          text,
        };
        customer.notes = [note, ...(customer.notes || [])];
        await persistStore(actor);
        return writeJson(res, 201, { ok: true, note, customer });
      }
      if (method === "DELETE" && subId) {
        customer.notes = (customer.notes || []).filter((item) => item.id !== subId);
        await persistStore(actor);
        return writeJson(res, 200, { ok: true, customer });
      }
      return writeJson(res, 405, { ok: false, error: "Method not allowed" });
    }

    // Addresses
    if (sub === "addresses") {
      if (method === "POST" && !subId) {
        const body = await readJsonBody(req);
        const line = toText(body.line);
        if (!line) return writeJson(res, 400, { ok: false, error: "Address line is required" });
        const address = {
          id: makeId("addr"),
          label: toText(body.label) || "المنزل",
          line,
          city: toText(body.city) || customer.city || "",
          default: Boolean(body.default),
        };
        if (address.default) {
          customer.addresses = (customer.addresses || []).map((item) => ({ ...item, default: false }));
        }
        customer.addresses = [...(customer.addresses || []), address];
        await persistStore(actor);
        return writeJson(res, 201, { ok: true, address, customer });
      }
      if (method === "DELETE" && subId) {
        customer.addresses = (customer.addresses || []).filter((item) => item.id !== subId);
        await persistStore(actor);
        return writeJson(res, 200, { ok: true, customer });
      }
      if (method === "PATCH" && subId) {
        const body = await readJsonBody(req);
        const address = (customer.addresses || []).find((item) => item.id === subId);
        if (!address) return writeJson(res, 404, { ok: false, error: "Address not found" });
        if (body.label !== undefined) address.label = toText(body.label);
        if (body.line !== undefined) address.line = toText(body.line);
        if (body.city !== undefined) address.city = toText(body.city);
        if (body.default !== undefined) {
          address.default = Boolean(body.default);
          if (address.default) {
            customer.addresses = customer.addresses.map((item) => ({
              ...item,
              default: item.id === address.id,
            }));
          }
        }
        await persistStore(actor);
        return writeJson(res, 200, { ok: true, address, customer });
      }
      return writeJson(res, 405, { ok: false, error: "Method not allowed" });
    }

    // Orders
    if (sub === "orders") {
      if (method === "POST" && !subId) {
        const body = await readJsonBody(req);
        const items = Array.isArray(body.items) && body.items.length
          ? body.items
          : [
              {
                name: toText(body.item) || "منتج",
                variant: toText(body.variant) || "",
                qty: Number(body.qty || 1),
                price: Number(body.total || 0),
              },
            ];
        const total = Number(body.total ?? items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1), 0));
        const order = {
          id: toText(body.id) || String(Math.floor(4000 + Math.random() * 5000)),
          date: toText(body.date) || new Date().toISOString().slice(0, 10),
          status: ["processing", "shipped", "delivered", "cancelled", "returned"].includes(body.status)
            ? body.status
            : "processing",
          total,
          currency: toText(body.currency) || "EGP",
          items,
          channel: toText(body.channel) || "store",
          tracking: toText(body.tracking) || null,
          eta: toText(body.eta) || "",
        };
        if (store.customers.some((item) => (item.orders || []).some((orderItem) => orderItem.id === order.id))) {
          order.id = makeId("ord");
        }
        customer.orders = [order, ...(customer.orders || [])];
        await persistStore(actor);
        return writeJson(res, 201, { ok: true, order, customer });
      }
      if ((method === "PATCH" || method === "PUT") && subId) {
        const body = await readJsonBody(req);
        const order = (customer.orders || []).find((item) => item.id === subId);
        if (!order) return writeJson(res, 404, { ok: false, error: "Order not found" });
        if (body.status !== undefined) {
          const allowed = ["processing", "shipped", "delivered", "cancelled", "returned"];
          if (!allowed.includes(body.status)) {
            return writeJson(res, 400, { ok: false, error: "Invalid order status" });
          }
          order.status = body.status;
        }
        for (const key of ["date", "currency", "channel", "tracking", "eta"]) {
          if (body[key] !== undefined) order[key] = body[key] === null ? null : toText(body[key]);
        }
        if (body.total !== undefined) order.total = Number(body.total) || 0;
        if (Array.isArray(body.items)) order.items = body.items;
        await persistStore(actor);
        return writeJson(res, 200, { ok: true, order, customer });
      }
      if (method === "DELETE" && subId) {
        customer.orders = (customer.orders || []).filter((item) => item.id !== subId);
        await persistStore(actor);
        return writeJson(res, 200, { ok: true, customer });
      }
      return writeJson(res, 405, { ok: false, error: "Method not allowed" });
    }

    return writeJson(res, 404, { ok: false, error: "Unknown customer sub-resource" });
  }

  // Conversations
  if (resource === "conversations") {
    if (!id && method === "GET") {
      return writeJson(res, 200, { ok: true, conversations: store.conversations });
    }
    if (id && sub === "messages" && method === "POST") {
      const conversation = store.conversations.find((item) => item.id === id);
      if (!conversation) return writeJson(res, 404, { ok: false, error: "Conversation not found" });
      const body = await readJsonBody(req);
      const text = toText(body.text);
      if (!text) return writeJson(res, 400, { ok: false, error: "Message text is required" });
      const message = {
        id: makeId("msg"),
        type: ["agent", "customer", "note"].includes(body.type) ? body.type : "agent",
        text,
        time: currentTime(),
        ...(body.type === "note" ? { author: toText(body.author) || String(actor || "agent") } : { status: "sent" }),
      };
      conversation.messages = [...(conversation.messages || []), message];
      if (message.type !== "note") {
        conversation.preview = text;
        conversation.lastActivity = message.time;
      }
      await persistStore(actor);
      return writeJson(res, 201, { ok: true, message, conversation });
    }
    return writeJson(res, 404, { ok: false, error: "Unknown conversation resource" });
  }

  return writeJson(res, 404, { ok: false, error: "Not found" });
}

// ── Connector test proxy ─────────────────────────────────────────────────────
async function handleConnectorTest(req, res) {
  if (req.method !== "POST") {
    res.writeHead(405, { Allow: "POST" });
    res.end("Method Not Allowed");
    return;
  }
  try {
    const payload = await readJsonBody(req);
    let target;
    try {
      target = new URL(String(payload.url || ""));
    } catch {
      writeJson(res, 400, { ok: false, status: 0, error: "Invalid URL" });
      return;
    }
    if (!["http:", "https:"].includes(target.protocol)) {
      writeJson(res, 400, { ok: false, status: 0, error: "Only http and https are supported" });
      return;
    }
    const method = String(payload.method || "GET").toUpperCase() === "HEAD" ? "HEAD" : "GET";
    const headers = {};
    if (payload.headers && typeof payload.headers === "object") {
      for (const [key, value] of Object.entries(payload.headers).slice(0, 20)) {
        if (typeof value === "string" && key.length <= 120) headers[key] = value;
      }
    }
    const startedAt = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TEST_TIMEOUT_MS);
    try {
      const upstream = await fetch(target, {
        method,
        headers,
        redirect: "follow",
        signal: controller.signal,
      });
      writeJson(res, 200, {
        ok: upstream.ok,
        status: upstream.status,
        statusText: upstream.statusText,
        latencyMs: Math.round(performance.now() - startedAt),
        error: upstream.ok ? null : `HTTP ${upstream.status}`,
        via: "server",
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    const statusCode = error?.statusCode || 502;
    const message =
      error?.name === "AbortError"
        ? "Request timed out"
        : error instanceof Error
          ? error.message
          : "Connection failed";
    writeJson(res, statusCode, { ok: false, status: 0, error: message, via: "server" });
  }
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${host}:${port}`);
    if (url.pathname === "/api/connectors/test") {
      await handleConnectorTest(req, res);
      return;
    }

    const dataMatch = url.pathname.match(/^\/api\/(ui|v1)(\/.*)?$/);
    if (dataMatch) {
      const prefix = dataMatch[1];
      const segments = String(dataMatch[2] || "").split("/").filter(Boolean).map(decodeURIComponent);
      let actor = "ui";
      if (prefix === "v1") {
        const agent = await authenticateAgent(req);
        if (!agent) {
          writeJson(res, 401, { ok: false, error: "Invalid or missing API key" });
          return;
        }
        actor = agent.name || agent.id || "agent";
      }
      await handleDataApi(req, res, prefix, segments, actor);
      return;
    }

    if (!["GET", "HEAD"].includes(req.method)) {
      res.writeHead(405, { Allow: "GET, HEAD" });
      res.end("Method Not Allowed");
      return;
    }
    let filePath = safePath(url.pathname);
    if (!filePath) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    let info = await stat(filePath).catch(() => null);
    if (info?.isDirectory()) {
      filePath = path.join(filePath, "index.html");
      info = await stat(filePath).catch(() => null);
    }
    if (!info && !path.extname(url.pathname)) {
      filePath = path.join(ROOT, "index.html");
      info = await stat(filePath).catch(() => null);
    }
    if (!info) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }
    const body = await readFile(filePath);
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(req.method === "HEAD" ? undefined : body);
  } catch (error) {
    if (!res.headersSent) {
      const statusCode = error?.statusCode || 500;
      writeJson(res, statusCode, {
        ok: false,
        error: error instanceof Error ? error.message : "unknown",
      });
    }
  }
});

server.listen(port, host, () => {
  console.log(`Customer Service workspace: http://${host}:${port}/`);
});
