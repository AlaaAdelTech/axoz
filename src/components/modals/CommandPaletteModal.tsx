import React, { useMemo, useState } from 'react';
import {
  Blocks,
  FolderOpen,
  LayoutGrid,
  Play,
  Plus,
  Save,
  Search,
  StickyNote,
  Terminal,
  X,
} from 'lucide-react';
import { useAutomationStore } from '../../store/useAutomationStore';
import { NodeIcon } from '../common/NodeIcon';

/**
 * Global Command Palette (`⌘K`).
 * Fully adapted to `--oc-*` theme variables across all 6 Axoz themes (tokens preserved from OpenClaw base).
 */
export const CommandPaletteModal: React.FC = () => {
  const isOpen = useAutomationStore((s) => s.isCommandPaletteOpen);
  const setUiFlag = useAutomationStore((s) => s.setUiFlag);
  const openJsonModal = useAutomationStore((s) => s.openJsonModal);
  const catalog = useAutomationStore((s) => s.catalog);
  const addNodeFromDef = useAutomationStore((s) => s.addNodeFromDef);
  const addStickyNote = useAutomationStore((s) => s.addStickyNote);
  const applyAutoLayout = useAutomationStore((s) => s.applyAutoLayout);
  const runWorkflow = useAutomationStore((s) => s.runWorkflow);
  const saveActiveWorkflow = useAutomationStore((s) => s.saveActiveWorkflow);
  const showToast = useAutomationStore((s) => s.showToast);

  const [query, setQuery] = useState('');

  const quickActions = useMemo(
    () => [
      { id: 'run', label: 'تشغيل التدفق الآن', icon: Play, kbd: 'Shift+Enter', action: () => runWorkflow('manual') },
      { id: 'save', label: 'حفظ التدفق الحالي', icon: Save, kbd: '⌘S', action: () => saveActiveWorkflow() },
      { id: 'folder-import', label: 'استيراد أو تصدير فولدر كامل', icon: FolderOpen, kbd: 'F', action: () => openJsonModal('folder') },
      { id: 'console', label: 'فتح سجل التنفيذ والأخطاء', icon: Terminal, kbd: 'J', action: () => setUiFlag('isExecutionConsoleOpen', true) },
      { id: 'layout', label: 'ترتيب المخطط تلقائياً', icon: LayoutGrid, kbd: '⌘L', action: () => applyAutoLayout('LR') },
      { id: 'note', label: 'إضافة ملاحظة على اللوحة', icon: StickyNote, kbd: 'N', action: () => addStickyNote() },
      { id: 'registry', label: 'فتح الإضافات وخوادم MCP', icon: Blocks, kbd: '⌘M', action: () => setUiFlag('isRegistryOpen', true) },
    ],
    [runWorkflow, saveActiveWorkflow, openJsonModal, applyAutoLayout, addStickyNote, setUiFlag]
  );

  const filteredActions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? quickActions.filter((a) => a.label.toLowerCase().includes(q)) : quickActions;
  }, [quickActions, query]);

  const filteredNodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog
      .filter((def) =>
        q
          ? def.name.toLowerCase().includes(q) ||
            def.shortDesc.toLowerCase().includes(q)
          : true
      )
      .slice(0, 8);
  }, [catalog, query]);

  if (!isOpen) return null;

  const close = () => {
    setQuery('');
    setUiFlag('isCommandPaletteOpen', false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="لوحة الأوامر السريعة"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 p-4 pt-[12vh] backdrop-blur-sm"
      onClick={close}
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="oc-animate-in flex max-h-[72vh] w-[min(600px,94vw)] flex-col overflow-hidden rounded-2xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-panel)] shadow-[var(--oc-shadow-lg)]"
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--oc-border-subtle)] px-4 py-3">
          <Search size={16} className="text-[var(--oc-text-muted)]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="اكتب أمراً أو اسم عقدة لإضافتها..."
            aria-label="بحث في الأوامر والعقد"
            className="flex-1 bg-transparent text-[13.5px] text-[var(--oc-text-primary)] placeholder:text-[var(--oc-text-muted)] focus:outline-none"
          />
          <button
            type="button"
            aria-label="إغلاق لوحة الأوامر"
            onClick={close}
            className="rounded p-1 text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
          >
            <X size={15} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5">
          {filteredActions.length > 0 && (
            <div className="mb-3">
              <div className="px-2.5 py-1 text-[10.5px] font-semibold text-[var(--oc-text-muted)]">
                الإجراءات السريعة
              </div>
              {filteredActions.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      close();
                      item.action();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-[12.5px] text-[var(--oc-text-primary)] transition-colors hover:bg-[var(--oc-bg-hover)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon size={14} className="text-[var(--oc-accent-bright)]" />
                      <span>{item.label}</span>
                    </span>
                    <kbd
                      dir="ltr"
                      className="rounded border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--oc-text-muted)]"
                    >
                      {item.kbd}
                    </kbd>
                  </button>
                );
              })}
            </div>
          )}

          {filteredNodes.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10.5px] font-semibold text-[var(--oc-text-muted)]">
                إضافة عقدة للوحة
              </div>
              {filteredNodes.map((def) => (
                <button
                  key={def.type}
                  type="button"
                  onClick={() => {
                    addNodeFromDef(def);
                    showToast(`تمت إضافة "${def.name}"`, 'success');
                    close();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-[12.5px] text-[var(--oc-text-primary)] transition-colors hover:bg-[var(--oc-bg-hover)]"
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-md text-white"
                      style={{ backgroundColor: def.accentColor }}
                    >
                      <NodeIcon name={def.icon} size={13} />
                    </span>
                    <span dir="ltr">{def.name}</span>
                  </span>
                  <Plus size={13} className="text-[var(--oc-text-muted)]" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
