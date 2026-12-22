import React, { useMemo, useState } from 'react';
import { Download, Folder, Plus, Search, Users } from 'lucide-react';
import { formatCurrency, initialsOf, t } from '../i18n';
import { buildUnifiedProfile } from '../services/unifiedProfile';
import { useCustomerServiceStore } from '../store/useCustomerServiceStore';
import { CustomerProfilePage } from './CustomerProfilePage';
import { Modal } from './Modal';

export const CustomersView: React.FC = () => {
  const {
    locale,
    customers,
    conversations,
    folders,
    folderSettings,
    selectedCustomerId,
    customerScopeMode,
    openCustomerProfile,
    createCustomer,
    pushToast,
  } = useCustomerServiceStore();

  const [query, setQuery] = useState('');
  const [folderFilterId, setFolderFilterId] = useState<string>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    city: '',
    country: '',
    tags: '',
  });

  const selectedCustomer = selectedCustomerId
    ? customers.find((c) => c.id === selectedCustomerId) ?? null
    : null;

  const foldersByCustomer = useMemo(() => {
    const map = new Map<string, typeof folders>();
    for (const folder of folders) {
      for (const cid of folder.customerIds) {
        const list = map.get(cid);
        if (list) list.push(folder);
        else map.set(cid, [folder]);
      }
    }
    return map;
  }, [folders]);

  const folderUnreadMap = useMemo(() => {
    const unreadByCustomer = new Map<string, number>();
    for (const conv of conversations) {
      if ((conv.unread || 0) > 0) {
        unreadByCustomer.set(
          conv.customerId,
          (unreadByCustomer.get(conv.customerId) || 0) + (conv.unread || 0)
        );
      }
    }
    const map = new Map<string, number>();
    for (const folder of folders) {
      let total = 0;
      for (const cid of new Set(folder.customerIds)) {
        total += unreadByCustomer.get(cid) || 0;
      }
      map.set(folder.id, total);
    }
    return map;
  }, [folders, conversations]);

  const profiles = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const activeFolder =
      folderFilterId !== 'all' ? folders.find((f) => f.id === folderFilterId) ?? null : null;
    const memberSet = activeFolder ? new Set(activeFolder.customerIds) : null;
    return customers
      .map((c) => buildUnifiedProfile(c, conversations))
      .filter((p) => {
        if (memberSet && !memberSet.has(p.id)) return false;
        if (!needle) return true;
        return [p.name, p.phone, p.email, p.city, ...p.tags]
          .join(' ')
          .toLowerCase()
          .includes(needle);
      });
  }, [customers, conversations, folders, folderFilterId, query]);

  if (selectedCustomer) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto" style={{ backgroundColor: 'var(--oc-bg-canvas)' }}>
        <CustomerProfilePage
          customer={selectedCustomer}
          exclusive={customerScopeMode === 'exclusive'}
        />
      </div>
    );
  }

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(customers, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `axoz-customers-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(t(locale, 'toast.exported'), 'success');
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto" style={{ backgroundColor: 'var(--oc-bg-canvas)' }}>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 md:px-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
              {t(locale, 'customers.title')}
            </h1>
            <p className="mt-1 text-xs" style={{ color: 'var(--oc-text-muted)' }}>
              {t(locale, 'customers.subtitle')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {customers.length > 0 && (
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--oc-bg-panel)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-secondary)',
                }}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t(locale, 'common.export')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setError('');
                setForm({ name: '', phone: '', email: '', city: '', country: '', tags: '' });
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--oc-accent)' }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t(locale, 'customers.add')}</span>
            </button>
          </div>
        </div>

        {/* Search & Folder Filters */}
        {customers.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <div
              className="flex min-w-[220px] max-w-md flex-1 items-center gap-2 rounded-xl border px-3 py-2"
              style={{
                backgroundColor: 'var(--oc-bg-panel)',
                borderColor: 'var(--oc-border-subtle)',
              }}
            >
              <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--oc-text-muted)' }} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(locale, 'customers.searchPlaceholder')}
                className="w-full min-w-0 bg-transparent text-xs outline-none"
                style={{ color: 'var(--oc-text-primary)' }}
              />
            </div>

            {folders.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFolderFilterId('all')}
                  className="rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors"
                  style={{
                    backgroundColor: folderFilterId === 'all' ? 'var(--oc-accent-soft)' : 'var(--oc-bg-panel)',
                    borderColor: folderFilterId === 'all' ? 'var(--oc-accent-border)' : 'var(--oc-border-subtle)',
                    color: folderFilterId === 'all' ? 'var(--oc-accent-bright)' : 'var(--oc-text-secondary)',
                  }}
                >
                  {t(locale, 'folders.all')}
                </button>
                {folders.map((folder) => {
                  const active = folderFilterId === folder.id;
                  const showCount = folder.showCount ?? folderSettings.showContactCount;
                  const showGlow = folder.showUnreadGlow ?? folderSettings.showUnreadGlow;
                  const unreadCount = folderUnreadMap.get(folder.id) || 0;
                  const isGlowing = showGlow && unreadCount > 0;
                  return (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => setFolderFilterId(active ? 'all' : folder.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-all ${
                        isGlowing ? 'oc-folder-glow' : ''
                      }`}
                      style={{
                        backgroundColor: active ? 'var(--oc-accent-soft)' : 'var(--oc-bg-panel)',
                        borderColor: isGlowing
                          ? 'var(--oc-accent-bright)'
                          : active
                            ? 'var(--oc-accent-border)'
                            : 'var(--oc-border-subtle)',
                        color: active ? 'var(--oc-accent-bright)' : 'var(--oc-text-primary)',
                      }}
                    >
                      <Folder className="h-3.5 w-3.5" style={{ color: folder.color || '#14866d' }} />
                      <span>{folder.name}</span>
                      {showCount && (
                        <span
                          className="tabular-nums rounded px-1 text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--oc-bg-canvas)',
                            color: 'var(--oc-text-secondary)',
                          }}
                        >
                          {new Set(folder.customerIds).size}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Table or Empty State */}
        {customers.length === 0 ? (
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
              <Users className="h-5 w-5" />
            </div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
              {t(locale, 'customers.emptyTitle')}
            </h2>
            <p className="mt-1 max-w-sm text-xs leading-relaxed" style={{ color: 'var(--oc-text-muted)' }}>
              {t(locale, 'customers.emptyBody')}
            </p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--oc-accent)' }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t(locale, 'customers.add')}</span>
            </button>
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
                    <th className="px-4 py-3 text-start font-medium">{t(locale, 'customers.colName')}</th>
                    <th className="px-4 py-3 text-start font-medium">{t(locale, 'customers.colContact')}</th>
                    <th className="px-4 py-3 text-start font-medium">{t(locale, 'customers.colCity')}</th>
                    <th className="px-4 py-3 text-end font-medium">{t(locale, 'customers.colOrders')}</th>
                    <th className="px-4 py-3 text-end font-medium">{t(locale, 'customers.colValue')}</th>
                    <th className="px-4 py-3 text-end font-medium">{t(locale, 'customers.colCompleteness')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--oc-border-subtle)' }}>
                  {profiles.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => openCustomerProfile(p.id)}
                      className="cursor-pointer transition-colors hover:bg-white/[0.03]"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                            style={{ backgroundColor: p.color || '#14866d' }}
                          >
                            {initialsOf(p.name)}
                          </div>
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                              {p.name}
                            </span>
                            {(foldersByCustomer.get(p.id) ?? []).length > 0 && (
                              <span className="inline-flex items-center gap-1">
                                {(foldersByCustomer.get(p.id) ?? []).map((f) => (
                                  <span
                                    key={f.id}
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: f.color || '#14866d' }}
                                    title={f.name}
                                  />
                                ))}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--oc-text-secondary)' }}>
                        {p.phone || p.email || '—'}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--oc-text-secondary)' }}>
                        {p.city || '—'}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-end" style={{ color: 'var(--oc-text-primary)' }}>
                        {p.metrics.totalOrders}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-end font-medium" style={{ color: 'var(--oc-text-primary)' }}>
                        {formatCurrency(p.metrics.totalValue, 'EGP', locale)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-end" style={{ color: 'var(--oc-accent-bright)' }}>
                        {p.metrics.completeness}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Add Customer Modal */}
      <Modal
        open={createOpen}
        title={t(locale, 'customers.newTitle')}
        onClose={() => setCreateOpen(false)}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!form.name.trim()) {
              setError(t(locale, 'customers.validationName'));
              return;
            }
            const created = await createCustomer({
              name: form.name.trim(),
              phone: form.phone.trim(),
              email: form.email.trim(),
              city: form.city.trim(),
              country: form.country.trim(),
              tags: form.tags
                .split(/[,،]/)
                .map((s) => s.trim())
                .filter(Boolean),
            });
            if (created) {
              setCreateOpen(false);
              openCustomerProfile(created.id);
            }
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
              ['tags', 'customers.field.tags', true],
            ] as const
          ).map(([field, labelKey, full]) => (
            <label key={field} className={`flex flex-col gap-1 text-xs ${full ? 'sm:col-span-2' : ''}`}>
              <span style={{ color: 'var(--oc-text-secondary)' }}>
                {t(locale, labelKey)}
                {field === 'name' ? ' *' : ''}
              </span>
              <input
                type={field === 'email' ? 'email' : 'text'}
                value={form[field]}
                onChange={(e) => setForm((prev) => ({ ...prev, [field]: e.target.value }))}
                className="rounded-lg border px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              />
            </label>
          ))}
          {error && <p className="text-xs text-red-400 sm:col-span-2">{error}</p>}
          <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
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
              {t(locale, 'common.create')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
