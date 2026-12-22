import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Inbox,
  KeyRound,
  MessageSquare,
  ShoppingBag,
  Store,
  UserRound,
  X,
} from 'lucide-react';
import { isRtlLocale, t } from './i18n';
import {
  resolveHostPlatformSettings,
  subscribeHostPlatformSettings,
} from './platformSync';
import { useCustomerServiceStore } from './store/useCustomerServiceStore';
import type { PaneConfig, PaneDock, PaneId } from './types';
import { AgentSideChatPanel } from './components/AgentSideChatPanel';
import { ApiKeysView } from './components/ApiKeysView';
import { ChatThread } from './components/ChatThread';
import { ConnectorsView } from './components/ConnectorsView';
import { CustomerProfilePage } from './components/CustomerProfilePage';
import { CustomersView } from './components/CustomersView';
import { DockPane } from './components/DockPane';
import { InboxList } from './components/InboxList';
import { OrdersView } from './components/OrdersView';
import { SettingsView } from './components/SettingsView';
import { TopHeader } from './components/TopHeader';

const PANE_ICONS: Record<PaneId, React.ReactNode> = {
  inbox: <Inbox className="h-3.5 w-3.5" />,
  chat: <MessageSquare className="h-3.5 w-3.5" />,
  agentChat: <Bot className="h-3.5 w-3.5" />,
  customerProfile: <UserRound className="h-3.5 w-3.5" />,
  orders: <ShoppingBag className="h-3.5 w-3.5" />,
  connectors: <Store className="h-3.5 w-3.5" />,
  apiKeys: <KeyRound className="h-3.5 w-3.5" />,
};

interface ResizeHandleProps {
  orientation: 'vertical' | 'horizontal';
  active?: boolean;
  reveal?: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
}

/**
 * Invisible-by-default split handle.
 * Keeps the workspace clean at rest and reveals a crisp accent guide only when
 * hovered, dragged, or actively resizing panes.
 */
const ResizeHandle: React.FC<ResizeHandleProps> = ({
  orientation,
  active = false,
  reveal = false,
  onPointerDown,
}) => {
  const isVertical = orientation === 'vertical';
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      onPointerDown={onPointerDown}
      className={`group/sep relative z-20 shrink-0 select-none ${
        isVertical
          ? '-mx-[3px] w-[7px] cursor-col-resize'
          : '-my-[3px] h-[7px] cursor-row-resize'
      }`}
    >
      {/* Visual accent hairline — hidden at rest, revealed on hover/resize/drag */}
      <div
        className={`pointer-events-none absolute transition-opacity duration-150 ${
          isVertical
            ? 'inset-y-0 left-1/2 w-[2px] -translate-x-1/2'
            : 'inset-x-0 top-1/2 h-[2px] -translate-y-1/2'
        } ${
          active
            ? 'opacity-100'
            : reveal
              ? 'opacity-45 group-hover/sep:opacity-100'
              : 'opacity-0 group-hover/sep:opacity-100'
        }`}
        style={{ backgroundColor: 'var(--oc-accent-bright)' }}
      />
      {/* Subtle centered grip pill */}
      <div
        className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-150 ${
          isVertical ? 'h-8 w-[3px]' : 'h-[3px] w-8'
        } ${active ? 'opacity-100' : 'opacity-0 group-hover/sep:opacity-90'}`}
        style={{ backgroundColor: 'var(--oc-accent-bright)' }}
      />
    </div>
  );
};

export const CustomerServiceHub: React.FC = () => {
  const {
    themeMode,
    locale,
    activeView,
    panes,
    customers,
    conversations,
    selectedConversationId,
    toasts,
    applyHostSettings,
    hydrateWorkspace,
    toggleInbox,
    toggleAgent,
    setPaneDock,
    setPaneSize,
    setPairWeights,
    togglePaneMaximize,
    closePane,
    dismissToast,
  } = useCustomerServiceStore();

  const searchInputRef = useRef<HTMLInputElement>(null);
  const [draggingPaneId, setDraggingPaneId] = useState<PaneId | null>(null);
  const [activeResizeKey, setActiveResizeKey] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<PaneDock | null>(null);

  useEffect(() => {
    void hydrateWorkspace();
  }, [hydrateWorkspace]);

  // Continuously sync theme, locale, clock format (12h/24h), and operator name from main Axoz Settings
  useEffect(() => {
    applyHostSettings(resolveHostPlatformSettings());
    return subscribeHostPlatformSettings((next) => {
      applyHostSettings(next);
    });
  }, [applyHostSettings]);

  const rtl = isRtlLocale(locale);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
    document.documentElement.classList.toggle('dark', themeMode !== 'light');
    document.title = t(locale, 'app.title');
  }, [locale, rtl, themeMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'k' && activeView === 'inbox') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (key === 'b' && activeView === 'inbox') {
        e.preventDefault();
        toggleInbox();
      } else if (key === 'j' && activeView === 'inbox') {
        e.preventDefault();
        toggleAgent();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView, toggleInbox, toggleAgent]);

  // Pointer-based smooth dock width/height resize
  const startDockResize = (
    resizeKey: string,
    paneId: PaneId,
    axis: 'x' | 'y',
    initialSize: number,
    sign: 1 | -1,
    e: React.PointerEvent
  ) => {
    e.preventDefault();
    const startPos = axis === 'x' ? e.clientX : e.clientY;
    setActiveResizeKey(resizeKey);
    const onMove = (ev: PointerEvent) => {
      const current = axis === 'x' ? ev.clientX : ev.clientY;
      const delta = (current - startPos) * sign;
      setPaneSize(paneId, initialSize + delta);
    };
    const onUp = () => {
      setActiveResizeKey(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.body.style.cursor = axis === 'x' ? 'col-resize' : 'row-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Pointer-based smooth resize between two stacked panes (vertical in left/right docks, horizontal in bottom dock)
  const startStackResize = (
    resizeKey: string,
    first: PaneConfig,
    second: PaneConfig,
    axis: 'x' | 'y',
    sign: 1 | -1,
    e: React.PointerEvent
  ) => {
    e.preventDefault();
    const firstEl = document.querySelector(`[data-pane-id="${first.id}"]`) as HTMLElement | null;
    const secondEl = document.querySelector(`[data-pane-id="${second.id}"]`) as HTMLElement | null;
    if (!firstEl || !secondEl) return;

    const firstRect = firstEl.getBoundingClientRect();
    const secondRect = secondEl.getBoundingClientRect();
    const initialFirstPx = axis === 'y' ? firstRect.height : firstRect.width;
    const initialSecondPx = axis === 'y' ? secondRect.height : secondRect.width;
    const totalPx = initialFirstPx + initialSecondPx;
    if (totalPx <= 0) return;

    const totalWeight = (first.weight ?? 1) + (second.weight ?? 1);
    const minPx = axis === 'y' ? 110 : 180;
    const startPos = axis === 'x' ? e.clientX : e.clientY;

    setActiveResizeKey(resizeKey);
    const onMove = (ev: PointerEvent) => {
      const current = axis === 'x' ? ev.clientX : ev.clientY;
      const delta = (current - startPos) * sign;
      const nextFirstPx = Math.max(minPx, Math.min(totalPx - minPx, initialFirstPx + delta));
      const nextSecondPx = totalPx - nextFirstPx;
      const nextFirstWeight = (nextFirstPx / totalPx) * totalWeight;
      const nextSecondWeight = (nextSecondPx / totalPx) * totalWeight;
      setPairWeights(first.id, nextFirstWeight, second.id, nextSecondWeight);
    };
    const onUp = () => {
      setActiveResizeKey(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.body.style.cursor = axis === 'x' ? 'col-resize' : 'row-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const activeConv = conversations.find((c) => c.id === selectedConversationId) ?? null;
  const activeCustomer = activeConv
    ? customers.find((c) => c.id === activeConv.customerId) ?? null
    : null;

  const renderPaneBody = (id: PaneId) => {
    switch (id) {
      case 'inbox':
        return <InboxList searchInputRef={searchInputRef} />;
      case 'chat':
        return <ChatThread />;
      case 'agentChat':
        return <AgentSideChatPanel />;
      case 'customerProfile':
        return activeCustomer ? (
          <div className="min-h-0 flex-1 overflow-y-auto" style={{ backgroundColor: 'var(--oc-bg-canvas)' }}>
            <CustomerProfilePage customer={activeCustomer} compact exclusive />
          </div>
        ) : (
          <div
            className="flex h-full items-center justify-center p-4 text-center text-xs"
            style={{ color: 'var(--oc-text-muted)' }}
          >
            {t(locale, 'inbox.selectConversation')}
          </div>
        );
      case 'orders':
        return <OrdersView />;
      case 'connectors':
        return <ConnectorsView />;
      case 'apiKeys':
        return <ApiKeysView />;
    }
  };

  const openPanes = panes.filter((p) => p.open);
  const maximizedPane = openPanes.find((p) => p.maximized) ?? null;
  const leftPanes = openPanes.filter((p) => p.dock === 'left' && p.id !== 'chat');
  const rightPanes = openPanes.filter((p) => p.dock === 'right' && p.id !== 'chat');
  const bottomPanes = openPanes.filter((p) => p.dock === 'bottom' && p.id !== 'chat');
  const chatPane = panes.find((p) => p.id === 'chat')!;

  const leftWidth = leftPanes[0]?.size ?? 300;
  const rightWidth = rightPanes[0]?.size ?? 350;
  const bottomHeight = bottomPanes[0]?.size ?? 280;

  // Compute physical resize sign so dragging feels natural in both RTL and LTR
  const leftResizeSign: 1 | -1 = rtl ? -1 : 1;
  const rightResizeSign: 1 | -1 = rtl ? 1 : -1;
  const horizontalPairSign: 1 | -1 = rtl ? -1 : 1;

  const isInteracting = Boolean(draggingPaneId || activeResizeKey);

  const handleDropOnDock = (dock: PaneDock, e: React.DragEvent) => {
    e.preventDefault();
    const paneId = (e.dataTransfer.getData('text/axoz-pane') || draggingPaneId) as PaneId | null;
    if (paneId && paneId !== 'chat') {
      setPaneDock(paneId, dock);
    }
    setDraggingPaneId(null);
    setDropTarget(null);
  };

  const renderStackedColumn = (stack: PaneConfig[], dockKey: string) =>
    stack.map((pane, idx) => (
      <React.Fragment key={pane.id}>
        <DockPane
          pane={pane}
          locale={locale}
          title={t(locale, `pane.${pane.id}`)}
          icon={PANE_ICONS[pane.id]}
          stackWeight={stack.length > 1 ? pane.weight ?? 1 : undefined}
          showChrome={isInteracting}
          onDock={setPaneDock}
          onMaximize={togglePaneMaximize}
          onClose={closePane}
          onDragStart={setDraggingPaneId}
          onDragEnd={() => {
            setDraggingPaneId(null);
            setDropTarget(null);
          }}
        >
          {renderPaneBody(pane.id)}
        </DockPane>
        {idx < stack.length - 1 && (
          <ResizeHandle
            orientation="horizontal"
            active={activeResizeKey === `${dockKey}-pair-${idx}`}
            reveal={isInteracting}
            onPointerDown={(e) =>
              startStackResize(`${dockKey}-pair-${idx}`, pane, stack[idx + 1], 'y', 1, e)
            }
          />
        )}
      </React.Fragment>
    ));

  return (
    <div
      className="oc-auto-root flex h-screen w-screen flex-col overflow-hidden"
      data-oc-theme={themeMode}
      dir={rtl ? 'rtl' : 'ltr'}
    >
      <TopHeader />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {activeView === 'inbox' && (
          <>
            {maximizedPane ? (
              <div className="flex min-h-0 flex-1 overflow-hidden">
                <DockPane
                  pane={maximizedPane}
                  locale={locale}
                  title={t(locale, `pane.${maximizedPane.id}`)}
                  icon={PANE_ICONS[maximizedPane.id]}
                  allowClose={maximizedPane.id !== 'chat'}
                  onDock={setPaneDock}
                  onMaximize={togglePaneMaximize}
                  onClose={closePane}
                  onDragStart={setDraggingPaneId}
                  onDragEnd={() => {
                    setDraggingPaneId(null);
                    setDropTarget(null);
                  }}
                >
                  {renderPaneBody(maximizedPane.id)}
                </DockPane>
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 overflow-hidden">
                {/* Left Dock Stack */}
                {leftPanes.length > 0 && (
                  <>
                    <div
                      className="flex min-h-0 shrink-0 flex-col overflow-hidden"
                      style={{ width: `${leftWidth}px`, maxWidth: '44vw' }}
                    >
                      {renderStackedColumn(leftPanes, 'left')}
                    </div>
                    <ResizeHandle
                      orientation="vertical"
                      active={activeResizeKey === 'dock-left'}
                      reveal={isInteracting}
                      onPointerDown={(e) =>
                        startDockResize('dock-left', leftPanes[0].id, 'x', leftWidth, leftResizeSign, e)
                      }
                    />
                  </>
                )}

                {/* Center Column (Chat + optional Bottom Dock Stack) */}
                <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                  <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                    <DockPane
                      pane={chatPane}
                      locale={locale}
                      title={t(locale, 'pane.chat')}
                      icon={PANE_ICONS.chat}
                      allowClose={false}
                      showChrome={isInteracting}
                      onDock={setPaneDock}
                      onMaximize={togglePaneMaximize}
                      onClose={closePane}
                      onDragStart={setDraggingPaneId}
                      onDragEnd={() => {
                        setDraggingPaneId(null);
                        setDropTarget(null);
                      }}
                    >
                      {renderPaneBody('chat')}
                    </DockPane>
                  </div>

                  {bottomPanes.length > 0 && (
                    <>
                      <ResizeHandle
                        orientation="horizontal"
                        active={activeResizeKey === 'dock-bottom'}
                        reveal={isInteracting}
                        onPointerDown={(e) =>
                          startDockResize('dock-bottom', bottomPanes[0].id, 'y', bottomHeight, -1, e)
                        }
                      />
                      <div
                        className="flex min-w-0 shrink-0 overflow-hidden"
                        style={{ height: `${bottomHeight}px`, maxHeight: '62vh' }}
                      >
                        {bottomPanes.map((pane, idx) => (
                          <React.Fragment key={pane.id}>
                            <DockPane
                              pane={pane}
                              locale={locale}
                              title={t(locale, `pane.${pane.id}`)}
                              icon={PANE_ICONS[pane.id]}
                              stackWeight={bottomPanes.length > 1 ? pane.weight ?? 1 : undefined}
                              showChrome={isInteracting}
                              onDock={setPaneDock}
                              onMaximize={togglePaneMaximize}
                              onClose={closePane}
                              onDragStart={setDraggingPaneId}
                              onDragEnd={() => {
                                setDraggingPaneId(null);
                                setDropTarget(null);
                              }}
                            >
                              {renderPaneBody(pane.id)}
                            </DockPane>
                            {idx < bottomPanes.length - 1 && (
                              <ResizeHandle
                                orientation="vertical"
                                active={activeResizeKey === `bottom-pair-${idx}`}
                                reveal={isInteracting}
                                onPointerDown={(e) =>
                                  startStackResize(
                                    `bottom-pair-${idx}`,
                                    pane,
                                    bottomPanes[idx + 1],
                                    'x',
                                    horizontalPairSign,
                                    e
                                  )
                                }
                              />
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Right Dock Stack */}
                {rightPanes.length > 0 && (
                  <>
                    <ResizeHandle
                      orientation="vertical"
                      active={activeResizeKey === 'dock-right'}
                      reveal={isInteracting}
                      onPointerDown={(e) =>
                        startDockResize('dock-right', rightPanes[0].id, 'x', rightWidth, rightResizeSign, e)
                      }
                    />
                    <div
                      className="flex min-h-0 shrink-0 flex-col overflow-hidden"
                      style={{ width: `${rightWidth}px`, maxWidth: '44vw' }}
                    >
                      {renderStackedColumn(rightPanes, 'right')}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Drag-and-drop Dock Zones overlay */}
            {draggingPaneId && draggingPaneId !== 'chat' && (
              <div className="pointer-events-none absolute inset-0 z-40">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropTarget('left');
                  }}
                  onDragLeave={() => setDropTarget(null)}
                  onDrop={(e) => handleDropOnDock('left', e)}
                  className="pointer-events-auto absolute inset-y-4 start-2 flex w-24 items-center justify-center rounded-xl border-2 border-dashed text-[11px] font-semibold transition-colors"
                  style={{
                    backgroundColor:
                      dropTarget === 'left' ? 'var(--oc-accent-soft)' : 'rgba(15, 23, 42, 0.45)',
                    borderColor:
                      dropTarget === 'left' ? 'var(--oc-accent-bright)' : 'var(--oc-border-strong)',
                    color: '#ffffff',
                  }}
                >
                  {t(locale, 'pane.dockLeft')}
                </div>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropTarget('right');
                  }}
                  onDragLeave={() => setDropTarget(null)}
                  onDrop={(e) => handleDropOnDock('right', e)}
                  className="pointer-events-auto absolute inset-y-4 end-2 flex w-24 items-center justify-center rounded-xl border-2 border-dashed text-[11px] font-semibold transition-colors"
                  style={{
                    backgroundColor:
                      dropTarget === 'right' ? 'var(--oc-accent-soft)' : 'rgba(15, 23, 42, 0.45)',
                    borderColor:
                      dropTarget === 'right' ? 'var(--oc-accent-bright)' : 'var(--oc-border-strong)',
                    color: '#ffffff',
                  }}
                >
                  {t(locale, 'pane.dockRight')}
                </div>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropTarget('bottom');
                  }}
                  onDragLeave={() => setDropTarget(null)}
                  onDrop={(e) => handleDropOnDock('bottom', e)}
                  className="pointer-events-auto absolute bottom-2 start-1/2 flex h-16 w-64 -translate-x-1/2 items-center justify-center rounded-xl border-2 border-dashed text-[11px] font-semibold transition-colors rtl:translate-x-1/2"
                  style={{
                    backgroundColor:
                      dropTarget === 'bottom' ? 'var(--oc-accent-soft)' : 'rgba(15, 23, 42, 0.45)',
                    borderColor:
                      dropTarget === 'bottom' ? 'var(--oc-accent-bright)' : 'var(--oc-border-strong)',
                    color: '#ffffff',
                  }}
                >
                  {t(locale, 'pane.dockBottom')}
                </div>
              </div>
            )}
          </>
        )}

        {activeView === 'customers' && <CustomersView />}
        {activeView === 'orders' && <OrdersView />}
        {activeView === 'settings' && <SettingsView />}
        {activeView === 'connectors' && <ConnectorsView />}
        {activeView === 'apiKeys' && <ApiKeysView />}
      </div>

      {/* Toast stack */}
      {toasts.length > 0 && (
        <div className="pointer-events-none fixed bottom-4 end-4 z-[120] flex max-w-sm flex-col gap-2">
          {toasts.map((toast) => {
            const borderColor =
              toast.tone === 'error'
                ? 'rgba(220, 38, 38, 0.5)'
                : toast.tone === 'success'
                  ? 'var(--oc-accent-border)'
                  : 'var(--oc-border-strong)';
            return (
              <div
                key={toast.id}
                className="oc-animate-in pointer-events-auto flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--oc-bg-panel)',
                  borderColor,
                  color: 'var(--oc-text-primary)',
                  boxShadow: 'var(--oc-shadow-md)',
                }}
              >
                <span>{toast.message}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className="shrink-0 opacity-70 hover:opacity-100"
                  aria-label="Dismiss"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
