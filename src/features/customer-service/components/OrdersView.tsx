import React, { useMemo, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { formatCurrency, orderStatusLabel, t } from '../i18n';
import { useCustomerServiceStore } from '../store/useCustomerServiceStore';
import type { OrderStatus } from '../types';

const STATUSES: OrderStatus[] = ['processing', 'shipped', 'delivered', 'cancelled', 'returned'];

export const OrdersView: React.FC = () => {
  const {
    locale,
    customers,
    conversations,
    selectedConversationId,
    selectedCustomerId,
    ordersScopeMode,
    showAllOrders,
    updateOrderStatus,
    openCustomerProfile,
  } = useCustomerServiceStore();
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');

  const scopedCustomer = useMemo(() => {
    if (ordersScopeMode !== 'exclusive') return null;
    const activeConv = selectedConversationId
      ? conversations.find((c) => c.id === selectedConversationId) ?? null
      : null;
    const cid = activeConv?.customerId ?? selectedCustomerId;
    if (!cid) return null;
    return customers.find((c) => c.id === cid) ?? null;
  }, [ordersScopeMode, selectedConversationId, selectedCustomerId, conversations, customers]);

  const rows = useMemo(() => {
    const sourceCustomers = scopedCustomer ? [scopedCustomer] : customers;
    const all = sourceCustomers.flatMap((customer) =>
      (customer.orders ?? []).map((order) => ({
        order,
        customerId: customer.id,
        customerName: customer.name,
      }))
    );
    return all
      .filter((row) => statusFilter === 'all' || row.order.status === statusFilter)
      .sort((a, b) => String(b.order.date).localeCompare(String(a.order.date)));
  }, [customers, scopedCustomer, statusFilter]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto" style={{ backgroundColor: 'var(--oc-bg-canvas)' }}>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
              {t(locale, 'orders.title')}
            </h1>
            <p className="mt-1 text-xs" style={{ color: 'var(--oc-text-muted)' }}>
              {t(locale, 'orders.subtitle')}
            </p>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | OrderStatus)}
            className="rounded-lg border px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
              color: 'var(--oc-text-primary)',
            }}
          >
            <option value="all">{t(locale, 'common.all')}</option>
            {STATUSES.map((st) => (
              <option key={st} value={st}>
                {orderStatusLabel(locale, st)}
              </option>
            ))}
          </select>
        </div>

        {scopedCustomer && (
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs"
            style={{
              backgroundColor: 'var(--oc-accent-soft)',
              borderColor: 'var(--oc-accent-border)',
              color: 'var(--oc-accent-bright)',
            }}
          >
            <span className="font-medium">
              {t(locale, 'orders.exclusiveBadge', { name: scopedCustomer.name })}
            </span>
            <button
              type="button"
              onClick={showAllOrders}
              className="rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--oc-bg-panel)',
                borderColor: 'var(--oc-accent-border)',
                color: 'var(--oc-text-primary)',
              }}
            >
              {t(locale, 'orders.showAllOrders')}
            </button>
          </div>
        )}

        {rows.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-16 text-center"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            <div
              className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: 'var(--oc-bg-elevated)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-muted)',
              }}
            >
              <ShoppingBag className="h-5 w-5" />
            </div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
              {t(locale, 'orders.emptyTitle')}
            </h2>
            <p className="mt-1 max-w-sm text-xs leading-relaxed" style={{ color: 'var(--oc-text-muted)' }}>
              {scopedCustomer
                ? t(locale, 'orders.emptyCustomerOrders')
                : t(locale, 'orders.emptyBody')}
            </p>
          </div>
        ) : (
          <div
            className="overflow-hidden rounded-2xl border"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr
                    className="border-b"
                    style={{
                      borderColor: 'var(--oc-border-subtle)',
                      color: 'var(--oc-text-muted)',
                    }}
                  >
                    <th className="px-4 py-3 text-start font-medium">{t(locale, 'orders.colId')}</th>
                    <th className="px-4 py-3 text-start font-medium">{t(locale, 'orders.colCustomer')}</th>
                    <th className="px-4 py-3 text-start font-medium">{t(locale, 'orders.colItems')}</th>
                    <th className="px-4 py-3 text-start font-medium">{t(locale, 'orders.colDate')}</th>
                    <th className="px-4 py-3 text-start font-medium">{t(locale, 'orders.colStatus')}</th>
                    <th className="px-4 py-3 text-start font-medium">{t(locale, 'orders.colTracking')}</th>
                    <th className="px-4 py-3 text-end font-medium">{t(locale, 'orders.colTotal')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--oc-border-subtle)' }}>
                  {rows.map(({ order, customerId, customerName }) => (
                    <tr key={`${customerId}-${order.id}`}>
                      <td className="px-4 py-3 font-mono font-medium" style={{ color: 'var(--oc-accent-bright)' }}>
                        #{order.id}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => openCustomerProfile(customerId)}
                          className="font-semibold hover:underline"
                          style={{ color: 'var(--oc-text-primary)' }}
                        >
                          {customerName}
                        </button>
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--oc-text-secondary)' }}>
                        {order.items.map((i) => i.name).join(', ')}
                      </td>
                      <td className="tabular-nums px-4 py-3" style={{ color: 'var(--oc-text-muted)' }}>
                        {order.date}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={order.status}
                          onChange={(e) =>
                            void updateOrderStatus(
                              customerId,
                              order.id,
                              e.target.value as OrderStatus
                            )
                          }
                          className="rounded-md border px-2 py-1 text-[11px] outline-none"
                          style={{
                            backgroundColor: 'var(--oc-bg-input)',
                            borderColor: 'var(--oc-border-subtle)',
                            color: 'var(--oc-text-primary)',
                          }}
                        >
                          {STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {orderStatusLabel(locale, st)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                        {order.tracking || '—'}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-end font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                        {formatCurrency(order.total, order.currency, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
