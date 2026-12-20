/**
 * Full-page customer profile workspace.
 *
 * Arabic documentation:
 * - يُفتح ملف العميل كصفحة كاملة داخل مساحة العمل (وليس كنافذة منبثقة).
 * - يدعم إضافة عميل جديد وتعديل البيانات وإدارة الملاحظات والعناوين والطلبات.
 * - كل الإجراءات تُحفظ على الخادم المحلي عبر `src/services/api.js`.
 *
 * English documentation:
 * - Opens a customer profile as a full page inside the workspace (not a modal).
 * - Supports customer creation/editing plus notes, addresses and order management.
 * - Every mutation persists on the local server through `src/services/api.js`.
 */
import { buildUnifiedProfile, getCustomer } from "../services/unified-profile.js";
import { getCustomerFormState } from "../state/store.js";
import { t } from "../i18n/index.js";
import {
  channelColor,
  channelIcon,
  channelLabel,
  escapeHtml,
  formatCurrency,
  formatDateTime,
  formatNumber,
  initials,
  statusLabel,
  statusTone,
  tierLabel,
} from "../utils/dom.js";
import { icon } from "./icons.js";

function displayTime(value) {
  if (!value) return "";
  const text = String(value);
  return /^\d{4}-\d{2}-\d{2}T/.test(text) ? formatDateTime(text) : text;
}

function renderKpis(profile) {
  const { metrics } = profile;
  const kpis = [
    { label: t("agent.profileOrders"), value: formatNumber(metrics.totalOrders), icon: "package" },
    { label: t("agent.profileTotalValue"), value: formatCurrency(metrics.totalValue), icon: "creditCard" },
    { label: t("agent.profileOpenOrders"), value: formatNumber(metrics.openOrders), icon: "truck" },
    { label: t("agent.profileAverageOrder"), value: formatCurrency(metrics.averageOrderValue), icon: "chart" },
  ];
  return kpis
    .map(
      (kpi) => `
      <div class="kpi-card">
        <span class="kpi-icon">${icon(kpi.icon, 16)}</span>
        <span class="kpi-label">${escapeHtml(kpi.label)}</span>
        <strong class="kpi-value">${escapeHtml(kpi.value)}</strong>
      </div>
    `,
    )
    .join("");
}

function renderCustomerForm(state) {
  const { mode, draft, error } = getCustomerFormState();
  if (!mode) return "";
  const isCreate = mode === "create";
  const tiers = ["عادي", "فضي", "ذهبي", "VIP"];
  const field = (key, label, type = "text", placeholder = "") => `
    <label class="form-field">
      <span>${escapeHtml(label)}</span>
      <input type="${type}" value="${escapeHtml(draft?.[key] ?? "")}" placeholder="${escapeHtml(placeholder)}" data-customer-draft="${escapeHtml(key)}" autocomplete="off" />
    </label>
  `;
  return `
    <section class="customer-form-card">
      <div class="section-heading">${icon(isCreate ? "plus" : "edit", 15)} ${escapeHtml(isCreate ? t("customers.addTitle") : t("customers.editTitle"))}</div>
      ${error ? `<div class="form-error">${icon("alert", 14)} ${escapeHtml(error)}</div>` : ""}
      <div class="customer-form-grid">
        ${field("name", t("customers.field.name"), "text", t("customers.field.namePlaceholder"))}
        ${field("phone", t("customers.field.phone"), "tel", "+20 ...")}
        ${field("email", t("customers.field.email"), "email", "name@example.com")}
        ${field("city", t("customers.field.city"))}
        ${field("country", t("customers.field.country"))}
        ${field("language", t("customers.field.language"))}
        ${field("timezone", t("customers.field.timezone"), "text", "Africa/Cairo")}
        <label class="form-field">
          <span>${escapeHtml(t("customers.field.tier"))}</span>
          <select data-customer-draft="tier">
            ${tiers.map((tier) => `<option value="${escapeHtml(tier)}" ${draft?.tier === tier ? "selected" : ""}>${escapeHtml(tierLabel(tier))}</option>`).join("")}
          </select>
        </label>
        <label class="form-field form-field-wide">
          <span>${escapeHtml(t("customers.field.tags"))}</span>
          <input type="text" value="${escapeHtml(draft?.tags ?? "")}" placeholder="${escapeHtml(t("customers.field.tagsPlaceholder"))}" data-customer-draft="tags" autocomplete="off" />
        </label>
      </div>
      <div class="customer-form-actions">
        <button class="btn btn-ghost btn-sm" data-action="cancel-customer-form">${escapeHtml(t("common.cancel"))}</button>
        <button class="btn btn-primary btn-sm" data-action="save-customer-form">${icon("check", 14)} ${escapeHtml(t("common.save"))}</button>
      </div>
    </section>
  `;
}

function renderOrders(orders) {
  if (!orders?.length) return `<p class="muted-text">${escapeHtml(t("profile.noOrders"))}</p>`;
  const statuses = ["processing", "shipped", "delivered", "cancelled", "returned"];
  return `
    <div class="profile-orders">
      ${orders
        .map(
          (order) => `
        <div class="profile-order">
          <div class="profile-order-main">
            <div class="order-title-row">
              <strong>#${escapeHtml(order.id)}</strong>
              <span class="status-badge tone-${statusTone(order.status)}">${escapeHtml(statusLabel(order.status))}</span>
            </div>
            <div class="order-items-list">
              ${(order.items || [])
                .map(
                  (item) =>
                    `<span>${escapeHtml(item.name)} · ${escapeHtml(item.variant || "")} × ${escapeHtml(item.qty || 1)}</span>`,
                )
                .join("")}
            </div>
            <div class="order-meta-line">
              <span>${icon("clock", 12)} ${escapeHtml(order.date)}</span>
              <span>${icon("store", 12)} ${escapeHtml(channelLabel(order.channel))}</span>
              ${order.tracking ? `<span>${icon("link", 12)} ${escapeHtml(order.tracking)}</span>` : ""}
            </div>
            <div class="order-inline-controls">
              <select data-order-status="${escapeHtml(order.id)}" aria-label="${escapeHtml(t("orders.colStatus"))}">
                ${statuses.map((status) => `<option value="${status}" ${order.status === status ? "selected" : ""}>${escapeHtml(statusLabel(status))}</option>`).join("")}
              </select>
              <button class="text-btn danger-text" data-action="delete-customer-order" data-order-id="${escapeHtml(order.id)}">${icon("trash", 12)} ${escapeHtml(t("common.delete"))}</button>
            </div>
          </div>
          <strong class="profile-order-total">${escapeHtml(formatCurrency(order.total, order.currency))}</strong>
        </div>
      `,
        )
        .join("")}
    </div>
  `;
}

function renderAddresses(addresses) {
  if (!addresses?.length) return `<p class="muted-text">${escapeHtml(t("profile.noAddresses"))}</p>`;
  return `<div class="address-list">${addresses
    .map(
      (address) => `
      <div class="address-card">
        <div>
          <strong>${escapeHtml(address.label || "—")}</strong>
          ${address.default ? `<span class="tag-pill soft">${escapeHtml(t("profile.default"))}</span>` : ""}
          <button class="text-btn danger-text" data-action="delete-customer-address" data-address-id="${escapeHtml(address.id)}">${icon("trash", 11)} ${escapeHtml(t("common.delete"))}</button>
        </div>
        <p>${escapeHtml(address.line)} — ${escapeHtml(address.city || "")}</p>
      </div>
    `,
    )
    .join("")}</div>`;
}

function renderNotes(notes) {
  if (!notes?.length) return `<p class="muted-text">${escapeHtml(t("profile.noNotes"))}</p>`;
  return `<div class="notes-list">${notes
    .map(
      (note) => `
      <div class="profile-note">
        <p>${escapeHtml(note.text)}</p>
        <span>${escapeHtml(note.author || t("inbox.assignedYou"))} · ${escapeHtml(displayTime(note.at))}</span>
        <button class="text-btn danger-text" data-action="delete-customer-note" data-note-id="${escapeHtml(note.id)}">${icon("trash", 11)} ${escapeHtml(t("common.delete"))}</button>
      </div>
    `,
    )
    .join("")}</div>`;
}

function renderTimeline(items) {
  if (!items?.length) return `<p class="muted-text">${escapeHtml(t("profile.noTimeline"))}</p>`;
  return `<div class="timeline">${items
    .map(
      (item) => `
      <div class="timeline-item">
        <span class="timeline-dot type-${escapeHtml(item.type || "message")}"></span>
        <div>
          <strong>${escapeHtml(item.title)}</strong>
          <span>${escapeHtml(item.detail || "")}</span>
        </div>
        <time>${escapeHtml(displayTime(item.at))}</time>
      </div>
    `,
    )
    .join("")}</div>`;
}

function renderOrderForm(state) {
  const draft = state.newOrderDraft || {};
  const statuses = ["processing", "shipped", "delivered", "cancelled", "returned"];
  const channels = ["store", "salla", "whatsapp", "instagram", "email"];
  return `
    <div class="inline-form-card">
      <div class="inline-form-title">${icon("plus", 13)} ${escapeHtml(t("profile.addOrder"))}</div>
      <div class="inline-form-grid">
        <input type="text" placeholder="${escapeHtml(t("profile.orderItemPlaceholder"))}" value="${escapeHtml(draft.item || "")}" data-order-field="item" />
        <input type="text" placeholder="${escapeHtml(t("profile.orderVariantPlaceholder"))}" value="${escapeHtml(draft.variant || "")}" data-order-field="variant" />
        <input type="number" min="0" step="1" placeholder="${escapeHtml(t("profile.orderTotalPlaceholder"))}" value="${escapeHtml(draft.total || "")}" data-order-field="total" />
        <select data-order-field="status" aria-label="${escapeHtml(t("orders.colStatus"))}">
          ${statuses.map((status) => `<option value="${status}" ${draft.status === status ? "selected" : ""}>${escapeHtml(statusLabel(status))}</option>`).join("")}
        </select>
        <select data-order-field="channel" aria-label="${escapeHtml(t("orders.colChannel"))}">
          ${channels.map((channel) => `<option value="${channel}" ${draft.channel === channel ? "selected" : ""}>${escapeHtml(channelLabel(channel))}</option>`).join("")}
        </select>
        <input type="text" placeholder="${escapeHtml(t("profile.orderTrackingPlaceholder"))}" value="${escapeHtml(draft.tracking || "")}" data-order-field="tracking" />
      </div>
      <button class="btn btn-secondary btn-sm" data-action="add-customer-order">${icon("plus", 14)} ${escapeHtml(t("common.add"))}</button>
    </div>
  `;
}

function renderAddressForm(state) {
  const draft = state.newAddressDraft || {};
  return `
    <div class="inline-form-card">
      <div class="inline-form-title">${icon("plus", 13)} ${escapeHtml(t("profile.addAddress"))}</div>
      <div class="inline-form-grid">
        <input type="text" placeholder="${escapeHtml(t("profile.addressLabelPlaceholder"))}" value="${escapeHtml(draft.label || "")}" data-address-field="label" />
        <input type="text" placeholder="${escapeHtml(t("profile.addressLinePlaceholder"))}" value="${escapeHtml(draft.line || "")}" data-address-field="line" />
        <input type="text" placeholder="${escapeHtml(t("profile.addressCityPlaceholder"))}" value="${escapeHtml(draft.city || "")}" data-address-field="city" />
        <label class="check-field"><input type="checkbox" ${draft.default ? "checked" : ""} data-address-field="default" /> ${escapeHtml(t("profile.default"))}</label>
      </div>
      <button class="btn btn-secondary btn-sm" data-action="add-customer-address">${icon("plus", 14)} ${escapeHtml(t("common.add"))}</button>
    </div>
  `;
}

export function renderCustomerProfilePage(state) {
  const customerId = state.selectedCustomerId;
  if (!customerId) return "";
  const formMode = state.customerEditMode;

  if (customerId === "__new__" || formMode === "create") {
    return `
      <div class="view-shell customer-profile-page">
        <header class="view-header customer-page-header">
          <div class="page-title-group">
            <button class="icon-btn" data-action="back-to-customers" title="${escapeHtml(t("common.back"))}" aria-label="${escapeHtml(t("common.back"))}">${icon("arrowRight", 18)}</button>
            <div>
              <h1>${escapeHtml(t("customers.addTitle"))}</h1>
              <p>${escapeHtml(t("customers.addSubtitle"))}</p>
            </div>
          </div>
        </header>
        ${renderCustomerForm(state)}
      </div>
    `;
  }

  const customer = getCustomer(customerId, state.customers);
  if (!customer) {
    return `
      <div class="view-shell customer-profile-page">
        <div class="empty-state">
          <span class="empty-icon">${icon("users", 24)}</span>
          <strong>${escapeHtml(t("customers.notFound"))}</strong>
          <button class="btn btn-secondary btn-sm" data-action="back-to-customers">${escapeHtml(t("common.back"))}</button>
        </div>
      </div>
    `;
  }
  const profile = buildUnifiedProfile(customer.id, state.conversations, state.customers) || {
    ...customer,
    metrics: { totalOrders: 0, totalValue: 0, openOrders: 0, averageOrderValue: 0, completeness: 40, conversations: 0 },
    orders: [],
    notes: [],
    timeline: [],
  };
  const { metrics } = profile;

  return `
    <div class="view-shell customer-profile-page">
      <header class="view-header customer-page-header">
        <div class="page-title-group">
          <button class="icon-btn" data-action="back-to-customers" title="${escapeHtml(t("common.back"))}" aria-label="${escapeHtml(t("common.back"))}">${icon("arrowRight", 18)}</button>
          <span class="avatar avatar-lg">${escapeHtml(initials(profile.name))}</span>
          <div>
            <div class="profile-name-row">
              <h1>${escapeHtml(profile.name)}</h1>
              <span class="tier-badge">${escapeHtml(tierLabel(profile.tier))}</span>
              <span class="tag-pill soft">${escapeHtml(t("profile.unifiedTag"))}</span>
            </div>
            <p>${escapeHtml(profile.city || "")}${profile.country ? ` · ${escapeHtml(profile.country)}` : ""} · ${escapeHtml(t("profile.customerSince", { date: profile.joinedAt || "—" }))}</p>
          </div>
        </div>
        <div class="view-actions customer-page-actions">
          <button class="btn btn-ghost btn-sm" data-action="copy-profile" data-value="${escapeHtml(profile.phone || "")}" title="${escapeHtml(t("common.copyPhone"))}">${icon("copy", 14)} ${escapeHtml(t("common.copyPhone"))}</button>
          <button class="btn btn-secondary btn-sm" data-action="start-edit-customer">${icon("edit", 14)} ${escapeHtml(t("common.edit"))}</button>
          <button class="btn btn-ghost btn-sm danger-text" data-action="delete-customer">${icon("trash", 14)} ${escapeHtml(t("common.delete"))}</button>
        </div>
      </header>

      ${renderCustomerForm(state)}

      <div class="profile-completeness">
        <div class="completeness-head">
          <span>${escapeHtml(t("profile.completeness"))}</span>
          <strong>${metrics.completeness}%</strong>
        </div>
        <div class="progress-track"><span style="width:${metrics.completeness}%"></span></div>
      </div>

      <div class="profile-kpis">${renderKpis(profile)}</div>

      <div class="profile-grid">
        <div class="profile-column">
          <section class="profile-section">
            <h3>${icon("user", 15)} ${escapeHtml(t("profile.contact"))}</h3>
            <div class="info-list">
              <div class="info-row">${icon("phone", 14)}<span>${escapeHtml(profile.phone || "—")}</span><button class="text-btn" data-action="copy-profile" data-value="${escapeHtml(profile.phone || "")}">${escapeHtml(t("common.copy"))}</button></div>
              <div class="info-row">${icon("mail", 14)}<span>${escapeHtml(profile.email || "—")}</span><button class="text-btn" data-action="copy-profile" data-value="${escapeHtml(profile.email || "")}">${escapeHtml(t("common.copy"))}</button></div>
              <div class="info-row">${icon("mapPin", 14)}<span>${escapeHtml(profile.city || "—")}, ${escapeHtml(profile.country || "")}</span></div>
              <div class="info-row">${icon("clock", 14)}<span>${escapeHtml(profile.timezone || "—")} · ${escapeHtml(profile.language || "")}</span></div>
            </div>
          </section>

          <section class="profile-section">
            <h3>${icon("link", 15)} ${escapeHtml(t("profile.channels"))}</h3>
            <div class="channel-list">
              ${(profile.channels || [])
                .map(
                  (channel) => `
                <div class="channel-row">
                  <span class="channel-badge" style="--channel-color:${channelColor(channel.type)}">${icon(channelIcon(channel.type), 12)}</span>
                  <div>
                    <strong>${escapeHtml(channelLabel(channel.type))}</strong>
                    <span>${escapeHtml(channel.handle || "")}</span>
                  </div>
                  ${channel.primary ? `<span class="tag-pill soft">${escapeHtml(t("profile.primary"))}</span>` : ""}
                </div>
              `,
                )
                .join("") || `<p class="muted-text">${escapeHtml(t("profile.noChannels"))}</p>`}
            </div>
          </section>

          <section class="profile-section">
            <h3>${icon("mapPin", 15)} ${escapeHtml(t("profile.addresses"))}</h3>
            ${renderAddresses(profile.addresses)}
            ${renderAddressForm(state)}
          </section>

          <section class="profile-section">
            <h3>${icon("shield", 15)} ${escapeHtml(t("profile.consents"))}</h3>
            <div class="consent-list">
              <span class="consent ${profile.consents?.whatsapp ? "on" : "off"}">${icon(profile.consents?.whatsapp ? "check" : "close", 12)} ${escapeHtml(t("profile.whatsapp"))}</span>
              <span class="consent ${profile.consents?.marketing ? "on" : "off"}">${icon(profile.consents?.marketing ? "check" : "close", 12)} ${escapeHtml(t("profile.marketing"))}</span>
              <span class="consent ${profile.consents?.email ? "on" : "off"}">${icon(profile.consents?.email ? "check" : "close", 12)} ${escapeHtml(t("profile.emailConsent"))}</span>
            </div>
          </section>
        </div>

        <div class="profile-column">
          <section class="profile-section">
            <h3>${icon("package", 15)} ${escapeHtml(t("profile.orders", { count: formatNumber(profile.orders?.length || 0) }))}</h3>
            ${renderOrders(profile.orders)}
            ${renderOrderForm(state)}
          </section>

          <section class="profile-section">
            <h3>${icon("note", 15)} ${escapeHtml(t("profile.notes", { count: formatNumber(profile.notes?.length || 0) }))}</h3>
            ${renderNotes(profile.notes)}
            <div class="inline-form-card">
              <div class="inline-form-title">${icon("plus", 13)} ${escapeHtml(t("profile.addNote"))}</div>
              <textarea rows="2" placeholder="${escapeHtml(t("profile.notePlaceholder"))}" data-input="new-note">${escapeHtml(state.newNoteDraft || "")}</textarea>
              <button class="btn btn-secondary btn-sm" data-action="add-customer-note">${icon("plus", 14)} ${escapeHtml(t("common.add"))}</button>
            </div>
          </section>

          <section class="profile-section">
            <h3>${icon("clock", 15)} ${escapeHtml(t("profile.timeline"))}</h3>
            ${renderTimeline(profile.timeline)}
          </section>
        </div>
      </div>
    </div>
  `;
}
