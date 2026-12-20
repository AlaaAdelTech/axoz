import { POLICIES } from "../data/mock-data.js";
import { formatCurrency } from "../utils/dom.js";

function lastCustomerMessage(conversation) {
  return [...(conversation?.messages || [])]
    .reverse()
    .find((message) => message.type === "customer")?.text || "";
}

function detectIntent(text) {
  const value = String(text || "");
  if (/شحن|توصيل|مدة|يوصل|تتبع/.test(value)) return "shipping";
  if (/استبدال|استرجاع|مقاس|ترجيع/.test(value)) return "returns";
  if (/سعر|بكام|كم|تكلفة|خصم/.test(value)) return "pricing";
  if (/طلب|أوردر|فاتورة|حالة/.test(value)) return "order";
  if (/إلغاء|ألغي/.test(value)) return "cancel";
  return "general";
}

function policyById(id) {
  return POLICIES.find((policy) => policy.id === id);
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
  const lastIncoming = lastCustomerMessage(conversation) || conversation?.preview || "لا توجد رسالة واردة";
  const order = customer?.orders?.[0];
  return [
    `العميل: ${customer?.name || "غير معروف"} — ${customer?.city || ""}`,
    `آخر طلب للعميل: ${lastIncoming}`,
    order ? `الطلب الحالي: #${order.id} (${order.status}) بقيمة ${formatCurrency(order.total, order.currency)}` : "لا يوجد طلب مرتبط حالياً.",
    `عدد الرسائل: ${incoming} واردة، ${agentMessages} صادرة، ${notes} ملاحظة داخلية.`,
    "الإجراء المقترح: تأكيد معلومات الشحن/الطلب وإرسال رقم التتبع عند الشحن.",
  ].join("\n");
}

export function generateSuggestion({ customer, conversation, mode = "suggest", instruction = "" }) {
  const intent = detectIntent(`${lastCustomerMessage(conversation)} ${instruction}`);
  const order = extractOrderData(customer, conversation);
  const name = customer?.name?.split(" ")[0] || "عميلنا العزيز";
  const city = customer?.city || "القاهرة";
  const currency = order?.currency || "EGP";

  if (mode === "summarize") {
    return {
      title: "ملخص المحادثة",
      rationale: "ملخص سريع للنقاط الرئيسية والإجراء التالي.",
      draft: summarizeConversation(conversation, customer),
      sources: [{ id: "conversation", label: "المحادثة الحالية", kind: "conversation" }],
      extractedOrder: order,
      summary: summarizeConversation(conversation, customer),
    };
  }

  if (intent === "shipping") {
    const shippingPolicy = policyById("shipping");
    return {
      title: "اقترح رداً على سؤال الشحن",
      rationale: `بناءً على سياسة الشحن وعنوان العميلة في ${city}، هذه مسودة مقترحة:`,
      draft: `أهلاً ${name}، الشحن إلى ${city} يستغرق من يومين إلى 3 أيام عمل، وسنرسل لك رقم التتبع فور خروج الطلب.`,
      sources: [
        { id: "shipping", label: shippingPolicy?.title || "سياسة الشحن", kind: "policy" },
        ...(order ? [{ id: order.id, label: `طلب ${order.id}`, kind: "order" }] : []),
      ],
      extractedOrder: order,
      summary: shippingPolicy?.summary,
    };
  }

  if (intent === "returns") {
    const returnsPolicy = policyById("returns");
    return {
      title: "اقترح رداً على طلب الاستبدال",
      rationale: "بناءً على سياسة الاستبدال والاسترجاع، هذه مسودة مقترحة:",
      draft: `أهلاً ${name}، يمكن الاستبدال خلال 14 يوماً من الاستلام بشرط بقاء المنتج بحالته الأصلية مع الفاتورة. أرسل لنا رقم الطلب وسنرتب الاستبدال.`,
      sources: [{ id: "returns", label: returnsPolicy?.title || "سياسة الاستبدال", kind: "policy" }],
      extractedOrder: order,
      summary: returnsPolicy?.summary,
    };
  }

  if (intent === "pricing") {
    return {
      title: "اقترح رداً على استفسار السعر",
      rationale: "بناءً على بيانات الطلب الأخير وسياسة الأسعار، هذه مسودة مقترحة:",
      draft: order
        ? `أهلاً ${name}، المنتج متوفر بسعر ${formatCurrency(order.total, currency)}. هل ترغب أن نكمل الطلب على واتساب؟`
        : `أهلاً ${name}، يسعدنا إفادتك بالسعر والتفاصيل. أخبرنا بالمنتج والمقاس المطلوب.`,
      sources: order ? [{ id: order.id, label: `طلب ${order.id}`, kind: "order" }] : [],
      extractedOrder: order,
    };
  }

  if (intent === "order" || intent === "cancel") {
    const orderPolicy = policyById("orders");
    return {
      title: intent === "cancel" ? "اقترح رداً على طلب الإلغاء" : "اقترح رداً على استفسار الطلب",
      rationale: "بناءً على بيانات الطلب وسياسة الطلبات، هذه مسودة مقترحة:",
      draft: order
        ? intent === "cancel"
          ? `أهلاً ${name}، يمكن إلغاء الطلب #${order.id} قبل خروجه من المستودع. هل تؤكد رغبتك في الإلغاء الآن؟`
          : `أهلاً ${name}، طلبك #${order.id} حالته الحالية: ${order.status}. ${order.tracking ? `رقم التتبع: ${order.tracking}.` : "سيصلك رقم التتبع فور الشحن."}`
        : `أهلاً ${name}، أرسل لنا رقم الطلب وسنتحقق من حالته فوراً.`,
      sources: [
        { id: "orders", label: orderPolicy?.title || "سياسة الطلبات", kind: "policy" },
        ...(order ? [{ id: order.id, label: `طلب ${order.id}`, kind: "order" }] : []),
      ],
      extractedOrder: order,
    };
  }

  if (instruction.trim()) {
    return {
      title: "اقتراح بناءً على تعليماتك",
      rationale: `تم توليد الرد وفق التعليمات: «${instruction.trim()}»`,
      draft: `أهلاً ${name}، ${instruction.trim()}. يسعدنا مساعدتك في أي استفسار آخر.`,
      sources: [{ id: "instruction", label: "تعليمات الوكيل", kind: "instruction" }],
      extractedOrder: order,
    };
  }

  return {
    title: "اقترح رداً مناسباً",
    rationale: `بناءً على آخر رسالة من ${name} وسجل المحادثة، هذه مسودة مقترحة:`,
    draft: `أهلاً ${name}، شكراً لتواصلك معنا. ${order ? `بخصوص طلبك #${order.id}، ` : ""}كيف يمكننا مساعدتك اليوم؟`,
    sources: order ? [{ id: order.id, label: `طلب ${order.id}`, kind: "order" }] : [],
    extractedOrder: order,
  };
}

export function detectIntentForUi(text) {
  const intent = detectIntent(text);
  const labels = {
    shipping: "شحن",
    returns: "استبدال/استرجاع",
    pricing: "سعر",
    order: "طلب",
    cancel: "إلغاء",
    general: "عام",
  };
  return { intent, label: labels[intent] };
}
