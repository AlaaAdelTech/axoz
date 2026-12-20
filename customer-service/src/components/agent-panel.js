import { AGENT_MODES, POLICIES } from "../data/mock-data.js";
import {
  getActiveAiDraft,
  getSelectedConversation,
  getSelectedCustomer,
} from "../state/store.js";
import { buildUnifiedProfile } from "../services/unified-profile.js";
import {
  escapeHtml,
  formatCurrency,
  formatNumber,
  statusLabel,
  statusTone,
} from "../utils/dom.js";
import { icon } from "./icons.js";

function renderSourceChip(source) {
  const iconName =
    source.kind === "policy" ? "shield" : source.kind === "order" ? "package" : "sparkles";
  return `<span class="source-chip">${icon(iconName, 12)} ${escapeHtml(source.label)}</span>`;
}

function renderProfileSummary(state, customer) {
  if (!customer) return "";
  const profile = buildUnifiedProfile(customer.id, state.conversations);
  if (!profile) return "";
  const { metrics } = profile;
  return `
    <div class="agent-scroll">
      <section class="profile-card">
        <div class="profile-card-head">
          <span class="avatar avatar-lg" style="--avatar-color:${escapeHtml(profile.color || "#1f9d7a")}">${escapeHtml(profile.name.slice(0, 2))}</span>
          <div>
            <h3>${escapeHtml(profile.name)}</h3>
            <p>${escapeHtml(profile.city || "")} · ${escapeHtml(profile.tier || "عميل")} · ${escapeHtml(profile.language || "العربية")}</p>
          </div>
          <span class="completeness" title="اكتمال الملف الموحد">${metrics.completeness}%</span>
        </div>
        <div class="tag-row">${(profile.tags || []).map((tag) => `<span class="tag-pill">${escapeHtml(tag)}</span>`).join("")}</div>
        <div class="metric-grid">
          <div class="metric"><span>الطلبات</span><strong>${formatNumber(metrics.totalOrders)}</strong></div>
          <div class="metric"><span>إجمالي القيمة</span><strong>${formatCurrency(metrics.totalValue)}</strong></div>
          <div class="metric"><span>طلبات مفتوحة</span><strong>${formatNumber(metrics.openOrders)}</strong></div>
          <div class="metric"><span>متوسط الطلب</span><strong>${formatCurrency(metrics.averageOrderValue)}</strong></div>
        </div>
        <div class="info-list">
          <div class="info-row">${icon("phone", 14)}<span>${escapeHtml(profile.phone || "—")}</span></div>
          <div class="info-row">${icon("mail", 14)}<span>${escapeHtml(profile.email || "—")}</span></div>
          <div class="info-row">${icon("mapPin", 14)}<span>${escapeHtml(profile.addresses?.[0]?.line || profile.city || "—")}</span></div>
        </div>
        <button class="btn btn-secondary btn-block" data-action="open-profile" data-customer-id="${escapeHtml(profile.id)}">فتح الملف الموحد الكامل ${icon("chevronLeft", 14)}</button>
      </section>
      <section class="agent-section">
        <div class="section-heading">${icon("package", 15)} آخر الطلبات</div>
        ${
          profile.orders?.length
            ? profile.orders
                .slice(0, 3)
                .map(
                  (order) => `
              <div class="mini-order">
                <div>
                  <strong>طلب #${escapeHtml(order.id)}</strong>
                  <span>${escapeHtml(order.items?.[0]?.name || "منتج")} · ${escapeHtml(order.date)}</span>
                </div>
                <div class="mini-order-end">
                  <span class="status-badge tone-${statusTone(order.status)}">${escapeHtml(statusLabel(order.status))}</span>
                  <strong>${escapeHtml(formatCurrency(order.total, order.currency))}</strong>
                </div>
              </div>`,
                )
                .join("")
            : '<p class="muted-text">لا توجد طلبات لهذا العميل بعد.</p>'
        }
      </section>
    </div>
  `;
}

function renderAgentTab(state, conversation, customer, draft) {
  const activeMode = AGENT_MODES.find((mode) => mode.id === conversation.aiMode) || AGENT_MODES[0];
  const modes = AGENT_MODES.map(
    (mode) => `
      <button class="mode-card ${conversation.aiMode === mode.id ? "is-active" : ""}" data-action="set-agent-mode" data-mode="${mode.id}" aria-pressed="${conversation.aiMode === mode.id}">
        <span class="mode-icon">${icon(mode.icon, 15)}</span>
        <span class="mode-copy">
          <strong>${escapeHtml(mode.title)}</strong>
          <small>${escapeHtml(mode.description)}</small>
        </span>
        <span class="mode-radio" aria-hidden="true"></span>
      </button>
    `,
  ).join("");

  const extracted = draft?.extractedOrder;
  const shippingPolicy = POLICIES.find((policy) => policy.id === "shipping");

  return `
    <div class="agent-scroll">
      <section class="agent-hero">
        <div class="agent-hero-head">
          <span class="agent-orb">${icon("sparkles", 16)}</span>
          <div>
            <h3>${escapeHtml(draft?.title || "اقترح رداً")}</h3>
            <p>${escapeHtml(draft?.rationale || "بناءً على المحادثة وبيانات العميل")}</p>
          </div>
          <span class="ai-badge">AI</span>
        </div>
        <div class="draft-card">
          <div class="draft-card-head">
            <span class="draft-label">${icon("edit", 13)} مسودة الرد</span>
            <span class="draft-edit-hint">قابلة للتعديل</span>
          </div>
          <textarea id="agent-draft-input" class="draft-input" rows="4" data-input="agent-draft" aria-label="مسودة الرد">${escapeHtml(draft?.draft || "")}</textarea>
          <div class="source-row">
            ${(draft?.sources || []).map(renderSourceChip).join("") || '<span class="muted-text">لا توجد مصادر مرتبطة</span>'}
          </div>
          <div class="draft-actions">
            <button class="btn btn-ghost btn-sm" data-action="edit-draft">${icon("edit", 14)} تعديل</button>
            <button class="btn btn-ghost btn-sm" data-action="regenerate-suggestion" title="إعادة توليد الاقتراح">${icon("refresh", 14)} توليد</button>
            <button class="btn btn-primary btn-sm" data-action="insert-draft">${icon("plus", 14)} إدراج في خانة الرد</button>
          </div>
        </div>
      </section>

      <section class="context-card">
        <div class="section-heading">${icon("layers", 14)} سياق المحادثة</div>
        <div class="context-row">
          <span>العميل</span>
          <strong>${escapeHtml(customer.name)} · ${escapeHtml(customer.city || "—")} · ${escapeHtml(customer.tier || "عميل")}</strong>
        </div>
        ${
          extracted
            ? `<div class="context-row"><span>الطلب</span><strong>#${escapeHtml(extracted.id)} · ${escapeHtml(extracted.item)} · ${escapeHtml(formatCurrency(extracted.total, extracted.currency))}</strong></div>`
            : ""
        }
        ${
          shippingPolicy
            ? `<div class="context-row policy"><span>السياسة</span><p>${escapeHtml(shippingPolicy.summary)}</p></div>`
            : ""
        }
      </section>

      ${
        extracted
          ? `<section class="extracted-card">
              <div class="section-heading">${icon("package", 14)} بيانات الطلب المستخرجة <span class="status-badge tone-${statusTone(extracted.status)}">${escapeHtml(statusLabel(extracted.status))}</span></div>
              <div class="extracted-grid">
                <div><span>رقم الطلب</span><strong>#${escapeHtml(extracted.id)}</strong></div>
                <div><span>المنتج</span><strong>${escapeHtml(extracted.item)}</strong></div>
                <div><span>الإجمالي</span><strong>${escapeHtml(formatCurrency(extracted.total, extracted.currency))}</strong></div>
                <div><span>المدينة / المدة</span><strong>${escapeHtml(extracted.city)} · ${escapeHtml(extracted.eta)}</strong></div>
              </div>
            </section>`
          : ""
      }

      ${
        draft?.summary
          ? `<section class="summary-card">
              <div class="section-heading">${icon("note", 14)} ملخص المحادثة</div>
              <p>${escapeHtml(draft.summary)}</p>
            </section>`
          : ""
      }

      <section class="agent-section">
        <div class="section-heading">
          <span>${icon("bot", 15)} تكليف الوكيل بهذه المحادثة</span>
          <span class="mode-current">${escapeHtml(activeMode.title)}</span>
        </div>
        <div class="mode-list" role="radiogroup" aria-label="وضع الوكيل">${modes}</div>
      </section>

      <section class="agent-section">
        <div class="agent-action-grid">
          <button class="action-tile" data-action="summarize">${icon("note", 16)}<span>تلخيص المحادثة</span></button>
          <button class="action-tile" data-action="extract-order">${icon("download", 16)}<span>استخراج بيانات الطلب</span></button>
        </div>
      </section>

      <section class="agent-section">
        <div class="section-heading">${icon("command", 14)} تعليمات للوكيل</div>
        <div class="instruction-box">
          <textarea id="agent-instruction-input" rows="2" placeholder="اكتب تعليمات للوكيل..." data-input="agent-instruction" aria-label="تعليمات للوكيل">${escapeHtml(state.agentInstruction)}</textarea>
          <button class="btn btn-primary btn-sm" data-action="apply-instruction">${icon("send", 14)} تطبيق</button>
        </div>
        <p class="agent-footnote">${icon("shield", 12)} الاقتراحات تولد محلياً من سياسات الشحن والطلبات التجريبية. لن تُرسل أي رسالة تلقائياً في هذا الوضع.</p>
      </section>

      <section class="agent-section policies">
        <div class="section-heading">${icon("database", 14)} مصادر المعرفة المتاحة</div>
        ${POLICIES.map((policy) => `<span class="source-chip" title="${escapeHtml(policy.summary)}">${escapeHtml(policy.title)}</span>`).join("")}
      </section>
    </div>
  `;
}

export function renderAgentPanel(state) {
  const conversation = getSelectedConversation();
  const customer = getSelectedCustomer();
  const draft = getActiveAiDraft();
  const tab = state.panelTab || "agent";

  if (!conversation || !customer) {
    return `<aside class="agent-panel" aria-label="الوكيل الذكي"><div class="empty-state">${icon("sparkles", 24)}<p>اختر محادثة لعرض الوكيل.</p></div></aside>`;
  }

  return `
    <aside class="agent-panel" aria-label="لوحة الوكيل وملخص العميل">
      <header class="agent-header">
        <div class="panel-tabs" role="tablist">
          <button class="panel-tab ${tab === "agent" ? "is-active" : ""}" data-action="set-panel-tab" data-tab="agent" role="tab" aria-selected="${tab === "agent"}">${icon("sparkles", 14)} الوكيل</button>
          <button class="panel-tab ${tab === "profile" ? "is-active" : ""}" data-action="set-panel-tab" data-tab="profile" role="tab" aria-selected="${tab === "profile"}">${icon("user", 14)} ملخص العميل</button>
        </div>
        <button class="icon-btn" data-action="toggle-panel" title="إغلاق اللوحة (Ctrl+J)" aria-label="إغلاق لوحة الوكيل">${icon("panelRight", 17)}</button>
      </header>
      ${tab === "profile" ? renderProfileSummary(state, customer) : renderAgentTab(state, conversation, customer, draft)}
    </aside>
  `;
}
