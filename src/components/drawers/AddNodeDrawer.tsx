import React, { useMemo, useState } from 'react';
import { Blocks, Plus, Search, X } from 'lucide-react';
import { useAutomationStore } from '../../store/useAutomationStore';
import { CATEGORY_LABELS } from '../../registry/nodeRegistry';
import type { NodeCategory, NodeDefinition } from '../../types/automation';
import { NodeIcon } from '../common/NodeIcon';

const CATEGORIES: Array<NodeCategory | 'all'> = [
  'all',
  'trigger',
  'logic',
  'ai',
  'action',
  'data',
  'extension',
  'mcp',
];

export const AddNodeDrawer: React.FC = () => {
  const isOpen = useAutomationStore((s) => s.isNodeDrawerOpen);
  const catalog = useAutomationStore((s) => s.catalog);
  const addNodeFromDef = useAutomationStore((s) => s.addNodeFromDef);
  const setUiFlag = useAutomationStore((s) => s.setUiFlag);
  const showToast = useAutomationStore((s) => s.showToast);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<NodeCategory | 'all'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((def) => {
      if (category !== 'all' && def.category !== category) return false;
      if (!q) return true;
      return (
        def.name.toLowerCase().includes(q) ||
        def.shortDesc.toLowerCase().includes(q) ||
        def.type.toLowerCase().includes(q)
      );
    });
  }, [catalog, query, category]);

  if (!isOpen) return null;

  const handleAdd = (def: NodeDefinition) => {
    addNodeFromDef(def);
    showToast(`تمت إضافة "${def.name}" إلى اللوحة`, 'success');
  };

  return (
    <aside
      dir="rtl"
      aria-label="مكتبة العقد"
      className="oc-animate-in flex h-full w-[300px] shrink-0 flex-col border-l border-[var(--oc-border-subtle)] bg-[var(--oc-bg-panel)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--oc-border-subtle)] px-3.5 py-3">
        <div>
          <h2 className="text-[13px] font-semibold text-[var(--oc-text-primary)]">إضافة عقدة</h2>
          <p className="mt-0.5 text-[11px] text-[var(--oc-text-muted)]">
            انقر للإضافة أو اسحب نحو اللوحة
          </p>
        </div>
        <button
          type="button"
          aria-label="إغلاق مكتبة العقد"
          onClick={() => setUiFlag('isNodeDrawerOpen', false)}
          className="rounded-lg p-1.5 text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
        >
          <X size={15} />
        </button>
      </div>

      {/* Search */}
      <div className="p-3 pb-2">
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--oc-text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن عقدة أو أداة MCP..."
            aria-label="بحث في العقد"
            className="h-9 w-full rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] pr-8 pl-3 text-[12px] text-[var(--oc-text-primary)] placeholder:text-[var(--oc-text-muted)] focus:border-[var(--oc-accent)] focus:outline-none"
          />
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-1 px-3 pb-2.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
              category === cat
                ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                : 'bg-[var(--oc-bg-input)] text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* Node List */}
      <div className="flex-1 overflow-y-auto px-3 pb-3">
        {filtered.length === 0 ? (
          <div className="mt-8 text-center text-[12px] text-[var(--oc-text-muted)]">
            لا توجد عقد مطابقة للبحث.
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {filtered.map((def) => (
              <button
                key={def.type}
                type="button"
                draggable
                onDragStart={(e) => {
                  // Drag-and-drop MIME type preserved to match AutomationStudio and the OpenClaw host contract.
                  e.dataTransfer.setData('application/openclaw-node', def.type);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onClick={() => handleAdd(def)}
                className="group flex w-full items-center gap-2.5 rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-2.5 text-right transition-colors hover:border-[var(--oc-border-strong)] hover:bg-[var(--oc-bg-elevated)]"
              >
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
                  style={{ backgroundColor: def.accentColor }}
                >
                  <NodeIcon name={def.icon} size={15} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12px] font-semibold text-[var(--oc-text-primary)]" dir="ltr">
                      {def.name}
                    </span>
                    <Plus
                      size={13}
                      className="shrink-0 text-[var(--oc-text-muted)] transition-colors group-hover:text-[var(--oc-accent-bright)]"
                    />
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[var(--oc-text-muted)]">
                    {def.shortDesc}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Footer link to Registry Modal */}
      <div className="border-t border-[var(--oc-border-subtle)] p-3">
        <button
          type="button"
          onClick={() => setUiFlag('isRegistryOpen', true)}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)] py-2 text-[12px] font-medium text-[var(--oc-text-primary)] transition-colors hover:border-[var(--oc-accent-border)] hover:text-[var(--oc-accent-bright)]"
        >
          <Blocks size={14} />
          <span>إدارة الإضافات و MCP</span>
        </button>
      </div>
    </aside>
  );
};
