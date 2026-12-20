import { CONNECTORS } from "./data/mock-data.js";
import {
  actions,
  getSelectedConversation,
  getState,
  subscribe,
} from "./state/store.js";
import {
  connectConnector,
  createMockAdapter,
  disconnectConnector,
  registerConnector,
} from "./services/connectors.js";
import { renderAgentPanel } from "./components/agent-panel.js";
import { renderChatThread } from "./components/chat-thread.js";
import { renderProfileModal } from "./components/customer-profile.js";
import { icon } from "./components/icons.js";
import { renderInboxList } from "./components/inbox-list.js";
import { renderRail } from "./components/rail.js";
import { renderWorkspaceView } from "./components/views.js";
import { escapeHtml } from "./utils/dom.js";

// Register mock adapters behind the connector boundary. Real adapters replace
// these registrations later without changing any UI code.
for (const connector of CONNECTORS) {
  const adapter = createMockAdapter({
    id: connector.id,
    name: connector.name,
    kind: connector.kind,
    capabilities: connector.capabilities,
  });
  registerConnector(adapter);
  if (connector.connected) adapter.connect();
}

const appEl = document.getElementById("app");
const modalEl = document.getElementById("modal-root");
const toastEl = document.getElementById("toast-root");
let scrollThreadToBottom = true;

function captureFocus() {
  const active = document.activeElement;
  if (!active || !active.id) return null;
  return {
    id: active.id,
    start: typeof active.selectionStart === "number" ? active.selectionStart : null,
    end: typeof active.selectionEnd === "number" ? active.selectionEnd : null,
  };
}

function restoreFocus(snapshot) {
  if (!snapshot) return;
  const el = document.getElementById(snapshot.id);
  if (!el) return;
  el.focus({ preventScroll: true });
  if (snapshot.start !== null && typeof el.setSelectionRange === "function") {
    try {
      el.setSelectionRange(snapshot.start, snapshot.end ?? snapshot.start);
    } catch {
      // Some input types (search/number) do not support selection ranges.
    }
  }
}

function render() {
  const state = getState();
  const focus = captureFocus();
  const oldThread = document.getElementById("chat-thread");
  const oldScroll = oldThread?.scrollTop ?? 0;

  if (state.view === "inbox") {
    appEl.innerHTML = `
      <div class="app-shell" data-list-open="${state.listOpen}" data-panel-open="${state.panelOpen}">
        ${renderRail(state)}
        ${renderInboxList(state)}
        ${renderChatThread(state)}
        ${renderAgentPanel(state)}
      </div>
    `;
  } else {
    appEl.innerHTML = `
      <div class="app-shell view-mode">
        ${renderRail(state)}
        ${renderWorkspaceView(state)}
      </div>
    `;
  }

  modalEl.innerHTML = renderProfileModal(state);
  toastEl.innerHTML = state.toast
    ? `<div class="toast tone-${escapeHtml(state.toast.tone || "info")}" role="status">
        <span class="toast-icon">${icon(state.toast.tone === "success" ? "check" : state.toast.tone === "warning" ? "alert" : "sparkles", 15)}</span>
        <span>${escapeHtml(state.toast.message)}</span>
      </div>`
    : "";

  restoreFocus(focus);

  const newThread = document.getElementById("chat-thread");
  if (newThread) {
    if (scrollThreadToBottom) {
      newThread.scrollTop = newThread.scrollHeight;
      scrollThreadToBottom = false;
    } else {
      newThread.scrollTop = oldScroll;
    }
  }
}

function focusElement(id, delay = 0) {
  setTimeout(() => document.getElementById(id)?.focus(), delay);
}

async function copyValue(value, message = "تم النسخ") {
  if (!value) return actions.toast("لا يوجد نص للنسخ", "warning");
  try {
    await navigator.clipboard.writeText(value);
    actions.toast(message, "success");
  } catch {
    actions.toast("تعذر النسخ من المتصفح", "warning");
  }
}

document.addEventListener("click", async (event) => {
  const actionEl = event.target.closest?.("[data-action]");
  if (!actionEl) return;
  if (actionEl.classList.contains("modal-backdrop") && event.target !== actionEl) return;
  const { action } = actionEl.dataset;

  switch (action) {
    case "set-view":
      actions.setView(actionEl.dataset.view);
      break;
    case "focus-search":
      if (getState().view !== "inbox") actions.setView("inbox");
      focusElement("inbox-search", 30);
      break;
    case "show-toast":
      actions.toast(actionEl.dataset.message || "إجراء تجريبي", "info");
      break;
    case "open-profile":
      actions.openProfile(actionEl.dataset.customerId);
      break;
    case "close-profile":
      actions.closeProfile();
      break;
    case "reset-demo":
      if (globalThis.confirm?.("إعادة تعيين كل البيانات التجريبية والرسائل المحفوظة؟")) {
        actions.resetDemo();
      }
      break;
    case "select-conversation":
      scrollThreadToBottom = true;
      actions.selectConversation(actionEl.dataset.id);
      break;
    case "set-filter":
      actions.setFilter(actionEl.dataset.filter);
      break;
    case "toggle-list":
      actions.toggleList();
      break;
    case "toggle-panel":
      actions.togglePanel();
      break;
    case "set-panel-tab":
      actions.setPanelTab(actionEl.dataset.tab);
      break;
    case "send-message":
      scrollThreadToBottom = true;
      await actions.sendMessage();
      break;
    case "toggle-note": {
      const force =
        actionEl.dataset.force === "true"
          ? true
          : actionEl.dataset.force === "false"
            ? false
            : undefined;
      actions.toggleNoteComposer(force);
      if (force !== false) focusElement("note-draft-input", 30);
      break;
    }
    case "add-note":
      scrollThreadToBottom = true;
      actions.addNote();
      break;
    case "toggle-quick-replies": {
      const force =
        actionEl.dataset.force === "true"
          ? true
          : actionEl.dataset.force === "false"
            ? false
            : undefined;
      actions.toggleQuickReplies(force);
      if (force !== false) focusElement("quick-replies-search", 30);
      break;
    }
    case "insert-quick-reply":
      actions.insertQuickReply(actionEl.dataset.id);
      focusElement("composer-input", 30);
      break;
    case "set-agent-mode":
      actions.setAgentMode(actionEl.dataset.mode);
      break;
    case "edit-draft":
      actions.editDraft();
      break;
    case "regenerate-suggestion":
      actions.regenerateSuggestion();
      break;
    case "insert-draft":
      actions.insertDraftIntoComposer();
      focusElement("composer-input", 30);
      break;
    case "apply-instruction":
      actions.applyInstruction();
      break;
    case "extract-order":
      scrollThreadToBottom = true;
      actions.extractOrder();
      break;
    case "summarize":
      actions.summarize();
      break;
    case "set-orders-filter":
      actions.setOrdersFilter(actionEl.dataset.filter);
      break;
    case "toggle-connector": {
      const id = actionEl.dataset.id;
      const connected = actionEl.dataset.connected === "true";
      if (connected) await disconnectConnector(id);
      else await connectConnector(id);
      await actions.setConnectorConnected(id, !connected);
      break;
    }
    case "copy-profile":
      await copyValue(actionEl.dataset.value, "تم نسخ البيانات");
      break;
    default:
      break;
  }
});

document.addEventListener("input", (event) => {
  const input = event.target.closest?.("[data-input]");
  if (!input) return;
  const { input: name } = input.dataset;
  const value = input.value;
  if (name === "search") actions.setSearch(value);
  else if (name === "customers-search") actions.setCustomersSearch(value);
  else if (name === "composer") actions.setComposerText(value);
  else if (name === "quick-replies-search") actions.setQuickRepliesSearch(value);
  else if (name === "note-draft") actions.setNoteDraft(value);
  else if (name === "agent-draft") actions.setAgentDraft(value);
  else if (name === "agent-instruction") actions.setAgentInstruction(value);
});

document.addEventListener("keydown", (event) => {
  const target = event.target;
  const inputName = target?.dataset?.input;

  if (event.key === "Enter" && !event.shiftKey && inputName === "composer") {
    event.preventDefault();
    scrollThreadToBottom = true;
    actions.sendMessage();
    return;
  }
  if (event.key === "Enter" && !event.shiftKey && inputName === "agent-instruction") {
    event.preventDefault();
    actions.applyInstruction();
    return;
  }
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && inputName === "note-draft") {
    event.preventDefault();
    scrollThreadToBottom = true;
    actions.addNote();
    return;
  }

  const mod = event.ctrlKey || event.metaKey;
  if (mod && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (getState().view !== "inbox") actions.setView("inbox");
    focusElement("inbox-search", 30);
    return;
  }
  if (mod && event.key.toLowerCase() === "b") {
    event.preventDefault();
    if (getState().view === "inbox") actions.toggleList();
    return;
  }
  if (mod && event.key.toLowerCase() === "j") {
    event.preventDefault();
    if (getState().view === "inbox") actions.togglePanel();
    return;
  }
  if (event.key === "Escape") {
    if (getState().profileModalCustomerId) {
      actions.closeProfile();
    }
  }
});

// Close modal when clicking backdrop directly.
modalEl.addEventListener("click", (event) => {
  if (event.target === modalEl || event.target.classList?.contains("modal-backdrop")) {
    if (getState().profileModalCustomerId) actions.closeProfile();
  }
});

subscribe(render);
render();

// Keep the selected conversation visible in the DOM and expose a tiny debug hook.
globalThis.__customerService = {
  getState,
  getSelectedConversation,
};
