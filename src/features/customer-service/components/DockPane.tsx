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
  onDock,
  onMaximize,
  onClose,
  onDragStart,
  onDragEnd,
  children,
}) => {
  return (
    <section
      className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden border"
      style={{
        backgroundColor: 'var(--oc-bg-panel)',
        borderColor: 'var(--oc-border-subtle)',
      }}
    >
      {/* Draggable Pane Titlebar */}
      <div
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData('text/axoz-pane', pane.id);
          e.dataTransfer.effectAllowed = 'move';
          onDragStart(pane.id);
        }}
        onDragEnd={onDragEnd}
        className="flex h-9 shrink-0 cursor-grab items-center justify-between gap-2 border-b px-2.5 active:cursor-grabbing"
        style={{
          backgroundColor: 'var(--oc-bg-elevated)',
          borderColor: 'var(--oc-border-subtle)',
        }}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <GripHorizontal className="h-3.5 w-3.5 shrink-0 opacity-60" style={{ color: 'var(--oc-text-muted)' }} />
          <span className="shrink-0" style={{ color: 'var(--oc-accent-bright)' }}>
            {icon}
          </span>
          <span
            className="truncate text-[11px] font-semibold"
            style={{ color: 'var(--oc-text-primary)' }}
          >
            {title}
          </span>
        </div>

        <div
          className="flex shrink-0 items-center gap-0.5"
          onMouseDown={(e) => e.stopPropagation()}
        >
          {pane.id !== 'chat' && (
            <>
              <button
                type="button"
                onClick={() => onDock(pane.id, 'left')}
                className="flex h-6 w-6 items-center justify-center rounded transition-colors hover:bg-white/[0.06]"
                style={{
                  color: pane.dock === 'left' ? 'var(--oc-accent-bright)' : 'var(--oc-text-muted)',
                }}
                title={t(locale, 'pane.dockLeft')}
              >
                <ArrowLeftToLine className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onDock(pane.id, 'bottom')}
                className="flex h-6 w-6 items-center justify-center rounded transition-colors hover:bg-white/[0.06]"
                style={{
                  color: pane.dock === 'bottom' ? 'var(--oc-accent-bright)' : 'var(--oc-text-muted)',
                }}
                title={t(locale, 'pane.dockBottom')}
              >
                <ArrowDownToLine className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onDock(pane.id, 'right')}
                className="flex h-6 w-6 items-center justify-center rounded transition-colors hover:bg-white/[0.06]"
                style={{
                  color: pane.dock === 'right' ? 'var(--oc-accent-bright)' : 'var(--oc-text-muted)',
                }}
                title={t(locale, 'pane.dockRight')}
              >
                <ArrowRightToLine className="h-3 w-3" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onMaximize(pane.id)}
            className="flex h-6 w-6 items-center justify-center rounded transition-colors hover:bg-white/[0.06]"
            style={{
              color: pane.maximized ? 'var(--oc-accent-bright)' : 'var(--oc-text-muted)',
            }}
            title={t(locale, pane.maximized ? 'pane.restore' : 'pane.maximize')}
          >
            {pane.maximized ? (
              <Minimize2 className="h-3 w-3" />
            ) : (
              <Maximize2 className="h-3 w-3" />
            )}
          </button>

          {allowClose && pane.id !== 'chat' && (
            <button
              type="button"
              onClick={() => onClose(pane.id)}
              className="flex h-6 w-6 items-center justify-center rounded transition-colors hover:bg-red-500/15 hover:text-red-400"
              style={{ color: 'var(--oc-text-muted)' }}
              title={t(locale, 'pane.close')}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Pane Content */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </section>
  );
};
