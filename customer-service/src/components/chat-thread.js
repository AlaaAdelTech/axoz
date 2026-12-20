import { QUICK_REPLIES } from "../data/mock-data.js";
import { getActiveAiDraft, getSelectedConversation, getSelectedCustomer } from "../state/store.js";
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
          <span class="note-label">${icon("note", 13)} ملاحظات داخلية للفريق فقط</span>
          <span class="note-meta">${escapeHtml(message.author || "أنت")} · ${escapeHtml(message.time || "")}</span>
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
            <strong>${escapeHtml(message.title || "طلب جديد")}</strong>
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
          <button class="text-btn" data-action="open-profile" data-customer-id="${escapeHtml(customer?.id || "")}">عرض الملف الموحد ${icon("chevronLeft", 12)}</button>
        </div>
      </div>
    `;
  }
  const incoming = message.type === "customer";
  return `
    <div class="message-row ${incoming ? "incoming" : "outgoing"}">
      ${
        incoming
          ? `<span class="avatar avatar-xs" style="--avatar-color:${escapeHtml(customer?.color || "#4c8dff")}">${escapeHtml(initials(customer?.name))}</span>`
          : `<span class="avatar avatar-xs agent-avatar" style="--avatar-color:#1f9d7a">أ</span>`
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
          <strong>اختر محادثة للبدء</strong>
          <p>اختر محادثة من الصندوق الموحّد أو افتح محادثة جديدة.</p>
        </div>
      </main>
    `;
  }
  const draft = getActiveAiDraft();
  const channel = conversation.channel || "whatsapp";
  const messages = conversation.messages.map((message) => renderMessage(message, customer)).join("");
  const online = conversation.customerId === "c-sara";
  const quickQuery = (state.quickRepliesSearch || "").trim().toLowerCase();
  const quickReplies = QUICK_REPLIES.filter((reply) =>
    [reply.title, reply.text].join(" ").toLowerCase().includes(quickQuery),
  );

  return `
    <main class="chat-panel">
      <header class="chat-header">
        <div class="chat-identity">
          <span class="conversation-avatar">
            <span class="avatar avatar-lg" style="--avatar-color:${escapeHtml(customer.color || "#4c8dff")}">${escapeHtml(initials(customer.name))}</span>
            ${online ? '<span class="online-dot lg" title="متصلة الآن"></span>' : ""}
          </span>
          <div class="chat-title-block">
            <div class="chat-name-row">
              <h2>${escapeHtml(customer.name)}</h2>
              <span class="tier-badge">${escapeHtml(customer.tier || "عميل")}</span>
              <span class="channel-chip" style="--channel-color:${channelColor(channel)}">${icon(channelIcon(channel), 12)} ${escapeHtml(channelLabel(channel))}</span>
            </div>
            <p class="chat-status">
              ${online ? '<span class="status-online">متصلة الآن</span> · ' : ""}آخر رسالة عبر ${escapeHtml(channelLabel(channel))} · ${escapeHtml(conversation.lastActivity || "")}
            </p>
          </div>
        </div>
        <div class="chat-actions">
          <button class="btn btn-ghost btn-sm" data-action="open-profile" data-customer-id="${escapeHtml(customer.id)}" title="ملف العميل الموحد">${icon("user", 15)} الملف الموحد</button>
          <button class="icon-btn ${!state.listOpen ? "is-highlighted" : ""}" data-action="toggle-list" title="إظهار/إخفاء قائمة المحادثات (Ctrl+B)" aria-label="قائمة المحادثات">${icon("panelLeft", 17)}</button>
          <button class="icon-btn ${state.panelOpen ? "is-active" : ""}" data-action="toggle-panel" title="إظهار/إخفاء لوحة الوكيل (Ctrl+J)" aria-label="لوحة الوكيل">${icon("panelRight", 17)}</button>
          <button class="icon-btn" data-action="show-toast" data-message="إجراءات إضافية: تحويل، إسناد، أرشفة (تجريبي)" title="المزيد" aria-label="المزيد">${icon("more", 18)}</button>
        </div>
      </header>

      <div class="chat-thread" id="chat-thread" role="log" aria-label="الرسائل">
        ${messages}
      </div>

      ${
        state.noteComposerOpen
          ? `<div class="note-composer">
              <div class="note-composer-head">${icon("note", 14)} ملاحظة داخلية للفريق فقط</div>
              <textarea id="note-draft-input" rows="2" placeholder="اكتب ملاحظة داخلية عن العميل أو الطلب..." data-input="note-draft">${escapeHtml(state.noteDraft)}</textarea>
              <div class="note-composer-actions">
                <button class="btn btn-ghost btn-sm" data-action="toggle-note" data-force="false">إلغاء</button>
                <button class="btn btn-primary btn-sm" data-action="add-note">${icon("check", 14)} حفظ الملاحظة</button>
              </div>
            </div>`
          : ""
      }

       <footer class="composer">
        ${
          state.quickRepliesOpen
            ? `<div class="quick-replies-panel">
                <div class="quick-replies-head">
                  <div class="quick-replies-title">${icon("layers", 15)} الردود الجاهزة <span class="quick-count">${quickReplies.length}</span></div>
                  <button class="icon-btn sm" data-action="toggle-quick-replies" data-force="false" title="إغلاق" aria-label="إغلاق الردود الجاهزة">${icon("close", 14)}</button>
                </div>
                <label class="search-field compact" for="quick-replies-search">
                  ${icon("search", 14)}
                  <input id="quick-replies-search" type="search" placeholder="ابحث في الردود الجاهزة..." value="${escapeHtml(state.quickRepliesSearch || "")}" data-input="quick-replies-search" autocomplete="off" />
                </label>
                <div class="quick-replies-list">
                  <div class="quick-group-title">الردود الأكثر استخداماً</div>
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
                      : '<p class="muted-text quick-empty">لا توجد ردود مطابقة للبحث.</p>'
                  }
                </div>
              </div>`
            : ""
        }
        ${
          draft?.sources?.length
            ? `<div class="composer-ai-hint">
                <span class="ai-hint-text">${icon("sparkles", 13)} مسودة الوكيل جاهزة</span>
                <button class="text-btn" data-action="insert-draft">إدراج في خانة الرد</button>
              </div>`
            : ""
        }
        <div class="composer-box">
          <textarea id="composer-input" rows="2" placeholder="اكتب رسالتك إلى ${escapeHtml(customer.name.split(" ")[0])}... أو استخدم الذكاء الاصطناعي..." data-input="composer" aria-label="نص الرسالة">${escapeHtml(state.composerText)}</textarea>
          <div class="composer-toolbar">
            <div class="composer-tools">
              <button class="icon-btn sm" data-action="show-toast" data-message="إرفاق ملف تجريبي" title="إرفاق ملف">${icon("paperclip", 16)}</button>
              <button class="icon-btn sm" data-action="show-toast" data-message="إرفاق صورة تجريبي" title="إرفاق صورة">${icon("image", 16)}</button>
              <button class="icon-btn sm" data-action="show-toast" data-message="الرموز التعبيرية غير مفعلة في النسخة التجريبية" title="رموز تعبيرية">${icon("smile", 16)}</button>
              <button class="icon-btn sm ${state.noteComposerOpen ? "is-active" : ""}" data-action="toggle-note" title="إضافة ملاحظة داخلية" aria-label="ملاحظة داخلية">${icon("note", 16)}</button>
              <button class="icon-btn sm ${state.quickRepliesOpen ? "is-active" : ""}" data-action="toggle-quick-replies" title="الردود الجاهزة" aria-label="الردود الجاهزة">${icon("layers", 16)}</button>
              <button class="icon-btn sm accent-ghost" data-action="toggle-panel" title="فتح الوكيل الذكي">${icon("sparkles", 16)}</button>
            </div>
            <div class="composer-send">
              <span class="composer-hint"><kbd>Enter</kbd> للإرسال · <kbd>Shift+Enter</kbd> لسطر جديد</span>
              <button class="send-btn" data-action="send-message" title="إرسال" aria-label="إرسال الرسالة">${icon("send", 17)}</button>
            </div>
          </div>
        </div>
      </footer>
    </main>
  `;
}
