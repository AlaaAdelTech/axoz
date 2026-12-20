import { CHANNELS } from "../data/mock-data.js";
import { getCustomer } from "../services/unified-profile.js";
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
    { id: "all", label: "الكل", count: allCount },
    { id: "unread", label: "غير مقروءة", count: unreadCount },
    { id: "mine", label: "مسندة لي", count: mineCount },
  ];

  const filtered = conversations.filter((conv) => {
    const customer = getCustomer(conv.customerId);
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
      `<span class="channel-dot" style="--channel-color:${channel.color}" title="${escapeHtml(channel.label)}">${icon(channel.icon, 12)}</span>`,
  ).join("");

  const rows = filtered
    .map((conv) => {
      const customer = getCustomer(conv.customerId);
      const active = conv.id === state.selectedConversationId;
      const name = customer?.name || "عميل";
      return `
        <button class="conversation-row ${active ? "is-active" : ""} ${conv.unread ? "is-unread" : ""}" data-action="select-conversation" data-id="${escapeHtml(conv.id)}">
          <span class="conversation-avatar">
            <span class="avatar" style="--avatar-color:${escapeHtml(customer?.color || "#4c8dff")}">${escapeHtml(initials(name))}</span>
            <span class="channel-badge" style="--channel-color:${channelColor(conv.channel)}" title="${escapeHtml(channelLabel(conv.channel))}">${icon(channelIcon(conv.channel), 11)}</span>
            ${conv.customerId === "c-sara" ? '<span class="online-dot" title="متصلة الآن"></span>' : ""}
          </span>
          <span class="conversation-main">
            <span class="conversation-top">
              <span class="conversation-name">${escapeHtml(name)}</span>
              <span class="conversation-time">${escapeHtml(conv.lastActivity || "")}</span>
            </span>
            <span class="conversation-preview">${escapeHtml(conv.preview)}</span>
            <span class="conversation-meta">
              <span class="mini-channel" style="color:${channelColor(conv.channel)}">${escapeHtml(channelLabel(conv.channel))}</span>
              ${conv.assignedToMe ? `<span class="meta-pill mine" title="مسندة لي">${icon("user", 11)} أنت</span>` : ""}
              ${(conv.tags || []).slice(0, 1).map((tag) => `<span class="meta-pill">${escapeHtml(tag)}</span>`).join("")}
            </span>
          </span>
          <span class="conversation-end">
            ${conv.unread ? `<span class="unread-badge">${escapeHtml(conv.unread)}</span>` : ""}
            ${conv.priority === "high" ? `<span class="priority-dot" title="أولوية عالية"></span>` : ""}
          </span>
        </button>
      `;
    })
    .join("");

  return `
    <aside class="inbox-panel" aria-label="قائمة المحادثات">
      <header class="panel-header inbox-header">
        <div class="panel-title-row">
          <div>
            <h1 class="panel-title">الصندوق الموحّد</h1>
            <p class="panel-subtitle">${CHANNELS.filter((c) => c.connected).length} قنوات مدمجة</p>
          </div>
          <div class="header-actions">
            <button class="icon-btn" data-action="show-toast" data-message="إنشاء محادثة جديدة غير متاح في النسخة التجريبية" title="محادثة جديدة" aria-label="محادثة جديدة">${icon("plus", 17)}</button>
            <button class="icon-btn" data-action="toggle-list" title="إغلاق القائمة (Ctrl+B)" aria-label="إغلاق قائمة المحادثات">${icon("panelLeft", 17)}</button>
          </div>
        </div>
        <div class="channel-strip" aria-label="القنوات المدمجة">
          <div class="channel-dots">${channelStrip}</div>
          <span class="channel-strip-label">مدمجة ومتزامنة</span>
        </div>
        <label class="search-field" for="inbox-search">
          ${icon("search", 16)}
          <input id="inbox-search" type="search" placeholder="ابحث عن عميل أو محادثة أو طلب..." value="${escapeHtml(state.searchQuery)}" data-input="search" autocomplete="off" />
          <kbd class="search-kbd">Ctrl K</kbd>
        </label>
        <div class="filter-tabs" role="tablist" aria-label="فلاتر المحادثات">${tabs}</div>
      </header>
      <div class="conversation-list" role="list">
        ${
          rows ||
          `<div class="empty-state compact">
            <span class="empty-icon">${icon("search", 22)}</span>
            <strong>لا توجد نتائج</strong>
            <p>جرّب اسماً آخر أو كلمة مفتاحية من الرسالة.</p>
          </div>`
        }
      </div>
    </aside>
  `;
}
