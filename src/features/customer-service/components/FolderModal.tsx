import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Folder, Hash, Search, Trash2 } from 'lucide-react';
import { initialsOf, t } from '../i18n';
import { useCustomerServiceStore } from '../store/useCustomerServiceStore';
import type { CustomerFolder } from '../types';
import { Modal } from './Modal';

export const FOLDER_COLORS = [
  '#14866d',
  '#0ea5e9',
  '#8b5cf6',
  '#f59e0b',
  '#ec4899',
  '#ef4444',
  '#22c55e',
  '#64748b',
];

type TriState = 'inherit' | 'on' | 'off';

function toTriState(val: boolean | undefined): TriState {
  if (val === true) return 'on';
  if (val === false) return 'off';
  return 'inherit';
}

function fromTriState(val: TriState): boolean | null {
  if (val === 'on') return true;
  if (val === 'off') return false;
  return null;
}

interface FolderModalProps {
  open: boolean;
  folder: CustomerFolder | null;
  onClose: () => void;
}

export const FolderModal: React.FC<FolderModalProps> = ({ open, folder, onClose }) => {
  const { locale, customers, folderSettings, createFolder, updateFolder, deleteFolder } =
    useCustomerServiceStore();

  const [name, setName] = useState('');
  const [color, setColor] = useState(FOLDER_COLORS[0]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showCount, setShowCount] = useState<TriState>('inherit');
  const [showUnreadGlow, setShowUnreadGlow] = useState<TriState>('inherit');
  const [customerSearch, setCustomerSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (folder) {
      setName(folder.name);
      setColor(folder.color || FOLDER_COLORS[0]);
      setSelectedIds([...folder.customerIds]);
      setShowCount(toTriState(folder.showCount));
      setShowUnreadGlow(toTriState(folder.showUnreadGlow));
    } else {
      setName('');
      setColor(FOLDER_COLORS[0]);
      setSelectedIds([]);
      setShowCount('inherit');
      setShowUnreadGlow('inherit');
    }
    setCustomerSearch('');
    setConfirmDelete(false);
  }, [open, folder]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return customers.filter((c) => {
      if (!q) return true;
      return [c.name, c.phone, c.email, c.city].join(' ').toLowerCase().includes(q);
    });
  }, [customers, customerSearch]);

  const toggleCustomer = (customerId: string) => {
    setSelectedIds((prev) =>
      prev.includes(customerId) ? prev.filter((id) => id !== customerId) : [...prev, customerId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    const countVal = fromTriState(showCount);
    const glowVal = fromTriState(showUnreadGlow);

    if (folder) {
      await updateFolder(folder.id, {
        name: trimmed,
        color,
        customerIds: selectedIds,
        showCount: countVal,
        showUnreadGlow: glowVal,
      });
    } else {
      await createFolder({
        name: trimmed,
        color,
        customerIds: selectedIds,
        ...(countVal !== null ? { showCount: countVal } : {}),
        ...(glowVal !== null ? { showUnreadGlow: glowVal } : {}),
      });
    }
    setSaving(false);
    onClose();
  };

  return (
    <Modal
      open={open}
      title={t(locale, folder ? 'folders.editTitle' : 'folders.newTitle')}
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Name */}
        <label className="flex flex-col gap-1.5 text-xs">
          <span className="font-medium" style={{ color: 'var(--oc-text-secondary)' }}>
            {t(locale, 'folders.nameLabel')} *
          </span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t(locale, 'folders.namePlaceholder')}
            className="rounded-lg border px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--oc-bg-input)',
              borderColor: 'var(--oc-border-subtle)',
              color: 'var(--oc-text-primary)',
            }}
            autoFocus
          />
        </label>

        {/* Color picker */}
        <div className="flex flex-col gap-1.5 text-xs">
          <span className="font-medium" style={{ color: 'var(--oc-text-secondary)' }}>
            {t(locale, 'folders.colorLabel')}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {FOLDER_COLORS.map((swatch) => {
              const active = color === swatch;
              return (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border transition-transform hover:scale-105"
                  style={{
                    backgroundColor: swatch,
                    borderColor: active ? '#ffffff' : 'transparent',
                    boxShadow: active ? `0 0 0 2px ${swatch}` : 'none',
                  }}
                  aria-label={swatch}
                >
                  {active && <Folder className="h-3.5 w-3.5 text-white" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Indicator overrides */}
        <div
          className="grid gap-3 rounded-xl border p-3 sm:grid-cols-2"
          style={{
            backgroundColor: 'var(--oc-bg-canvas)',
            borderColor: 'var(--oc-border-subtle)',
          }}
        >
          <label className="flex flex-col gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--oc-text-secondary)' }}>
              <Hash className="h-3.5 w-3.5" />
              <span>{t(locale, 'folders.folderShowCount')}</span>
            </span>
            <select
              value={showCount}
              onChange={(e) => setShowCount(e.target.value as TriState)}
              className="rounded-lg border px-2.5 py-1.5 text-[11px] outline-none"
              style={{
                backgroundColor: 'var(--oc-bg-input)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-primary)',
              }}
            >
              <option value="inherit">
                {t(locale, 'folders.inherit')} ({t(locale, folderSettings.showContactCount ? 'common.enabled' : 'common.disabled')})
              </option>
              <option value="on">{t(locale, 'folders.overrideOn')}</option>
              <option value="off">{t(locale, 'folders.overrideOff')}</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--oc-text-secondary)' }}>
              <Bell className="h-3.5 w-3.5" />
              <span>{t(locale, 'folders.folderShowGlow')}</span>
            </span>
            <select
              value={showUnreadGlow}
              onChange={(e) => setShowUnreadGlow(e.target.value as TriState)}
              className="rounded-lg border px-2.5 py-1.5 text-[11px] outline-none"
              style={{
                backgroundColor: 'var(--oc-bg-input)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-primary)',
              }}
            >
              <option value="inherit">
                {t(locale, 'folders.inherit')} ({t(locale, folderSettings.showUnreadGlow ? 'common.enabled' : 'common.disabled')})
              </option>
              <option value="on">{t(locale, 'folders.overrideOn')}</option>
              <option value="off">{t(locale, 'folders.overrideOff')}</option>
            </select>
          </label>
        </div>

        {/* Customers checklist */}
        <div className="flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium" style={{ color: 'var(--oc-text-secondary)' }}>
              {t(locale, 'folders.membersLabel')}
            </span>
            <span className="tabular-nums text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
              {t(locale, 'folders.contactsCount', { count: selectedIds.length })}
            </span>
          </div>

          {customers.length === 0 ? (
            <div
              className="rounded-lg border border-dashed px-3 py-4 text-center text-[11px]"
              style={{
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-muted)',
              }}
            >
              {t(locale, 'folders.noCustomers')}
            </div>
          ) : (
            <>
              <div
                className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                }}
              >
                <Search className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--oc-text-muted)' }} />
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder={t(locale, 'common.search')}
                  className="w-full min-w-0 bg-transparent text-xs outline-none"
                  style={{ color: 'var(--oc-text-primary)' }}
                />
              </div>

              <div
                className="max-h-48 divide-y overflow-y-auto rounded-lg border"
                style={{
                  backgroundColor: 'var(--oc-bg-canvas)',
                  borderColor: 'var(--oc-border-subtle)',
                }}
              >
                {filteredCustomers.map((c) => {
                  const checked = selectedIds.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className="flex cursor-pointer items-center gap-2.5 px-3 py-2 transition-colors hover:bg-white/[0.03]"
                      style={{ borderColor: 'var(--oc-border-subtle)' }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCustomer(c.id)}
                        className="accent-teal-600"
                      />
                      <div
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white"
                        style={{ backgroundColor: c.color || '#14866d' }}
                      >
                        {initialsOf(c.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium" style={{ color: 'var(--oc-text-primary)' }}>
                          {c.name}
                        </p>
                        {(c.phone || c.email) && (
                          <p className="truncate text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>
                            {c.phone || c.email}
                          </p>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3" style={{ borderColor: 'var(--oc-border-subtle)' }}>
          {folder ? (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await deleteFolder(folder.id);
                    onClose();
                  }}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                >
                  {t(locale, 'common.confirmDelete')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-[11px]"
                  style={{ color: 'var(--oc-text-muted)' }}
                >
                  {t(locale, 'common.cancel')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/10"
                style={{ borderColor: 'var(--oc-border-subtle)' }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t(locale, 'common.delete')}</span>
              </button>
            )
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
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
              disabled={saving || !name.trim()}
              className="rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: 'var(--oc-accent)' }}
            >
              {t(locale, folder ? 'common.save' : 'common.create')}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
