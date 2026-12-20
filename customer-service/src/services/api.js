/**
 * Browser API client for the customer-service backend.
 *
 * Arabic documentation:
 * - تستخدم الواجهة مسارات `/api/ui/*` المحلية دون مفاتيح.
 * - كل تعديل على العميل أو الملاحظات أو العناوين أو الطلبات يُحفظ على الخادم
 *   في `data/workspace.json` ليراه الوكلاء فوراً.
 * - عند تعذّر الخادم (استضافة ثابتة) تعمل الواجهة بالحالة المحلية كبديل.
 *
 * English documentation:
 * - The UI uses local `/api/ui/*` routes without keys.
 * - Customer, note, address and order mutations persist on the server in
 *   `data/workspace.json` so agents see them immediately.
 * - When the API is unavailable (static hosting) the UI keeps working from local state.
 */

const API_TIMEOUT_MS = 8000;

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetch(path, {
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {}),
      },
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || payload?.ok === false) {
      const error = new Error(payload?.error || `HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return payload;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchWorkspace() {
  return request("/api/ui/workspace");
}

export async function fetchAgentKeys() {
  return request("/api/ui/agent-keys");
}

export async function createCustomer(customer) {
  return request("/api/ui/customers", { method: "POST", body: JSON.stringify(customer) });
}

export async function updateCustomer(id, patch) {
  return request(`/api/ui/customers/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function deleteCustomer(id) {
  return request(`/api/ui/customers/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function addCustomerNote(id, note) {
  return request(`/api/ui/customers/${encodeURIComponent(id)}/notes`, {
    method: "POST",
    body: JSON.stringify(note),
  });
}

export async function deleteCustomerNote(id, noteId) {
  return request(
    `/api/ui/customers/${encodeURIComponent(id)}/notes/${encodeURIComponent(noteId)}`,
    { method: "DELETE" },
  );
}

export async function addCustomerAddress(id, address) {
  return request(`/api/ui/customers/${encodeURIComponent(id)}/addresses`, {
    method: "POST",
    body: JSON.stringify(address),
  });
}

export async function deleteCustomerAddress(id, addressId) {
  return request(
    `/api/ui/customers/${encodeURIComponent(id)}/addresses/${encodeURIComponent(addressId)}`,
    { method: "DELETE" },
  );
}

export async function addCustomerOrder(id, order) {
  return request(`/api/ui/customers/${encodeURIComponent(id)}/orders`, {
    method: "POST",
    body: JSON.stringify(order),
  });
}

export async function updateCustomerOrder(id, orderId, patch) {
  return request(
    `/api/ui/customers/${encodeURIComponent(id)}/orders/${encodeURIComponent(orderId)}`,
    { method: "PATCH", body: JSON.stringify(patch) },
  );
}

export async function deleteCustomerOrder(id, orderId) {
  return request(
    `/api/ui/customers/${encodeURIComponent(id)}/orders/${encodeURIComponent(orderId)}`,
    { method: "DELETE" },
  );
}

export async function sendConversationMessage(conversationId, message) {
  return request(`/api/ui/conversations/${encodeURIComponent(conversationId)}/messages`, {
    method: "POST",
    body: JSON.stringify(message),
  });
}
