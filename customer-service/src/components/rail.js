/**
 * Collapsible customer-hub navigation rail.
 *
 * توثيق عربي:
 * - تظهر أيقونة واحدة لمركز التواصل مع العملاء، وعند الضغط عليها تظهر أقسام
 *   المركز (الصندوق، العملاء، الطلبات، التحليلات، الموصلات) داخل نفس الشريط.
 * - لا يحتوي الشريط على أزرار إشعارات أو إعادة تحميل منفصلة عن OpenClaw.
 *
 * English documentation:
 * - A single customer-hub icon expands to reveal the hub sections (inbox,
 *   customers, orders, connectors) within the same rail.
 * - No standalone notification or reload controls are rendered here.
 */
import { icon } from "./icons.js";
import { escapeHtml } from "../utils/dom.js";
import { t } from "../i18n/index.js";

const NAV_ITEMS = [
  { id: "inbox", labelKey: "rail.inbox", icon: "inbox" },
  { id: "customers", labelKey: "rail.customers", icon: "users" },
  { id: "orders", labelKey: "rail.orders", icon: "package" },
  { id: "connectors", labelKey: "rail.connectors", icon: "plug" },
];

export function renderRail(state) {
  const unread = state.conversations.reduce((sum, conv) => sum + Number(conv.unread || 0), 0);
  const expanded = Boolean(state.railExpanded);
  const hubActive = state.view === "inbox";
  const nav = NAV_ITEMS.map((item) => {
    const active = state.view === item.id;
    const label = t(item.labelKey);
    return `
      <button class="rail-btn rail-sub-btn ${active ? "is-active" : ""}" data-action="set-view" data-view="${item.id}" title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}" aria-current="${active ? "page" : "false"}">
        ${icon(item.icon, 19)}
      </button>
    `;
  }).join("");

  return `
    <aside class="rail" aria-label="${escapeHtml(t("rail.nav"))}">
      <button class="rail-hub ${hubActive ? "is-active" : ""}" data-action="toggle-rail" aria-expanded="${expanded}" title="${escapeHtml(expanded ? t("rail.collapse") : t("rail.expand"))}" aria-label="${escapeHtml(t("rail.hub"))}">
        ${icon("headset", 20)}
        ${unread ? `<span class="rail-badge">${unread > 99 ? "99+" : unread}</span>` : ""}
      </button>
      <div class="rail-subnav" data-open="${expanded}" aria-hidden="${expanded ? "false" : "true"}">
        <div class="rail-subnav-inner">
          ${nav}
        </div>
      </div>
    </aside>
  `;
}
