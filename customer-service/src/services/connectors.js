/**
 * Connector service: validation, persistence helpers and real connectivity checks.
 *
 * توثيق عربي:
 * - الفحص الحقيقي يتم عبر طلب POST إلى `/api/connectors/test` على الخادم المحلي
 *   لتجاوز قيود CORS، مع fallback إلى fetch مباشر من المتصفح عند الاستضافة الثابتة.
 * - لا تُرسل أي رسالة تلقائية هنا؛ هذه الطبقة مسؤولة عن التحقق وفحص الاتصال فقط.
 *
 * English documentation:
 * - Real connectivity checks call `POST /api/connectors/test` on the local server to
 *   avoid browser CORS limits, with a direct browser `fetch` fallback for static
 *   hosting.
 * - No automatic messages are sent here; this layer validates and checks connectivity.
 */

import { getConnectorDefinition } from "../data/connectors.js";

const URL_FIELDS = new Set(["apiBaseUrl", "endpointUrl", "storeUrl"]);

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(String(value || "").trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validate a connector draft against its catalog definition.
 * التحقق من اكتمال الحقول وصلاحية الروابط قبل إجراء أي اختبار.
 */
export function validateConnectorConfig(definition, config = {}) {
  const issues = [];
  for (const field of definition?.fields || []) {
    const value = String(config[field.key] ?? "").trim();
    if (field.required && !value) {
      issues.push({ field: field.key, code: "required" });
      continue;
    }
    if (value && (field.type === "url" || URL_FIELDS.has(field.key)) && !isValidHttpUrl(value)) {
      issues.push({ field: field.key, code: "invalid_url" });
    }
  }
  return issues;
}

export function normalizeConnectorConfig(definition, config = {}) {
  const normalized = {};
  for (const field of definition?.fields || []) {
    const raw = config[field.key];
    normalized[field.key] = typeof raw === "string" ? raw.trim() : raw == null ? "" : String(raw);
  }
  return normalized;
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function parseTestResult(payload, elapsedMs) {
  const status = Number(payload?.status || 0);
  const ok = Boolean(payload?.ok) && status >= 200 && status < 400;
  return {
    ok,
    status,
    statusText: String(payload?.statusText || ""),
    latencyMs: Number(payload?.latencyMs ?? elapsedMs ?? 0),
    error: ok ? null : String(payload?.error || (status ? `HTTP ${status}` : "Network error")),
    via: payload?.via || "server",
  };
}

/**
 * Execute the connector's real health request.
 * تنفيذ طلب الفحص الحقيقي للموصل مع مهلة زمنية واضحة.
 */
export async function testConnectorConnection(definition, config, { timeoutMs = 8000 } = {}) {
  if (!definition) {
    return { ok: false, status: 0, statusText: "", latencyMs: 0, error: "unknown_connector", via: "local" };
  }
  const issues = validateConnectorConfig(definition, config);
  if (issues.length) {
    return { ok: false, status: 0, statusText: "", latencyMs: 0, error: "validation", issues, via: "local" };
  }
  const normalized = normalizeConnectorConfig(definition, config);
  const request = definition.buildTestRequest(normalized);
  const startedAt = performance.now();
  const elapsed = () => Math.round(performance.now() - startedAt);

  // Preferred path: local server proxy avoids browser CORS restrictions.
  // المسار المفضل: وسيط الخادم المحلي لتجاوز قيود CORS.
  if (typeof location !== "undefined" && /^https?:$/.test(location.protocol)) {
    try {
      const response = await fetchWithTimeout(
        "/api/connectors/test",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
        },
        timeoutMs,
      );
      if (response.ok) {
        const payload = await response.json().catch(() => null);
        if (payload && typeof payload === "object" && "ok" in payload) {
          return parseTestResult({ ...payload, via: "server" }, elapsed());
        }
      }
      if (![404, 405, 501].includes(response.status)) {
        return {
          ok: false,
          status: response.status,
          statusText: response.statusText,
          latencyMs: elapsed(),
          error: `Proxy error (HTTP ${response.status})`,
          via: "server",
        };
      }
    } catch (error) {
      if (error?.name === "AbortError") {
        return {
          ok: false,
          status: 0,
          statusText: "",
          latencyMs: elapsed(),
          error: "Request timed out",
          via: "server",
        };
      }
      // Fall through to direct browser fetch below.
    }
  }

  // Fallback for static hosting / standalone file servers.
  // بديل عند الاستضافة الثابتة بدون خادم API.
  try {
    const response = await fetchWithTimeout(
      request.url,
      {
        method: request.method || "GET",
        headers: request.headers || {},
        cache: "no-store",
        credentials: "omit",
        mode: "cors",
      },
      timeoutMs,
    );
    const ok = response.ok;
    return {
      ok,
      status: response.status,
      statusText: response.statusText,
      latencyMs: elapsed(),
      error: ok ? null : `HTTP ${response.status}`,
      via: "browser",
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      statusText: "",
      latencyMs: elapsed(),
      error: error?.name === "AbortError" ? "Request timed out" : String(error?.message || error),
      via: "browser",
    };
  }
}

export function connectorKindKey(connector) {
  return `connectors.kind.${connector.kind || "channel"}`;
}

export function getConnectorFieldLabelKey(fieldKey) {
  return `connectors.fields.${fieldKey}.label`;
}

export function getConnectorFieldPlaceholderKey(fieldKey) {
  return `connectors.fields.${fieldKey}.placeholder`;
}

export { getConnectorDefinition };
