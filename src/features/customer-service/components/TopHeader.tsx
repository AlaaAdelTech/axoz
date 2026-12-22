import React, { useState } from 'react';
import {
  Bot,
  Inbox,
  KeyRound,
  LayoutPanelLeft,
  RotateCcw,
  ShoppingBag,
  Store,
  UserRound,
  Users,
} from 'lucide-react';
import { t } from '../i18n';
import { useCustomerServiceStore } from '../store/useCustomerServiceStore';
import type { PaneId, WorkspaceView } from '../types';

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  icon: React.ComponentType<{ className?: string }>;
  labelKey: string;
}> = [
  { id: 'inbox', icon: Inbox, labelKey: 'nav.inbox' },
  { id: 'customers', icon: Users, labelKey: 'nav.customers' },
  { id: 'orders', icon: ShoppingBag, labelKey: 'nav.orders' },
  { id: 'connectors', icon: Store, labelKey: 'nav.connectors' },
  { id: 'apiKeys', icon: KeyRound, labelKey: 'nav.apiKeys' },
];

const EXTRA_PANES: Array<{
  id: PaneId;
  icon: React.ComponentType<{ className?: string }>;
  labelKey: string;
}> = [
  { id: 'agentChat', icon: Bot, labelKey: 'pane.agentChat' },
  { id: 'customerProfile', icon: UserRound, labelKey: 'pane.customerProfile' },
  { id: 'orders', icon: ShoppingBag, labelKey: 'pane.orders' },
  { id: 'connectors', icon: Store, labelKey: 'pane.connectors' },
  { id: 'apiKeys', icon: KeyRound, labelKey: 'pane.apiKeys' },
];

/**
 * TopHeader intentionally omits local theme and language switchers.
 * Theme, locale, clock format (12h/24h), and operator identity are managed
 * globally in the main Axoz platform settings.
 */
export const TopHeader: React.FC = () => {
  const {
    locale,
    activeView,
    conversations,
    panes,
    setActiveView,
    togglePane,
    resetPanesLayout,
  } = useCustomerServiceStore();
  const [paneMenuOpen, setPaneMenuOpen] = useState(false);

  const totalUnread = conversations.reduce((sum, c) => sum + (c.unread || 0), 0);

  return (
    <header
      className="flex h-14 shrink-0 items-center justify-between gap-4 border-b px-4 md:px-5"
      style={{
        backgroundColor: 'var(--oc-bg-panel)',
        borderColor: 'var(--oc-border-subtle)',
      }}
    >
      {/* Brand */}
      <div className="flex shrink-0 items-center gap-3">
        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-sm font-bold tracking-tight"
          style={{
            backgroundColor: 'var(--oc-accent-soft)',
            borderColor: 'var(--oc-accent-border)',
            color: 'var(--oc-accent-bright)',
          }}
        >
          AX
        </div>
        <div className="hidden min-w-0 flex-col sm:flex">
          <span
            className="whitespace-nowrap text-sm font-semibold leading-tight"
            style={{ color: 'var(--oc-text-primary)' }}
          >
            {t(locale, 'app.brand')}
          </span>
          <span
            className="whitespace-nowrap text-[11px] leading-tight"
            style={{ color: 'var(--oc-text-muted)' }}
          >
            {t(locale, 'app.subtitle')}
          </span>
        </div>
      </div>

      {/* Navigation */}
      <nav
        aria-label={t(locale, 'app.subtitle')}
        className="flex min-w-0 flex-1 items-center justify-end gap-1 overflow-x-auto sm:justify-center"
      >
        {NAV_ITEMS.map(({ id, icon: Icon, labelKey }) => {
          const isActive = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveView(id)}
              className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors"
              style={{
                backgroundColor: isActive ? 'var(--oc-accent-soft)' : 'transparent',
                color: isActive ? 'var(--oc-accent-bright)' : 'var(--oc-text-secondary)',
                border: isActive ? '1px solid var(--oc-accent-border)' : '1px solid transparent',
              }}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{t(locale, labelKey)}</span>
              {id === 'inbox' && totalUnread > 0 && (
                <span
                  className="tabular-nums rounded px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--oc-accent)',
                    color: '#ffffff',
                  }}
                >
                  {totalUnread}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Multi-pane workspace launcher (only active in inbox workspace) */}
      <div className="relative flex w-auto shrink-0 items-center justify-end sm:w-[140px]">
        {activeView === 'inbox' && (
          <>
            <button
              type="button"
              onClick={() => setPaneMenuOpen((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors"
              style={{
                backgroundColor: paneMenuOpen ? 'var(--oc-accent-soft)' : 'var(--oc-bg-elevated)',
                borderColor: paneMenuOpen ? 'var(--oc-accent-border)' : 'var(--oc-border-subtle)',
                color: paneMenuOpen ? 'var(--oc-accent-bright)' : 'var(--oc-text-secondary)',
              }}
              title={t(locale, 'pane.openMore')}
            >
              <LayoutPanelLeft className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">{t(locale, 'pane.openMore')}</span>
            </button>

            {paneMenuOpen && (
              <div
                className="oc-animate-in absolute top-full end-0 z-[100] mt-2 w-56 rounded-xl border p-1.5"
                style={{
                  backgroundColor: 'var(--oc-bg-panel)',
                  borderColor: 'var(--oc-border-strong)',
                  boxShadow: 'var(--oc-shadow-lg)',
                }}
              >
                {EXTRA_PANES.map(({ id, icon: Icon, labelKey }) => {
                  const isOpen = Boolean(panes.find((p) => p.id === id)?.open);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => togglePane(id)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors hover:bg-white/[0.04]"
                      style={{
                        color: isOpen ? 'var(--oc-accent-bright)' : 'var(--oc-text-primary)',
                      }}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Icon className="h-3.5 w-3.5" />
                        <span>{t(locale, labelKey)}</span>
                      </span>
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{
                          backgroundColor: isOpen ? 'var(--oc-accent)' : 'var(--oc-border-strong)',
                        }}
                      />
                    </button>
                  );
                })}
                <div
                  className="my-1 border-t"
                  style={{ borderColor: 'var(--oc-border-subtle)' }}
                />
                <button
                  type="button"
                  onClick={() => {
                    resetPanesLayout();
                    setPaneMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors hover:bg-white/[0.04]"
                  style={{ color: 'var(--oc-text-secondary)' }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t(locale, 'pane.resetLayout')}</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </header>
  );
};
