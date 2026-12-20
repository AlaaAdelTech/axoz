/**
 * Local copilot suggestion generator.
 *
 * توثيق عربي:
 * - يولّد اقتراحات الردود والملخصات من سياق المحادثة والسياسات المعتمدة.
 * - كل النصوص تُترجم عبر i18n لتتبع لغة OpenClaw.
 *
 * English documentation:
 * - Generates reply drafts and summaries from conversation context and policies.
 * - All copy goes through i18n so it follows OpenClaw's language.
 */
import { POLICIES } from "../data/mock-data.js";
import { t } from "../i18n/index.js";
import { formatCurrency, statusLabel } from "../utils/dom.js";

function lastCustomerMessage(conversation) {
  return [...(conversation?.messages || [])]
    .reverse()
    .find((message) => message.type === "customer")?.text || "";
}

function detectIntent(text) {
  const value = String(text || "");
  if (/شحن|توصيل|مدة|يوصل|تتبع|ship|deliver|track/i.test(value)) return "shipping";
  if (/استبدال|استرجاع|مقاس|ترجيع|exchange|return|size/i.test(value)) return "returns";
  if (/سعر|بكام|كم|تكلفة|خصم|price|cost|discount/i.test(value)) return "pricing";
  if (/إلغاء|ألغي|cancel/i.test(value)) return "cancel";
  if (/طلب|أوردر|فاتورة|حالة|order|invoice|status/i.test(value)) return "order";
  return "general";
}

function policyTitle(id) {
  const found = POLICIES.find((policy) => policy.id === id);
  return found ? t(`policies.${id}.title`) : id;
}

function policySummary(id) {
  const found = POLICIES.find((policy) => policy.id === id);
  return found ? t(`policies.${id}.summary`) : "";
}

export function extractOrderData(customer, conversation) {
  const order =
    customer?.orders?.find((item) => ["processing", "shipped"].includes(item.status)) ||
    customer?.orders?.[0] ||
    null;
  if (!order) return null;
  return {
    id: order.id,
    item: order.items?.map((item) => `${item.name} — ${item.variant || ""}`.trim()).join("، ") || "—",
    total: order.total,
    currency: order.currency || "EGP",
    status: order.status,
    date: order.date,
    city: customer.city,
    eta: order.eta || "—",
    tracking: order.tracking || null,
    sourceConversation: conversation?.id || null,
  };
}

export function summarizeConversation(conversation, customer) {
  const messages = conversation?.messages || [];
  const incoming = messages.filter((message) => message.type === "customer").length;
  const agentMessages = messages.filter((message) => message.type === "agent").length;
  const notes = messages.filter((message) => message.type === "note").length;
  const lastIncoming = lastCustomerMessage(conversation) || conversation?.preview || "—";
  const order = customer?.orders?.[0];
  return [
    t("ai.summary.customer", { name: customer?.name || "—", city: customer?.city || "" }),
    t("ai.summary.lastMessage", { message: lastIncoming }),
    order
      ? t("ai.summary.currentOrder", {
          orderId: order.id,
          status: statusLabel(order.status),
          total: formatCurrency(order.total, order.currency),
        })
      : t("ai.summary.noOrder"),
    t("ai.summary.counts", {
      incoming,
      outgoing: agentMessages,
      notes,
    }),
    t("ai.summary.nextStep"),
  ].join("\n");
}

export function generateSuggestion({ customer, conversation, mode = "suggest", instruction = "" }) {
  const intent = detectIntent(`${lastCustomerMessage(conversation)} ${instruction}`);
  const order = extractOrderData(customer, conversation);
  const name = customer?.name?.split(" ")[0] || "";
  const city = customer?.city || "";
  const currency = order?.currency || "EGP";

  if (mode === "summarize") {
    const summary = summarizeConversation(conversation, customer);
    return {
      title: t("ai.summary.title"),
      rationale: t("ai.summary.rationale"),
      draft: summary,
      sources: [{ id: "conversation", label: t("ai.source.conversation"), kind: "conversation" }],
      extractedOrder: order,
      summary,
    };
  }

  if (intent === "shipping") {
    return {
      title: t("ai.shipping.title"),
      rationale: t("ai.shipping.rationale", { city }),
      draft: t("ai.shipping.draft", { name, city }),
      sources: [
        { id: "shipping", label: policyTitle("shipping"), kind: "policy" },
        ...(order ? [{ id: order.id, label: `#${order.id}`, kind: "order" }] : []),
      ],
      extractedOrder: order,
      summary: policySummary("shipping"),
    };
  }

  if (intent === "returns") {
    return {
      title: t("ai.returns.title"),
      rationale: t("ai.returns.rationale"),
      draft: t("ai.returns.draft", { name }),
      sources: [{ id: "returns", label: policyTitle("returns"), kind: "policy" }],
      extractedOrder: order,
      summary: policySummary("returns"),
    };
  }

  if (intent === "pricing") {
    return {
      title: t("ai.pricing.title"),
      rationale: t("ai.pricing.rationale"),
      draft: order
        ? t("ai.pricing.draftOrder", {
            name,
            total: formatCurrency(order.total, currency),
          })
        : t("ai.pricing.draft", { name }),
      sources: order ? [{ id: order.id, label: `#${order.id}`, kind: "order" }] : [],
      extractedOrder: order,
    };
  }

  if (intent === "cancel") {
    return {
      title: t("ai.cancel.title"),
      rationale: t("ai.cancel.rationale"),
      draft: order
        ? t("ai.cancel.draft", { name, orderId: order.id })
        : t("ai.order.draftNoOrder", { name }),
      sources: [
        { id: "orders", label: policyTitle("orders"), kind: "policy" },
        ...(order ? [{ id: order.id, label: `#${order.id}`, kind: "order" }] : []),
      ],
      extractedOrder: order,
    };
  }

  if (intent === "order") {
    let draft = t("ai.order.draftNoOrder", { name });
    if (order) {
      draft = order.tracking
        ? t("ai.order.draftWithTracking", {
            name,
            orderId: order.id,
            status: statusLabel(order.status),
            tracking: order.tracking,
          })
        : t("ai.order.draftWithoutTracking", {
            name,
            orderId: order.id,
            status: statusLabel(order.status),
          });
    }
    return {
      title: t("ai.order.title"),
      rationale: t("ai.order.rationale"),
      draft,
      sources: [
        { id: "orders", label: policyTitle("orders"), kind: "policy" },
        ...(order ? [{ id: order.id, label: `#${order.id}`, kind: "order" }] : []),
      ],
      extractedOrder: order,
    };
  }

  if (instruction.trim()) {
    return {
      title: t("ai.instruction.title"),
      rationale: t("ai.instruction.rationale", { instruction: instruction.trim() }),
      draft: t("ai.instruction.draft", { name, instruction: instruction.trim() }),
      sources: [{ id: "instruction", label: t("ai.source.instruction"), kind: "instruction" }],
      extractedOrder: order,
    };
  }

  return {
    title: t("ai.general.title"),
    rationale: t("ai.general.rationale", { name }),
    draft: order
      ? t("ai.general.draftWithOrder", { name, orderId: order.id })
      : t("ai.general.draft", { name }),
    sources: order ? [{ id: order.id, label: `#${order.id}`, kind: "order" }] : [],
    extractedOrder: order,
  };
}

export function detectIntentForUi(text) {
  const intent = detectIntent(text);
  return { intent, label: t(`ai.intent.${intent}`) };
}
