/**
 * Connector boundary for future real integrations.
 *
 * Every channel/commerce/AI/CRM integration implements the same small adapter
 * contract. Today all adapters are local mocks; replacing one with a real
 * WhatsApp/Instagram/Salla/CRM client does not require touching the UI or the
 * state store.
 */
const adapters = new Map();

export function registerConnector(adapter) {
  if (!adapter?.id) throw new Error("Connector requires an id");
  adapters.set(adapter.id, adapter);
  return adapter;
}

export function getConnector(id) {
  return adapters.get(id) || null;
}

export function listConnectors() {
  return [...adapters.values()];
}

export function createMockAdapter({ id, name, kind, capabilities = [] }) {
  const state = { connected: false, lastSyncAt: null };
  return {
    id,
    name,
    kind,
    capabilities,
    get status() {
      return state.connected ? "connected" : "ready";
    },
    async connect() {
      state.connected = true;
      state.lastSyncAt = new Date().toISOString();
      return { ok: true, status: "connected" };
    },
    async disconnect() {
      state.connected = false;
      return { ok: true, status: "ready" };
    },
    async health() {
      return { ok: state.connected, latencyMs: 0, mode: "mock" };
    },
    async sendMessage(payload) {
      if (!state.connected) throw new Error(`Connector ${id} is not connected`);
      return { ok: true, providerId: `mock-${Date.now()}`, payload };
    },
    async listConversations() {
      return [];
    },
    async syncCustomer(customer) {
      return { ok: true, customerId: customer?.id || null, mode: "mock" };
    },
    async syncOrders(customer) {
      return { ok: true, orders: customer?.orders || [], mode: "mock" };
    },
  };
}

export async function connectConnector(id) {
  const adapter = adapters.get(id);
  if (!adapter) return { ok: false, error: "unknown-connector" };
  return adapter.connect();
}

export async function disconnectConnector(id) {
  const adapter = adapters.get(id);
  if (!adapter) return { ok: false, error: "unknown-connector" };
  return adapter.disconnect();
}

export async function dispatchMessage(channel, payload) {
  const adapter = adapters.get(channel) || adapters.get("store");
  if (!adapter) return { ok: true, mode: "local-fallback" };
  return adapter.sendMessage(payload);
}

export const connectorEvents = new EventTarget();
