/**
 * Unified inbox conversation list.
 * قائمة المحادثات الموحّدة؛ النصوص تتبع لغة OpenClaw عبر i18n.
 */
import { CHANNELS } from "../data/mock-data.js";
import { getCustomer } from "../services/unified-profile.js";
import { t } from "../i18n/index.js";
import {
  channelColor,
  channelIcon,
  channelLabel,
  escapeHtml,
  initials,
} from "../utils/dom.js";
import { icon } from "./icons.js";

function matchesSearch(conversation, customer, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    customer?.name,
    customer?.phone,
    customer?.city,
    conversation.preview,
    conversation.id,
    conversation.channel,
    ...(conversation.tags || []),
    ...(customer?.orders || []).map((order) => order.id),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

export function renderInboxList(state) {
  const conversations = state.conversations;
  const allCount = conversations.length;
  const unreadCount = conversations.reduce((sum, conv) => sum + Number(conv.unread || 0), 0);
  const mineCount = conversations.filter((conv) => conv.assignedToMe).length;
  const filters = [
    { id: "all", label: t("inbox.filter.all"), count: allCount },
    { id: "unread", label: t("inbox.filter.unread"), count: unreadCount },
    { id: "mine", label: t("inbox.filter.mine"), count: mineCount },
  ];

  const filtered = conversations.filter((conv) => {
    const customer = getCustomer(conv.customerId, state.customers);
    if (state.activeFilter === "unread" && !conv.unread) return false;
    if (state.activeFilter === "mine" && !conv.assignedToMe) return false;
    return matchesSearch(conv, customer, state.searchQuery);
  });

  const tabs = filters
    .map(
      (filter) => `
        <button class="filter-tab ${state.activeFilter === filter.id ? "is-active" : ""}" data-action="set-filter" data-filter="${filter.id}">
          <span>${escapeHtml(filter.label)}</span>
          <span class="filter-count">${filter.count}</span>
        </button>
      `,
    )
    .join("");

  const channelStrip = CHANNELS.map(
    (channel) =>
      `<span class="channel-dot" style="--channel-color:${channelColor(channel.id)}" title="${escapeHtml(channelLabel(channel.id))}">${icon(channelIcon(channel.id), 12)}</span>`,
  ).join("");

  const rows = filtered
    .map((conv) => {
      const customer = getCustomer(conv.customerId, state.customers);
      const active = conv.id === state.selectedConversationId;
      const name = customer?.name || "—";
      return `
        <button class="conversation-row ${active ? "is-active" : ""} ${conv.unread ? "is-unread" : ""}" data-action="select-conversation" data-id="${escapeHtml(conv.id)}">
          <span class="conversation-avatar">
            <span class="avatar" >${escapeHtml(initials(name))}</span>
            <span class="channel-badge" style="--channel-color:${channelColor(conv.channel)}" title="${escapeHtml(channelLabel(conv.channel))}">${icon(channelIcon(conv.channel), 11)}</span>
            ${conv.customerId === "c-sara" ? `<span class="online-dot" title="${escapeHtml(t("chat.online"))}"></span>` : ""}
          </span>
          <span class="conversation-main">
            <span class="conversation-top">
              <span class="conversation-name">${escapeHtml(name)}</span>
              <span class="conversation-time">${escapeHtml(conv.lastActivity || "")}</span>
            </span>
            <span class="conversation-preview">${escapeHtml(conv.preview)}</span>
            <span class="conversation-meta">
              <span class="mini-channel">${escapeHtml(channelLabel(conv.channel))}</span>
              ${conv.assignedToMe ? `<span class="meta-pill mine" title="${escapeHtml(t("inbox.assignedYou"))}">${icon("user", 11)} ${escapeHtml(t("inbox.assignedYou"))}</span>` : ""}
              ${(conv.tags || []).slice(0, 1).map((tag) => `<span class="meta-pill">${escapeHtml(tag)}</span>`).join("")}
            </span>
          </span>
          <span class="conversation-end">
            ${conv.unread ? `<span class="unread-badge">${escapeHtml(conv.unread)}</span>` : ""}
            ${conv.priority === "high" ? '<span class="priority-dot" aria-hidden="true"></span>' : ""}
          </span>
        </button>
      `;
    })
    .join("");

  return `
    <aside class="inbox-panel" aria-label="${escapeHtml(t("inbox.listAria"))}">
      <header class="panel-header inbox-header">
        <div class="panel-title-row">
          <div>
            <h1 class="panel-title">${escapeHtml(t("inbox.title"))}</h1>
            <p class="panel-subtitle">${escapeHtml(t("inbox.subtitle"))}</p>
          </div>
          <div class="header-actions">
            <button class="icon-btn" data-action="toggle-list" title="${escapeHtml(t("chat.toggleList"))}" aria-label="${escapeHtml(t("inbox.closeList"))}">${icon("panelLeft", 17)}</button>
          </div>
        </div>
        <div class="channel-strip">
          <div class="channel-dots">${channelStrip}</div>
          <span class="channel-strip-label">${escapeHtml(t("inbox.channels"))}</span>
        </div>
        <label class="search-field" for="inbox-search">
          ${icon("search", 16)}
          <input id="inbox-search" type="search" placeholder="${escapeHtml(t("inbox.searchPlaceholder"))}" value="${escapeHtml(state.searchQuery)}" data-input="search" autocomplete="off" />
          <kbd class="search-kbd">Ctrl K</kbd>
        </label>
        <div class="filter-tabs" role="tablist">${tabs}</div>
      </header>
      <div class="conversation-list" role="list">
        ${
          rows ||
          `<div class="empty-state compact">
            <span class="empty-icon">${icon("search", 22)}</span>
            <strong>${escapeHtml(t("inbox.emptyTitle"))}</strong>
            <p>${escapeHtml(t("inbox.emptyText"))}</p>
          </div>`
        }
      </div>
    </aside>
  `;
}
