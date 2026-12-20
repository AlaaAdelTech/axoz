import { icon } from "./icons.js";
import { escapeHtml } from "../utils/dom.js";

const NAV_ITEMS = [
  { id: "inbox", label: "الصندوق الموحّد", icon: "inbox", badge: "8", tone: "accent" },
  { id: "customers", label: "العملاء", icon: "users", badge: "24", tone: "blue" },
  { id: "orders", label: "الطلبات", icon: "package", badge: "5", tone: "orange" },
  { id: "analytics", label: "التحليلات", icon: "chart" },
  { id: "connectors", label: "الموصلات", icon: "plug", dot: "magenta" },
];

export function renderRail(state) {
  const nav = NAV_ITEMS.map((item) => {
    const active = state.view === item.id;
    return `
      <button class="rail-btn ${active ? "is-active" : ""}" data-action="set-view" data-view="${item.id}" title="${escapeHtml(item.label)}" aria-label="${escapeHtml(item.label)}" aria-current="${active ? "page" : "false"}">
        ${icon(item.icon, 20)}
        ${item.badge ? `<span class="rail-badge tone-${item.tone || "neutral"}">${escapeHtml(item.badge)}</span>` : ""}
        ${item.dot ? `<span class="rail-dot tone-${item.dot}"></span>` : ""}
      </button>
    `;
  }).join("");

  return `
    <aside class="rail" aria-label="التنقل الرئيسي">
      <div class="rail-brand" title="استوديو خدمة العملاء">
        <span class="brand-mark">${icon("sparkles", 18)}</span>
      </div>
      <nav class="rail-nav">${nav}</nav>
      <div class="rail-footer">
        <button class="rail-btn" data-action="focus-search" title="بحث سريع (Ctrl+K)" aria-label="بحث سريع">${icon("search", 19)}</button>
        <button class="rail-btn" data-action="show-toast" data-message="لا توجد إشعارات جديدة حالياً" title="الإشعارات" aria-label="الإشعارات">
          ${icon("bell", 19)}<span class="rail-dot tone-orange"></span>
        </button>
        <button class="rail-btn" data-action="show-toast" data-message="مركز المساعدة غير متصل — نسخة تجريبية" title="المساعدة" aria-label="المساعدة">${icon("help", 19)}</button>
        <button class="rail-btn" data-action="open-profile" data-customer-id="c-sara" title="ملفي الشخصي" aria-label="ملفي الشخصي">
          <span class="avatar avatar-sm" style="--avatar-color:#1f9d7a">أ</span>
        </button>
        <button class="rail-btn rail-reset" data-action="reset-demo" title="إعادة تعيين البيانات التجريبية" aria-label="إعادة تعيين البيانات التجريبية">${icon("refresh", 17)}</button>
      </div>
    </aside>
  `;
}
