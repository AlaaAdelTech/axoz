import { formatCurrency, orderStatusLabel, t } from '../i18n';
import type {
  AiMode,
  AiSuggestion,
  ConversationRecord,
  CustomerRecord,
  ExtractedOrder,
  Locale,
} from '../types';

function lastCustomerMessage(conversation: ConversationRecord | null): string {
  if (!conversation) return '';
  for (let i = conversation.messages.length - 1; i >= 0; i -= 1) {
    const msg = conversation.messages[i];
    if (msg.type === 'customer') return msg.text;
  }
  return '';
}

export function detectIntent(text: string): AiSuggestion['intent'] {
  const value = String(text || '');
  if (/شحن|توصيل|مدة|يوصل|تتبع|ship|deliver|track/i.test(value)) return 'shipping';
  if (/استبدال|استرجاع|مقاس|ترجيع|exchange|return|size|refund/i.test(value)) return 'returns';
  if (/سعر|بكام|كم|تكلفة|خصم|price|cost|discount/i.test(value)) return 'pricing';
  if (/إلغاء|ألغي|الغاء|cancel/i.test(value)) return 'cancel';
  if (/طلب|أوردر|اوردر|فاتورة|حالة|order|invoice|status/i.test(value)) return 'order';
  return 'general';
}

export function extractOrderData(
  customer: CustomerRecord | null,
  conversation: ConversationRecord | null
): ExtractedOrder | null {
  if (!customer || !customer.orders?.length) return null;
  const order =
    customer.orders.find((o) => o.status === 'processing' || o.status === 'shipped') ??
    customer.orders[0];
  if (!order) return null;
  return {
    id: order.id,
    item:
      order.items.map((item) => (item.variant ? `${item.name} — ${item.variant}` : item.name)).join('، ') ||
      '—',
    total: order.total,
    currency: order.currency || 'EGP',
    status: order.status,
    date: order.date,
    city: customer.city || '—',
    eta: order.eta || '—',
    tracking: order.tracking || null,
    sourceConversation: conversation?.id ?? null,
  };
}

export function summarizeConversation(
  conversation: ConversationRecord | null,
  customer: CustomerRecord | null,
  locale: Locale
): string {
  const messages = conversation?.messages ?? [];
  const incoming = messages.filter((m) => m.type === 'customer').length;
  const outgoing = messages.filter((m) => m.type === 'agent').length;
  const notes = messages.filter((m) => m.type === 'note').length;
  const lastIncoming = lastCustomerMessage(conversation) || conversation?.preview || '—';
  const order = customer?.orders?.[0];

  return [
    t(locale, 'ai.summary.customer', {
      name: customer?.name || '—',
      city: customer?.city ? `(${customer.city})` : '',
    }),
    t(locale, 'ai.summary.lastMessage', { message: lastIncoming }),
    order
      ? t(locale, 'ai.summary.currentOrder', {
          orderId: order.id,
          status: orderStatusLabel(locale, order.status),
          total: formatCurrency(order.total, order.currency, locale),
        })
      : t(locale, 'ai.summary.noOrder'),
    t(locale, 'ai.summary.counts', { incoming, outgoing, notes }),
    t(locale, 'ai.summary.nextStep'),
  ].join('\n');
}

export function generateAiSuggestion(params: {
  customer: CustomerRecord | null;
  conversation: ConversationRecord | null;
  locale: Locale;
  mode?: AiMode;
  instruction?: string;
}): AiSuggestion {
  const { customer, conversation, locale, mode = 'suggest', instruction = '' } = params;
  const lastMsg = lastCustomerMessage(conversation);
  const intent = detectIntent(`${lastMsg} ${instruction}`);
  const order = extractOrderData(customer, conversation);
  const firstName = customer?.name?.trim().split(/\s+/)[0] || (locale === 'ar' ? 'عميلنا العزيز' : 'there');
  const city = customer?.city || (locale === 'ar' ? 'مدينتك' : 'your city');
  const currency = order?.currency || 'EGP';

  if (mode === 'summarize') {
    const summary = summarizeConversation(conversation, customer, locale);
    return {
      intent,
      title: t(locale, 'ai.summary.title'),
      rationale: t(locale, 'ai.summary.rationale'),
      draft: summary,
      sources: [{ id: 'conversation', label: t(locale, 'ai.source.conversation'), kind: 'conversation' }],
      extractedOrder: order,
      summary,
    };
  }

  if (instruction.trim() && intent === 'general') {
    return {
      intent,
      title: t(locale, 'ai.instruction.title'),
      rationale: t(locale, 'ai.instruction.rationale', { instruction: instruction.trim() }),
      draft: t(locale, 'ai.instruction.draft', { name: firstName, instruction: instruction.trim() }),
      sources: [{ id: 'instruction', label: t(locale, 'ai.source.instruction'), kind: 'instruction' }],
      extractedOrder: order,
    };
  }

  if (intent === 'shipping') {
    return {
      intent,
      title: t(locale, 'ai.shipping.title'),
      rationale: t(locale, 'ai.shipping.rationale', { city }),
      draft: t(locale, 'ai.shipping.draft', { name: firstName, city }),
      sources: [
        { id: 'shipping', label: t(locale, 'policies.shipping.title'), kind: 'policy' },
        ...(order ? [{ id: order.id, label: `#${order.id}`, kind: 'order' as const }] : []),
      ],
      extractedOrder: order,
      summary: t(locale, 'policies.shipping.summary'),
    };
  }

  if (intent === 'returns') {
    return {
      intent,
      title: t(locale, 'ai.returns.title'),
      rationale: t(locale, 'ai.returns.rationale'),
      draft: t(locale, 'ai.returns.draft', { name: firstName }),
      sources: [{ id: 'returns', label: t(locale, 'policies.returns.title'), kind: 'policy' }],
      extractedOrder: order,
      summary: t(locale, 'policies.returns.summary'),
    };
  }

  if (intent === 'pricing') {
    return {
      intent,
      title: t(locale, 'ai.pricing.title'),
      rationale: t(locale, 'ai.pricing.rationale'),
      draft: order
        ? t(locale, 'ai.pricing.draftOrder', {
            name: firstName,
            total: formatCurrency(order.total, currency, locale),
          })
        : t(locale, 'ai.pricing.draft', { name: firstName }),
      sources: order ? [{ id: order.id, label: `#${order.id}`, kind: 'order' }] : [],
      extractedOrder: order,
    };
  }

  if (intent === 'cancel') {
    return {
      intent,
      title: t(locale, 'ai.cancel.title'),
      rationale: t(locale, 'ai.cancel.rationale'),
      draft: order
        ? t(locale, 'ai.cancel.draft', { name: firstName, orderId: order.id })
        : t(locale, 'ai.order.draftNoOrder', { name: firstName }),
      sources: [
        { id: 'orders', label: t(locale, 'policies.orders.title'), kind: 'policy' },
        ...(order ? [{ id: order.id, label: `#${order.id}`, kind: 'order' as const }] : []),
      ],
      extractedOrder: order,
    };
  }

  if (intent === 'order') {
    const draft = order
      ? order.tracking
        ? t(locale, 'ai.order.draftWithTracking', {
            name: firstName,
            orderId: order.id,
            status: orderStatusLabel(locale, order.status),
            tracking: order.tracking,
          })
        : t(locale, 'ai.order.draftWithoutTracking', {
            name: firstName,
            orderId: order.id,
            status: orderStatusLabel(locale, order.status),
          })
      : t(locale, 'ai.order.draftNoOrder', { name: firstName });

    return {
      intent,
      title: t(locale, 'ai.order.title'),
      rationale: t(locale, 'ai.order.rationale'),
      draft,
      sources: [
        { id: 'orders', label: t(locale, 'policies.orders.title'), kind: 'policy' },
        ...(order ? [{ id: order.id, label: `#${order.id}`, kind: 'order' as const }] : []),
      ],
      extractedOrder: order,
    };
  }

  return {
    intent: 'general',
    title: t(locale, 'ai.general.title'),
    rationale: t(locale, 'ai.general.rationale'),
    draft: order
      ? t(locale, 'ai.general.draftWithOrder', { name: firstName, orderId: order.id })
      : t(locale, 'ai.general.draft', { name: firstName }),
    sources: order ? [{ id: order.id, label: `#${order.id}`, kind: 'order' }] : [],
    extractedOrder: order,
  };
}

/**
 * Generates a contextual side-chat response locked to a single customer profile
 * (including custom fields, orders, notes, addresses, and active conversation history).
 */
export function generateAgentSideChatReply(params: {
  prompt: string;
  agentName: string;
  customer: CustomerRecord | null;
  conversation: ConversationRecord | null;
  locale: Locale;
}): {
  text: string;
  draftReply: string;
  rationale: string;
  sources: AiSuggestion['sources'];
  extractedOrder: ExtractedOrder | null;
} {
  const { prompt, customer, conversation, locale } = params;
  const isAr = locale === 'ar';
  const lowered = prompt.toLowerCase();

  // Handle profile lookup questions (custom fields, contact, notes, summary)
  if (/ملخص|لخص|summary|summarize|overview|تقرير/i.test(lowered)) {
    const summary = summarizeConversation(conversation, customer, locale);
    const customSummary =
      customer?.customFields?.length
        ? `\n${customer.customFields.map((f) => `- ${f.label}: ${f.value || '—'}`).join('\n')}`
        : '';
    return {
      text: `${summary}${customSummary}`,
      draftReply: generateAiSuggestion({ customer, conversation, locale }).draft,
      rationale: isAr ? 'ملخص من سياق المحادثة وملف العميل المقفول' : 'Summary from scoped thread & profile',
      sources: [
        { id: 'conversation', label: t(locale, 'ai.source.conversation'), kind: 'conversation' },
      ],
      extractedOrder: extractOrderData(customer, conversation),
    };
  }

  if (/بيانات|معلومات|حقول|ملف|profile|field|contact|phone|email|رقم|ايميل|عنوان|address/i.test(lowered)) {
    const fields = customer?.customFields ?? [];
    const lines = [
      isAr ? `ملف العميل المحدد: ${customer?.name || '—'}` : `Scoped customer: ${customer?.name || '—'}`,
      `${isAr ? 'الهاتف' : 'Phone'}: ${customer?.phone || '—'} | ${isAr ? 'البريد' : 'Email'}: ${customer?.email || '—'}`,
      `${isAr ? 'المدينة' : 'City'}: ${customer?.city || '—'} | ${isAr ? 'الفئة' : 'Tier'}: ${customer?.tier || '—'}`,
      ...(customer?.addresses?.length
        ? [
            `${isAr ? 'العنوان الافتراضي' : 'Address'}: ${customer.addresses[0].line} (${customer.addresses[0].city})`,
          ]
        : []),
      ...fields.map((f) => `${f.label}: ${f.value || '—'}`),
    ];
    return {
      text: lines.join('\n'),
      draftReply: generateAiSuggestion({ customer, conversation, locale, instruction: prompt }).draft,
      rationale: isAr
        ? 'بيانات مقروءة مباشرة من ملف العميل الحالي'
        : 'Read directly from the scoped customer profile',
      sources: [{ id: 'profile', label: customer?.name || 'Profile', kind: 'conversation' }],
      extractedOrder: extractOrderData(customer, conversation),
    };
  }

  const suggestion = generateAiSuggestion({
    customer,
    conversation,
    locale,
    mode: 'suggest',
    instruction: prompt,
  });

  const intro = isAr
    ? `بناءً على محادثة ${customer?.name || 'العميل'} وملفه المربوط${
        customer?.customFields?.length ? ` (${customer.customFields.length} حقول مخصصة)` : ''
      }، جهزت لك مسودة رد جاهزة للموافقة أو التعديل:`
    : `Based on ${customer?.name || 'the customer'}'s scoped profile${
        customer?.customFields?.length ? ` (${customer.customFields.length} custom fields)` : ''
      } and thread context, here is a draft ready for your approval:`;

  return {
    text: `${intro}\n\n${suggestion.rationale}`,
    draftReply: suggestion.draft,
    rationale: suggestion.rationale,
    sources: suggestion.sources,
    extractedOrder: suggestion.extractedOrder,
  };
}

