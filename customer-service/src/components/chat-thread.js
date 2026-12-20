/**
 * Conversation thread and composer.
 * خيط المحادثة ومربع الكتابة؛ يتبع لغة OpenClaw ويستخدم هوية التصميم الموحدة.
 */
import { QUICK_REPLIES } from "../data/mock-data.js";
import { getActiveAiDraft, getSelectedConversation, getSelectedCustomer } from "../state/store.js";
import { t } from "../i18n/index.js";
import {
  channelColor,
  channelIcon,
  channelLabel,
  escapeHtml,
  formatCurrency,
  initials,
  statusLabel,
  statusTone,
} from "../utils/dom.js";
import { icon } from "./icons.js";

function renderMessage(message, customer) {
  if (message.type === "date") {
    return `<div class="date-divider"><span>${escapeHtml(message.label)}</span></div>`;
  }
  if (message.type === "note") {
    return `
      <div class="internal-note">
        <div class="internal-note-head">
          <span class="note-label">${icon("note", 13)} ${escapeHtml(t("chat.internalNote"))}</span>
          <span class="note-meta">${escapeHtml(message.author || t("inbox.assignedYou"))} · ${escapeHtml(message.time || "")}</span>
        </div>
        <p>${escapeHtml(message.text)}</p>
      </div>
    `;
  }
  if (message.type === "order") {
    return `
      <div class="order-card">
        <div class="order-card-head">
          <span class="order-icon">${icon("package", 16)}</span>
          <div>
            <strong>${escapeHtml(message.title || "—")}</strong>
            <span class="order-id">#${escapeHtml(message.orderId || "")}</span>
          </div>
          <span class="status-badge tone-${statusTone(message.status)}">${escapeHtml(statusLabel(message.status))}</span>
        </div>
        <div class="order-card-body">
          <span>${escapeHtml(message.item)}</span>
          <strong>${escapeHtml(formatCurrency(message.price))}</strong>
        </div>
        <div class="order-card-foot">
          <span>${icon("clock", 12)} ${escapeHtml(message.time || "")}</span>
          <button class="text-btn" data-action="open-profile" data-customer-id="${escapeHtml(customer?.id || "")}">${escapeHtml(t("chat.viewProfile"))} ${icon("chevronLeft", 12)}</button>
        </div>
      </div>
    `;
  }
  const incoming = message.type === "customer";
  return `
    <div class="message-row ${incoming ? "incoming" : "outgoing"}">
      ${
        incoming
          ? `<span class="avatar avatar-xs" >${escapeHtml(initials(customer?.name))}</span>`
          : `<span class="avatar avatar-xs agent-avatar">${escapeHtml(initials(t("agent.tabAgent")))}</span>`
      }
      <div class="message-bubble">
        <div class="message-text">${escapeHtml(message.text)}</div>
        <div class="message-meta">
          <span>${escapeHtml(message.time || "")}</span>
          ${!incoming ? icon("checkCheck", 13, message.status === "read" ? "is-read" : "") : ""}
        </div>
      </div>
    </div>
  `;
}

export function renderChatThread(state) {
  const conversation = getSelectedConversation();
  const customer = getSelectedCustomer();
  if (!conversation || !customer) {
    return `
      <main class="chat-panel">
        <div class="empty-state">
          <span class="empty-icon">${icon("inbox", 26)}</span>
          <strong>${escapeHtml(t("chat.selectTitle"))}</strong>
          <p>${escapeHtml(t("chat.selectText"))}</p>
        </div>
      </main>
    `;
  }
  const draft = getActiveAiDraft();
  const channel = conversation.channel || "whatsapp";
  const messages = conversation.messages.map((message) => renderMessage(message, customer)).join("");
  const online = conversation.customerId === "c-sara";
  const quickQuery = (state.quickRepliesSearch || "").trim().toLowerCase();
  const quickReplies = QUICK_REPLIES.map((reply) => {
    const titleKey = `quickReplies.${reply.id}.title`;
    const textKey = `quickReplies.${reply.id}.text`;
    const title = t(titleKey);
    const text = t(textKey);
    return {
      ...reply,
      title: title === titleKey ? reply.title : title,
      text: text === textKey ? reply.text : text,
    };
  }).filter((reply) => [reply.title, reply.text].join(" ").toLowerCase().includes(quickQuery));

  return `
    <main class="chat-panel">
      <header class="chat-header">
        <div class="chat-actions chat-right-actions">
          <button class="icon-btn ${state.panelOpen ? "is-active" : ""}" data-action="toggle-panel" title="${escapeHtml(t("chat.togglePanel"))}" aria-label="${escapeHtml(t("chat.togglePanel"))}">${icon("panelRight", 17)}</button>
          <button class="btn btn-ghost btn-sm" data-action="open-profile" data-customer-id="${escapeHtml(customer.id)}" title="${escapeHtml(t("chat.unifiedProfile"))}">${icon("user", 15)} ${escapeHtml(t("chat.unifiedProfile"))}</button>
        </div>
        <div class="chat-identity">
          <span class="conversation-avatar">
            <span class="avatar avatar-lg">${escapeHtml(initials(customer.name))}</span>
            ${online ? `<span class="online-dot lg" title="${escapeHtml(t("chat.online"))}"></span>` : ""}
          </span>
          <div class="chat-title-block">
            <div class="chat-name-row">
              <h2>${escapeHtml(customer.name)}</h2>
              <span class="tier-badge">${escapeHtml(customer.tier || "")}</span>
              <span class="channel-chip" style="--channel-color:${channelColor(channel)}">${icon(channelIcon(channel), 12)} ${escapeHtml(channelLabel(channel))}</span>
            </div>
            <p class="chat-status">
              ${online ? `<span class="status-online">${escapeHtml(t("chat.online"))}</span> · ` : ""}${escapeHtml(t("chat.lastVia", { channel: channelLabel(channel), time: conversation.lastActivity || "" }))}
            </p>
          </div>
        </div>
        <div class="chat-actions chat-left-actions">
          <button class="icon-btn ${state.listOpen ? "is-active" : ""}" data-action="toggle-list" title="${escapeHtml(t("chat.toggleList"))}" aria-label="${escapeHtml(t("chat.toggleList"))}">${icon("panelLeft", 17)}</button>
        </div>
      </header>

      <div class="chat-thread" id="chat-thread" role="log" aria-label="${escapeHtml(t("chat.messagesAria"))}">
        ${messages}
      </div>

      ${
        state.noteComposerOpen
          ? `<div class="note-composer">
              <div class="note-composer-head">${icon("note", 14)} ${escapeHtml(t("chat.internalNote"))}</div>
              <textarea id="note-draft-input" rows="2" placeholder="${escapeHtml(t("chat.notePlaceholder"))}" data-input="note-draft">${escapeHtml(state.noteDraft)}</textarea>
              <div class="note-composer-actions">
                <button class="btn btn-ghost btn-sm" data-action="toggle-note" data-force="false">${escapeHtml(t("common.cancel"))}</button>
                <button class="btn btn-primary btn-sm" data-action="add-note">${icon("check", 14)} ${escapeHtml(t("chat.saveNote"))}</button>
              </div>
            </div>`
          : ""
      }

      <footer class="composer">
        ${
          state.quickRepliesOpen
            ? `<div class="quick-replies-panel">
                <div class="quick-replies-head">
                  <div class="quick-replies-title">${icon("layers", 15)} ${escapeHtml(t("chat.quickReplies"))} <span class="quick-count">${quickReplies.length}</span></div>
                  <button class="icon-btn sm" data-action="toggle-quick-replies" data-force="false" title="${escapeHtml(t("common.close"))}" aria-label="${escapeHtml(t("chat.closeQuickReplies"))}">${icon("close", 14)}</button>
                </div>
                <label class="search-field compact" for="quick-replies-search">
                  ${icon("search", 14)}
                  <input id="quick-replies-search" type="search" placeholder="${escapeHtml(t("chat.quickSearchPlaceholder"))}" value="${escapeHtml(state.quickRepliesSearch || "")}" data-input="quick-replies-search" autocomplete="off" />
                </label>
                <div class="quick-replies-list">
                  <div class="quick-group-title">${escapeHtml(t("chat.quickMostUsed"))}</div>
                  ${
                    quickReplies.length
                      ? quickReplies
                          .map(
                            (reply) => `
                        <button class="quick-reply-item" data-action="insert-quick-reply" data-id="${escapeHtml(reply.id)}">
                          <span class="quick-reply-copy">
                            <strong>${escapeHtml(reply.title)}</strong>
                            <span>${escapeHtml(reply.text)}</span>
                          </span>
                          <span class="quick-reply-uses">${escapeHtml(reply.uses)}×</span>
                        </button>`,
                          )
                          .join("")
                      : `<p class="muted-text quick-empty">${escapeHtml(t("chat.quickEmpty"))}</p>`
                  }
                </div>
              </div>`
            : ""
        }
        ${
          draft?.sources?.length
            ? `<div class="composer-ai-hint">
                <span class="ai-hint-text">${icon("sparkles", 13)} ${escapeHtml(t("chat.aiDraftReady"))}</span>
                <button class="text-btn" data-action="insert-draft">${escapeHtml(t("chat.insertDraft"))}</button>
              </div>`
            : ""
        }
        <div class="composer-box">
          <textarea id="composer-input" rows="2" placeholder="${escapeHtml(t("chat.composerPlaceholder", { name: customer.name.split(" ")[0] }))}" data-input="composer" aria-label="${escapeHtml(t("chat.composerAria"))}">${escapeHtml(state.composerText)}</textarea>
          <div class="composer-toolbar">
            <div class="composer-tools">
              <button class="icon-btn sm ${state.noteComposerOpen ? "is-active" : ""}" data-action="toggle-note" title="${escapeHtml(t("chat.addNoteTooltip"))}" aria-label="${escapeHtml(t("chat.addNoteTooltip"))}">${icon("note", 16)}</button>
              <button class="icon-btn sm ${state.quickRepliesOpen ? "is-active" : ""}" data-action="toggle-quick-replies" title="${escapeHtml(t("chat.quickReplies"))}" aria-label="${escapeHtml(t("chat.quickReplies"))}">${icon("layers", 16)}</button>
            </div>
            <div class="composer-send">
              <span class="composer-hint"><kbd>Enter</kbd> · <kbd>Shift+Enter</kbd></span>
              <button class="send-btn" data-action="send-message" title="${escapeHtml(t("chat.send"))}" aria-label="${escapeHtml(t("chat.send"))}">${icon("send", 17)}</button>
            </div>
          </div>
        </div>
      </footer>
    </main>
  `;
}
