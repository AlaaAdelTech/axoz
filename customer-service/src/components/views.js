/**
 * Workspace views: customers list, customer profile page, orders and connectors.
 * عروض مساحة العمل: قائمة العملاء وصفحة الملف والطلبات والموصلات.
 */
import { listUnifiedProfiles } from "../services/unified-profile.js";
import { t } from "../i18n/index.js";
import {
  channelLabel,
  escapeHtml,
  formatCurrency,
  formatNumber,
  initials,
  statusLabel,
  statusTone,
  tierLabel,
} from "../utils/dom.js";
import { icon } from "./icons.js";
import { renderConnectorsView } from "./connectors-view.js";
import { renderCustomerProfilePage } from "./customer-profile.js";

function pageHeader(title, subtitle, actions = "") {
  return `
    <header class="view-header">
      <div>
        <h1>${escapeHtml(title)}</h1>
        <p>${escapeHtml(subtitle)}</p>
      </div>
      <div class="view-actions">${actions}</div>
    </header>
  `;
}

function renderCustomersList(state) {
  const query = (state.customersSearch || "").trim().toLowerCase();
  const profiles = listUnifiedProfiles(state.conversations, state.customers).filter((profile) => {
    if (!query) return true;
    return [profile.name, profile.phone, profile.email, profile.city, ...(profile.tags || [])]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(query);
  });
  return `
    <div class="view-shell">
      ${pageHeader(
        t("customers.title"),
        t("customers.subtitle"),
        `<button class="btn btn-primary btn-sm" data-action="start-create-customer">${icon("plus", 14)} ${escapeHtml(t("customers.add"))}</button>
         <button class="btn btn-secondary btn-sm" data-action="export-customers">${icon("download", 14)} ${escapeHtml(t("common.export"))}</button>`,
      )}
      <div class="view-toolbar">
        <label class="search-field wide" for="customers-search">
          ${icon("search", 16)}
          <input id="customers-search" type="search" placeholder="${escapeHtml(t("customers.searchPlaceholder"))}" value="${escapeHtml(state.customersSearch || "")}" data-input="customers-search" />
        </label>
        <span class="view-count">${escapeHtml(t("customers.count", { count: formatNumber(profiles.length) }))}</span>
      </div>
      <div class="customer-grid">
        ${profiles
          .map(
            (profile) => `
          <button class="customer-card" data-action="open-profile" data-customer-id="${escapeHtml(profile.id)}">
            <div class="customer-card-head">
              <span class="avatar">${escapeHtml(initials(profile.name))}</span>
              <div>
                <strong>${escapeHtml(profile.name)}</strong>
                <span>${escapeHtml(profile.city || "—")} · ${escapeHtml(tierLabel(profile.tier))}</span>
              </div>
              <span class="completeness">${profile.metrics.completeness}%</span>
            </div>
            <div class="customer-card-tags">${(profile.tags || []).slice(0, 3).map((tag) => `<span class="tag-pill">${escapeHtml(tag)}</span>`).join("") || `<span class="muted-text">${escapeHtml(t("customers.noTags"))}</span>`}</div>
            <div class="customer-card-stats">
              <span><strong>${formatNumber(profile.metrics.totalOrders)}</strong> ${escapeHtml(t("customers.orders"))}</span>
              <span><strong>${escapeHtml(formatCurrency(profile.metrics.totalValue))}</strong></span>
            </div>
            <div class="customer-card-foot">
              <span>${icon("phone", 12)} ${escapeHtml(profile.phone || "—")}</span>
              <span>${icon("message", 12)} ${formatNumber(profile.metrics.conversations)} ${escapeHtml(t("customers.conversations"))}</span>
            </div>
          </button>
        `,
          )
          .join("") || `<div class="empty-state"><span class="empty-icon">${icon("users", 22)}</span><strong>${escapeHtml(t("inbox.emptyTitle"))}</strong><p>${escapeHtml(t("inbox.emptyText"))}</p></div>`}
      </div>
    </div>
  `;
}

function renderOrdersView(state) {
  const statusFilters = [
    { id: "all", label: t("orders.filter.all") },
    { id: "processing", label: t("orders.filter.processing") },
    { id: "shipped", label: t("orders.filter.shipped") },
    { id: "delivered", label: t("orders.filter.delivered") },
    { id: "cancelled", label: t("orders.filter.cancelled") },
  ];
  const orders = state.customers
    .flatMap((customer) => (customer.orders || []).map((order) => ({ ...order, customer })))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .filter((order) => state.ordersFilter === "all" || order.status === state.ordersFilter);

  return `
    <div class="view-shell">
      ${pageHeader(t("orders.title"), t("orders.subtitle"))}
      <div class="view-toolbar">
        <div class="filter-tabs inline">
          ${statusFilters
            .map(
              (filter) => `<button class="filter-tab ${state.ordersFilter === filter.id ? "is-active" : ""}" data-action="set-orders-filter" data-filter="${filter.id}">${escapeHtml(filter.label)}</button>`,
            )
            .join("")}
        </div>
        <span class="view-count">${escapeHtml(t("orders.count", { count: formatNumber(orders.length) }))}</span>
      </div>
      <div class="table-card">
        <table class="data-table">
          <thead>
            <tr>
              <th>${escapeHtml(t("orders.colOrder"))}</th>
              <th>${escapeHtml(t("orders.colCustomer"))}</th>
              <th>${escapeHtml(t("orders.colProducts"))}</th>
              <th>${escapeHtml(t("orders.colChannel"))}</th>
              <th>${escapeHtml(t("orders.colDate"))}</th>
              <th>${escapeHtml(t("orders.colStatus"))}</th>
              <th>${escapeHtml(t("orders.colTotal"))}</th>
            </tr>
          </thead>
          <tbody>
            ${
              orders
                .map(
                  (order) => `
                <tr>
                  <td><strong>#${escapeHtml(order.id)}</strong>${order.tracking ? `<small>${escapeHtml(order.tracking)}</small>` : ""}</td>
                  <td><button class="link-btn" data-action="open-profile" data-customer-id="${escapeHtml(order.customer.id)}">${escapeHtml(order.customer.name)}</button></td>
                  <td>${escapeHtml((order.items || []).map((item) => `${item.name} (${item.variant || ""})`).join("، "))}</td>
                  <td>${escapeHtml(channelLabel(order.channel))}</td>
                  <td>${escapeHtml(order.date)}</td>
                  <td><span class="status-badge tone-${statusTone(order.status)}">${escapeHtml(statusLabel(order.status))}</span></td>
                  <td><strong>${escapeHtml(formatCurrency(order.total, order.currency))}</strong></td>
                </tr>
              `,
                )
                .join("") || `<tr><td colspan="7"><div class="empty-state compact">${escapeHtml(t("orders.empty"))}</div></td></tr>`
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}

export function renderWorkspaceView(state) {
  if (state.view === "customers") {
    return state.selectedCustomerId ? renderCustomerProfilePage(state) : renderCustomersList(state);
  }
  if (state.view === "orders") return renderOrdersView(state);
  if (state.view === "connectors") return renderConnectorsView(state);
  return "";
}
