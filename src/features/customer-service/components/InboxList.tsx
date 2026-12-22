import React, { useMemo, useState } from 'react';
import { Folder, Inbox, Plus, Search, Settings2, SlidersHorizontal } from 'lucide-react';
import { channelLabel, convStatusLabel, initialsOf, t } from '../i18n';
import { formatDisplayTime } from '../platformSync';
import { useCustomerServiceStore } from '../store/useCustomerServiceStore';
import type { ChannelId, ConversationStatus, CustomerFolder } from '../types';
import { ChannelBadge } from './ChannelBadge';
import { FolderModal } from './FolderModal';
import { Modal } from './Modal';

interface InboxListProps {
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}

const DEFAULT_CHANNELS: ChannelId[] = ['whatsapp', 'instagram', 'telegram', 'email', 'webchat'];
const ALL_STATUSES: ConversationStatus[] = ['open', 'pending', 'resolved', 'escalated'];

const STATUS_DOT: Record<ConversationStatus, string> = {
  open: '#16a34a',
  pending: '#d97706',
  resolved: '#64748b',
  escalated: '#dc2626',
};

export const InboxList: React.FC<InboxListProps> = ({ searchInputRef }) => {
  const {
    locale,
    timeFormat,
    customers,
    conversations,
    importedChannels,
    folders,
    folderSettings,
    activeFolderId,
    setActiveFolderId,
    selectedConversationId,
    selectConversation,
    createConversation,
  } = useCustomerServiceStore();

  const availableChannels = useMemo(() => {
    const imported = importedChannels
      .filter((ch) => ch.kind === 'channel')
      .map((ch) => ch.marketplaceId);
    return Array.from(new Set<string>([...imported, ...DEFAULT_CHANNELS]));
  }, [importedChannels]);

  const [query, setQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ConversationStatus>('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<CustomerFolder | null>(null);

  const [newOpen, setNewOpen] = useState(false);
  const [customerMode, setCustomerMode] = useState<'new' | 'existing'>('new');
  const [selectedExistingId, setSelectedExistingId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [channel, setChannel] = useState<ChannelId>(availableChannels[0] || 'whatsapp');
  const [firstMessage, setFirstMessage] = useState('');
  const [origin, setOrigin] = useState<'customer' | 'agent'>('customer');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const customerMap = useMemo(() => {
    const map = new Map<string, (typeof customers)[number]>();
    for (const c of customers) map.set(c.id, c);
    return map;
  }, [customers]);

  const folderStats = useMemo(() => {
    const unreadByCustomer = new Map<string, number>();
    for (const conv of conversations) {
      if ((conv.unread || 0) > 0) {
        unreadByCustomer.set(
          conv.customerId,
          (unreadByCustomer.get(conv.customerId) || 0) + (conv.unread || 0)
        );
      }
    }
    const map = new Map<string, { memberCount: number; unreadCount: number }>();
    for (const folder of folders) {
      const uniqueIds = new Set(folder.customerIds);
      let unreadCount = 0;
      for (const cid of uniqueIds) {
        unreadCount += unreadByCustomer.get(cid) || 0;
      }
      map.set(folder.id, { memberCount: uniqueIds.size, unreadCount });
    }
    return map;
  }, [folders, conversations]);

  const activeFolder = useMemo(
    () => (activeFolderId ? folders.find((f) => f.id === activeFolderId) ?? null : null),
    [folders, activeFolderId]
  );

  const activeFolderMembers = useMemo(
    () => (activeFolder ? new Set(activeFolder.customerIds) : null),
    [activeFolder]
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (activeFolderMembers && !activeFolderMembers.has(conv.customerId)) return false;
      if (channelFilter !== 'all' && conv.channel !== channelFilter) return false;
      if (statusFilter !== 'all' && conv.status !== statusFilter) return false;
      if (unreadOnly && (conv.unread || 0) <= 0) return false;
      if (!needle) return true;
      const customer = customerMap.get(conv.customerId);
      const haystack = [
        customer?.name ?? '',
        customer?.phone ?? '',
        customer?.email ?? '',
        conv.preview ?? '',
        conv.channel,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [conversations, customerMap, activeFolderMembers, query, channelFilter, statusFilter, unreadOnly]);

  const resetModal = () => {
    setCustomerName('');
    setPhone('');
    setEmail('');
    setFirstMessage('');
    setFormError('');
    setOrigin('customer');
    setChannel(availableChannels[0] || 'whatsapp');
    setCustomerMode(customers.length > 0 ? 'existing' : 'new');
    setSelectedExistingId(customers[0]?.id ?? '');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (customerMode === 'new' && !customerName.trim()) {
      setFormError(t(locale, 'customers.validationName'));
      return;
    }
    if (customerMode === 'existing' && !selectedExistingId) {
      setFormError(t(locale, 'customers.validationName'));
      return;
    }
    setSubmitting(true);
    const created = await createConversation({
      ...(customerMode === 'existing'
        ? { customerId: selectedExistingId }
        : {
            customerName: customerName.trim(),
            phone: phone.trim(),
            email: email.trim(),
          }),
      channel,
      initialMessage: firstMessage.trim(),
      initialType: origin,
    });
    setSubmitting(false);
    if (created) {
      setNewOpen(false);
    }
  };

  return (
    <aside
      className="flex h-full min-h-0 w-full flex-1 flex-col"
      style={{
        backgroundColor: 'var(--oc-bg-panel)',
      }}
    >
      <div
        className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3"
        style={{ borderColor: 'var(--oc-border-subtle)' }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <h2
            className="truncate text-sm font-semibold"
            style={{ color: 'var(--oc-text-primary)' }}
          >
            {t(locale, 'inbox.title')}
          </h2>
          <span className="tabular-nums text-xs" style={{ color: 'var(--oc-text-muted)' }}>
            {filtered.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            resetModal();
            setNewOpen(true);
          }}
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-white"
          style={{ backgroundColor: 'var(--oc-accent)' }}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t(locale, 'inbox.newConversation')}</span>
        </button>
      </div>

      <div
        className="flex shrink-0 flex-col gap-2 border-b px-3 py-2.5"
        style={{ borderColor: 'var(--oc-border-subtle)' }}
      >
        <div className="flex items-center gap-1.5">
          <div
            className="flex flex-1 items-center gap-2 rounded-lg border px-2.5 py-1.5"
            style={{
              backgroundColor: 'var(--oc-bg-input)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            <Search className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--oc-text-muted)' }} />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(locale, 'inbox.searchPlaceholder')}
              className="w-full min-w-0 bg-transparent text-xs outline-none"
              style={{ color: 'var(--oc-text-primary)' }}
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors"
            style={{
              backgroundColor: showFilters ? 'var(--oc-accent-soft)' : 'var(--oc-bg-input)',
              borderColor: showFilters ? 'var(--oc-accent-border)' : 'var(--oc-border-subtle)',
              color: showFilters ? 'var(--oc-accent-bright)' : 'var(--oc-text-secondary)',
            }}
            aria-label="Filters"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>

        {showFilters && (
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="rounded-lg border px-2 py-1.5 text-[11px] outline-none"
              style={{
                backgroundColor: 'var(--oc-bg-input)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-primary)',
              }}
            >
              <option value="all">{t(locale, 'common.all')} — {t(locale, 'inbox.channel')}</option>
              {availableChannels.map((ch) => (
                <option key={ch} value={ch}>
                  {channelLabel(locale, ch)}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ConversationStatus)}
              className="rounded-lg border px-2 py-1.5 text-[11px] outline-none"
              style={{
                backgroundColor: 'var(--oc-bg-input)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-primary)',
              }}
            >
              <option value="all">{t(locale, 'common.all')}</option>
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {convStatusLabel(locale, st)}
                </option>
              ))}
            </select>

            <label
              className="col-span-2 flex cursor-pointer items-center gap-2 px-1 pt-0.5 text-[11px]"
              style={{ color: 'var(--oc-text-secondary)' }}
            >
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => setUnreadOnly(e.target.checked)}
                className="accent-teal-600"
              />
              <span>{t(locale, 'inbox.filterUnread')}</span>
            </label>
          </div>
        )}
      </div>

      {/* Customer Folders strip */}
      <div
        className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b px-3 py-2"
        style={{ borderColor: 'var(--oc-border-subtle)' }}
      >
        <button
          type="button"
          onClick={() => setActiveFolderId(null)}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors"
          style={{
            backgroundColor: !activeFolderId ? 'var(--oc-accent-soft)' : 'var(--oc-bg-elevated)',
            borderColor: !activeFolderId ? 'var(--oc-accent-border)' : 'var(--oc-border-subtle)',
            color: !activeFolderId ? 'var(--oc-accent-bright)' : 'var(--oc-text-secondary)',
          }}
        >
          <span>{t(locale, 'folders.all')}</span>
        </button>

        {folders.map((folder) => {
          const stats = folderStats.get(folder.id) ?? {
            memberCount: folder.customerIds.length,
            unreadCount: 0,
          };
          const showCount = folder.showCount ?? folderSettings.showContactCount;
          const showGlow = folder.showUnreadGlow ?? folderSettings.showUnreadGlow;
          const isGlowing = showGlow && stats.unreadCount > 0;
          const isActive = activeFolderId === folder.id;

          return (
            <div
              key={folder.id}
              className={`group inline-flex shrink-0 items-center rounded-lg border transition-all ${
                isGlowing ? 'oc-folder-glow' : ''
              }`}
              style={{
                backgroundColor: isActive ? 'var(--oc-accent-soft)' : 'var(--oc-bg-elevated)',
                borderColor: isGlowing
                  ? 'var(--oc-accent-bright)'
                  : isActive
                    ? 'var(--oc-accent-border)'
                    : 'var(--oc-border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => setActiveFolderId(isActive ? null : folder.id)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1 text-[11px] font-medium"
                style={{
                  color: isActive ? 'var(--oc-accent-bright)' : 'var(--oc-text-primary)',
                }}
              >
                <span className="relative flex items-center">
                  <Folder className="h-3.5 w-3.5" style={{ color: folder.color || '#14866d' }} />
                  {isGlowing && (
                    <span
                      className="absolute -end-0.5 -top-0.5 h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: 'var(--oc-accent-bright)' }}
                    />
                  )}
                </span>
                <span className="max-w-[110px] truncate">{folder.name}</span>
                {showCount && (
                  <span
                    className="tabular-nums rounded px-1 py-0.25 text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--oc-bg-canvas)',
                      color: 'var(--oc-text-secondary)',
                    }}
                  >
                    {stats.memberCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingFolder(folder);
                  setFolderModalOpen(true);
                }}
                className={`pe-1.5 text-[10px] transition-opacity ${
                  isActive ? 'opacity-75 hover:opacity-100' : 'hidden group-hover:inline-flex opacity-60 hover:opacity-100'
                }`}
                style={{ color: 'var(--oc-text-secondary)' }}
                title={t(locale, 'folders.editTitle')}
                aria-label={t(locale, 'folders.editTitle')}
              >
                <Settings2 className="h-3 w-3" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => {
            setEditingFolder(null);
            setFolderModalOpen(true);
          }}
          className="inline-flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-lg border border-dashed transition-colors hover:opacity-100"
          style={{
            borderColor: 'var(--oc-border-strong)',
            color: 'var(--oc-text-muted)',
          }}
          title={t(locale, 'folders.create')}
          aria-label={t(locale, 'folders.create')}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {conversations.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center">
            <div
              className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: 'var(--oc-bg-elevated)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-muted)',
              }}
            >
              <Inbox className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
              {t(locale, 'inbox.emptyTitle')}
            </p>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--oc-text-muted)' }}>
              {t(locale, 'inbox.emptyBody')}
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs" style={{ color: 'var(--oc-text-muted)' }}>
            {activeFolder ? t(locale, 'folders.noFolderMatches') : t(locale, 'inbox.noMatches')}
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--oc-border-subtle)' }}>
            {filtered.map((conv) => {
              const customer = customerMap.get(conv.customerId);
              const isSelected = conv.id === selectedConversationId;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => selectConversation(conv.id)}
                  className="flex w-full items-start gap-3 px-4 py-3 text-start transition-colors"
                  style={{
                    backgroundColor: isSelected ? 'var(--oc-accent-soft)' : 'transparent',
                    borderColor: 'var(--oc-border-subtle)',
                  }}
                >
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                    style={{ backgroundColor: customer?.color || '#14866d' }}
                  >
                    {initialsOf(customer?.name || '?')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="truncate text-xs font-semibold"
                        style={{ color: 'var(--oc-text-primary)' }}
                      >
                        {customer?.name || '—'}
                      </span>
                      <span
                        className="tabular-nums shrink-0 text-[10px]"
                        style={{ color: 'var(--oc-text-muted)' }}
                      >
                        {formatDisplayTime(conv.lastActivity, locale, timeFormat)}
                      </span>
                    </div>
                    <p
                      className="mt-1 truncate text-[11px]"
                      style={{ color: 'var(--oc-text-secondary)' }}
                    >
                      {conv.preview || t(locale, 'thread.noMessages')}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <ChannelBadge channel={conv.channel} locale={locale} compact />
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-flex items-center gap-1 text-[10px]"
                          style={{ color: STATUS_DOT[conv.status] }}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: STATUS_DOT[conv.status] }}
                          />
                          {convStatusLabel(locale, conv.status)}
                        </span>
                        {conv.unread > 0 && (
                          <span
                            className="tabular-nums rounded px-1.5 py-0.5 text-[10px] font-semibold text-white"
                            style={{ backgroundColor: 'var(--oc-accent)' }}
                          >
                            {conv.unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <Modal open={newOpen} title={t(locale, 'inbox.newTitle')} onClose={() => setNewOpen(false)}>
        <form onSubmit={handleCreate} className="flex flex-col gap-3.5">
          {customers.length > 0 && (
            <div
              className="grid grid-cols-2 gap-1 rounded-lg border p-1"
              style={{
                backgroundColor: 'var(--oc-bg-input)',
                borderColor: 'var(--oc-border-subtle)',
              }}
            >
              {(['existing', 'new'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCustomerMode(m)}
                  className="rounded-md py-1.5 text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: customerMode === m ? 'var(--oc-bg-elevated)' : 'transparent',
                    color: customerMode === m ? 'var(--oc-text-primary)' : 'var(--oc-text-muted)',
                  }}
                >
                  {t(locale, m === 'existing' ? 'inbox.existingCustomer' : 'inbox.newCustomer')}
                </button>
              ))}
            </div>
          )}

          {customerMode === 'existing' && customers.length > 0 ? (
            <label className="flex flex-col gap-1 text-xs">
              <span style={{ color: 'var(--oc-text-secondary)' }}>{t(locale, 'inbox.customerName')}</span>
              <select
                value={selectedExistingId}
                onChange={(e) => setSelectedExistingId(e.target.value)}
                className="rounded-lg border px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.phone ? `(${c.phone})` : ''}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs sm:col-span-2">
                <span style={{ color: 'var(--oc-text-secondary)' }}>{t(locale, 'inbox.customerName')} *</span>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="rounded-lg border px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--oc-bg-input)',
                    borderColor: 'var(--oc-border-subtle)',
                    color: 'var(--oc-text-primary)',
                  }}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span style={{ color: 'var(--oc-text-secondary)' }}>{t(locale, 'inbox.phone')}</span>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="rounded-lg border px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--oc-bg-input)',
                    borderColor: 'var(--oc-border-subtle)',
                    color: 'var(--oc-text-primary)',
                  }}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span style={{ color: 'var(--oc-text-secondary)' }}>{t(locale, 'inbox.email')}</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded-lg border px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--oc-bg-input)',
                    borderColor: 'var(--oc-border-subtle)',
                    color: 'var(--oc-text-primary)',
                  }}
                />
              </label>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs">
              <span style={{ color: 'var(--oc-text-secondary)' }}>{t(locale, 'inbox.channel')}</span>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="rounded-lg border px-3 py-2 text-xs outline-none"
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
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span style={{ color: 'var(--oc-text-secondary)' }}>{t(locale, 'inbox.messageOrigin')}</span>
              <select
                value={origin}
                onChange={(e) => setOrigin(e.target.value as 'customer' | 'agent')}
                className="rounded-lg border px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              >
                <option value="customer">{t(locale, 'inbox.originCustomer')}</option>
                <option value="agent">{t(locale, 'inbox.originAgent')}</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs">
            <span style={{ color: 'var(--oc-text-secondary)' }}>{t(locale, 'inbox.firstMessage')}</span>
            <textarea
              rows={3}
              value={firstMessage}
              onChange={(e) => setFirstMessage(e.target.value)}
              placeholder={t(locale, 'inbox.firstMessagePlaceholder')}
              className="resize-none rounded-lg border px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--oc-bg-input)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-primary)',
              }}
            />
          </label>

          {formError && <p className="text-xs text-red-400">{formError}</p>}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewOpen(false)}
              className="rounded-lg border px-3.5 py-2 text-xs font-medium"
              style={{
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-secondary)',
              }}
            >
              {t(locale, 'common.cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg px-4 py-2 text-xs font-medium text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--oc-accent)' }}
            >
              {t(locale, 'common.create')}
            </button>
          </div>
        </form>
      </Modal>

      <FolderModal
        open={folderModalOpen}
        folder={editingFolder}
        onClose={() => {
          setFolderModalOpen(false);
          setEditingFolder(null);
        }}
      />
    </aside>
  );
};
