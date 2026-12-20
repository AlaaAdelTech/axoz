/**
 * Shared DOM/formatting helpers.
 *
 * توثيق عربي:
 * - التنسيق الرقمي والتواريخ يتبع لغة OpenClaw المحلية (`ar` أو `en`).
 * - ألوان القنوات موحّدة بهوية OpenClaw (لهجة واحدة) بدلاً من ألوان متعددة.
 *
 * English documentation:
 * - Number/date formatting follows the inherited OpenClaw locale (`ar` or `en`).
 * - Channel accents are unified to the OpenClaw brand accent instead of multicolor.
 */
import { getLocale, t } from "../i18n/index.js";

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function intlLocale() {
  return getLocale() === "ar" ? "ar-EG" : "en-US";
}

export function formatCurrency(value, currency = "EGP") {
  const number = Number(value || 0);
  const formatted = new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: 0 }).format(number);
  const symbol = currency === "EGP" ? (getLocale() === "ar" ? "ج.م" : "EGP") : currency;
  return `${formatted} ${symbol}`;
}

export function formatNumber(value) {
  return new Intl.NumberFormat(intlLocale()).format(Number(value || 0));
}

export function nowTime() {
  return new Intl.DateTimeFormat(intlLocale(), {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

export function formatDateTime(value) {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(intlLocale(), {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function uid(prefix = "id") {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
}

export function debounce(fn, delay = 180) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

export function clampText(value, max = 120) {
  const text = String(value ?? "");
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function parseTags(value) {
  return String(value || "")
    .split(/[,،]/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function initials(name) {
  const parts = String(name || "؟")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "؟";
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]}${parts[1][0]}`;
}

export function statusLabel(status) {
  const key = `status.${status || "unknown"}`;
  return t(key);
}

export function statusTone(status) {
  const map = {
    delivered: "success",
    shipped: "info",
    processing: "warning",
    cancelled: "danger",
    returned: "neutral",
  };
  return map[status] || "neutral";
}

export function channelLabel(channel) {
  return t(`channels.${channel || "web"}`);
}

export function channelIcon(channel) {
  const map = {
    whatsapp: "whatsapp",
    instagram: "instagram",
    salla: "cart",
    store: "store",
    email: "mail",
    web: "message",
  };
  return map[channel] || "message";
}

export function channelColor() {
  return "var(--accent)";
}

export function tierLabel(tier) {
  const map = {
    "ذهبي": "tiers.gold",
    "فضي": "tiers.silver",
    "عادي": "tiers.regular",
    "VIP": "tiers.vip",
  };
  return map[tier] ? t(map[tier]) : tier || "";
}
