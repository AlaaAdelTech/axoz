/**
 * Connector catalog and real request definitions.
 *
 * توثيق عربي:
 * - كل موصل يعرّف حقول الإعداد وطلب الفحص الحقيقي الذي يُنفذ عبر
 *   `/api/connectors/test` في الخادم المحلي (أو fetch مباشر إذا كان الخادم ثابتاً).
 * - لا توجد حالات اتصال وهمية؛ الحالة تبدأ "غير متصل" ولا تصبح "متصل" إلا بعد
 *   نجاح فحص حقيقي بحساب المستخدم.
 *
 * English documentation:
 * - Each connector declares its configuration fields and the actual request used to
 *   verify connectivity through the local `/api/connectors/test` endpoint (with a
 *   browser fetch fallback for static hosting).
 * - There are no fake connected states: a connector only becomes connected after a
 *   real health check succeeds with the user's credentials.
 */

function trimBase(value) {
  return String(value || "").trim().replace(/\/+$/, "");
}

function bearer(token) {
  const value = String(token || "").trim();
  return value ? { Authorization: `Bearer ${value}` } : {};
}

export const CONNECTOR_CATALOG = [
  {
    id: "whatsapp",
    icon: "whatsapp",
    kind: "channel",
    capabilityCount: 4,
    fields: [
      {
        key: "apiBaseUrl",
        type: "url",
        required: true,
        default: "https://graph.facebook.com/v21.0",
      },
      { key: "phoneNumberId", type: "text", required: true },
      { key: "accessToken", type: "password", required: true, secret: true },
    ],
    buildTestRequest(config) {
      const base = trimBase(config.apiBaseUrl);
      const phoneNumberId = String(config.phoneNumberId || "").trim();
      return {
        url: `${base}/${encodeURIComponent(phoneNumberId)}?fields=id,display_phone_number`,
        method: "GET",
        headers: bearer(config.accessToken),
      };
    },
  },
  {
    id: "instagram",
    icon: "instagram",
    kind: "channel",
    capabilityCount: 4,
    fields: [
      {
        key: "apiBaseUrl",
        type: "url",
        required: true,
        default: "https://graph.facebook.com/v21.0",
      },
      { key: "igUserId", type: "text", required: true },
      { key: "accessToken", type: "password", required: true, secret: true },
    ],
    buildTestRequest(config) {
      const base = trimBase(config.apiBaseUrl);
      const igUserId = String(config.igUserId || "").trim();
      return {
        url: `${base}/${encodeURIComponent(igUserId)}?fields=id,username`,
        method: "GET",
        headers: bearer(config.accessToken),
      };
    },
  },
  {
    id: "salla",
    icon: "cart",
    kind: "commerce",
    capabilityCount: 4,
    fields: [
      { key: "storeUrl", type: "url", required: true, placeholderKey: "https://store.salla.sa" },
      { key: "accessToken", type: "password", required: true, secret: true },
    ],
    buildTestRequest(config) {
      const base = trimBase(config.storeUrl);
      return {
        url: `${base}/admin/v2/store/info`,
        method: "GET",
        headers: bearer(config.accessToken),
      };
    },
  },
  {
    id: "store",
    icon: "store",
    kind: "commerce",
    capabilityCount: 4,
    fields: [
      { key: "endpointUrl", type: "url", required: true },
      { key: "apiKey", type: "password", required: false, secret: true },
    ],
    buildTestRequest(config) {
      const token = String(config.apiKey || "").trim();
      return {
        url: trimBase(config.endpointUrl),
        method: "GET",
        headers: token ? { "X-API-Key": token } : {},
      };
    },
  },
  {
    id: "email",
    icon: "mail",
    kind: "channel",
    capabilityCount: 4,
    fields: [
      {
        key: "apiBaseUrl",
        type: "url",
        required: true,
        default: "https://api.resend.com",
      },
      { key: "apiKey", type: "password", required: true, secret: true },
    ],
    buildTestRequest(config) {
      const base = trimBase(config.apiBaseUrl);
      return {
        url: `${base}/domains`,
        method: "GET",
        headers: bearer(config.apiKey),
      };
    },
  },
  {
    id: "ai",
    icon: "bot",
    kind: "ai",
    capabilityCount: 4,
    fields: [
      {
        key: "apiBaseUrl",
        type: "url",
        required: true,
        default: "https://api.openai.com/v1",
      },
      { key: "apiKey", type: "password", required: true, secret: true },
      { key: "model", type: "text", required: false },
    ],
    buildTestRequest(config) {
      const base = trimBase(config.apiBaseUrl);
      return {
        url: `${base}/models`,
        method: "GET",
        headers: bearer(config.apiKey),
      };
    },
  },
  {
    id: "crm",
    icon: "database",
    kind: "crm",
    capabilityCount: 4,
    fields: [
      { key: "endpointUrl", type: "url", required: true },
      { key: "apiKey", type: "password", required: false, secret: true },
    ],
    buildTestRequest(config) {
      const token = String(config.apiKey || "").trim();
      return {
        url: trimBase(config.endpointUrl),
        method: "GET",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      };
    },
  },
];

export function getConnectorDefinition(id) {
  return CONNECTOR_CATALOG.find((connector) => connector.id === id) || null;
}

export function getConnectorDefaults(definition) {
  const defaults = {};
  for (const field of definition?.fields || []) {
    defaults[field.key] = field.default ?? "";
  }
  return defaults;
}
