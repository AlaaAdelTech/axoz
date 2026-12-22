import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  ChevronDown,
  Folder,
  Inbox,
  KeyRound,
  LayoutPanelLeft,
  LogOut,
  MessageSquare,
  RotateCcw,
  Settings,
  ShoppingBag,
  Store,
  UserRound,
  Users,
} from 'lucide-react';
import { initialsOf, t } from '../i18n';
import { useCustomerServiceStore } from '../store/useCustomerServiceStore';
import type { PaneId, SettingsTab } from '../types';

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

const SETTINGS_MENU_ITEMS: Array<{
  tab: SettingsTab;
  icon: React.ComponentType<{ className?: string }>;
  labelKey: string;
}> = [
  { tab: 'agents', icon: Bot, labelKey: 'settings.tab.agents' },
  { tab: 'channels', icon: Store, labelKey: 'settings.tab.channels' },
  { tab: 'apiKeys', icon: KeyRound, labelKey: 'settings.tab.apiKeys' },
  { tab: 'folders', icon: Folder, labelKey: 'settings.tab.folders' },
  { tab: 'team', icon: Users, labelKey: 'settings.tab.team' },
];

/**
 * Contextual TopHeader:
 *   - Inside a conversation (`selectedConversationId !== null`): shows focused
 *     Chat / Customer Profile / Orders buttons plus an explicit Exit Chat button.
 *   - In the general workspace (`selectedConversationId === null`): shows
 *     Inbox / Customers / Orders plus a Settings dropdown housing Agents,
 *     Channels & Connectors, API Keys, Folders & Badges, and Team Members.
 */
export const TopHeader: React.FC = () => {
  const {
    locale,
    activeView,
    activeSettingsTab,
    customers,
    conversations,
    selectedConversationId,
    panes,
    setActiveView,
    openSettings,
    exitConversation,
    togglePane,
    resetPanesLayout,
  } = useCustomerServiceStore();

  const [paneMenuOpen, setPaneMenuOpen] = useState(false);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const paneRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (paneRef.current && !paneRef.current.contains(e.target as Node)) {
        setPaneMenuOpen(false);
      }
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPaneMenuOpen(false);
        setSettingsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const activeConv = selectedConversationId
    ? conversations.find((c) => c.id === selectedConversationId) ?? null
    : null;
  const activeCustomer = activeConv
    ? customers.find((c) => c.id === activeConv.customerId) ?? null
    : null;
  const inConversationMode = Boolean(activeConv);

  const totalUnread = conversations.reduce((sum, c) => sum + (c.unread || 0), 0);

  return (
    <header
      className="flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 md:px-5"
      style={{
        backgroundColor: 'var(--oc-bg-panel)',
        borderColor: 'var(--oc-border-subtle)',
      }}
    >
      {/* Left: Brand OR Exit Conversation + Active Customer */}
      <div className="flex min-w-0 shrink-0 items-center gap-2.5">
        {inConversationMode ? (
          <>
            <button
              type="button"
              onClick={exitConversation}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
              style={{
                backgroundColor: 'var(--oc-bg-elevated)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-primary)',
              }}
              title={t(locale, 'thread.exitConversation')}
            >
              <LogOut className="h-3.5 w-3.5 rtl:rotate-180" />
              <span className="hidden sm:inline">{t(locale, 'thread.exitConversation')}</span>
            </button>

            {activeCustomer && (
              <div className="hidden min-w-0 items-center gap-2 border-s ps-2.5 md:flex" style={{ borderColor: 'var(--oc-border-subtle)' }}>
                <div
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white"
                  style={{ backgroundColor: activeCustomer.color || '#14866d' }}
                >
                  {initialsOf(activeCustomer.name)}
                </div>
                <span
                  className="max-w-[140px] truncate text-xs font-semibold"
                  style={{ color: 'var(--oc-text-primary)' }}
                >
                  {activeCustomer.name}
                </span>
              </div>
            )}
          </>
        ) : (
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
        )}
      </div>

      {/* Center: Contextual Navigation */}
      <nav
        aria-label={t(locale, 'app.subtitle')}
        className="flex min-w-0 flex-1 items-center justify-end gap-1 overflow-x-auto sm:justify-center"
      >
        {inConversationMode ? (
          <>
            {[
              { id: 'inbox' as const, icon: MessageSquare, labelKey: 'nav.chat' },
              { id: 'customers' as const, icon: UserRound, labelKey: 'nav.customerProfile' },
              { id: 'orders' as const, icon: ShoppingBag, labelKey: 'nav.orders' },
            ].map(({ id, icon: Icon, labelKey }) => {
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
                </button>
              );
            })}
          </>
        ) : (
          <>
            {[
              { id: 'inbox' as const, icon: Inbox, labelKey: 'nav.inbox' },
              { id: 'customers' as const, icon: Users, labelKey: 'nav.customers' },
              { id: 'orders' as const, icon: ShoppingBag, labelKey: 'nav.orders' },
            ].map(({ id, icon: Icon, labelKey }) => {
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
          </>
        )}
      </nav>

      {/* Right: Settings Dropdown (general view) & Pane Launcher (inbox view) */}
      <div className="flex shrink-0 items-center justify-end gap-2">
        {!inConversationMode && (
          <div ref={settingsRef} className="relative">
            <button
              type="button"
              onClick={() => setSettingsMenuOpen((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors"
              style={{
                backgroundColor:
                  activeView === 'settings' || settingsMenuOpen
                    ? 'var(--oc-accent-soft)'
                    : 'var(--oc-bg-elevated)',
                borderColor:
                  activeView === 'settings' || settingsMenuOpen
                    ? 'var(--oc-accent-border)'
                    : 'var(--oc-border-subtle)',
                color:
                  activeView === 'settings' || settingsMenuOpen
                    ? 'var(--oc-accent-bright)'
                    : 'var(--oc-text-secondary)',
              }}
              aria-expanded={settingsMenuOpen}
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t(locale, 'nav.settings')}</span>
              <ChevronDown className="h-3 w-3 opacity-70" />
            </button>

            {settingsMenuOpen && (
              <div
                className="oc-animate-in absolute top-full end-0 z-[100] mt-2 w-60 rounded-xl border p-1.5"
                style={{
                  backgroundColor: 'var(--oc-bg-panel)',
                  borderColor: 'var(--oc-border-strong)',
                  boxShadow: 'var(--oc-shadow-lg)',
                }}
              >
                <p
                  className="px-2.5 pb-1.5 pt-1 text-[10px] font-semibold"
                  style={{ color: 'var(--oc-text-muted)' }}
                >
                  {t(locale, 'settings.title')}
                </p>
                {SETTINGS_MENU_ITEMS.map(({ tab, icon: Icon, labelKey }) => {
                  const isCurrent = activeView === 'settings' && activeSettingsTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        openSettings(tab);
                        setSettingsMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors hover:bg-white/[0.04]"
                      style={{
                        backgroundColor: isCurrent ? 'var(--oc-accent-soft)' : 'transparent',
                        color: isCurrent ? 'var(--oc-accent-bright)' : 'var(--oc-text-primary)',
                      }}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{t(locale, labelKey)}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeView === 'inbox' && (
          <div ref={paneRef} className="relative">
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
          </div>
        )}
      </div>
    </header>
  );
};
