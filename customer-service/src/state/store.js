/**
 * Application state store for the customer-service add-on.
 *
 * Arabic documentation:
 * - بيانات العملاء والمحادثات تُحمّل من الخادم المحلي (`/api/ui/workspace`) وتُحفظ فيه،
 *   بينما تُحفظ تفضيلات الواجهة في `localStorage`.
 * - ملف العميل يُفتح كصفحة كاملة داخل مساحة العمل وليس كنافذة منبثقة.
 * - مفاتيح الوكلاء الثابتة تُعرض من `/api/ui/agent-keys`.
 *
 * English documentation:
 * - Customers and conversations load from and persist to the local server
 *   (`/api/ui/workspace`); UI preferences remain in `localStorage`.
 * - A customer profile opens as a full workspace page, not a modal.
 * - Fixed agent keys are exposed from `/api/ui/agent-keys`.
 */
import {
  AGENT_MODES,
  CONVERSATIONS,
  CUSTOMERS,
  QUICK_REPLIES,
} from "../data/mock-data.js";
import { CONNECTOR_CATALOG, getConnectorDefaults, getConnectorDefinition } from "../data/connectors.js";
import { generateSuggestion, extractOrderData, summarizeConversation } from "../services/ai-agent.js";
import {
  normalizeConnectorConfig,
  testConnectorConnection,
  validateConnectorConfig,
} from "../services/connectors.js";
import {
  addCustomerAddress,
  addCustomerNote,
  addCustomerOrder,
  createCustomer,
  deleteCustomer,
  deleteCustomerAddress,
  deleteCustomerNote,
  deleteCustomerOrder,
  fetchAgentKeys,
  fetchWorkspace,
  sendConversationMessage,
  updateCustomer,
  updateCustomerOrder,
} from "../services/api.js";
import { getCustomer } from "../services/unified-profile.js";
import { t } from "../i18n/index.js";
import { formatDateTime, nowTime, uid } from "../utils/dom.js";

const STORAGE_KEY = "openclaw-customer-service-v1";
const MAX_ACTIVITY = 12;
const CONNECTOR_STATUSES = new Set(["connected", "disconnected", "error"]);

function createConnectorState(definition) {
  return {
    id: definition.id,
    connected: false,
    status: "disconnected",
    config: getConnectorDefaults(definition),
    lastTestAt: null,
    lastSyncAt: null,
    latencyMs: null,
    error: null,
  };
}

function mergeConnectorState(definition, saved) {
  const base = createConnectorState(definition);
  if (!saved || typeof saved !== "object" || saved.mode === "mock" || !saved.config) return base;
  const status = CONNECTOR_STATUSES.has(saved.status)
    ? saved.status
    : saved.connected
      ? "connected"
      : "disconnected";
  return {
    ...base,
    connected: status === "connected",
    status,
    config: { ...base.config, ...(saved.config || {}) },
    lastTestAt: saved.lastTestAt || null,
    lastSyncAt: saved.lastSyncAt || null,
    latencyMs: typeof saved.latencyMs === "number" ? saved.latencyMs : null,
    error: typeof saved.error === "string" ? saved.error : null,
  };
}

function buildInitialAiDrafts(conversations, customers) {
  const drafts = {};
  for (const conversation of conversations) {
    const customer = getCustomer(conversation.customerId, customers);
    const suggestion = generateSuggestion({
      customer,
      conversation,
      mode: conversation.aiMode || "suggest",
    });
    drafts[conversation.id] = {
      title: suggestion.title,
      rationale: suggestion.rationale,
      draft: suggestion.draft,
      sources: suggestion.sources || [],
      extractedOrder: suggestion.extractedOrder || null,
      summary: suggestion.summary || "",
      dirty: false,
    };
  }
  return drafts;
}

function blankCustomerDraft() {
  return {
    name: "",
    phone: "",
    email: "",
    city: "",
    country: "مصر",
    language: "العربية",
    timezone: "Africa/Cairo",
    tier: "عادي",
    tags: "",
  };
}

function blankAddressDraft() {
  return { label: "", line: "", city: "", default: false };
}

function blankOrderDraft() {
  return {
    item: "",
    variant: "",
    total: "",
    status: "processing",
    channel: "store",
    tracking: "",
  };
}

function freshState() {
  const conversations = CONVERSATIONS;
  const customers = CUSTOMERS;
  const selected = conversations[0];
  return {
    view: "inbox",
    railExpanded: false,
    conversations,
    customers,
    selectedConversationId: selected.id,
    selectedCustomerId: null,
    customerEditMode: null,
    customerDraft: blankCustomerDraft(),
    customerFormError: null,
    newNoteDraft: "",
    newAddressDraft: blankAddressDraft(),
    newOrderDraft: blankOrderDraft(),
    activeFilter: "all",
    searchQuery: "",
    listOpen: true,
    panelOpen: true,
    panelTab: "agent",
    agentMode: selected.aiMode || "suggest",
    agentInstruction: "",
    aiDrafts: buildInitialAiDrafts(conversations, customers),
    composerText: "",
    quickRepliesOpen: false,
    quickRepliesSearch: "",
    noteComposerOpen: false,
    noteDraft: "",
    ordersFilter: "all",
    customersSearch: "",
    connectors: CONNECTOR_CATALOG.map(createConnectorState),
    connectorActivity: [],
    connectorFilter: "all",
    connectorSearch: "",
    connectorModalId: null,
    connectorDraft: {},
    connectorSecretVisible: {},
    connectorTesting: false,
    connectorTestResult: null,
    connectorBusyId: null,
    agentKeys: [],
    agentKeysBaseUrl: "/api/v1",
    agentKeysLoaded: false,
    agentKeyVisible: {},
    toast: null,
  };
}

function loadState() {
  const base = freshState();
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw);
    const merged = { ...base, ...saved, toast: null };
    if (!Array.isArray(merged.conversations) || !merged.conversations.length) {
      merged.conversations = base.conversations;
    }
    if (!Array.isArray(merged.customers) || !merged.customers.length) {
      merged.customers = base.customers;
    }
    if (!merged.aiDrafts || typeof merged.aiDrafts !== "object") {
      merged.aiDrafts = base.aiDrafts;
    }
    for (const conv of merged.conversations) {
      if (!merged.aiDrafts[conv.id]) {
        const customer = getCustomer(conv.customerId, merged.customers);
        const suggestion = generateSuggestion({ customer, conversation: conv, mode: conv.aiMode });
        merged.aiDrafts[conv.id] = {
          title: suggestion.title,
          rationale: suggestion.rationale,
          draft: suggestion.draft,
          sources: suggestion.sources || [],
          extractedOrder: suggestion.extractedOrder || null,
          summary: suggestion.summary || "",
          dirty: false,
        };
      }
    }
    const savedConnectors = Array.isArray(saved.connectors) ? saved.connectors : [];
    merged.connectors = CONNECTOR_CATALOG.map((definition) =>
      mergeConnectorState(definition, savedConnectors.find((item) => item.id === definition.id)),
    );
    merged.connectorActivity = Array.isArray(saved.connectorActivity)
      ? saved.connectorActivity.slice(0, MAX_ACTIVITY)
      : [];
    merged.connectorFilter = ["all", "connected", "disconnected"].includes(saved.connectorFilter)
      ? saved.connectorFilter
      : "all";
    merged.connectorSearch = typeof saved.connectorSearch === "string" ? saved.connectorSearch : "";
    merged.connectorModalId = null;
    merged.connectorDraft = {};
    merged.connectorSecretVisible = {};
    merged.connectorTesting = false;
    merged.connectorTestResult = null;
    merged.connectorBusyId = null;
    merged.quickRepliesOpen = false;
    merged.quickRepliesSearch = "";
    merged.selectedCustomerId = null;
    merged.customerEditMode = null;
    merged.customerDraft = blankCustomerDraft();
    merged.customerFormError = null;
    merged.newNoteDraft = "";
    merged.newAddressDraft = blankAddressDraft();
    merged.newOrderDraft = blankOrderDraft();
    merged.agentKeys = Array.isArray(saved.agentKeys) ? saved.agentKeys : [];
    merged.agentKeysBaseUrl = typeof saved.agentKeysBaseUrl === "string" ? saved.agentKeysBaseUrl : "/api/v1";
    merged.agentKeysLoaded = false;
    merged.agentKeyVisible = {};
    if (!merged.conversations.some((conv) => conv.id === merged.selectedConversationId)) {
      merged.selectedConversationId = merged.conversations[0].id;
    }
    if (!["inbox", "customers", "orders", "connectors"].includes(merged.view)) {
      merged.view = "inbox";
    }
    return merged;
  } catch {
    return base;
  }
}

function isMobileViewport() {
  return typeof window !== "undefined" && window.innerWidth <= 760;
}

function isCompactViewport() {
  return typeof window !== "undefined" && window.innerWidth <= 980;
}

let state = loadState();
if (isCompactViewport()) {
  // Keep the conversation readable on phones/tablets: the copilot is a drawer.
  // على الشاشات الصغيرة تبدأ لوحة الوكيل مغلقة حتى لا تحجب المحادثة.
  state = { ...state, panelOpen: false };
}
const listeners = new Set();
let toastTimer = null;

function persist() {
  try {
    const {
      toast: _toast,
      connectorModalId: _modalId,
      connectorDraft: _draft,
      connectorSecretVisible: _secretVisible,
      connectorTesting: _testing,
      connectorTestResult: _testResult,
      connectorBusyId: _busyId,
      customerDraft: _customerDraft,
      customerFormError: _customerFormError,
      newNoteDraft: _newNoteDraft,
      newAddressDraft: _newAddressDraft,
      newOrderDraft: _newOrderDraft,
      agentKeyVisible: _agentKeyVisible,
      ...persistable
    } = state;
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(persistable));
  } catch {
    // Storage may be unavailable (private mode/file://); app still works in memory.
  }
}

function notify() {
  for (const listener of listeners) listener(state);
  persist();
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getState() {
  return state;
}

export function update(mutator, { render = true } = {}) {
  if (typeof mutator === "function") {
    mutator(state);
  } else {
    state = { ...state, ...mutator };
  }
  if (render) notify();
  else persist();
}

export function getSelectedConversation() {
  return state.conversations.find((conv) => conv.id === state.selectedConversationId) || null;
}

export function getActiveAiDraft() {
  return state.aiDrafts[state.selectedConversationId] || null;
}

export function getSelectedCustomer() {
  const conv = getSelectedConversation();
  return conv ? getCustomer(conv.customerId, state.customers) : null;
}

export function getCustomerById(customerId) {
  return getCustomer(customerId, state.customers);
}

export function getAgentMode(modeId) {
  return AGENT_MODES.find((mode) => mode.id === modeId) || AGENT_MODES[0];
}

export function getConnectorState(id) {
  return state.connectors.find((connector) => connector.id === id) || null;
}

export function isConnectorConfigured(definition, config) {
  return validateConnectorConfig(definition, config).length === 0;
}

export function getModalConnector() {
  const id = state.connectorModalId;
  if (!id) return null;
  const definition = getConnectorDefinition(id);
  const connector = getConnectorState(id);
  if (!definition || !connector) return null;
  return { definition, connector, draft: state.connectorDraft };
}

export function getAgentKeyState() {
  return {
    keys: state.agentKeys || [],
    baseUrl: state.agentKeysBaseUrl || "/api/v1",
    loaded: Boolean(state.agentKeysLoaded),
    visible: state.agentKeyVisible || {},
  };
}

export function getCustomerFormState() {
  return {
    mode: state.customerEditMode,
    draft: state.customerDraft,
    error: state.customerFormError,
  };
}

function addConnectorActivity(connectorId, action, detail = "") {
  const definition = getConnectorDefinition(connectorId);
  state.connectorActivity = [
    {
      id: uid("act"),
      connectorId,
      name: definition ? t(`connectors.${connectorId}.name`) : connectorId,
      action,
      detail,
      at: new Date().toISOString(),
    },
    ...(state.connectorActivity || []),
  ].slice(0, MAX_ACTIVITY);
}

function validationToast(issues) {
  if (issues.some((issue) => issue.code === "invalid_url")) {
    actions.toast(t("toast.connectorUrlInvalid"), "warning");
  } else {
    actions.toast(t("toast.connectorFieldsMissing"), "warning");
  }
}

function replaceCustomer(customer) {
  if (!customer) return;
  const index = state.customers.findIndex((item) => item.id === customer.id);
  if (index >= 0) state.customers[index] = customer;
  else state.customers = [customer, ...state.customers];
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error || "error");
}

// Hydrate from the local server. The server is the shared source of truth for
// customers and conversations so agents and the UI stay in sync.
// تحميل البيانات من الخادم المحلي ليبقى الوكلاء والواجهة على نفس المصدر.
export async function hydrateFromServer() {
  let changed = false;
  try {
    const [workspace, keysPayload] = await Promise.all([
      fetchWorkspace(),
      fetchAgentKeys().catch(() => null),
    ]);
    if (workspace?.customers && workspace?.conversations) {
      state = {
        ...state,
        customers: workspace.customers,
        conversations: workspace.conversations,
        aiDrafts: buildInitialAiDrafts(workspace.conversations, workspace.customers),
      };
      if (!state.conversations.some((conv) => conv.id === state.selectedConversationId)) {
        state.selectedConversationId = state.conversations[0]?.id || null;
      }
      changed = true;
    }
    if (keysPayload?.keys) {
      state = {
        ...state,
        agentKeys: keysPayload.keys,
        agentKeysBaseUrl: keysPayload.baseUrl || "/api/v1",
        agentKeysLoaded: true,
      };
      changed = true;
    }
  } catch {
    // API unavailable: keep local state (standalone/static hosting fallback).
  }
  if (changed) notify();
  return changed;
}

export const actions = {
  setView(view) {
    update({
      view,
      selectedCustomerId: null,
      customerEditMode: null,
      customerFormError: null,
    });
  },

  toggleRail(force) {
    update({ railExpanded: typeof force === "boolean" ? force : !state.railExpanded });
  },

  selectConversation(id) {
    const conv = state.conversations.find((item) => item.id === id);
    if (!conv) return;
    conv.unread = 0;
    update({
      selectedConversationId: id,
      ...(isMobileViewport() ? { listOpen: false } : {}),
      agentMode: conv.aiMode || "suggest",
      agentInstruction: "",
      composerText: "",
      quickRepliesOpen: false,
      quickRepliesSearch: "",
      noteComposerOpen: false,
      noteDraft: "",
    });
  },

  setFilter(filter) {
    update({ activeFilter: filter });
  },

  setSearch(query) {
    update({ searchQuery: query });
  },

  toggleList(force) {
    update({ listOpen: typeof force === "boolean" ? force : !state.listOpen });
  },

  togglePanel(force) {
    update({ panelOpen: typeof force === "boolean" ? force : !state.panelOpen });
  },

  setPanelTab(tab) {
    update({ panelTab: tab, panelOpen: true });
  },

  // Opens the customer profile as a full workspace page.
  // يفتح ملف العميل كصفحة كاملة داخل مساحة العمل.
  openProfile(customerId) {
    if (!customerId) return;
    update({
      view: "customers",
      selectedCustomerId: customerId,
      customerEditMode: null,
      customerFormError: null,
    });
  },

  backToCustomers() {
    update({
      selectedCustomerId: null,
      customerEditMode: null,
      customerFormError: null,
      newNoteDraft: "",
      newAddressDraft: blankAddressDraft(),
      newOrderDraft: blankOrderDraft(),
    });
  },

  startCreateCustomer() {
    update({
      view: "customers",
      selectedCustomerId: "__new__",
      customerEditMode: "create",
      customerDraft: blankCustomerDraft(),
      customerFormError: null,
    });
  },

  startEditCustomer() {
    const customer = getCustomer(state.selectedCustomerId, state.customers);
    if (!customer) return;
    update({
      customerEditMode: "edit",
      customerDraft: {
        name: customer.name || "",
        phone: customer.phone || "",
        email: customer.email || "",
        city: customer.city || "",
        country: customer.country || "",
        language: customer.language || "",
        timezone: customer.timezone || "",
        tier: customer.tier || "عادي",
        tags: (customer.tags || []).join("، "),
      },
      customerFormError: null,
    });
  },

  cancelCustomerForm() {
    update({
      customerEditMode: null,
      customerFormError: null,
      ...(state.selectedCustomerId === "__new__" ? { selectedCustomerId: null } : {}),
    });
  },

  setCustomerDraftField(key, value) {
    state.customerDraft = { ...state.customerDraft, [key]: value };
    update({}, { render: false });
  },

  async saveCustomerForm() {
    const draft = state.customerDraft;
    if (!String(draft.name || "").trim()) {
      state.customerFormError = t("customers.validationName");
      notify();
      actions.toast(t("customers.validationName"), "warning");
      return;
    }
    const payload = {
      name: String(draft.name || "").trim(),
      phone: String(draft.phone || "").trim(),
      email: String(draft.email || "").trim(),
      city: String(draft.city || "").trim(),
      country: String(draft.country || "").trim(),
      language: String(draft.language || "").trim(),
      timezone: String(draft.timezone || "").trim(),
      tier: String(draft.tier || "عادي").trim(),
      tags: String(draft.tags || "")
        .split(/[,،]/)
        .map((item) => item.trim())
        .filter(Boolean),
    };
    const isCreate = state.customerEditMode === "create";
    try {
      const result = isCreate
        ? await createCustomer(payload)
        : await updateCustomer(state.selectedCustomerId, payload);
      replaceCustomer(result.customer);
      update({
        selectedCustomerId: result.customer.id,
        customerEditMode: null,
        customerFormError: null,
      });
      actions.toast(
        isCreate ? t("toast.customerCreated") : t("toast.customerUpdated"),
        "success",
      );
    } catch (error) {
      state.customerFormError = errorMessage(error);
      notify();
      actions.toast(t("toast.saveFailed", { error: errorMessage(error) }), "warning");
    }
  },

  async deleteSelectedCustomer() {
    const id = state.selectedCustomerId;
    const customer = getCustomer(id, state.customers);
    if (!id || !customer) return;
    try {
      await deleteCustomer(id);
      state.customers = state.customers.filter((item) => item.id !== id);
      update({ selectedCustomerId: null, customerEditMode: null });
      actions.toast(t("toast.customerDeleted"), "success");
    } catch (error) {
      actions.toast(t("toast.saveFailed", { error: errorMessage(error) }), "warning");
    }
  },

  setNewNoteDraft(value) {
    update({ newNoteDraft: value }, { render: false });
  },

  async addCustomerNote() {
    const customerId = state.selectedCustomerId;
    const text = String(state.newNoteDraft || "").trim();
    if (!customerId || !text) {
      actions.toast(t("toast.writeNote"), "warning");
      return;
    }
    try {
      const result = await addCustomerNote(customerId, {
        text,
        author: t("inbox.assignedYou"),
      });
      replaceCustomer(result.customer);
      update({ newNoteDraft: "" });
      actions.toast(t("toast.noteAdded"), "success");
    } catch (error) {
      actions.toast(t("toast.saveFailed", { error: errorMessage(error) }), "warning");
    }
  },

  async deleteCustomerNote(noteId) {
    const customerId = state.selectedCustomerId;
    if (!customerId || !noteId) return;
    try {
      const result = await deleteCustomerNote(customerId, noteId);
      replaceCustomer(result.customer);
      update({});
      actions.toast(t("toast.noteDeleted"), "info");
    } catch (error) {
      actions.toast(t("toast.saveFailed", { error: errorMessage(error) }), "warning");
    }
  },

  setNewAddressField(key, value) {
    state.newAddressDraft = { ...state.newAddressDraft, [key]: value };
    update({}, { render: false });
  },

  async addCustomerAddress() {
    const customerId = state.selectedCustomerId;
    const draft = state.newAddressDraft || {};
    if (!customerId || !String(draft.line || "").trim()) {
      actions.toast(t("toast.writeAddress"), "warning");
      return;
    }
    try {
      const result = await addCustomerAddress(customerId, {
        label: String(draft.label || "").trim() || t("profile.defaultLabel"),
        line: String(draft.line || "").trim(),
        city: String(draft.city || "").trim(),
        default: Boolean(draft.default),
      });
      replaceCustomer(result.customer);
      update({ newAddressDraft: blankAddressDraft() });
      actions.toast(t("toast.addressAdded"), "success");
    } catch (error) {
      actions.toast(t("toast.saveFailed", { error: errorMessage(error) }), "warning");
    }
  },

  async deleteCustomerAddress(addressId) {
    const customerId = state.selectedCustomerId;
    if (!customerId || !addressId) return;
    try {
      const result = await deleteCustomerAddress(customerId, addressId);
      replaceCustomer(result.customer);
      update({});
      actions.toast(t("toast.addressDeleted"), "info");
    } catch (error) {
      actions.toast(t("toast.saveFailed", { error: errorMessage(error) }), "warning");
    }
  },

  setNewOrderField(key, value) {
    state.newOrderDraft = { ...state.newOrderDraft, [key]: value };
    update({}, { render: false });
  },

  async addCustomerOrder() {
    const customerId = state.selectedCustomerId;
    const draft = state.newOrderDraft || {};
    if (!customerId || !String(draft.item || "").trim()) {
      actions.toast(t("toast.writeOrderItem"), "warning");
      return;
    }
    try {
      const result = await addCustomerOrder(customerId, {
        item: String(draft.item || "").trim(),
        variant: String(draft.variant || "").trim(),
        total: Number(draft.total || 0),
        status: draft.status || "processing",
        channel: draft.channel || "store",
        tracking: String(draft.tracking || "").trim() || null,
      });
      replaceCustomer(result.customer);
      update({ newOrderDraft: blankOrderDraft() });
      actions.toast(t("toast.orderAdded"), "success");
    } catch (error) {
      actions.toast(t("toast.saveFailed", { error: errorMessage(error) }), "warning");
    }
  },

  async updateCustomerOrderStatus(orderId, status) {
    const customerId = state.selectedCustomerId;
    if (!customerId || !orderId) return;
    try {
      const result = await updateCustomerOrder(customerId, orderId, { status });
      replaceCustomer(result.customer);
      update({});
      actions.toast(t("toast.orderUpdated"), "success");
    } catch (error) {
      actions.toast(t("toast.saveFailed", { error: errorMessage(error) }), "warning");
    }
  },

  async deleteCustomerOrder(orderId) {
    const customerId = state.selectedCustomerId;
    if (!customerId || !orderId) return;
    try {
      const result = await deleteCustomerOrder(customerId, orderId);
      replaceCustomer(result.customer);
      update({});
      actions.toast(t("toast.orderDeleted"), "info");
    } catch (error) {
      actions.toast(t("toast.saveFailed", { error: errorMessage(error) }), "warning");
    }
  },

  toggleAgentKeyVisible(id) {
    update({
      agentKeyVisible: {
        ...state.agentKeyVisible,
        [id]: !state.agentKeyVisible[id],
      },
    });
  },

  setComposerText(value) {
    update({ composerText: value }, { render: false });
  },

  async sendMessage() {
    const text = state.composerText.trim();
    if (!text) {
      actions.toast(t("toast.writeMessage"), "warning");
      return;
    }
    const conv = getSelectedConversation();
    if (!conv) return;
    try {
      const result = await sendConversationMessage(conv.id, { text, type: "agent" });
      if (result?.conversation) {
        const index = state.conversations.findIndex((item) => item.id === conv.id);
        if (index >= 0) state.conversations[index] = result.conversation;
      } else {
        conv.messages.push({ id: uid("msg"), type: "agent", text, time: nowTime(), status: "sent" });
        conv.preview = text;
        conv.lastActivity = nowTime();
      }
      update({ composerText: "" });
      actions.toast(t("toast.messageSent"), "success");
    } catch (error) {
      conv.messages.push({ id: uid("msg"), type: "agent", text, time: nowTime(), status: "sent" });
      conv.preview = text;
      conv.lastActivity = nowTime();
      update({ composerText: "" });
      actions.toast(t("toast.messageSavedLocal", { error: errorMessage(error) }), "info");
    }
  },

  toggleQuickReplies(force) {
    update({
      quickRepliesOpen: typeof force === "boolean" ? force : !state.quickRepliesOpen,
      quickRepliesSearch: "",
    });
  },

  setQuickRepliesSearch(value) {
    update({ quickRepliesSearch: value });
  },

  insertQuickReply(id) {
    const reply = QUICK_REPLIES.find((item) => item.id === id);
    if (!reply) return;
    const text = t(`quickReplies.${id}.text`);
    update({ composerText: text === `quickReplies.${id}.text` ? reply.text : text, quickRepliesOpen: false, quickRepliesSearch: "" });
    actions.toast(t("toast.quickAdded"), "info");
  },

  toggleNoteComposer(force) {
    update({
      noteComposerOpen: typeof force === "boolean" ? force : !state.noteComposerOpen,
      noteDraft: "",
    });
  },

  setNoteDraft(value) {
    update({ noteDraft: value }, { render: false });
  },

  async addNote() {
    const text = state.noteDraft.trim();
    if (!text) {
      actions.toast(t("toast.writeNote"), "warning");
      return;
    }
    const conv = getSelectedConversation();
    if (!conv) return;
    try {
      const result = await sendConversationMessage(conv.id, {
        text,
        type: "note",
        author: t("inbox.assignedYou"),
      });
      if (result?.conversation) {
        const index = state.conversations.findIndex((item) => item.id === conv.id);
        if (index >= 0) state.conversations[index] = result.conversation;
      } else {
        conv.messages.push({
          id: uid("note"),
          type: "note",
          text,
          author: t("inbox.assignedYou"),
          time: nowTime(),
        });
      }
    } catch {
      conv.messages.push({
        id: uid("note"),
        type: "note",
        text,
        author: t("inbox.assignedYou"),
        time: nowTime(),
      });
    }
    update({ noteDraft: "", noteComposerOpen: false });
    actions.toast(t("toast.noteAdded"), "success");
  },

  setAgentMode(modeId) {
    const conv = getSelectedConversation();
    if (!conv) return;
    conv.aiMode = modeId;
    const draft = state.aiDrafts[conv.id];
    const customer = getCustomer(conv.customerId, state.customers);
    const suggestion = generateSuggestion({
      customer,
      conversation: conv,
      mode: modeId,
      instruction: state.agentInstruction,
    });
    if (draft && modeId === "summarize") {
      draft.title = suggestion.title;
      draft.rationale = suggestion.rationale;
      draft.draft = suggestion.draft;
      draft.sources = suggestion.sources;
      draft.summary = suggestion.summary || suggestion.draft;
    } else if (draft && !draft.dirty) {
      draft.title = suggestion.title;
      draft.rationale = suggestion.rationale;
      draft.draft = suggestion.draft;
      draft.sources = suggestion.sources;
      draft.extractedOrder = suggestion.extractedOrder;
    }
    update({ agentMode: modeId, panelTab: "agent", panelOpen: true });
    const mode = getAgentMode(modeId);
    actions.toast(t("toast.modeChanged", { mode: t(`agent.modes.${mode.id}.title`) }), "info");
  },

  setAgentDraft(value) {
    const draft = getActiveAiDraft();
    if (!draft) return;
    draft.draft = value;
    draft.dirty = true;
    update({}, { render: false });
  },

  setAgentInstruction(value) {
    update({ agentInstruction: value }, { render: false });
  },

  regenerateSuggestion() {
    const conv = getSelectedConversation();
    if (!conv) return;
    const draft = state.aiDrafts[conv.id];
    const customer = getCustomer(conv.customerId, state.customers);
    const suggestion = generateSuggestion({
      customer,
      conversation: conv,
      mode: state.agentMode,
      instruction: state.agentInstruction,
    });
    draft.title = suggestion.title;
    draft.rationale = suggestion.rationale;
    draft.draft = suggestion.draft;
    draft.sources = suggestion.sources || [];
    draft.extractedOrder = suggestion.extractedOrder || null;
    draft.summary = suggestion.summary || "";
    draft.dirty = false;
    update({});
    actions.toast(t("toast.suggestionReady"), "info");
  },

  applyInstruction() {
    if (!state.agentInstruction.trim()) {
      actions.toast(t("toast.writeInstruction"), "warning");
      return;
    }
    actions.regenerateSuggestion();
  },

  insertDraftIntoComposer() {
    const draft = getActiveAiDraft();
    if (!draft?.draft) return;
    update({ composerText: draft.draft });
    actions.toast(t("toast.draftInserted"), "success");
  },

  editDraft() {
    const el = document.getElementById("agent-draft-input");
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  },

  extractOrder() {
    const conv = getSelectedConversation();
    if (!conv) return;
    const customer = getCustomer(conv.customerId, state.customers);
    const draft = state.aiDrafts[conv.id];
    const extracted = extractOrderData(customer, conv);
    if (!extracted) {
      actions.toast(t("toast.noOrder"), "warning");
      return;
    }
    draft.extractedOrder = extracted;
    conv.messages.push({
      id: uid("note"),
      type: "note",
      text: t("toast.orderExtracted", { id: extracted.id }),
      author: t("inbox.assignedYou"),
      time: nowTime(),
    });
    update({});
    actions.toast(t("toast.orderExtracted", { id: extracted.id }), "success");
  },

  summarize() {
    const conv = getSelectedConversation();
    if (!conv) return;
    const customer = getCustomer(conv.customerId, state.customers);
    const draft = state.aiDrafts[conv.id];
    draft.summary = summarizeConversation(conv, customer);
    update({ panelTab: "agent", panelOpen: true });
    actions.toast(t("toast.summaryReady"), "info");
  },

  setOrdersFilter(value) {
    update({ ordersFilter: value });
  },

  setCustomersSearch(value) {
    update({ customersSearch: value });
  },

  // ── Connectors ────────────────────────────────────────────────────────────
  setConnectorFilter(value) {
    update({ connectorFilter: value });
  },

  setConnectorSearch(value) {
    update({ connectorSearch: value });
  },

  openConnectorModal(id) {
    const definition = getConnectorDefinition(id);
    const connector = getConnectorState(id);
    if (!definition || !connector) return;
    const defaults = getConnectorDefaults(definition);
    const draft = normalizeConnectorConfig(definition, { ...defaults, ...connector.config });
    update({
      connectorModalId: id,
      connectorDraft: draft,
      connectorSecretVisible: {},
      connectorTestResult: null,
      connectorTesting: false,
    });
  },

  closeConnectorModal() {
    update({
      connectorModalId: null,
      connectorDraft: {},
      connectorSecretVisible: {},
      connectorTestResult: null,
      connectorTesting: false,
    });
  },

  setConnectorField(key, value) {
    if (!state.connectorModalId) return;
    state.connectorDraft = { ...state.connectorDraft, [key]: value };
    state.connectorTestResult = null;
    update({}, { render: false });
  },

  toggleConnectorSecret(key) {
    update({
      connectorSecretVisible: {
        ...state.connectorSecretVisible,
        [key]: !state.connectorSecretVisible[key],
      },
    });
  },

  async testConnectorDraft() {
    const definition = getConnectorDefinition(state.connectorModalId);
    if (!definition) return;
    const issues = validateConnectorConfig(definition, state.connectorDraft);
    if (issues.length) {
      update({
        connectorTestResult: { ok: false, status: 0, latencyMs: 0, error: "validation", issues },
        connectorTesting: false,
      });
      validationToast(issues);
      return;
    }
    update({ connectorTesting: true, connectorTestResult: null });
    const result = await testConnectorConnection(definition, state.connectorDraft);
    addConnectorActivity(definition.id, result.ok ? "testOk" : "testFailed", result.error || "");
    update({ connectorTesting: false, connectorTestResult: result });
    if (!result.ok) {
      actions.toast(t("toast.connectorTestFailed", { name: t(`connectors.${definition.id}.name`) }), "warning");
    }
  },

  async saveConnector() {
    const definition = getConnectorDefinition(state.connectorModalId);
    const connector = getConnectorState(state.connectorModalId);
    if (!definition || !connector) return;
    const issues = validateConnectorConfig(definition, state.connectorDraft);
    if (issues.length) {
      update({
        connectorTestResult: { ok: false, status: 0, latencyMs: 0, error: "validation", issues },
        connectorTesting: false,
      });
      validationToast(issues);
      return;
    }
    const normalized = normalizeConnectorConfig(definition, state.connectorDraft);
    update({ connectorTesting: true, connectorTestResult: null });
    const result = await testConnectorConnection(definition, normalized);
    const now = new Date().toISOString();
    connector.config = normalized;
    connector.lastTestAt = now;
    connector.latencyMs = result.latencyMs;
    connector.error = result.ok ? null : result.error || "Connection failed";
    connector.status = result.ok ? "connected" : "error";
    connector.connected = result.ok;
    if (result.ok) connector.lastSyncAt = now;
    const name = t(`connectors.${definition.id}.name`);
    addConnectorActivity(definition.id, result.ok ? "connect" : "testFailed", result.error || "");
    if (result.ok) {
      update({
        connectorModalId: null,
        connectorDraft: {},
        connectorSecretVisible: {},
        connectorTesting: false,
        connectorTestResult: null,
      });
      actions.toast(t("toast.connectorSaved", { name }), "success");
    } else {
      update({
        connectorTesting: false,
        connectorTestResult: result,
      });
      actions.toast(t("toast.connectorTestFailed", { name }), "warning");
    }
  },

  async retestConnector(id) {
    const definition = getConnectorDefinition(id);
    const connector = getConnectorState(id);
    if (!definition || !connector) return;
    const issues = validateConnectorConfig(definition, connector.config);
    if (issues.length) {
      actions.toast(t("toast.connectorNotConfigured"), "warning");
      actions.openConnectorModal(id);
      return;
    }
    update({ connectorBusyId: id });
    const result = await testConnectorConnection(definition, connector.config);
    const now = new Date().toISOString();
    connector.lastTestAt = now;
    connector.latencyMs = result.latencyMs;
    connector.error = result.ok ? null : result.error || "Connection failed";
    connector.status = result.ok ? "connected" : "error";
    connector.connected = result.ok;
    if (result.ok) connector.lastSyncAt = now;
    addConnectorActivity(id, result.ok ? "testOk" : "testFailed", result.error || "");
    update({ connectorBusyId: null });
    const name = t(`connectors.${id}.name`);
    actions.toast(
      result.ok ? t("toast.connectorTestOk", { name }) : t("toast.connectorTestFailed", { name }),
      result.ok ? "success" : "warning",
    );
  },

  async retestConnectedConnectors() {
    const targets = state.connectors.filter((connector) => connector.status === "connected");
    if (!targets.length) {
      actions.toast(t("toast.connectorSynced", { count: 0 }), "info");
      return;
    }
    update({ connectorBusyId: "__all__" });
    let checked = 0;
    for (const connector of targets) {
      const definition = getConnectorDefinition(connector.id);
      if (!definition) continue;
      const result = await testConnectorConnection(definition, connector.config);
      const now = new Date().toISOString();
      connector.lastTestAt = now;
      connector.latencyMs = result.latencyMs;
      connector.error = result.ok ? null : result.error || "Connection failed";
      connector.status = result.ok ? "connected" : "error";
      connector.connected = result.ok;
      if (result.ok) connector.lastSyncAt = now;
      addConnectorActivity(connector.id, result.ok ? "testOk" : "testFailed", result.error || "");
      checked += 1;
    }
    update({ connectorBusyId: null });
    actions.toast(t("toast.connectorSynced", { count: checked }), "success");
  },

  disconnectConnector(id) {
    const definition = getConnectorDefinition(id);
    const connector = getConnectorState(id);
    if (!definition || !connector) return;
    connector.connected = false;
    connector.status = "disconnected";
    connector.error = null;
    addConnectorActivity(id, "disconnect");
    update({});
    actions.toast(t("toast.connectorDisconnected", { name: t(`connectors.${id}.name`) }), "info");
  },

  deleteConnectorConfig(id) {
    const definition = getConnectorDefinition(id);
    const connector = getConnectorState(id);
    if (!definition || !connector) return;
    connector.config = getConnectorDefaults(definition);
    connector.connected = false;
    connector.status = "disconnected";
    connector.lastTestAt = null;
    connector.lastSyncAt = null;
    connector.latencyMs = null;
    connector.error = null;
    addConnectorActivity(id, "delete");
    update({
      connectorModalId: null,
      connectorDraft: {},
      connectorSecretVisible: {},
      connectorTestResult: null,
      connectorTesting: false,
    });
    actions.toast(t("toast.connectorDeleted", { name: t(`connectors.${id}.name`) }), "info");
  },

  toast(message, tone = "info") {
    state.toast = { id: uid("toast"), message, tone };
    notify();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      state.toast = null;
      notify();
    }, 2800);
  },
};

export function formatActivityTime(value) {
  return formatDateTime(value);
}
