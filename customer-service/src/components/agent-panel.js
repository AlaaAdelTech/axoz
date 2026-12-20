/**
 * Copilot and customer summary side panel.
 * لوحة الوكيل وملخص العميل؛ تُترجم بالكامل وتتبع لغة OpenClaw.
 */
import { AGENT_MODES, POLICIES } from "../data/mock-data.js";
import {
  getActiveAiDraft,
  getSelectedConversation,
  getSelectedCustomer,
} from "../state/store.js";
import { buildUnifiedProfile } from "../services/unified-profile.js";
import { t } from "../i18n/index.js";
import {
  escapeHtml,
  formatCurrency,
  formatNumber,
  initials,
  statusLabel,
  statusTone,
  tierLabel,
} from "../utils/dom.js";
import { icon } from "./icons.js";

function renderSourceChip(source) {
  const iconName =
    source.kind === "policy" ? "shield" : source.kind === "order" ? "package" : "sparkles";
  return `<span class="source-chip">${icon(iconName, 12)} ${escapeHtml(source.label)}</span>`;
}

function renderProfileSummary(state, customer) {
  if (!customer) return "";
  const profile = buildUnifiedProfile(customer.id, state.conversations, state.customers);
  if (!profile) return "";
  const { metrics } = profile;
  return `
    <div class="agent-scroll">
      <section class="profile-card">
        <div class="profile-card-head">
          <span class="avatar avatar-lg" >${escapeHtml(initials(profile.name))}</span>
          <div>
            <h3>${escapeHtml(profile.name)}</h3>
            <p>${escapeHtml(profile.city || "")} · ${escapeHtml(tierLabel(profile.tier))}</p>
          </div>
          <span class="completeness" title="${escapeHtml(t("agent.profileCompleteness"))}">${metrics.completeness}%</span>
        </div>
        <div class="tag-row">${(profile.tags || []).map((tag) => `<span class="tag-pill">${escapeHtml(tag)}</span>`).join("")}</div>
        <div class="metric-grid">
          <div class="metric"><span>${escapeHtml(t("agent.profileOrders"))}</span><strong>${formatNumber(metrics.totalOrders)}</strong></div>
          <div class="metric"><span>${escapeHtml(t("agent.profileTotalValue"))}</span><strong>${formatCurrency(metrics.totalValue)}</strong></div>
          <div class="metric"><span>${escapeHtml(t("agent.profileOpenOrders"))}</span><strong>${formatNumber(metrics.openOrders)}</strong></div>
          <div class="metric"><span>${escapeHtml(t("agent.profileAverageOrder"))}</span><strong>${formatCurrency(metrics.averageOrderValue)}</strong></div>
        </div>
        <div class="info-list">
          <div class="info-row">${icon("phone", 14)}<span>${escapeHtml(profile.phone || "—")}</span></div>
          <div class="info-row">${icon("mail", 14)}<span>${escapeHtml(profile.email || "—")}</span></div>
          <div class="info-row">${icon("mapPin", 14)}<span>${escapeHtml(profile.addresses?.[0]?.line || profile.city || "—")}</span></div>
        </div>
        <button class="btn btn-secondary btn-block" data-action="open-profile" data-customer-id="${escapeHtml(profile.id)}">${escapeHtml(t("agent.openFullProfile"))} ${icon("chevronLeft", 14)}</button>
      </section>
      <section class="agent-section">
        <div class="section-heading">${icon("package", 15)} ${escapeHtml(t("agent.latestOrders"))}</div>
        ${
          profile.orders?.length
            ? profile.orders
                .slice(0, 3)
                .map(
                  (order) => `
              <div class="mini-order">
                <div>
                  <strong>#${escapeHtml(order.id)}</strong>
                  <span>${escapeHtml(order.items?.[0]?.name || "—")} · ${escapeHtml(order.date)}</span>
                </div>
                <div class="mini-order-end">
                  <span class="status-badge tone-${statusTone(order.status)}">${escapeHtml(statusLabel(order.status))}</span>
                  <strong>${escapeHtml(formatCurrency(order.total, order.currency))}</strong>
                </div>
              </div>`,
                )
                .join("")
            : `<p class="muted-text">${escapeHtml(t("agent.noOrders"))}</p>`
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
          <strong>${escapeHtml(t(`agent.modes.${mode.id}.title`))}</strong>
          <small>${escapeHtml(t(`agent.modes.${mode.id}.description`))}</small>
        </span>
        <span class="mode-radio" aria-hidden="true"></span>
      </button>
    `,
  ).join("");

  const extracted = draft?.extractedOrder;
  const shippingPolicySummary = t("policies.shipping.summary");

  return `
    <div class="agent-scroll">
      <section class="agent-hero">
        <div class="agent-hero-head">
          <span class="agent-orb">${icon("sparkles", 16)}</span>
          <div>
            <h3>${escapeHtml(draft?.title || t("ai.general.title"))}</h3>
            <p>${escapeHtml(draft?.rationale || "")}</p>
          </div>
          <span class="ai-badge">AI</span>
        </div>
        <div class="draft-card">
          <div class="draft-card-head">
            <span class="draft-label">${icon("edit", 13)} ${escapeHtml(t("agent.draftLabel"))}</span>
            <span class="draft-edit-hint">${escapeHtml(t("agent.draftEditable"))}</span>
          </div>
          <textarea id="agent-draft-input" class="draft-input" rows="4" data-input="agent-draft" aria-label="${escapeHtml(t("agent.draftAria"))}">${escapeHtml(draft?.draft || "")}</textarea>
          <div class="source-row">
            ${(draft?.sources || []).map(renderSourceChip).join("") || `<span class="muted-text">${escapeHtml(t("agent.noSources"))}</span>`}
          </div>
          <div class="draft-actions">
            <button class="btn btn-ghost btn-sm" data-action="edit-draft">${icon("edit", 14)} ${escapeHtml(t("agent.edit"))}</button>
            <button class="btn btn-ghost btn-sm" data-action="regenerate-suggestion">${icon("refresh", 14)} ${escapeHtml(t("agent.regenerate"))}</button>
            <button class="btn btn-primary btn-sm" data-action="insert-draft">${icon("plus", 14)} ${escapeHtml(t("agent.insert"))}</button>
          </div>
        </div>
      </section>

      <section class="context-card">
        <div class="section-heading">${icon("layers", 14)} ${escapeHtml(t("agent.contextTitle"))}</div>
        <div class="context-row">
          <span>${escapeHtml(t("agent.contextCustomer"))}</span>
          <strong>${escapeHtml(customer.name)} · ${escapeHtml(customer.city || "—")} · ${escapeHtml(tierLabel(customer.tier))}</strong>
        </div>
        ${
          extracted
            ? `<div class="context-row"><span>${escapeHtml(t("agent.contextOrder"))}</span><strong>#${escapeHtml(extracted.id)} · ${escapeHtml(extracted.item)} · ${escapeHtml(formatCurrency(extracted.total, extracted.currency))}</strong></div>`
            : ""
        }
        <div class="context-row policy"><span>${escapeHtml(t("agent.contextPolicy"))}</span><p>${escapeHtml(shippingPolicySummary)}</p></div>
      </section>

      ${
        extracted
          ? `<section class="extracted-card">
              <div class="section-heading">${icon("package", 14)} ${escapeHtml(t("agent.extractedTitle"))} <span class="status-badge tone-${statusTone(extracted.status)}">${escapeHtml(statusLabel(extracted.status))}</span></div>
              <div class="extracted-grid">
                <div><span>${escapeHtml(t("agent.orderId"))}</span><strong>#${escapeHtml(extracted.id)}</strong></div>
                <div><span>${escapeHtml(t("agent.product"))}</span><strong>${escapeHtml(extracted.item)}</strong></div>
                <div><span>${escapeHtml(t("agent.total"))}</span><strong>${escapeHtml(formatCurrency(extracted.total, extracted.currency))}</strong></div>
                <div><span>${escapeHtml(t("agent.cityEta"))}</span><strong>${escapeHtml(extracted.city)} · ${escapeHtml(extracted.eta)}</strong></div>
              </div>
            </section>`
          : ""
      }

      ${
        draft?.summary
          ? `<section class="summary-card">
              <div class="section-heading">${icon("note", 14)} ${escapeHtml(t("agent.summaryTitle"))}</div>
              <p>${escapeHtml(draft.summary)}</p>
            </section>`
          : ""
      }

      <section class="agent-section">
        <div class="section-heading">
          <span>${icon("bot", 15)} ${escapeHtml(t("agent.assignTitle"))}</span>
          <span class="mode-current">${escapeHtml(t(`agent.modes.${activeMode.id}.title`))}</span>
        </div>
        <div class="mode-list" role="radiogroup" aria-label="${escapeHtml(t("agent.modesAria"))}">${modes}</div>
      </section>

      <section class="agent-section">
        <div class="agent-action-grid">
          <button class="action-tile" data-action="summarize">${icon("note", 16)}<span>${escapeHtml(t("agent.summarize"))}</span></button>
          <button class="action-tile" data-action="extract-order">${icon("download", 16)}<span>${escapeHtml(t("agent.extractOrder"))}</span></button>
        </div>
      </section>

      <section class="agent-section">
        <div class="section-heading">${icon("command", 14)} ${escapeHtml(t("agent.instructions"))}</div>
        <div class="instruction-box">
          <textarea id="agent-instruction-input" rows="2" placeholder="${escapeHtml(t("agent.instructionPlaceholder"))}" data-input="agent-instruction" aria-label="${escapeHtml(t("agent.instructionAria"))}">${escapeHtml(state.agentInstruction)}</textarea>
          <button class="btn btn-primary btn-sm" data-action="apply-instruction">${icon("send", 14)} ${escapeHtml(t("agent.apply"))}</button>
        </div>
        <p class="agent-footnote">${icon("shield", 12)} ${escapeHtml(t("agent.footnote"))}</p>
      </section>

      <section class="agent-section policies">
        <div class="section-heading">${icon("database", 14)} ${escapeHtml(t("agent.knowledgeSources"))}</div>
        ${POLICIES.map((policy) => `<span class="source-chip" title="${escapeHtml(t(`policies.${policy.id}.summary`))}">${escapeHtml(t(`policies.${policy.id}.title`))}</span>`).join("")}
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
    return `<aside class="agent-panel"><div class="empty-state">${icon("sparkles", 24)}<p>${escapeHtml(t("agent.selectConversation"))}</p></div></aside>`;
  }

  return `
    <aside class="agent-panel">
      <header class="agent-header">
        <div class="panel-tabs" role="tablist">
          <button class="panel-tab ${tab === "agent" ? "is-active" : ""}" data-action="set-panel-tab" data-tab="agent" role="tab" aria-selected="${tab === "agent"}">${icon("sparkles", 14)} ${escapeHtml(t("agent.tabAgent"))}</button>
          <button class="panel-tab ${tab === "profile" ? "is-active" : ""}" data-action="set-panel-tab" data-tab="profile" role="tab" aria-selected="${tab === "profile"}">${icon("user", 14)} ${escapeHtml(t("agent.tabProfile"))}</button>
        </div>
        <button class="icon-btn" data-action="toggle-panel" title="${escapeHtml(t("chat.togglePanel"))}" aria-label="${escapeHtml(t("chat.togglePanel"))}">${icon("panelRight", 17)}</button>
      </header>
      ${tab === "profile" ? renderProfileSummary(state, customer) : renderAgentTab(state, conversation, customer, draft)}
    </aside>
  `;
}
