import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Folder,
  MapPin,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
} from 'lucide-react';
import {
  channelLabel,
  formatCurrency,
  initialsOf,
  isRtlLocale,
  orderStatusLabel,
  t,
} from '../i18n';
import { formatDisplayDateTime, formatDisplayTime } from '../platformSync';
import { buildUnifiedProfile } from '../services/unifiedProfile';
import { useCustomerServiceStore } from '../store/useCustomerServiceStore';
import type { ChannelId, CustomerCustomField, CustomerRecord, OrderStatus } from '../types';
import { ChannelBadge } from './ChannelBadge';
import { Modal } from './Modal';

const ORDER_STATUSES: OrderStatus[] = ['processing', 'shipped', 'delivered', 'cancelled', 'returned'];
const ALL_CHANNELS: ChannelId[] = ['whatsapp', 'instagram', 'salla', 'store', 'email'];
const FIELD_TYPES: CustomerCustomField['type'][] = ['text', 'number', 'date', 'email', 'url'];

interface CustomerProfilePageProps {
  customer: CustomerRecord;
  compact?: boolean;
  exclusive?: boolean;
}

export const CustomerProfilePage: React.FC<CustomerProfilePageProps> = ({
  customer,
  compact = false,
  exclusive = false,
}) => {
  const {
    locale,
    timeFormat,
    importedChannels,
    conversations,
    folders,
    toggleCustomerInFolder,
    closeCustomerProfile,
    showAllCustomers,
    updateCustomer,
    deleteCustomer,
    addNote,
    deleteNote,
    addAddress,
    deleteAddress,
    addOrder,
    updateOrderStatus,
    deleteOrder,
    selectConversation,
    setActiveView,
  } = useCustomerServiceStore();

  const availableChannels = useMemo(() => {
    const imported = importedChannels
      .filter((ch) => ch.kind === 'channel')
      .map((ch) => ch.marketplaceId);
    return Array.from(new Set<string>([...imported, ...ALL_CHANNELS]));
  }, [importedChannels]);

  const profile = useMemo(
    () => buildUnifiedProfile(customer, conversations),
    [customer, conversations]
  );

  const customerConvs = useMemo(
    () => conversations.filter((c) => c.customerId === customer.id),
    [conversations, customer.id]
  );

  // Local inline forms
  const [noteText, setNoteText] = useState('');
  const [addrLabel, setAddrLabel] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [addrCity, setAddrCity] = useState(customer.city || '');
  const [orderItem, setOrderItem] = useState('');
  const [orderVariant, setOrderVariant] = useState('');
  const [orderTotal, setOrderTotal] = useState('');
  const [orderTracking, setOrderTracking] = useState('');
  const [channelType, setChannelType] = useState<ChannelId>('whatsapp');
  const [channelHandle, setChannelHandle] = useState('');

  // Custom fields inline form & editing
  const [cfLabel, setCfLabel] = useState('');
  const [cfValue, setCfValue] = useState('');
  const [cfType, setCfType] = useState<CustomerCustomField['type']>('text');
  const [editingCfId, setEditingCfId] = useState<string | null>(null);
  const [editingCfValue, setEditingCfValue] = useState('');

  // Edit customer modal
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: customer.name,
    phone: customer.phone,
    email: customer.email,
    city: customer.city,
    country: customer.country,
    language: customer.language || 'ar',
    timezone: customer.timezone || 'Africa/Cairo',
    joinedAt: customer.joinedAt || '',
    tier: customer.tier,
    tags: customer.tags.join(', '),
  });

  const openEdit = () => {
    setEditForm({
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      city: customer.city,
      country: customer.country,
      language: customer.language || 'ar',
      timezone: customer.timezone || 'Africa/Cairo',
      joinedAt: customer.joinedAt || '',
      tier: customer.tier,
      tags: customer.tags.join(', '),
    });
    setEditOpen(true);
  };

  const BackIcon = isRtlLocale(locale) ? ArrowRight : ArrowLeft;
  const customFields = customer.customFields ?? [];

  return (
    <div
      className={`mx-auto flex w-full flex-col gap-5 ${
        compact ? 'px-3 py-4' : 'max-w-6xl px-4 py-6 md:px-8'
      }`}
    >
      {/* Exclusive Conversation Scope Banner */}
      {exclusive && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs"
          style={{
            backgroundColor: 'var(--oc-accent-soft)',
            borderColor: 'var(--oc-accent-border)',
            color: 'var(--oc-accent-bright)',
          }}
        >
          <span className="font-medium">{t(locale, 'profile.exclusiveBadge')}</span>
          <button
            type="button"
            onClick={showAllCustomers}
            className="rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-accent-border)',
              color: 'var(--oc-text-primary)',
            }}
          >
            {t(locale, 'profile.showAllCustomers')}
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {!compact && (
            <button
              type="button"
              onClick={closeCustomerProfile}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
              color: 'var(--oc-text-secondary)',
            }}
              title={t(locale, 'common.back')}
            >
              <BackIcon className="h-4 w-4" />
            </button>
          )}
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
            style={{ backgroundColor: customer.color || '#14866d' }}
          >
            {initialsOf(customer.name)}
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
              {customer.name}
            </h1>
            <p className="truncate text-xs" style={{ color: 'var(--oc-text-muted)' }}>
              {[customer.city, customer.country, customer.phone || customer.email]
                .filter(Boolean)
                .join(' · ') || t(locale, 'profile.title')}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={openEdit}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
              color: 'var(--oc-text-primary)',
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>{t(locale, 'common.edit')}</span>
          </button>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium text-red-400"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{t(locale, 'common.delete')}</span>
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <div
        className="grid grid-cols-2 divide-y rounded-2xl border md:grid-cols-4 md:divide-x md:divide-y-0 md:rtl:divide-x-reverse"
        style={{
          backgroundColor: 'var(--oc-bg-panel)',
          borderColor: 'var(--oc-border-subtle)',
        }}
      >
        {[
          { label: t(locale, 'profile.metrics.orders'), value: String(profile.metrics.totalOrders) },
          { label: t(locale, 'profile.metrics.open'), value: String(profile.metrics.openOrders) },
          {
            label: t(locale, 'profile.metrics.value'),
            value: formatCurrency(profile.metrics.totalValue, 'EGP', locale),
          },
          {
            label: t(locale, 'profile.metrics.completeness'),
            value: `${profile.metrics.completeness}%`,
          },
        ].map((metric) => (
          <div
            key={metric.label}
            className="flex flex-col gap-1 px-5 py-4"
            style={{ borderColor: 'var(--oc-border-subtle)' }}
          >
            <span className="text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
              {metric.label}
            </span>
            <span
              className="tabular-nums text-xl font-semibold"
              style={{ color: 'var(--oc-text-primary)' }}
            >
              {metric.value}
            </span>
          </div>
        ))}
      </div>

      {/* Completeness Bar */}
      <div
        className="h-1.5 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: 'var(--oc-bg-elevated)' }}
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${profile.metrics.completeness}%`,
            backgroundColor: 'var(--oc-accent)',
          }}
        />
      </div>

      {/* Two-column layout (collapses cleanly in compact dock mode) */}
      <div className={`grid gap-5 ${compact ? 'grid-cols-1' : 'lg:grid-cols-3'}`}>
        {/* Left Column: Identity, Custom Fields, Channels, Consents, Addresses */}
        <div className={`flex flex-col gap-5 ${compact ? '' : 'lg:col-span-1'}`}>
          {/* Identity */}
          <section
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            <h2 className="mb-3 text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
              {t(locale, 'profile.identity')}
            </h2>
            <dl className="flex flex-col gap-2 text-xs">
              {[
                [t(locale, 'customers.field.phone'), customer.phone || '—'],
                [t(locale, 'customers.field.email'), customer.email || '—'],
                [t(locale, 'customers.field.city'), customer.city || '—'],
                [t(locale, 'customers.field.country'), customer.country || '—'],
                [t(locale, 'customers.field.language'), customer.language || '—'],
                [t(locale, 'customers.field.timezone'), customer.timezone || '—'],
                [t(locale, 'customers.field.joinedAt'), customer.joinedAt || '—'],
                [t(locale, 'customers.field.tier'), customer.tier || '—'],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-2">
                  <dt style={{ color: 'var(--oc-text-muted)' }}>{k}</dt>
                  <dd className="tabular-nums truncate font-medium" style={{ color: 'var(--oc-text-primary)' }}>
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
            {customer.tags.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5 border-t pt-3" style={{ borderColor: 'var(--oc-border-subtle)' }}>
                {customer.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border px-2 py-0.5 text-[11px]"
                    style={{
                      backgroundColor: 'var(--oc-bg-canvas)',
                      borderColor: 'var(--oc-border-subtle)',
                      color: 'var(--oc-text-secondary)',
                    }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Folders Membership */}
          {folders.length > 0 && (
            <section
              className="rounded-2xl border p-5"
              style={{
                backgroundColor: 'var(--oc-bg-panel)',
                borderColor: 'var(--oc-border-subtle)',
              }}
            >
              <div className="mb-3 flex items-center gap-2">
                <Folder className="h-4 w-4" style={{ color: 'var(--oc-accent-bright)' }} />
                <h2 className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                  {t(locale, 'folders.assignToFolders')}
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {folders.map((folder) => {
                  const inFolder = folder.customerIds.includes(customer.id);
                  return (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => void toggleCustomerInFolder(folder.id, customer.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors"
                      style={{
                        backgroundColor: inFolder ? 'var(--oc-accent-soft)' : 'var(--oc-bg-canvas)',
                        borderColor: inFolder ? 'var(--oc-accent-border)' : 'var(--oc-border-subtle)',
                        color: inFolder ? 'var(--oc-accent-bright)' : 'var(--oc-text-secondary)',
                      }}
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: folder.color || '#14866d' }}
                      />
                      <span>{folder.name}</span>
                      {inFolder && <Check className="h-3 w-3 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Custom Fields (add / edit inline / delete) */}
          <section
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            <h2 className="mb-3 text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
              {t(locale, 'profile.customFields')}
            </h2>

            {customFields.length === 0 ? (
              <p className="mb-3 text-xs" style={{ color: 'var(--oc-text-muted)' }}>
                {t(locale, 'profile.noCustomFields')}
              </p>
            ) : (
              <div className="mb-3 flex flex-col gap-2">
                {customFields.map((field) => {
                  const isEditing = editingCfId === field.id;
                  return (
                    <div
                      key={field.id}
                      className="flex flex-col gap-1.5 rounded-lg border px-3 py-2 text-xs"
                      style={{
                        backgroundColor: 'var(--oc-bg-canvas)',
                        borderColor: 'var(--oc-border-subtle)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold" style={{ color: 'var(--oc-text-secondary)' }}>
                          {field.label}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditing) {
                                setEditingCfId(null);
                              } else {
                                setEditingCfId(field.id);
                                setEditingCfValue(field.value);
                              }
                            }}
                            className="p-1 opacity-75 hover:opacity-100"
                            style={{ color: 'var(--oc-text-secondary)' }}
                            title={t(locale, 'common.edit')}
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void updateCustomer(customer.id, {
                                customFields: customFields.filter((f) => f.id !== field.id),
                              })
                            }
                            className="p-1 text-red-400 hover:opacity-80"
                            title={t(locale, 'common.delete')}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                            value={editingCfValue}
                            onChange={(e) => setEditingCfValue(e.target.value)}
                            className="min-w-0 flex-1 rounded-md border px-2 py-1 text-xs outline-none"
                            style={{
                              backgroundColor: 'var(--oc-bg-input)',
                              borderColor: 'var(--oc-border-subtle)',
                              color: 'var(--oc-text-primary)',
                            }}
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              await updateCustomer(customer.id, {
                                customFields: customFields.map((f) =>
                                  f.id === field.id ? { ...f, value: editingCfValue } : f
                                ),
                              });
                              setEditingCfId(null);
                            }}
                            className="rounded-md px-2.5 py-1 text-[11px] font-medium text-white"
                            style={{ backgroundColor: 'var(--oc-accent)' }}
                          >
                            {t(locale, 'common.save')}
                          </button>
                        </div>
                      ) : (
                        <span className="break-words font-medium" style={{ color: 'var(--oc-text-primary)' }}>
                          {field.value || '—'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!cfLabel.trim()) return;
                const nextField: CustomerCustomField = {
                  id: `cf-${Date.now().toString(36)}`,
                  key: cfLabel
                    .trim()
                    .toLowerCase()
                    .replace(/\s+/g, '_')
                    .replace(/[^a-z0-9_\u0600-\u06ff-]/g, ''),
                  label: cfLabel.trim(),
                  value: cfValue.trim(),
                  type: cfType,
                };
                const updated = await updateCustomer(customer.id, {
                  customFields: [...customFields, nextField],
                });
                if (updated) {
                  setCfLabel('');
                  setCfValue('');
                  setCfType('text');
                }
              }}
              className="flex flex-col gap-2 border-t pt-3"
              style={{ borderColor: 'var(--oc-border-subtle)' }}
            >
              <input
                type="text"
                value={cfLabel}
                onChange={(e) => setCfLabel(e.target.value)}
                placeholder={t(locale, 'profile.fieldLabelPlaceholder')}
                className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              />
              <div className="flex gap-1.5">
                <select
                  value={cfType}
                  onChange={(e) => setCfType(e.target.value as CustomerCustomField['type'])}
                  className="rounded-lg border px-2 py-1.5 text-[11px] outline-none"
                  style={{
                    backgroundColor: 'var(--oc-bg-input)',
                    borderColor: 'var(--oc-border-subtle)',
                    color: 'var(--oc-text-primary)',
                  }}
                >
                  {FIELD_TYPES.map((ft) => (
                    <option key={ft} value={ft}>
                      {t(locale, `profile.fieldType.${ft}`)}
                    </option>
                  ))}
                </select>
                <input
                  type={cfType === 'number' ? 'number' : cfType === 'date' ? 'date' : 'text'}
                  value={cfValue}
                  onChange={(e) => setCfValue(e.target.value)}
                  placeholder={t(locale, 'profile.fieldValuePlaceholder')}
                  className="min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--oc-bg-input)',
                    borderColor: 'var(--oc-border-subtle)',
                    color: 'var(--oc-text-primary)',
                  }}
                />
              </div>
              <button
                type="submit"
                disabled={!cfLabel.trim()}
                className="inline-flex items-center justify-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--oc-bg-elevated)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t(locale, 'profile.addCustomField')}</span>
              </button>
            </form>
          </section>

          {/* Linked Channels */}
          <section
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            <h2 className="mb-3 text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
              {t(locale, 'profile.channels')}
            </h2>
            {customer.channels.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--oc-text-muted)' }}>
                {t(locale, 'profile.noChannels')}
              </p>
            ) : (
              <div className="mb-3 flex flex-col gap-2">
                {customer.channels.map((ch) => (
                  <div
                    key={ch.id}
                    className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
                    style={{
                      backgroundColor: 'var(--oc-bg-canvas)',
                      borderColor: 'var(--oc-border-subtle)',
                    }}
                  >
                    <ChannelBadge channel={ch.channel} locale={locale} compact />
                    <span className="truncate font-mono text-[11px]" style={{ color: 'var(--oc-text-secondary)' }}>
                      {ch.handle}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!channelHandle.trim()) return;
                await updateCustomer(customer.id, {
                  channels: [
                    ...customer.channels,
                    { id: `ch-${Date.now()}`, channel: channelType, handle: channelHandle.trim() },
                  ],
                });
                setChannelHandle('');
              }}
              className="mt-2 flex flex-col gap-2"
            >
              <div className="flex gap-1.5">
                <select
                  value={channelType}
                  onChange={(e) => setChannelType(e.target.value as ChannelId)}
                  className="rounded-lg border px-2 py-1.5 text-[11px] outline-none"
                  style={{
                    backgroundColor: 'var(--oc-bg-input)',
                    borderColor: 'var(--oc-border-subtle)',
                    color: 'var(--oc-text-primary)',
                  }}
                >
                  {availableChannels.map((ch) => (
                    <option key={ch} value={ch}>
                      {channelLabel(locale, ch)}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={channelHandle}
                  onChange={(e) => setChannelHandle(e.target.value)}
                  placeholder="@handle / +20..."
                  className="min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-[11px] outline-none"
                  style={{
                    backgroundColor: 'var(--oc-bg-input)',
                    borderColor: 'var(--oc-border-subtle)',
                    color: 'var(--oc-text-primary)',
                  }}
                />
              </div>
              <button
                type="submit"
                className="self-end rounded-lg border px-3 py-1.5 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--oc-bg-elevated)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              >
                {t(locale, 'profile.addChannel')}
              </button>
            </form>
          </section>

          {/* Consents */}
          <section
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            <h2 className="mb-3 text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
              {t(locale, 'profile.consents')}
            </h2>
            <div className="flex flex-col gap-2.5 text-xs">
              {(['marketing', 'whatsapp', 'email'] as const).map((key) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between gap-2"
                  style={{ color: 'var(--oc-text-secondary)' }}
                >
                  <span>{t(locale, `profile.consent.${key}`)}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(customer.consents?.[key])}
                    onChange={(e) =>
                      void updateCustomer(customer.id, {
                        consents: {
                          ...customer.consents,
                          [key]: e.target.checked,
                        },
                      })
                    }
                    className="h-4 w-4 accent-teal-600"
                  />
                </label>
              ))}
            </div>
          </section>

          {/* Addresses */}
          <section
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            <div className="mb-3 flex items-center gap-2">
              <MapPin className="h-4 w-4" style={{ color: 'var(--oc-accent-bright)' }} />
              <h2 className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                {t(locale, 'profile.addresses')}
              </h2>
            </div>
            {customer.addresses.length === 0 ? (
              <p className="mb-3 text-xs" style={{ color: 'var(--oc-text-muted)' }}>
                {t(locale, 'profile.noAddresses')}
              </p>
            ) : (
              <div className="mb-3 flex flex-col gap-2">
                {customer.addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
                    style={{
                      backgroundColor: 'var(--oc-bg-canvas)',
                      borderColor: 'var(--oc-border-subtle)',
                    }}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                        {addr.label}
                      </p>
                      <p className="mt-0.5 text-[11px]" style={{ color: 'var(--oc-text-secondary)' }}>
                        {addr.line} {addr.city ? `— ${addr.city}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteAddress(customer.id, addr.id)}
                      className="shrink-0 p-1 text-red-400 hover:opacity-80"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!addrLine.trim()) return;
                const ok = await addAddress(customer.id, {
                  label: addrLabel.trim() || 'Home',
                  line: addrLine.trim(),
                  city: addrCity.trim(),
                });
                if (ok) {
                  setAddrLabel('');
                  setAddrLine('');
                }
              }}
              className="flex flex-col gap-2"
            >
              <input
                type="text"
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                placeholder={t(locale, 'profile.addressLabel')}
                className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              />
              <input
                type="text"
                value={addrLine}
                onChange={(e) => setAddrLine(e.target.value)}
                placeholder={t(locale, 'profile.addressLine')}
                className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              />
              <input
                type="text"
                value={addrCity}
                onChange={(e) => setAddrCity(e.target.value)}
                placeholder={t(locale, 'profile.addressCity')}
                className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--oc-bg-elevated)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t(locale, 'profile.addAddress')}</span>
              </button>
            </form>
          </section>
        </div>

        {/* Right 2 Columns: Orders, Notes, Conversations, Timeline */}
        <div className={`flex flex-col gap-5 ${compact ? '' : 'lg:col-span-2'}`}>
          {/* Orders */}
          <section
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            <div className="mb-4 flex items-center gap-2">
              <Package className="h-4 w-4" style={{ color: 'var(--oc-accent-bright)' }} />
              <h2 className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                {t(locale, 'profile.orders')}
              </h2>
            </div>

            {customer.orders.length === 0 ? (
              <p className="mb-4 text-xs" style={{ color: 'var(--oc-text-muted)' }}>
                {t(locale, 'profile.noOrders')}
              </p>
            ) : (
              <div className="mb-4 overflow-x-auto">
                <table className="w-full text-start text-xs">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--oc-border-subtle)', color: 'var(--oc-text-muted)' }}>
                      <th className="py-2 text-start font-medium">#</th>
                      <th className="py-2 text-start font-medium">{t(locale, 'orders.colItems')}</th>
                      <th className="py-2 text-start font-medium">{t(locale, 'orders.colStatus')}</th>
                      <th className="py-2 text-end font-medium">{t(locale, 'orders.colTotal')}</th>
                      <th className="py-2 text-end font-medium" />
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--oc-border-subtle)' }}>
                    {customer.orders.map((order) => (
                      <tr key={order.id}>
                        <td className="py-2.5 font-mono" style={{ color: 'var(--oc-accent-bright)' }}>
                          #{order.id}
                        </td>
                        <td className="py-2.5" style={{ color: 'var(--oc-text-primary)' }}>
                          {order.items.map((i) => i.name).join(', ')}
                          {order.tracking && (
                            <span className="ms-2 font-mono text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>
                              {order.tracking}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5">
                          <select
                            value={order.status}
                            onChange={(e) =>
                              void updateOrderStatus(
                                customer.id,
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
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {orderStatusLabel(locale, st)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="tabular-nums py-2.5 text-end font-medium" style={{ color: 'var(--oc-text-primary)' }}>
                          {formatCurrency(order.total, order.currency, locale)}
                        </td>
                        <td className="py-2.5 text-end">
                          <button
                            type="button"
                            onClick={() => void deleteOrder(customer.id, order.id)}
                            className="p-1 text-red-400 hover:opacity-80"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!orderItem.trim()) return;
                const ok = await addOrder(customer.id, {
                  itemName: orderItem.trim(),
                  variant: orderVariant.trim(),
                  total: Number(orderTotal) || 0,
                  tracking: orderTracking.trim() || null,
                });
                if (ok) {
                  setOrderItem('');
                  setOrderVariant('');
                  setOrderTotal('');
                  setOrderTracking('');
                }
              }}
              className="grid gap-2 border-t pt-4 sm:grid-cols-4"
              style={{ borderColor: 'var(--oc-border-subtle)' }}
            >
              <input
                type="text"
                value={orderItem}
                onChange={(e) => setOrderItem(e.target.value)}
                placeholder={t(locale, 'profile.orderItem')}
                className="rounded-lg border px-2.5 py-1.5 text-xs outline-none sm:col-span-2"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              />
              <input
                type="text"
                value={orderVariant}
                onChange={(e) => setOrderVariant(e.target.value)}
                placeholder={t(locale, 'profile.orderVariant')}
                className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              />
              <input
                type="number"
                min="0"
                step="any"
                value={orderTotal}
                onChange={(e) => setOrderTotal(e.target.value)}
                placeholder={t(locale, 'profile.orderTotal')}
                className="tabular-nums rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              />
              <input
                type="text"
                value={orderTracking}
                onChange={(e) => setOrderTracking(e.target.value)}
                placeholder={t(locale, 'profile.orderTracking')}
                className="rounded-lg border px-2.5 py-1.5 text-xs outline-none sm:col-span-3"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-white"
                style={{ backgroundColor: 'var(--oc-accent)' }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t(locale, 'profile.addOrder')}</span>
              </button>
            </form>
          </section>

          {/* Notes */}
          <section
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            <div className="mb-3 flex items-center gap-2">
              <StickyNote className="h-4 w-4 text-amber-500" />
              <h2 className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                {t(locale, 'profile.notes')}
              </h2>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!noteText.trim()) return;
                const ok = await addNote(customer.id, noteText.trim());
                if (ok) setNoteText('');
              }}
              className="mb-4 flex gap-2"
            >
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder={t(locale, 'profile.notePlaceholder')}
                className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg px-4 py-2 text-xs font-medium text-white"
                style={{ backgroundColor: 'var(--oc-accent)' }}
              >
                {t(locale, 'profile.addNote')}
              </button>
            </form>

            {customer.notes.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--oc-text-muted)' }}>
                {t(locale, 'profile.noNotes')}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {customer.notes.map((note) => (
                  <div
                    key={note.id}
                    className="flex items-start justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs"
                    style={{
                      backgroundColor: 'var(--oc-bg-canvas)',
                      borderColor: 'var(--oc-border-subtle)',
                    }}
                  >
                    <div className="min-w-0">
                      <p className="leading-relaxed" style={{ color: 'var(--oc-text-primary)' }}>
                        {note.text}
                      </p>
                      <span className="tabular-nums mt-1 block text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>
                        {note.author} · {formatDisplayDateTime(note.at, locale, timeFormat)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteNote(customer.id, note.id)}
                      className="shrink-0 p-1 text-red-400 hover:opacity-80"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Linked Conversations */}
          {customerConvs.length > 0 && (
            <section
              className="rounded-2xl border p-5"
              style={{
                backgroundColor: 'var(--oc-bg-panel)',
                borderColor: 'var(--oc-border-subtle)',
              }}
            >
              <div className="mb-3 flex items-center gap-2">
                <MessageSquare className="h-4 w-4" style={{ color: 'var(--oc-accent-bright)' }} />
                <h2 className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                  {t(locale, 'profile.conversations')}
                </h2>
              </div>
              <div className="flex flex-col gap-2">
                {customerConvs.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      selectConversation(conv.id);
                      setActiveView('inbox');
                    }}
                    className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-start text-xs transition-colors"
                    style={{
                      backgroundColor: 'var(--oc-bg-canvas)',
                      borderColor: 'var(--oc-border-subtle)',
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <ChannelBadge channel={conv.channel} locale={locale} compact />
                      <p className="mt-1 truncate" style={{ color: 'var(--oc-text-primary)' }}>
                        {conv.preview || '—'}
                      </p>
                    </div>
                    <span className="tabular-nums shrink-0 text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>
                      {formatDisplayTime(conv.lastActivity, locale, timeFormat)}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Timeline */}
          <section
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            <div className="mb-3 flex items-center gap-2">
              <Clock className="h-4 w-4" style={{ color: 'var(--oc-text-muted)' }} />
              <h2 className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                {t(locale, 'profile.timeline')}
              </h2>
            </div>
            {profile.timeline.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--oc-text-muted)' }}>
                {t(locale, 'profile.noTimeline')}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {profile.timeline.map((item, idx) => (
                  <div
                    key={item.id ?? `${item.type}-${idx}`}
                    className="flex items-center justify-between gap-3 border-b pb-2 text-xs last:border-b-0 last:pb-0"
                    style={{ borderColor: 'var(--oc-border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <span className="font-medium" style={{ color: 'var(--oc-text-primary)' }}>
                        {item.detail || item.title}
                      </span>
                    </div>
                    <span className="tabular-nums shrink-0 text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>
                      {formatDisplayDateTime(item.at, locale, timeFormat)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal
        open={editOpen}
        title={t(locale, 'customers.editTitle')}
        onClose={() => setEditOpen(false)}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!editForm.name.trim()) return;
            await updateCustomer(customer.id, {
              name: editForm.name.trim(),
              phone: editForm.phone.trim(),
              email: editForm.email.trim(),
              city: editForm.city.trim(),
              country: editForm.country.trim(),
              language: editForm.language.trim(),
              timezone: editForm.timezone.trim(),
              joinedAt: editForm.joinedAt.trim(),
              tier: editForm.tier.trim(),
              tags: editForm.tags
                .split(/[,،]/)
                .map((s) => s.trim())
                .filter(Boolean),
            });
            setEditOpen(false);
          }}
          className="grid gap-3 sm:grid-cols-2"
        >
          {(
            [
              ['name', 'customers.field.name', true],
              ['phone', 'customers.field.phone', false],
              ['email', 'customers.field.email', false],
              ['city', 'customers.field.city', false],
              ['country', 'customers.field.country', false],
              ['language', 'customers.field.language', false],
              ['timezone', 'customers.field.timezone', false],
              ['joinedAt', 'customers.field.joinedAt', false],
              ['tier', 'customers.field.tier', false],
              ['tags', 'customers.field.tags', true],
            ] as const
          ).map(([field, labelKey, full]) => (
            <label key={field} className={`flex flex-col gap-1 text-xs ${full ? 'sm:col-span-2' : ''}`}>
              <span style={{ color: 'var(--oc-text-secondary)' }}>{t(locale, labelKey)}</span>
              <input
                type={field === 'joinedAt' ? 'date' : field === 'email' ? 'email' : 'text'}
                value={editForm[field]}
                onChange={(e) => setEditForm((prev) => ({ ...prev, [field]: e.target.value }))}
                className="rounded-lg border px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              />
            </label>
          ))}
          <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="rounded-lg border px-3.5 py-2 text-xs font-medium"
              style={{ borderColor: 'var(--oc-border-subtle)', color: 'var(--oc-text-secondary)' }}
            >
              {t(locale, 'common.cancel')}
            </button>
            <button
              type="submit"
              className="rounded-lg px-4 py-2 text-xs font-medium text-white"
              style={{ backgroundColor: 'var(--oc-accent)' }}
            >
              {t(locale, 'common.save')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal
        open={deleteOpen}
        title={t(locale, 'common.delete')}
        onClose={() => setDeleteOpen(false)}
        maxWidthClass="max-w-sm"
      >
        <p className="text-xs leading-relaxed" style={{ color: 'var(--oc-text-secondary)' }}>
          {t(locale, 'customers.deleteConfirm')}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setDeleteOpen(false)}
            className="rounded-lg border px-3.5 py-2 text-xs font-medium"
            style={{ borderColor: 'var(--oc-border-subtle)', color: 'var(--oc-text-secondary)' }}
          >
            {t(locale, 'common.cancel')}
          </button>
          <button
            type="button"
            onClick={async () => {
              await deleteCustomer(customer.id);
              setDeleteOpen(false);
            }}
            className="rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white"
          >
            {t(locale, 'common.confirmDelete')}
          </button>
        </div>
      </Modal>
    </div>
  );
};
