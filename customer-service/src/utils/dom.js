export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function formatCurrency(value, currency = "EGP") {
  const number = Number(value || 0);
  const formatted = new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 0 }).format(number);
  const symbol = currency === "EGP" ? "ج.م" : currency;
  return `${formatted} ${symbol}`;
}

export function formatNumber(value) {
  return new Intl.NumberFormat("ar-EG").format(Number(value || 0));
}

export function nowTime() {
  return new Intl.DateTimeFormat("ar-EG", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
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
  const map = {
    delivered: "تم التسليم",
    shipped: "قيد الشحن",
    processing: "قيد التجهيز",
    cancelled: "ملغي",
    returned: "مرتجع",
  };
  return map[status] || status || "غير معروف";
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
  const map = {
    whatsapp: "واتساب",
    instagram: "إنستغرام",
    salla: "سلة",
    store: "المتجر",
    email: "البريد",
    web: "المحادثة المباشرة",
  };
  return map[channel] || channel;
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

export function channelColor(channel) {
  const map = {
    whatsapp: "var(--green)",
    instagram: "var(--magenta)",
    salla: "var(--orange)",
    store: "var(--blue)",
    email: "var(--cyan)",
    web: "var(--accent)",
  };
  return map[channel] || "var(--accent)";
}
