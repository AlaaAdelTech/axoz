import type { ConversationRecord, CustomerRecord, TimelineEntry, UnifiedProfile } from '../types';

export function buildUnifiedProfile(
  customer: CustomerRecord,
  conversations: ConversationRecord[]
): UnifiedProfile {
  const customerConvs = conversations.filter((conv) => conv.customerId === customer.id);
  const orders = customer.orders ?? [];
  const deliveredOrders = orders.filter((o) => o.status === 'delivered');
  const openOrders = orders.filter((o) => o.status === 'processing' || o.status === 'shipped');
  const nonCancelled = orders.filter((o) => o.status !== 'cancelled');
  const totalValue = nonCancelled.reduce((sum, o) => sum + Number(o.total || 0), 0);

  const conversationNotes = customerConvs.flatMap((conv) =>
    (conv.messages ?? [])
      .filter((msg) => msg.type === 'note')
      .map((msg) => ({
        id: msg.id,
        author: msg.author || 'team',
        at: `${conv.dateGroup || ''} ${msg.time || ''}`.trim(),
        text: msg.text,
      }))
  );

  const notes = [...(customer.notes ?? []), ...conversationNotes];
  const lastOrder =
    [...orders].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] ?? null;

  const lastActivity =
    customerConvs
      .flatMap((c) => c.messages ?? [])
      .filter((m) => Boolean(m.time))
      .slice(-1)[0]?.time ||
    customerConvs[0]?.lastActivity ||
    '—';

  const completenessPoints = [
    Boolean(customer.name.trim()),
    Boolean(customer.phone.trim()),
    Boolean(customer.email.trim()),
    Boolean(customer.city.trim()),
    (customer.channels?.length ?? 0) > 0,
    (customer.addresses?.length ?? 0) > 0,
    orders.length > 0,
  ].filter(Boolean).length;

  const convTimeline: TimelineEntry[] = customerConvs.map((conv) => ({
    id: `conv-${conv.id}`,
    at: `${conv.dateGroup || ''} ${conv.lastActivity || ''}`.trim(),
    type: 'conversation',
    title: conv.channel,
    detail: conv.preview || '',
  }));

  const timeline = [...(customer.timeline ?? []), ...convTimeline].slice(0, 16);

  return {
    ...customer,
    notes,
    timeline,
    metrics: {
      totalOrders: orders.length,
      deliveredOrders: deliveredOrders.length,
      openOrders: openOrders.length,
      totalValue,
      averageOrderValue: nonCancelled.length ? Math.round(totalValue / nonCancelled.length) : 0,
      lastOrder,
      lastActivity,
      conversations: customerConvs.length,
      completeness: Math.round((completenessPoints / 7) * 100),
    },
  };
}
