import React, { useState } from 'react';
import type { NodeProps } from '@xyflow/react';
import { ChevronDown, ChevronUp, StickyNote, Trash2 } from 'lucide-react';
import type { AutomationNodeData } from '../../types/automation';
import { useAutomationStore } from '../../store/useAutomationStore';

type NoteTone = NonNullable<AutomationNodeData['noteTone']>;

const TONE_META: Record<NoteTone, { label: string; dot: string; border: string; tint: string }> = {
  amber: {
    label: 'كهرماني',
    dot: '#d97706',
    border: 'rgba(217, 119, 6, 0.45)',
    tint: 'rgba(217, 119, 6, 0.08)',
  },
  teal: {
    label: 'تركواز',
    dot: '#14866d',
    border: 'rgba(20, 134, 109, 0.48)',
    tint: 'rgba(20, 134, 109, 0.09)',
  },
  violet: {
    label: 'بنفسجي',
    dot: '#7c3aed',
    border: 'rgba(124, 58, 237, 0.45)',
    tint: 'rgba(124, 58, 237, 0.08)',
  },
  slate: {
    label: 'رمادي',
    dot: '#64748b',
    border: 'rgba(100, 116, 139, 0.45)',
    tint: 'rgba(100, 116, 139, 0.08)',
  },
  rose: {
    label: 'قرمزي',
    dot: '#dc2626',
    border: 'rgba(220, 38, 38, 0.45)',
    tint: 'rgba(220, 38, 38, 0.08)',
  },
};

const TONE_LIST: NoteTone[] = ['amber', 'teal', 'violet', 'slate', 'rose'];

interface StickyNoteProps extends NodeProps {
  data: AutomationNodeData;
}

/**
 * Architectural collapsible canvas annotation card.
 * Adapts smoothly across all OpenClaw themes and supports one-click collapse/expand.
 */
export const StickyNoteNode: React.FC<StickyNoteProps> = ({ id, data, selected }) => {
  const updateNodeData = useAutomationStore((s) => s.updateNodeData);
  const deleteNode = useAutomationStore((s) => s.deleteNode);
  const [editingTitle, setEditingTitle] = useState(false);

  const tone: NoteTone = data.noteTone && TONE_META[data.noteTone] ? data.noteTone : 'amber';
  const meta = TONE_META[tone];
  const isCollapsed = Boolean(data.noteCollapsed);
  const title = data.noteTitle ?? data.label ?? 'ملاحظة هندسية';
  const previewLine = (data.noteText ?? '').trim().split('\n')[0] || 'ملاحظة فارغة';

  return (
    <div
      dir="rtl"
      data-testid={`sticky-note-${id}`}
      data-collapsed={isCollapsed}
      style={{
        borderColor: selected ? meta.dot : meta.border,
        backgroundColor: 'var(--oc-bg-panel)',
      }}
      className={`group relative overflow-hidden rounded-xl border shadow-[var(--oc-shadow-md)] transition-[width,box-shadow,border-color] duration-200 ${
        isCollapsed ? 'w-[228px]' : 'w-[258px]'
      }`}
    >
      {/* Subtle accent edge strip */}
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-[3px]"
        style={{ backgroundColor: meta.dot }}
      />

      {/* Soft theme-aware tinted backdrop layer */}
      <div
        className="flex flex-col"
        style={{ backgroundColor: meta.tint }}
      >
        {/* Header Bar — double-click to toggle collapse/expand */}
        <div
          onDoubleClick={(e) => {
            e.stopPropagation();
            updateNodeData(id, { noteCollapsed: !isCollapsed });
          }}
          className="flex items-center justify-between gap-2 px-3 py-2 pr-3.5"
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <StickyNote size={13} style={{ color: meta.dot }} className="shrink-0" />
            {editingTitle ? (
              <input
                type="text"
                autoFocus
                value={title}
                onChange={(e) => updateNodeData(id, { noteTitle: e.target.value, label: e.target.value })}
                onBlur={() => setEditingTitle(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'Escape') setEditingTitle(false);
                }}
                className="nodrag h-6 w-full rounded bg-[var(--oc-bg-input)] px-1.5 text-[12px] font-semibold text-[var(--oc-text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--oc-accent)]"
              />
            ) : (
              <button
                type="button"
                title="انقر لتعديل عنوان الملاحظة"
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingTitle(true);
                }}
                className="nodrag truncate text-right text-[12px] font-semibold text-[var(--oc-text-primary)] hover:underline"
              >
                {title}
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              data-testid={`sticky-toggle-${id}`}
              aria-label={isCollapsed ? 'توسيع الملاحظة' : 'طي الملاحظة'}
              title={isCollapsed ? 'فتح الملاحظة' : 'طي الملاحظة'}
              onClick={(e) => {
                e.stopPropagation();
                updateNodeData(id, { noteCollapsed: !isCollapsed });
              }}
              className="nodrag flex h-6 w-6 items-center justify-center rounded-md text-[var(--oc-text-secondary)] transition-colors hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
            >
              {isCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
            </button>
            <button
              type="button"
              aria-label="حذف الملاحظة"
              title="حذف الملاحظة"
              onClick={(e) => {
                e.stopPropagation();
                deleteNode(id);
              }}
              className="nodrag flex h-6 w-6 items-center justify-center rounded-md text-[var(--oc-text-muted)] opacity-45 transition-opacity hover:bg-[#dc2626]/15 hover:text-[#dc2626] group-hover:opacity-100"
            >
              <Trash2 size={12} />
            </button>
          </div>
        </div>

        {/* Collapsed 1-line summary */}
        {isCollapsed ? (
          <div className="border-t border-[var(--oc-border-subtle)]/60 px-3 pb-2 pt-1.5 pr-3.5 text-[11px] text-[var(--oc-text-muted)] truncate">
            {previewLine}
          </div>
        ) : (
          <>
            {/* Tone Swatch Strip */}
            <div className="flex items-center justify-between border-t border-[var(--oc-border-subtle)]/60 px-3 py-1.5 pr-3.5">
              <div className="flex items-center gap-1.5">
                {TONE_LIST.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-label={`تغيير لون الملاحظة إلى ${TONE_META[t].label}`}
                    title={TONE_META[t].label}
                    onClick={() => updateNodeData(id, { noteTone: t })}
                    style={{ backgroundColor: TONE_META[t].dot }}
                    className={`nodrag h-3 w-3 rounded-full transition-transform hover:scale-125 ${
                      tone === t
                        ? 'ring-2 ring-[var(--oc-text-primary)] ring-offset-1 ring-offset-[var(--oc-bg-panel)]'
                        : 'opacity-55'
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono text-[9.5px] text-[var(--oc-text-muted)]">
                {meta.label}
              </span>
            </div>

            {/* Editable Body */}
            <div className="px-3 pb-2.5 pr-3.5">
              <textarea
                value={data.noteText ?? ''}
                onChange={(e) => updateNodeData(id, { noteText: e.target.value })}
                placeholder="اكتب ملاحظة توضيحية للتدفق..."
                aria-label="محتوى الملاحظة"
                className="nodrag min-h-[86px] w-full resize-y rounded-lg bg-transparent text-[12px] leading-relaxed text-[var(--oc-text-primary)] placeholder:text-[var(--oc-text-muted)] focus:outline-none"
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
};
