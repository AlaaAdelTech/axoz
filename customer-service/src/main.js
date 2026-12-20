/**
 * Application entry point and event wiring.
 *
 * توثيق عربي:
 * - يهيئ اللغة والثيم من هوست OpenClaw دون مفاتيح لغة/ثيم خاصة بهذه الإضافة.
 * - يربط أحداث الواجهة (المحادثات، الوكيل، ملف العميل، الموصلات، التصدير).
 *
 * English documentation:
 * - Boots locale and theme from the OpenClaw host with no local preference keys.
 * - Wires UI events for conversations, copilot, customer profile, connectors and export.
 */
import {
  actions,
  getSelectedConversation,
  getState,
  hydrateFromServer,
  subscribe,
} from "./state/store.js";
import { renderAgentPanel } from "./components/agent-panel.js";
import { renderChatThread } from "./components/chat-thread.js";
import { renderConnectorModal } from "./components/connectors-view.js";
import { icon } from "./components/icons.js";
import { renderInboxList } from "./components/inbox-list.js";
import { renderRail } from "./components/rail.js";
import { renderWorkspaceView } from "./components/views.js";
import { initI18n, subscribeLocale, t } from "./i18n/index.js";
import { observeHost } from "./host.js";
import { listUnifiedProfiles } from "./services/unified-profile.js";
import { escapeHtml } from "./utils/dom.js";

initI18n();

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
      <div class="app-shell" data-list-open="${state.listOpen}" data-panel-open="${state.panelOpen}" data-rail-open="${state.railExpanded}">
        ${renderRail(state)}
        ${renderInboxList(state)}
        ${renderChatThread(state)}
        ${renderAgentPanel(state)}
      </div>
    `;
  } else {
    appEl.innerHTML = `
      <div class="app-shell view-mode" data-rail-open="${state.railExpanded}">
        ${renderRail(state)}
        ${renderWorkspaceView(state)}
      </div>
    `;
  }

  modalEl.innerHTML = renderConnectorModal(state);
  toastEl.innerHTML = state.toast
    ? `<div class="toast tone-${escapeHtml(state.toast.tone || "info")}" role="status">
        <span class="toast-icon">${icon(state.toast.tone === "success" ? "check" : state.toast.tone === "warning" ? "alert" : "sparkles", 15)}</span>
        <span>${escapeHtml(state.toast.message)}</span>
      </div>`
    : "";

  document.title = t("app.title");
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

async function copyValue(value, messageKey = "common.copied") {
  if (!value) return actions.toast(t("common.noTextToCopy"), "warning");
  try {
    await navigator.clipboard.writeText(value);
    actions.toast(t(messageKey), "success");
  } catch {
    actions.toast(t("common.copyFailed"), "warning");
  }
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function exportCustomersCsv() {
  const state = getState();
  const profiles = listUnifiedProfiles(state.conversations, state.customers);
  const header = [
    t("customers.title"),
    t("profile.phone"),
    t("profile.email"),
    t("profile.city"),
    t("agent.profileOrders"),
    t("agent.profileTotalValue"),
  ];
  const rows = profiles.map((profile) => [
    profile.name,
    profile.phone,
    profile.email,
    profile.city,
    profile.metrics.totalOrders,
    profile.metrics.totalValue,
  ]);
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "customers.csv";
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  actions.toast(t("toast.exportDone"), "success");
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
    case "toggle-rail":
      actions.toggleRail();
      break;
    case "open-profile":
      actions.openProfile(actionEl.dataset.customerId);
      break;
    case "back-to-customers":
      actions.backToCustomers();
      break;
    case "start-create-customer":
      actions.startCreateCustomer();
      break;
    case "start-edit-customer":
      actions.startEditCustomer();
      break;
    case "cancel-customer-form":
      actions.cancelCustomerForm();
      break;
    case "save-customer-form":
      await actions.saveCustomerForm();
      break;
    case "delete-customer":
      await actions.deleteSelectedCustomer();
      break;
    case "add-customer-note":
      await actions.addCustomerNote();
      break;
    case "delete-customer-note":
      await actions.deleteCustomerNote(actionEl.dataset.noteId);
      break;
    case "add-customer-address":
      await actions.addCustomerAddress();
      break;
    case "delete-customer-address":
      await actions.deleteCustomerAddress(actionEl.dataset.addressId);
      break;
    case "add-customer-order":
      await actions.addCustomerOrder();
      break;
    case "delete-customer-order":
      await actions.deleteCustomerOrder(actionEl.dataset.orderId);
      break;
    case "toggle-agent-key":
      actions.toggleAgentKeyVisible(actionEl.dataset.id);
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
    case "export-customers":
      exportCustomersCsv();
      break;
    case "copy-profile":
      await copyValue(actionEl.dataset.value, "common.copyData");
      break;
    case "open-connector-modal":
      actions.openConnectorModal(actionEl.dataset.id);
      break;
    case "close-connector-modal":
      actions.closeConnectorModal();
      break;
    case "toggle-connector-secret":
      actions.toggleConnectorSecret(actionEl.dataset.key);
      break;
    case "test-connector":
      await actions.testConnectorDraft();
      break;
    case "save-connector":
      await actions.saveConnector();
      break;
    case "retest-connector":
      await actions.retestConnector(actionEl.dataset.id);
      break;
    case "retest-all-connectors":
      await actions.retestConnectedConnectors();
      break;
    case "disconnect-connector":
      actions.disconnectConnector(actionEl.dataset.id);
      break;
    case "delete-connector-config":
      actions.deleteConnectorConfig(actionEl.dataset.id);
      break;
    case "set-connector-filter":
      actions.setConnectorFilter(actionEl.dataset.filter);
      break;
    default:
      break;
  }
});

document.addEventListener("input", (event) => {
  const customerDraftField = event.target.closest?.("[data-customer-draft]");
  if (customerDraftField) {
    actions.setCustomerDraftField(customerDraftField.dataset.customerDraft, customerDraftField.value);
    return;
  }
  const addressField = event.target.closest?.("[data-address-field]");
  if (addressField) {
    const key = addressField.dataset.addressField;
    actions.setNewAddressField(key, addressField.type === "checkbox" ? addressField.checked : addressField.value);
    return;
  }
  const orderField = event.target.closest?.("[data-order-field]");
  if (orderField) {
    actions.setNewOrderField(orderField.dataset.orderField, orderField.value);
    return;
  }
  const connectorField = event.target.closest?.("[data-connector-field]");
  if (connectorField) {
    actions.setConnectorField(connectorField.dataset.connectorField, connectorField.value);
    return;
  }
  const input = event.target.closest?.("[data-input]");
  if (!input) return;
  const { input: name } = input.dataset;
  const value = input.value;
  if (name === "search") actions.setSearch(value);
  else if (name === "customers-search") actions.setCustomersSearch(value);
  else if (name === "connector-search") actions.setConnectorSearch(value);
  else if (name === "composer") actions.setComposerText(value);
  else if (name === "quick-replies-search") actions.setQuickRepliesSearch(value);
  else if (name === "note-draft") actions.setNoteDraft(value);
  else if (name === "agent-draft") actions.setAgentDraft(value);
  else if (name === "agent-instruction") actions.setAgentInstruction(value);
  else if (name === "new-note") actions.setNewNoteDraft(value);
});

document.addEventListener("change", (event) => {
  const customerDraftField = event.target.closest?.("[data-customer-draft]");
  if (customerDraftField) {
    actions.setCustomerDraftField(customerDraftField.dataset.customerDraft, customerDraftField.value);
    return;
  }
  const addressField = event.target.closest?.("[data-address-field]");
  if (addressField) {
    const key = addressField.dataset.addressField;
    actions.setNewAddressField(key, addressField.type === "checkbox" ? addressField.checked : addressField.value);
    return;
  }
  const orderField = event.target.closest?.("[data-order-field]");
  if (orderField) {
    actions.setNewOrderField(orderField.dataset.orderField, orderField.value);
    return;
  }
  const orderStatus = event.target.closest?.("[data-order-status]");
  if (orderStatus) {
    actions.updateCustomerOrderStatus(orderStatus.dataset.orderStatus, orderStatus.value);
  }
});

document.addEventListener("keydown", (event) => {
  const target = event.target;
  const inputName = target?.dataset?.input;
  const connectorField = target?.dataset?.connectorField;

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
  if (event.key === "Enter" && !event.shiftKey && connectorField) {
    event.preventDefault();
    actions.testConnectorDraft();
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
    actions.toggleRail(true);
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
    if (getState().connectorModalId) actions.closeConnectorModal();
    else if (getState().customerEditMode) actions.cancelCustomerForm();
  }
});

// Close dialogs when clicking the backdrop directly.
modalEl.addEventListener("click", (event) => {
  if (event.target === modalEl && getState().connectorModalId) {
    actions.closeConnectorModal();
  }
});

subscribe(render);
subscribeLocale(() => render());
render();
observeHost(() => render());
// Hydrate shared server data after the first paint; render reacts to store updates.
hydrateFromServer().catch(() => {});

// Small debug hook used by local browser tests and integration harnesses.
globalThis.__customerService = {
  getState,
  getSelectedConversation,
};
