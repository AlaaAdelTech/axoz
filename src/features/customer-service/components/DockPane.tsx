import React from 'react';
import {
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  GripHorizontal,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import { t } from '../i18n';
import type { Locale, PaneConfig, PaneDock, PaneId } from '../types';

interface DockPaneProps {
  pane: PaneConfig;
  locale: Locale;
  title: string;
  icon: React.ReactNode;
  allowClose?: boolean;
  /** Applied when multiple panes share a stacked dock so vertical/horizontal resizing works smoothly */
  stackWeight?: number;
  /** Show subtle layout affordances while user is actively dragging or resizing panes */
  showChrome?: boolean;
  onDock: (id: PaneId, dock: PaneDock) => void;
  onMaximize: (id: PaneId) => void;
  onClose: (id: PaneId) => void;
  onDragStart: (id: PaneId) => void;
  onDragEnd: () => void;
  children: React.ReactNode;
}

export const DockPane: React.FC<DockPaneProps> = ({
  pane,
  locale,
  title,
  icon,
  allowClose = true,
  stackWeight,
  showChrome = false,
  onDock,
  onMaximize,
  onClose,
  onDragStart,
  onDragEnd,
  children,
}) => {
  return (
    <section
      data-pane-id={pane.id}
      className="group/pane flex h-full min-h-0 min-w-0 flex-col overflow-hidden transition-[box-shadow] duration-150"
      style={{
        backgroundColor: 'var(--oc-bg-panel)',
        flexGrow: stackWeight ?? 1,
        flexShrink: 1,
        flexBasis: stackWeight !== undefined ? 0 : 'auto',
        boxShadow: showChrome ? 'inset 0 0 0 1px var(--oc-accent-border)' : 'none',
      }}
    >
      {/* Subtle Draggable Pane Titlebar — controls stay calm and reveal crisply on hover/drag */}
      <div
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData('text/axoz-pane', pane.id);
          e.dataTransfer.effectAllowed = 'move';
          onDragStart(pane.id);
        }}
        onDragEnd={onDragEnd}
        className="flex h-6 shrink-0 cursor-grab items-center justify-between gap-2 px-2 transition-colors active:cursor-grabbing"
        style={{
          backgroundColor: 'var(--oc-bg-panel)',
        }}
      >
        <div className="flex min-w-0 items-center gap-1 opacity-70 transition-opacity group-hover/pane:opacity-100">
          <GripHorizontal
            className="h-2.5 w-2.5 shrink-0 opacity-0 transition-opacity group-hover/pane:opacity-70"
            style={{ color: 'var(--oc-text-muted)' }}
          />
          <span className="shrink-0" style={{ color: 'var(--oc-accent-bright)' }}>
            {icon}
          </span>
          <span
            className="truncate text-[10px] font-medium"
            style={{ color: 'var(--oc-text-secondary)' }}
          >
            {title}
          </span>
        </div>

        <div
          className={`flex shrink-0 items-center gap-0.5 transition-opacity duration-150 ${
            showChrome
              ? 'opacity-100'
              : 'opacity-0 focus-within:opacity-100 group-hover/pane:opacity-100'
          }`}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {pane.id !== 'chat' && (
            <>
              <button
                type="button"
                onClick={() => onDock(pane.id, 'left')}
                className="flex h-5 w-5 items-center justify-center rounded transition-colors hover:bg-white/[0.06]"
                style={{
                  color: pane.dock === 'left' ? 'var(--oc-accent-bright)' : 'var(--oc-text-muted)',
                }}
                title={t(locale, 'pane.dockLeft')}
              >
                <ArrowLeftToLine className="h-2.5 w-2.5" />
              </button>
              <button
                type="button"
                onClick={() => onDock(pane.id, 'bottom')}
                className="flex h-5 w-5 items-center justify-center rounded transition-colors hover:bg-white/[0.06]"
                style={{
                  color: pane.dock === 'bottom' ? 'var(--oc-accent-bright)' : 'var(--oc-text-muted)',
                }}
                title={t(locale, 'pane.dockBottom')}
              >
                <ArrowDownToLine className="h-2.5 w-2.5" />
              </button>
              <button
                type="button"
                onClick={() => onDock(pane.id, 'right')}
                className="flex h-5 w-5 items-center justify-center rounded transition-colors hover:bg-white/[0.06]"
                style={{
                  color: pane.dock === 'right' ? 'var(--oc-accent-bright)' : 'var(--oc-text-muted)',
                }}
                title={t(locale, 'pane.dockRight')}
              >
                <ArrowRightToLine className="h-2.5 w-2.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onMaximize(pane.id)}
            className="flex h-5 w-5 items-center justify-center rounded transition-colors hover:bg-white/[0.06]"
            style={{
              color: pane.maximized ? 'var(--oc-accent-bright)' : 'var(--oc-text-muted)',
            }}
            title={t(locale, pane.maximized ? 'pane.restore' : 'pane.maximize')}
          >
            {pane.maximized ? (
              <Minimize2 className="h-2.5 w-2.5" />
            ) : (
              <Maximize2 className="h-2.5 w-2.5" />
            )}
          </button>

          {allowClose && pane.id !== 'chat' && (
            <button
              type="button"
              onClick={() => onClose(pane.id)}
              className="flex h-5 w-5 items-center justify-center rounded transition-colors hover:bg-red-500/15 hover:text-red-400"
              style={{ color: 'var(--oc-text-muted)' }}
              title={t(locale, 'pane.close')}
            >
              <X className="h-2.5 w-2.5" />
            </button>
          )}
        </div>
      </div>

      {/* Pane Content */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </section>
  );
};
