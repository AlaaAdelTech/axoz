/**
 * Connectors workspace: list, filters, activity log and configuration modal.
 *
 * توثيق عربي:
 * - تعرض هذه الواجهة حالة الاتصال الحقيقية المحفوظة في المتصفح فقط.
 * - الإعداد يتم داخل نافذة منفصلة، ولا يصبح الموصل متصلاً إلا بعد نجاح فحص حقيقي.
 * - التصميم يستخدم هوية OpenClaw (لهجة واحدة، مساحات هادئة، Lucide icons).
 *
 * English documentation:
 * - Displays real connection state persisted in the browser only.
 * - Configuration happens in a dialog; a connector only connects after a real test.
 * - Visual language follows OpenClaw (single accent, restrained surfaces, Lucide icons).
 */
import { CONNECTOR_CATALOG } from "../data/connectors.js";
import {
  getAgentKeyState,
  getModalConnector,
  isConnectorConfigured,
} from "../state/store.js";
import { validateConnectorConfig } from "../services/connectors.js";
import { t } from "../i18n/index.js";
import { escapeHtml, formatDateTime } from "../utils/dom.js";
import { icon } from "./icons.js";

function connectorName(id) {
  return t(`connectors.${id}.name`);
}

function connectorDescription(id) {
  return t(`connectors.${id}.description`);
}

function connectorCapabilities(definition) {
  return Array.from({ length: definition.capabilityCount || 0 }, (_, index) =>
    t(`connectors.${definition.id}.cap.${index}`),
  );
}

function statusKey(connector) {
  return connector.status === "connected"
    ? "connected"
    : connector.status === "error"
      ? "error"
      : "disconnected";
}

function statusBadgeKey(connector) {
  if (connector.status === "connected") return "connectors.status.connected";
  if (connector.status === "error") return "connectors.status.error";
  return "connectors.status.disconnected";
}

function matchesConnectorFilter(definition, connector, state) {
  const query = (state.connectorSearch || "").trim().toLowerCase();
  if (query) {
    const haystack = [
      connectorName(definition.id),
      connectorDescription(definition.id),
      t(`connectors.kind.${definition.kind}`),
      ...connectorCapabilities(definition),
    ]
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(query)) return false;
  }
  if (state.connectorFilter === "connected") return connector.status === "connected";
  if (state.connectorFilter === "disconnected") return connector.status !== "connected";
  return true;
}

function renderConnectorCard(definition, connector, state) {
  const configured = isConnectorConfigured(definition, connector.config);
  const busy = state.connectorBusyId === definition.id || state.connectorBusyId === "__all__";
  const status = statusKey(connector);
  const statusLabel = t(statusBadgeKey(connector));
  const capabilities = connectorCapabilities(definition)
    .map((cap) => `<span class="tag-pill">${escapeHtml(cap)}</span>`)
    .join("");

  let meta = `<span class="connector-meta-text muted-text">${escapeHtml(t("connectors.notConfigured"))}</span>`;
  if (connector.status === "connected" && connector.lastTestAt) {
    meta = `<span class="connector-meta-text muted-text">${icon("clock", 12)} ${escapeHtml(t("connectors.lastCheck", { time: formatDateTime(connector.lastTestAt) }))}</span>`;
  } else if (connector.status === "error" && connector.error) {
    meta = `<span class="connector-meta-text is-error">${icon("alert", 12)} ${escapeHtml(t("connectors.lastError", { error: connector.error }))}</span>`;
  } else if (configured) {
    meta = `<span class="connector-meta-text muted-text">${icon("key", 12)} ${escapeHtml(t("connectors.status.configured"))}</span>`;
  }

  let actions = "";
  if (connector.status === "connected") {
    actions = `
      <button class="btn btn-ghost btn-sm" data-action="retest-connector" data-id="${escapeHtml(definition.id)}" ${busy ? "disabled" : ""}>
        ${busy ? icon("loader", 14, "spin") : icon("refresh", 14)} ${escapeHtml(t("connectors.action.test"))}
      </button>
      <button class="btn btn-ghost btn-sm" data-action="open-connector-modal" data-id="${escapeHtml(definition.id)}">${icon("slidersHorizontal", 14)} ${escapeHtml(t("connectors.action.configure"))}</button>
      <button class="btn btn-ghost btn-sm" data-action="disconnect-connector" data-id="${escapeHtml(definition.id)}" ${busy ? "disabled" : ""}>${escapeHtml(t("connectors.action.disconnect"))}</button>
    `;
  } else if (connector.status === "error" && configured) {
    actions = `
      <button class="btn btn-primary btn-sm" data-action="retest-connector" data-id="${escapeHtml(definition.id)}" ${busy ? "disabled" : ""}>
        ${busy ? icon("loader", 14, "spin") : icon("refresh", 14)} ${escapeHtml(t("connectors.action.reconnect"))}
      </button>
      <button class="btn btn-ghost btn-sm" data-action="open-connector-modal" data-id="${escapeHtml(definition.id)}">${icon("slidersHorizontal", 14)} ${escapeHtml(t("connectors.action.configure"))}</button>
    `;
  } else {
    actions = `
      <button class="btn btn-primary btn-sm" data-action="open-connector-modal" data-id="${escapeHtml(definition.id)}">${icon("plug", 14)} ${escapeHtml(t("connectors.action.connect"))}</button>
    `;
  }

  return `
    <article class="connector-card status-${status}" data-connector-id="${escapeHtml(definition.id)}">
      <header class="connector-card-head">
        <span class="connector-icon">${icon(definition.icon, 20)}</span>
        <div class="connector-title">
          <h3>${escapeHtml(connectorName(definition.id))}</h3>
          <span>${escapeHtml(t(`connectors.kind.${definition.kind}`))}</span>
        </div>
        <span class="status-badge tone-${connector.status === "connected" ? "success" : connector.status === "error" ? "danger" : "neutral"}">
          <span class="status-dot"></span>${escapeHtml(statusLabel)}
        </span>
      </header>
      <p class="connector-desc">${escapeHtml(connectorDescription(definition.id))}</p>
      <div class="capability-list">${capabilities}</div>
      <div class="connector-meta">${meta}</div>
      <footer class="connector-actions">${actions}</footer>
    </article>
  `;
}

function renderActivity(state) {
  const activity = state.connectorActivity || [];
  if (!activity.length) {
    return `<div class="activity-empty muted-text">${icon("clock", 14)} ${escapeHtml(t("connectors.activityEmpty"))}</div>`;
  }
  return `<ul class="activity-list">${activity
    .map((entry) => {
      const ok = entry.action === "connect" || entry.action === "testOk";
      const labelKey = `connectors.activity.${entry.action}`;
      const label = t(labelKey, { name: entry.name });
      return `
        <li class="activity-row">
          <span class="activity-dot ${ok ? "is-ok" : entry.action === "testFailed" ? "is-error" : ""}"></span>
          <span class="activity-text">${escapeHtml(label)}</span>
          ${entry.detail ? `<span class="activity-detail">${escapeHtml(entry.detail)}</span>` : ""}
          <time datetime="${escapeHtml(entry.at || "")}">${escapeHtml(formatDateTime(entry.at))}</time>
        </li>
      `;
    })
    .join("")}</ul>`;
}

function renderAgentApi(state) {
  const { keys, baseUrl, visible } = getAgentKeyState();
  const endpointRows = [
    { method: "GET", path: "/customers", label: t("agentApi.endpoints.list") },
    { method: "POST", path: "/customers", label: t("agentApi.endpoints.create") },
    { method: "PATCH", path: "/customers/:id", label: t("agentApi.endpoints.update") },
    { method: "POST", path: "/customers/:id/notes", label: t("agentApi.endpoints.notes") },
    { method: "POST", path: "/customers/:id/orders", label: t("agentApi.endpoints.orders") },
  ];
  return `
    <section class="agent-api-card">
      <div class="section-heading">${icon("key", 15)} ${escapeHtml(t("agentApi.title"))}</div>
      <p class="muted-text agent-api-intro">${escapeHtml(t("agentApi.subtitle"))}</p>
      ${
        keys.length
          ? `<div class="agent-key-list">
              ${keys
                .map((item) => {
                  const shown = Boolean(visible?.[item.id]);
                  const display = shown ? item.key : `${String(item.key).slice(0, 7)}••••••••••••${String(item.key).slice(-4)}`;
                  return `
                    <div class="agent-key-row">
                      <div class="agent-key-meta">
                        <strong>${escapeHtml(item.name)}</strong>
                        <span>${escapeHtml(item.role || "read-write")}</span>
                      </div>
                      <code class="agent-key-value">${escapeHtml(display)}</code>
                      <div class="agent-key-actions">
                        <button class="icon-btn sm" data-action="toggle-agent-key" data-id="${escapeHtml(item.id)}" title="${escapeHtml(shown ? t("common.hide") : t("common.show"))}" aria-label="${escapeHtml(shown ? t("common.hide") : t("common.show"))}">${icon(shown ? "eyeOff" : "eye", 15)}</button>
                        <button class="icon-btn sm" data-action="copy-profile" data-value="${escapeHtml(item.key)}" title="${escapeHtml(t("common.copy"))}" aria-label="${escapeHtml(t("common.copy"))}">${icon("copy", 15)}</button>
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>`
          : `<p class="muted-text">${escapeHtml(t("agentApi.unavailable"))}</p>`
      }
      <div class="agent-api-endpoints">
        <div class="agent-api-base"><code>${escapeHtml(baseUrl)}</code><span>${escapeHtml(t("agentApi.authHint"))}</span></div>
        ${endpointRows
          .map(
            (row) => `<div class="agent-endpoint-row"><span class="method-badge method-${row.method.toLowerCase()}">${escapeHtml(row.method)}</span><code>${escapeHtml(row.path)}</code><span>${escapeHtml(row.label)}</span></div>`,
          )
          .join("")}
      </div>
    </section>
  `;
}

export function renderConnectorsView(state) {
  const connectors = state.connectors || [];
  const connectedCount = connectors.filter((connector) => connector.status === "connected").length;
  const attentionCount = connectors.filter((connector) => connector.status === "error").length;
  const total = connectors.length;
  const filterItems = [
    { id: "all", label: t("connectors.filter.all"), count: total },
    { id: "connected", label: t("connectors.filter.connected"), count: connectedCount },
    {
      id: "disconnected",
      label: t("connectors.filter.disconnected"),
      count: total - connectedCount,
    },
  ];
  const filtered = CONNECTOR_CATALOG
    .map((definition) => ({
      definition,
      connector: connectors.find((item) => item.id === definition.id),
    }))
    .filter(({ definition, connector }) => connector && matchesConnectorFilter(definition, connector, state));

  const refreshBusy = state.connectorBusyId === "__all__" || connectedCount === 0;

  return `
    <div class="view-shell connectors-view">
      <header class="view-header">
        <div>
          <h1>${escapeHtml(t("connectors.title"))}</h1>
          <p>${escapeHtml(t("connectors.subtitle"))}</p>
        </div>
        <div class="view-actions">
          <button class="btn btn-secondary btn-sm" data-action="retest-all-connectors" ${refreshBusy ? "disabled" : ""}>
            ${refreshBusy ? icon("loader", 14, "spin") : icon("refresh", 14)} ${escapeHtml(t("connectors.refreshAll"))}
          </button>
        </div>
      </header>

      <div class="connector-stats">
        <div class="connector-stat">
          <span class="connector-stat-icon is-success">${icon("plug", 16)}</span>
          <div><strong>${connectedCount}</strong><span>${escapeHtml(t("connectors.summaryConnected"))}</span></div>
        </div>
        <div class="connector-stat">
          <span class="connector-stat-icon is-warning">${icon("alert", 16)}</span>
          <div><strong>${attentionCount}</strong><span>${escapeHtml(t("connectors.summaryAttention"))}</span></div>
        </div>
        <div class="connector-stat">
          <span class="connector-stat-icon">${icon("layers", 16)}</span>
          <div><strong>${total}</strong><span>${escapeHtml(t("connectors.summaryAvailable"))}</span></div>
        </div>
      </div>

      <div class="view-toolbar">
        <label class="search-field wide" for="connectors-search">
          ${icon("search", 16)}
          <input id="connectors-search" type="search" placeholder="${escapeHtml(t("connectors.searchPlaceholder"))}" value="${escapeHtml(state.connectorSearch || "")}" data-input="connector-search" autocomplete="off" />
        </label>
        <div class="filter-tabs inline">
          ${filterItems
            .map(
              (filter) => `
            <button class="filter-tab ${state.connectorFilter === filter.id ? "is-active" : ""}" data-action="set-connector-filter" data-filter="${filter.id}">
              <span>${escapeHtml(filter.label)}</span><span class="filter-count">${filter.count}</span>
            </button>`,
            )
            .join("")}
        </div>
      </div>

      <div class="connector-grid">
        ${
          filtered.length
            ? filtered
                .map(({ definition, connector }) => renderConnectorCard(definition, connector, state))
                .join("")
            : `<div class="empty-state connector-empty">
                <span class="empty-icon">${icon("search", 22)}</span>
                <strong>${escapeHtml(t("inbox.emptyTitle"))}</strong>
                <p>${escapeHtml(t("inbox.emptyText"))}</p>
              </div>`
        }
      </div>

      ${renderAgentApi(state)}

      <section class="activity-card">
        <div class="section-heading">${icon("clock", 15)} ${escapeHtml(t("connectors.activityTitle"))}</div>
        ${renderActivity(state)}
      </section>
    </div>
  `;
}

function fieldIssue(testResult, key) {
  return testResult?.issues?.find((issue) => issue.field === key) || null;
}

export function renderConnectorModal(state) {
  const modal = getModalConnector();
  if (!modal) return "";
  const { definition, connector, draft } = modal;
  const configured = isConnectorConfigured(definition, connector.config);
  const result = state.connectorTestResult;

  const fields = (definition.fields || [])
    .map((field) => {
      const value = draft[field.key] ?? "";
      const secretVisible = Boolean(state.connectorSecretVisible[field.key]);
      const inputType = field.secret && !secretVisible ? "password" : field.type === "url" ? "url" : "text";
      const issue = fieldIssue(result, field.key);
      const placeholderKey = `connectors.fields.${field.key}.placeholder`;
      const placeholder = field.placeholderKey || t(placeholderKey);
      return `
        <div class="form-field ${issue ? "has-error" : ""}">
          <label for="connector-field-${escapeHtml(field.key)}">
            ${escapeHtml(t(`connectors.fields.${field.key}.label`))}
            ${field.required ? `<span class="field-required">${escapeHtml(t("common.required"))}</span>` : `<span class="field-optional">${escapeHtml(t("common.optional"))}</span>`}
          </label>
          <div class="field-control">
            <input
              id="connector-field-${escapeHtml(field.key)}"
              type="${inputType}"
              value="${escapeHtml(value)}"
              placeholder="${escapeHtml(placeholder)}"
              data-connector-field="${escapeHtml(field.key)}"
              autocomplete="off"
              spellcheck="false"
              aria-invalid="${issue ? "true" : "false"}"
            />
            ${
              field.secret
                ? `<button class="icon-btn sm field-toggle" type="button" data-action="toggle-connector-secret" data-key="${escapeHtml(field.key)}" title="${escapeHtml(secretVisible ? t("connectors.action.hideSecret") : t("connectors.action.showSecret"))}" aria-label="${escapeHtml(secretVisible ? t("connectors.action.hideSecret") : t("connectors.action.showSecret"))}">${icon(secretVisible ? "eyeOff" : "eye", 15)}</button>`
                : ""
            }
          </div>
          ${
            issue
              ? `<span class="field-error">${escapeHtml(issue.code === "invalid_url" ? t("connectors.validationUrl") : t("connectors.validationRequired"))}</span>`
              : ""
          }
        </div>
      `;
    })
    .join("");

  let testBlock = "";
  if (state.connectorTesting) {
    testBlock = `<div class="test-result is-testing">${icon("loader", 15, "spin")} ${escapeHtml(t("connectors.testing"))}</div>`;
  } else if (result) {
    if (result.error === "validation") {
      testBlock = `<div class="test-result is-error">${icon("xCircle", 15)} ${escapeHtml(t("connectors.validationMissing"))}</div>`;
    } else if (result.ok) {
      testBlock = `<div class="test-result is-ok">${icon("checkCircle", 15)} <strong>${escapeHtml(t("connectors.testSuccess"))}</strong><span>${escapeHtml(t("connectors.testDetails", { status: result.status, latency: result.latencyMs }))}</span></div>`;
    } else {
      testBlock = `<div class="test-result is-error">${icon("xCircle", 15)} <strong>${escapeHtml(t("connectors.testFailed"))}</strong><span>${escapeHtml(result.status ? t("connectors.testDetails", { status: result.status, latency: result.latencyMs }) : "")} ${escapeHtml(result.error || "")}</span></div>`;
    }
  }

  return `
    <div class="modal-backdrop" data-action="close-connector-modal" role="presentation">
      <section class="connector-modal" role="dialog" aria-modal="true" aria-labelledby="connector-modal-title">
        <header class="connector-modal-header">
          <span class="connector-icon">${icon(definition.icon, 20)}</span>
          <div>
            <h2 id="connector-modal-title">${escapeHtml(t("connectors.modalTitle", { name: connectorName(definition.id) }))}</h2>
            <p>${escapeHtml(t("connectors.modalSubtitle"))}</p>
          </div>
          <button class="icon-btn" data-action="close-connector-modal" title="${escapeHtml(t("connectors.action.close"))}" aria-label="${escapeHtml(t("connectors.action.close"))}">${icon("close", 18)}</button>
        </header>
        <div class="connector-modal-body">
          <form class="connector-form" autocomplete="off">${fields}</form>
          ${testBlock}
          <p class="modal-note">${icon("shield", 13)} ${escapeHtml(t("connectors.modalConfigNote"))}</p>
        </div>
        <footer class="connector-modal-footer">
          ${
            configured
              ? `<button class="btn btn-ghost btn-sm danger-text" data-action="delete-connector-config" data-id="${escapeHtml(definition.id)}" ${state.connectorTesting ? "disabled" : ""}>${icon("trash", 14)} ${escapeHtml(t("connectors.action.deleteConfig"))}</button>`
              : ""
          }
          <span class="modal-spacer"></span>
          <button class="btn btn-ghost btn-sm" data-action="close-connector-modal" ${state.connectorTesting ? "disabled" : ""}>${escapeHtml(t("common.cancel"))}</button>
          <button class="btn btn-secondary btn-sm" data-action="test-connector" ${state.connectorTesting ? "disabled" : ""}>
            ${state.connectorTesting ? icon("loader", 14, "spin") : icon("refresh", 14)} ${escapeHtml(t("connectors.action.test"))}
          </button>
          <button class="btn btn-primary btn-sm" data-action="save-connector" ${state.connectorTesting ? "disabled" : ""}>${icon("plug", 14)} ${escapeHtml(t("connectors.action.saveConnect"))}</button>
        </footer>
      </section>
    </div>
  `;
}
