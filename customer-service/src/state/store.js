import {
  AGENT_MODES,
  CONNECTORS,
  CONVERSATIONS,
  CUSTOMERS,
  QUICK_REPLIES,
} from "../data/mock-data.js";
import { generateSuggestion, extractOrderData, summarizeConversation } from "../services/ai-agent.js";
import { getCustomer } from "../services/unified-profile.js";
import { nowTime, uid } from "../utils/dom.js";

const STORAGE_KEY = "openclaw-customer-service-v1";

function buildInitialAiDrafts(conversations) {
  const drafts = {};
  for (const conversation of conversations) {
    const customer = getCustomer(conversation.customerId);
    const suggestion =
      conversation.aiSuggestion ||
      generateSuggestion({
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

function freshState() {
  const conversations = CONVERSATIONS;
  const selected = conversations[0];
  const aiDrafts = buildInitialAiDrafts(conversations);
  return {
    view: "inbox",
    conversations,
    customers: CUSTOMERS,
    selectedConversationId: selected.id,
    activeFilter: "all",
    searchQuery: "",
    listOpen: true,
    panelOpen: true,
    panelTab: "agent",
    profileModalCustomerId: null,
    agentMode: selected.aiMode || "suggest",
    agentInstruction: "",
    aiDrafts,
    composerText: "",
    quickRepliesOpen: false,
    quickRepliesSearch: "",
    noteComposerOpen: false,
    noteDraft: "",
    ordersFilter: "all",
    customersSearch: "",
    connectors: CONNECTORS.map((connector) => ({ ...connector })),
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
    if (!merged.aiDrafts || typeof merged.aiDrafts !== "object") {
      merged.aiDrafts = base.aiDrafts;
    }
    for (const conv of merged.conversations) {
      if (!merged.aiDrafts[conv.id]) {
        const customer = getCustomer(conv.customerId);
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
    if (!Array.isArray(merged.connectors) || !merged.connectors.length) {
      merged.connectors = base.connectors;
    }
    if (!merged.customers?.length) merged.customers = base.customers;
    merged.quickRepliesOpen = false;
    merged.quickRepliesSearch = "";
    if (!merged.conversations.some((conv) => conv.id === merged.selectedConversationId)) {
      merged.selectedConversationId = merged.conversations[0].id;
    }
    return merged;
  } catch {
    return base;
  }
}

let state = loadState();
const listeners = new Set();
let toastTimer = null;

function persist() {
  try {
    const { toast: _toast, ...persistable } = state;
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
  return conv ? getCustomer(conv.customerId) : null;
}

export function getAgentMode(modeId) {
  return AGENT_MODES.find((mode) => mode.id === modeId) || AGENT_MODES[0];
}

export const actions = {
  setView(view) {
    update({ view });
  },

  selectConversation(id) {
    const conv = state.conversations.find((item) => item.id === id);
    if (!conv) return;
    conv.unread = 0;
    update({
      selectedConversationId: id,
      agentMode: conv.aiMode || "suggest",
      agentInstruction: "",
      composerText: "",
      quickRepliesOpen: false,
      quickRepliesSearch: "",
      noteComposerOpen: false,
      noteDraft: "",
      profileModalCustomerId: null,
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

  openProfile(customerId) {
    update({ profileModalCustomerId: customerId });
  },

  closeProfile() {
    update({ profileModalCustomerId: null });
  },

  setComposerText(value) {
    update({ composerText: value }, { render: false });
  },

  async sendMessage() {
    const text = state.composerText.trim();
    if (!text) {
      actions.toast("اكتب رسالة أولاً", "warning");
      return;
    }
    const conv = getSelectedConversation();
    if (!conv) return;
    conv.messages.push({
      id: uid("msg"),
      type: "agent",
      text,
      time: nowTime(),
      status: "sent",
    });
    conv.preview = text;
    conv.lastActivity = nowTime();
    conv.dateGroup = "اليوم";
    update({ composerText: "" });
    actions.toast("تم إرسال الرسالة", "success");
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
    update({ composerText: reply.text, quickRepliesOpen: false, quickRepliesSearch: "" });
    actions.toast("أُضيف الرد الجاهز إلى خانة الكتابة", "info");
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

  addNote() {
    const text = state.noteDraft.trim();
    if (!text) {
      actions.toast("اكتب نص الملاحظة أولاً", "warning");
      return;
    }
    const conv = getSelectedConversation();
    if (!conv) return;
    conv.messages.push({
      id: uid("note"),
      type: "note",
      text,
      author: "أنت",
      time: nowTime(),
    });
    update({ noteDraft: "", noteComposerOpen: false });
    actions.toast("أُضيفت الملاحظة الداخلية", "success");
  },

  setAgentMode(modeId) {
    const conv = getSelectedConversation();
    if (!conv) return;
    conv.aiMode = modeId;
    const draft = state.aiDrafts[conv.id];
    const customer = getCustomer(conv.customerId);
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
    actions.toast(`وضع الوكيل: ${mode.title}`, "info");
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
    const customer = getCustomer(conv.customerId);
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
    actions.toast("تم توليد اقتراح جديد", "info");
  },

  applyInstruction() {
    if (!state.agentInstruction.trim()) {
      actions.toast("اكتب تعليمات للوكيل أولاً", "warning");
      return;
    }
    actions.regenerateSuggestion();
  },

  insertDraftIntoComposer() {
    const draft = getActiveAiDraft();
    if (!draft?.draft) return;
    update({ composerText: draft.draft });
    actions.toast("أُدرجت المسودة في خانة الرد", "success");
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
    const customer = getCustomer(conv.customerId);
    const draft = state.aiDrafts[conv.id];
    const extracted = extractOrderData(customer, conv);
    if (!extracted) {
      actions.toast("لا يوجد طلب مرتبط بهذا العميل", "warning");
      return;
    }
    draft.extractedOrder = extracted;
    conv.messages.push({
      id: uid("note"),
      type: "note",
      text: `تم استخراج بيانات الطلب #${extracted.id}: ${extracted.item} — ${extracted.total} ج.م — ${extracted.city}`,
      author: "الوكيل الذكي",
      time: nowTime(),
    });
    update({});
    actions.toast(`تم استخراج بيانات الطلب #${extracted.id}`, "success");
  },

  summarize() {
    const conv = getSelectedConversation();
    if (!conv) return;
    const customer = getCustomer(conv.customerId);
    const draft = state.aiDrafts[conv.id];
    draft.summary = summarizeConversation(conv, customer);
    update({ panelTab: "agent", panelOpen: true });
    actions.toast("تم تلخيص المحادثة", "info");
  },

  setOrdersFilter(value) {
    update({ ordersFilter: value });
  },

  setCustomersSearch(value) {
    update({ customersSearch: value });
  },

  async setConnectorConnected(id, connected) {
    const connector = state.connectors.find((item) => item.id === id);
    if (!connector) return;
    connector.connected = connected;
    connector.mode = connected ? "mock" : "ready";
    update({});
    actions.toast(
      connected ? `تم ربط ${connector.name} (وضع تجريبي)` : `تم فصل ${connector.name}`,
      connected ? "success" : "info",
    );
  },

  toast(message, tone = "info") {
    state.toast = { id: uid("toast"), message, tone };
    notify();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      state.toast = null;
      notify();
    }, 2600);
  },

  resetDemo() {
    try {
      globalThis.localStorage?.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    state = freshState();
    notify();
    actions.toast("تمت إعادة تعيين البيانات التجريبية", "info");
  },
};
