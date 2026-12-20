import { getCustomer, buildUnifiedProfile } from "../services/unified-profile.js";
import {
  channelColor,
  channelIcon,
  channelLabel,
  escapeHtml,
  formatCurrency,
  formatNumber,
  initials,
  statusLabel,
  statusTone,
} from "../utils/dom.js";
import { icon } from "./icons.js";

function renderKpis(profile) {
  const { metrics } = profile;
  const kpis = [
    { label: "إجمالي الطلبات", value: formatNumber(metrics.totalOrders), icon: "package" },
    { label: "القيمة الإجمالية", value: formatCurrency(metrics.totalValue), icon: "creditCard" },
    { label: "طلبات مفتوحة", value: formatNumber(metrics.openOrders), icon: "truck" },
    { label: "متوسط الطلب", value: formatCurrency(metrics.averageOrderValue), icon: "chart" },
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

function renderOrders(orders) {
  if (!orders?.length) return `<p class="muted-text">لا توجد طلبات مسجلة.</p>`;
  return `
    <div class="profile-orders">
      ${orders
        .map(
          (order) => `
        <div class="profile-order">
          <div class="profile-order-main">
            <div class="order-title-row">
              <strong>طلب #${escapeHtml(order.id)}</strong>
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
          </div>
          <strong class="profile-order-total">${escapeHtml(formatCurrency(order.total, order.currency))}</strong>
        </div>
      `,
        )
        .join("")}
    </div>
  `;
}

function renderNotes(notes) {
  if (!notes?.length) return `<p class="muted-text">لا توجد ملاحظات داخلية.</p>`;
  return `<div class="notes-list">${notes
    .map(
      (note) => `
      <div class="profile-note">
        <p>${escapeHtml(note.text)}</p>
        <span>${escapeHtml(note.author || "أنت")} · ${escapeHtml(note.at || "")}</span>
      </div>
    `,
    )
    .join("")}</div>`;
}

function renderTimeline(items) {
  if (!items?.length) return `<p class="muted-text">لا يوجد نشاط مسجل.</p>`;
  return `<div class="timeline">${items
    .map(
      (item) => `
      <div class="timeline-item">
        <span class="timeline-dot type-${escapeHtml(item.type || "message")}"></span>
        <div>
          <strong>${escapeHtml(item.title)}</strong>
          <span>${escapeHtml(item.detail || "")}</span>
        </div>
        <time>${escapeHtml(item.at || "")}</time>
      </div>
    `,
    )
    .join("")}</div>`;
}

export function renderProfileModal(state) {
  const customerId = state.profileModalCustomerId;
  if (!customerId) return "";
  const customer = getCustomer(customerId) || state.customers?.find((item) => item.id === customerId);
  if (!customer) return "";
  const profile = buildUnifiedProfile(customer.id, state.conversations) || {
    ...customer,
    metrics: { totalOrders: 0, totalValue: 0, openOrders: 0, averageOrderValue: 0, completeness: 40 },
    orders: [],
    notes: [],
    timeline: [],
  };
  const { metrics } = profile;

  return `
    <div class="modal-backdrop" data-action="close-profile" role="presentation">
      <section class="profile-modal" role="dialog" aria-modal="true" aria-label="ملف العميل الموحد ${escapeHtml(profile.name)}" data-stop-close="true">
        <header class="profile-modal-header">
          <div class="profile-modal-identity">
            <span class="avatar avatar-xl" style="--avatar-color:${escapeHtml(profile.color || "#4c8dff")}">${escapeHtml(initials(profile.name))}</span>
            <div>
              <div class="profile-name-row">
                <h2>${escapeHtml(profile.name)}</h2>
                <span class="tier-badge">${escapeHtml(profile.tier || "عميل")}</span>
                <span class="tag-pill soft">ملف موحد</span>
              </div>
              <p class="profile-subtitle">${escapeHtml(profile.city || "")} · ${escapeHtml(profile.country || "")} · عميل منذ ${escapeHtml(profile.joinedAt || "—")}</p>
              <div class="tag-row">${(profile.tags || []).map((tag) => `<span class="tag-pill">${escapeHtml(tag)}</span>`).join("")}</div>
            </div>
          </div>
          <div class="profile-modal-actions">
            <button class="btn btn-ghost btn-sm" data-action="show-toast" data-message="تمت مزامنة الملف الموحد مع CRM (تجريبي)">${icon("refresh", 14)} مزامنة CRM</button>
            <button class="btn btn-ghost btn-sm" data-action="copy-profile" data-value="${escapeHtml(profile.phone || "")}">${icon("copy", 14)} نسخ الهاتف</button>
            <button class="icon-btn" data-action="close-profile" title="إغلاق" aria-label="إغلاق">${icon("close", 18)}</button>
          </div>
        </header>

        <div class="profile-completeness">
          <div class="completeness-head">
            <span>اكتمال الملف الموحد</span>
            <strong>${metrics.completeness}%</strong>
          </div>
          <div class="progress-track"><span style="width:${metrics.completeness}%"></span></div>
        </div>

        <div class="profile-kpis">${renderKpis(profile)}</div>

        <div class="profile-grid">
          <div class="profile-column">
            <section class="profile-section">
              <h3>${icon("user", 15)} بيانات التواصل</h3>
              <div class="info-list">
                <div class="info-row">${icon("phone", 14)}<span>${escapeHtml(profile.phone || "—")}</span><button class="text-btn" data-action="copy-profile" data-value="${escapeHtml(profile.phone || "")}">نسخ</button></div>
                <div class="info-row">${icon("mail", 14)}<span>${escapeHtml(profile.email || "—")}</span><button class="text-btn" data-action="copy-profile" data-value="${escapeHtml(profile.email || "")}">نسخ</button></div>
                <div class="info-row">${icon("mapPin", 14)}<span>${escapeHtml(profile.city || "—")}, ${escapeHtml(profile.country || "")}</span></div>
                <div class="info-row">${icon("clock", 14)}<span>${escapeHtml(profile.timezone || "—")} · ${escapeHtml(profile.language || "العربية")}</span></div>
              </div>
            </section>

            <section class="profile-section">
              <h3>${icon("link", 15)} القنوات المرتبطة</h3>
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
                    ${channel.primary ? '<span class="tag-pill soft">أساسية</span>' : ""}
                  </div>
                `,
                  )
                  .join("")}
              </div>
            </section>

            <section class="profile-section">
              <h3>${icon("mapPin", 15)} العناوين</h3>
              ${
                profile.addresses?.length
                  ? profile.addresses
                      .map(
                        (address) => `
                    <div class="address-card">
                      <div><strong>${escapeHtml(address.label)}</strong>${address.default ? '<span class="tag-pill soft">افتراضي</span>' : ""}</div>
                      <p>${escapeHtml(address.line)} — ${escapeHtml(address.city)}</p>
                    </div>
                  `,
                      )
                      .join("")
                  : '<p class="muted-text">لا توجد عناوين محفوظة.</p>'
              }
            </section>

            <section class="profile-section">
              <h3>${icon("shield", 15)} الموافقات والخصوصية</h3>
              <div class="consent-list">
                <span class="consent ${profile.consents?.whatsapp ? "on" : "off"}">${icon(profile.consents?.whatsapp ? "check" : "close", 12)} واتساب</span>
                <span class="consent ${profile.consents?.marketing ? "on" : "off"}">${icon(profile.consents?.marketing ? "check" : "close", 12)} تسويق</span>
                <span class="consent ${profile.consents?.email ? "on" : "off"}">${icon(profile.consents?.email ? "check" : "close", 12)} بريد</span>
              </div>
            </section>
          </div>

          <div class="profile-column">
            <section class="profile-section">
              <h3>${icon("package", 15)} الطلبات (${formatNumber(profile.orders?.length || 0)})</h3>
              ${renderOrders(profile.orders)}
            </section>

            <section class="profile-section">
              <h3>${icon("note", 15)} الملاحظات الداخلية (${formatNumber(profile.notes?.length || 0)})</h3>
              ${renderNotes(profile.notes)}
            </section>

            <section class="profile-section">
              <h3>${icon("clock", 15)} الجدول الزمني</h3>
              ${renderTimeline(profile.timeline)}
            </section>
          </div>
        </div>
      </section>
    </div>
  `;
}
