/**
 * Unified customer profile aggregator.
 *
 * توثيق عربي:
 * - يجمع الهوية والقنوات والطلبات والملاحظات والنشاط في ملف موحد واحد.
 * - هذا الملف هو المصدر الوحيد لبيانات العميل التي تعرضها الواجهة.
 *
 * English documentation:
 * - Aggregates identity, channels, orders, notes and activity into one profile.
 * - This module is the single source of truth for customer profile data.
 */
import { CUSTOMERS } from "../data/mock-data.js";

export function getCustomer(customerId, customers = CUSTOMERS) {
  return (customers || CUSTOMERS).find((customer) => customer.id === customerId) || null;
}

/**
 * Builds the unified customer file from identity, channels, orders, notes
 * and activity across all conversations. This is the single source of truth
 * that future CRM/connectors can hydrate or sync.
 */
export function buildUnifiedProfile(customerId, conversations = [], customers = CUSTOMERS) {
  const customer = getCustomer(customerId, customers);
  if (!customer) return null;

  const customerConversations = conversations.filter((conv) => conv.customerId === customerId);
  const orders = customer.orders || [];
  const deliveredOrders = orders.filter((order) => order.status === "delivered");
  const openOrders = orders.filter((order) => ["processing", "shipped"].includes(order.status));
  const totalValue = orders
    .filter((order) => order.status !== "cancelled")
    .reduce((sum, order) => sum + Number(order.total || 0), 0);

  const conversationNotes = customerConversations.flatMap((conv) =>
    (conv.messages || [])
      .filter((message) => message.type === "note")
      .map((message) => ({
        id: message.id,
        author: message.author || "أنت",
        at: `${conv.dateGroup || ""} ${message.time || ""}`.trim(),
        text: message.text,
      })),
  );

  const notes = [...(customer.notes || []), ...conversationNotes];
  const lastOrder = [...orders].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] || null;
  const lastActivity =
    customerConversations
      .flatMap((conv) => conv.messages || [])
      .filter((message) => message.time)
      .slice(-1)[0]?.time ||
    customerConversations[0]?.lastActivity ||
    "—";

  const completeness = [
    customer.name,
    customer.phone,
    customer.email,
    customer.city,
    customer.channels?.length,
    customer.addresses?.length,
    orders.length,
  ].filter(Boolean).length;

  return {
    ...customer,
    notes,
    metrics: {
      totalOrders: orders.length,
      deliveredOrders: deliveredOrders.length,
      openOrders: openOrders.length,
      totalValue,
      averageOrderValue: orders.length ? Math.round(totalValue / orders.length) : 0,
      lastOrder,
      lastActivity,
      conversations: customerConversations.length,
      completeness: Math.round((completeness / 7) * 100),
    },
    timeline: [
      ...(customer.timeline || []),
      ...customerConversations.map((conv) => ({
        at: `${conv.dateGroup || ""} ${conv.lastActivity || ""}`.trim(),
        type: "conversation",
        title: `محادثة ${conv.channel}`,
        detail: conv.preview,
      })),
    ].slice(0, 12),
  };
}

export function listUnifiedProfiles(conversations = [], customers = CUSTOMERS) {
  return (customers || CUSTOMERS).map((customer) => buildUnifiedProfile(customer.id, conversations, customers));
}
