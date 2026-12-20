import { CHANNELS } from "../data/mock-data.js";
import { getCustomer, listUnifiedProfiles } from "../services/unified-profile.js";
import {
  channelLabel,
  escapeHtml,
  formatCurrency,
  formatNumber,
  initials,
  statusLabel,
  statusTone,
} from "../utils/dom.js";
import { icon } from "./icons.js";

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

function renderCustomersView(state) {
  const query = (state.customersSearch || "").trim().toLowerCase();
  const profiles = listUnifiedProfiles(state.conversations).filter((profile) => {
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
        "العملاء",
        "ملفات العملاء الموحدة المجمعة من كل القنوات والطلبات.",
        `<button class="btn btn-secondary btn-sm" data-action="show-toast" data-message="تصدير ملفات العملاء تجريبي">${icon("download", 14)} تصدير</button>`,
      )}
      <div class="view-toolbar">
        <label class="search-field wide" for="customers-search">
          ${icon("search", 16)}
          <input id="customers-search" type="search" placeholder="ابحث بالاسم أو الهاتف أو المدينة..." value="${escapeHtml(state.customersSearch || "")}" data-input="customers-search" />
        </label>
        <span class="view-count">${formatNumber(profiles.length)} عميل</span>
      </div>
      <div class="customer-grid">
        ${profiles
          .slice(0, 24)
          .map(
            (profile) => `
          <button class="customer-card" data-action="open-profile" data-customer-id="${escapeHtml(profile.id)}">
            <div class="customer-card-head">
              <span class="avatar" style="--avatar-color:${escapeHtml(profile.color || "#4c8dff")}">${escapeHtml(initials(profile.name))}</span>
              <div>
                <strong>${escapeHtml(profile.name)}</strong>
                <span>${escapeHtml(profile.city || "—")} · ${escapeHtml(profile.tier || "عميل")}</span>
              </div>
              <span class="completeness">${profile.metrics.completeness}%</span>
            </div>
            <div class="customer-card-tags">${(profile.tags || []).slice(0, 3).map((tag) => `<span class="tag-pill">${escapeHtml(tag)}</span>`).join("") || '<span class="muted-text">بدون وسوم</span>'}</div>
            <div class="customer-card-stats">
              <span><strong>${formatNumber(profile.metrics.totalOrders)}</strong> طلب</span>
              <span><strong>${escapeHtml(formatCurrency(profile.metrics.totalValue))}</strong></span>
            </div>
            <div class="customer-card-foot">
              <span>${icon("phone", 12)} ${escapeHtml(profile.phone || "—")}</span>
              <span>${icon("message", 12)} ${formatNumber(profile.metrics.conversations)} محادثة</span>
            </div>
          </button>
        `,
          )
          .join("")}
      </div>
    </div>
  `;
}

function renderOrdersView(state) {
  const statusFilters = [
    { id: "all", label: "الكل" },
    { id: "processing", label: "قيد التجهيز" },
    { id: "shipped", label: "قيد الشحن" },
    { id: "delivered", label: "تم التسليم" },
    { id: "cancelled", label: "ملغي" },
  ];
  const orders = state.customers
    .flatMap((customer) => (customer.orders || []).map((order) => ({ ...order, customer })))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .filter((order) => state.ordersFilter === "all" || order.status === state.ordersFilter);

  return `
    <div class="view-shell">
      ${pageHeader("الطلبات", "كل الطلبات المجمعة من القنوات مع حالة الشحن ورقم التتبع.")}
      <div class="view-toolbar">
        <div class="filter-tabs inline">
          ${statusFilters
            .map(
              (filter) => `<button class="filter-tab ${state.ordersFilter === filter.id ? "is-active" : ""}" data-action="set-orders-filter" data-filter="${filter.id}">${escapeHtml(filter.label)}</button>`,
            )
            .join("")}
        </div>
        <span class="view-count">${formatNumber(orders.length)} طلب</span>
      </div>
      <div class="table-card">
        <table class="data-table">
          <thead>
            <tr>
              <th>الطلب</th>
              <th>العميل</th>
              <th>المنتجات</th>
              <th>القناة</th>
              <th>التاريخ</th>
              <th>الحالة</th>
              <th>الإجمالي</th>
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
                .join("") || '<tr><td colspan="7"><div class="empty-state compact">لا توجد طلبات مطابقة.</div></td></tr>'
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderAnalyticsView(state) {
  const conversations = state.conversations;
  const total = conversations.length;
  const unread = conversations.reduce((sum, conv) => sum + Number(conv.unread || 0), 0);
  const assigned = conversations.filter((conv) => conv.assignedToMe).length;
  const channelCounts = CHANNELS.map((channel) => ({
    ...channel,
    count: conversations.filter((conv) => conv.channel === channel.id).length,
  }));
  const maxCount = Math.max(...channelCounts.map((c) => c.count), 1);
  const kpis = [
    { label: "محادثات الصندوق", value: formatNumber(total), hint: "كل القنوات", icon: "inbox" },
    { label: "رسائل غير مقروءة", value: formatNumber(unread), hint: "تحتاج رداً", icon: "bell" },
    { label: "مسندة إليك", value: formatNumber(assigned), hint: "أولوية عالية", icon: "user" },
    { label: "متوسط زمن الرد", value: "1.8 د", hint: "آخر 7 أيام", icon: "clock" },
    { label: "رضا العملاء", value: "94%", hint: "استبيان بعد الحل", icon: "star" },
    { label: "نسبة الحل من أول رد", value: "81%", hint: "تحسن 4%", icon: "checkCheck" },
  ];
  return `
    <div class="view-shell">
      ${pageHeader("التحليلات", "مؤشرات أداء فريق خدمة العملاء والصندوق الموحد.")}
      <div class="analytics-kpis">
        ${kpis
          .map(
            (kpi) => `
          <div class="analytics-kpi">
            <span class="kpi-icon">${icon(kpi.icon, 17)}</span>
            <span class="kpi-label">${escapeHtml(kpi.label)}</span>
            <strong>${escapeHtml(kpi.value)}</strong>
            <small>${escapeHtml(kpi.hint)}</small>
          </div>
        `,
          )
          .join("")}
      </div>
      <div class="analytics-grid">
        <section class="chart-card">
          <div class="section-heading">${icon("layers", 15)} توزيع المحادثات حسب القناة</div>
          <div class="bar-list">
            ${channelCounts
              .map(
                (channel) => `
              <div class="bar-row">
                <span class="bar-label">${escapeHtml(channel.label)}</span>
                <div class="bar-track"><span style="width:${Math.round((channel.count / maxCount) * 100)}%;--bar-color:${channel.color}"></span></div>
                <strong>${formatNumber(channel.count)}</strong>
              </div>
            `,
              )
              .join("")}
          </div>
        </section>
        <section class="chart-card">
          <div class="section-heading">${icon("bot", 15)} أداء الوكيل الذكي</div>
          <div class="insight-list">
            <div class="insight-row"><span>مسودات مقترحة</span><strong>${formatNumber(total)}</strong></div>
            <div class="insight-row"><span>مسودات مُدرجة</span><strong>18</strong></div>
            <div class="insight-row"><span>طلبات مستخرجة</span><strong>7</strong></div>
            <div class="insight-row"><span>متوسط توفير الوقت</span><strong>42 ثانية / رد</strong></div>
          </div>
          <p class="agent-footnote">${icon("shield", 12)} أرقام تجريبية محلية لا تُرسل لأي خدمة خارجية.</p>
        </section>
      </div>
    </div>
  `;
}

function renderConnectorsView(state) {
  const connectors = state.connectors || [];
  return `
    <div class="view-shell">
      ${pageHeader(
        "الموصلات",
        "طبقة تكامل موحدة جاهزة لربط القنوات والطلبات وCRM لاحقاً دون تعديل الواجهة.",
        `<span class="tag-pill soft">${icon("shield", 12)} معزولة عن نواة OpenClaw</span>`,
      )}
      <div class="connector-grid">
        ${connectors
          .map(
            (connector) => `
          <article class="connector-card ${connector.connected ? "is-connected" : ""}">
            <div class="connector-head">
              <span class="connector-icon" style="--connector-color:${escapeHtml(connector.color || "#4c8dff")}">${icon(connector.icon || "plug", 20)}</span>
              <div>
                <h3>${escapeHtml(connector.name)}</h3>
                <span class="connector-kind">${escapeHtml(connector.kind)} · ${escapeHtml(connector.mode === "mock" ? "وضع تجريبي" : "جاهز للربط")}</span>
              </div>
              <span class="status-badge tone-${connector.connected ? "success" : "neutral"}">${connector.connected ? "متصل" : "غير متصل"}</span>
            </div>
            <p class="connector-desc">${escapeHtml(connector.description)}</p>
            <div class="capability-list">${(connector.capabilities || []).map((cap) => `<span class="tag-pill">${escapeHtml(cap)}</span>`).join("")}</div>
            <div class="connector-foot">
              <span class="muted-text">${icon("link", 12)} واجهة الموصل: ${escapeHtml(connector.id)}</span>
              <button class="btn ${connector.connected ? "btn-ghost" : "btn-primary"} btn-sm" data-action="toggle-connector" data-id="${escapeHtml(connector.id)}" data-connected="${connector.connected ? "true" : "false"}">
                ${connector.connected ? "فصل" : "ربط"}
              </button>
            </div>
          </article>
        `,
          )
          .join("")}
      </div>
      <div class="connector-note">
        ${icon("database", 16)}
        <div>
          <strong>جاهز للموصلات الحقيقية</strong>
          <p>كل موصل يطبق العقد نفسه في <code>src/services/connectors.js</code> (connect / disconnect / health / sendMessage / syncCustomer / syncOrders). استبدال المحول التجريبي بموصل حقيقي لا يغيّر أي مكوّن واجهة.</p>
        </div>
      </div>
    </div>
  `;
}

export function renderWorkspaceView(state) {
  if (state.view === "customers") return renderCustomersView(state);
  if (state.view === "orders") return renderOrdersView(state);
  if (state.view === "analytics") return renderAnalyticsView(state);
  if (state.view === "connectors") return renderConnectorsView(state);
  return "";
}

export { getCustomer };
