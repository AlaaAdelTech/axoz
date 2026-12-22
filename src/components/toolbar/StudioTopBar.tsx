import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Blocks,
  Bot,
  Braces,
  Check,
  ChevronDown,
  ChevronLeft,
  Copy,
  Download,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Palette,
  Pencil,
  Play,
  Plus,
  Redo2,
  Save,
  Search,
  Square,
  StickyNote,
  Terminal,
  Trash2,
  Undo2,
  Upload,
  Workflow,
  X,
} from 'lucide-react';
import { useAutomationStore, type OpenClawThemeMode } from '../../store/useAutomationStore';
import type { WorkflowDocument } from '../../types/automation';
import {
  FOLDER_COLOR_PALETTE,
  buildFolderBundle,
  groupWorkflowsByFolder,
} from '../../utils/workflowFolders';

// Theme id `'openclaw'` is kept for compatibility with the underlying OpenClaw host theme token contract.
const THEME_OPTIONS: Array<{ id: OpenClawThemeMode; label: string; desc: string; swatch: string; accent: string }> = [
  { id: 'openclaw', label: 'Axoz (الافتراضية)', desc: 'الهوية الأساسية لمنصة Axoz', swatch: '#1f1f1f', accent: '#14866d' },
  { id: 'obsidian', label: 'Obsidian Carbon', desc: 'داكن مطفي فائق التركيز', swatch: '#141517', accent: '#d4d7dc' },
  { id: 'slate', label: 'Teal Slate', desc: 'رمادي معدني متوازن', swatch: '#1b222c', accent: '#5eead4' },
  { id: 'midnight', label: 'Midnight Cobalt', desc: 'أزرق ليلي احترافي', swatch: '#10172b', accent: '#38bdf8' },
  { id: 'nord', label: 'Nord Arctic', desc: 'هادئ بدرجات قطبية', swatch: '#2e3440', accent: '#88c0d0' },
  { id: 'light', label: 'Crisp Light', desc: 'واجهة نهارية نقية', swatch: '#f4f5f7', accent: '#0f766e' },
];

function downloadJsonFile(fileName: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Top Studio Toolbar.
 *
 * - Workflow & Folder management popover (create/rename/delete folders, move workflows, export/import bundles)
 * - Axoz host-adaptive Theme switcher (6 themes, Axoz default; mapped on OpenClaw host token contract)
 * - Top-left Registry trigger is strictly ICON-ONLY (zero "سوق" text label).
 */
export const StudioTopBar: React.FC = () => {
  const workflows = useAutomationStore((s) => s.workflows);
  const folders = useAutomationStore((s) => s.folders);
  const activeWorkflowId = useAutomationStore((s) => s.activeWorkflowId);
  const setActiveWorkflow = useAutomationStore((s) => s.setActiveWorkflow);
  const createWorkflow = useAutomationStore((s) => s.createWorkflow);
  const duplicateWorkflow = useAutomationStore((s) => s.duplicateWorkflow);
  const renameActiveWorkflow = useAutomationStore((s) => s.renameActiveWorkflow);
  const toggleActiveWorkflowEnabled = useAutomationStore((s) => s.toggleActiveWorkflowEnabled);
  const setConfirmDeleteWorkflowId = useAutomationStore((s) => s.setConfirmDeleteWorkflowId);
  const createFolder = useAutomationStore((s) => s.createFolder);
  const renameFolder = useAutomationStore((s) => s.renameFolder);
  const toggleFolderCollapsed = useAutomationStore((s) => s.toggleFolderCollapsed);
  const setConfirmDeleteFolderId = useAutomationStore((s) => s.setConfirmDeleteFolderId);
  const moveWorkflowToFolder = useAutomationStore((s) => s.moveWorkflowToFolder);
  const openJsonModal = useAutomationStore((s) => s.openJsonModal);
  const saveActiveWorkflow = useAutomationStore((s) => s.saveActiveWorkflow);
  const undo = useAutomationStore((s) => s.undo);
  const redo = useAutomationStore((s) => s.redo);
  const canUndo = useAutomationStore((s) => s.past.length > 0);
  const canRedo = useAutomationStore((s) => s.future.length > 0);
  const isExecuting = useAutomationStore((s) => s.isExecuting);
  const runWorkflow = useAutomationStore((s) => s.runWorkflow);
  const stopWorkflow = useAutomationStore((s) => s.stopWorkflow);
  const addStickyNote = useAutomationStore((s) => s.addStickyNote);
  const isNodeDrawerOpen = useAutomationStore((s) => s.isNodeDrawerOpen);
  const isCopilotOpen = useAutomationStore((s) => s.isCopilotOpen);
  const copilotCollapsed = useAutomationStore((s) => s.copilotCollapsed);
  const isExecutionConsoleOpen = useAutomationStore((s) => s.isExecutionConsoleOpen);
  const themeMode = useAutomationStore((s) => s.themeMode);
  const setThemeMode = useAutomationStore((s) => s.setThemeMode);
  const setCopilotCollapsed = useAutomationStore((s) => s.setCopilotCollapsed);
  const setUiFlag = useAutomationStore((s) => s.setUiFlag);
  const showToast = useAutomationStore((s) => s.showToast);

  const [wfMenuOpen, setWfMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [wfQuery, setWfQuery] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState<string>(FOLDER_COLOR_PALETTE[0]);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderDraft, setEditingFolderDraft] = useState('');
  const [movingWfId, setMovingWfId] = useState<string | null>(null);

  const wfMenuRef = useRef<HTMLDivElement>(null);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  const activeWorkflow = workflows.find((w) => w.id === activeWorkflowId) ?? workflows[0];

  const grouped = useMemo(() => {
    const q = wfQuery.trim().toLowerCase();
    const visibleWorkflows = q
      ? workflows.filter((w) => w.name.toLowerCase().includes(q))
      : workflows;
    const base = groupWorkflowsByFolder(visibleWorkflows, folders);
    if (!q) return base;
    return {
      groups: base.groups.filter(
        (g) => g.workflows.length > 0 || g.folder.name.toLowerCase().includes(q)
      ),
      ungrouped: base.ungrouped,
    };
  }, [workflows, folders, wfQuery]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wfMenuRef.current && !wfMenuRef.current.contains(e.target as Node)) {
        setWfMenuOpen(false);
        setMovingWfId(null);
        setEditingFolderId(null);
        setCreatingFolder(false);
      }
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setWfMenuOpen(false);
        setThemeMenuOpen(false);
        setMovingWfId(null);
        setEditingFolderId(null);
        setCreatingFolder(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    createFolder(newFolderName, newFolderColor);
    setNewFolderName('');
    setCreatingFolder(false);
  };

  const handleExportFolder = (folderId: string) => {
    const folder = folders.find((f) => f.id === folderId);
    if (!folder) return;
    const bundle = buildFolderBundle(folder, workflows);
    const safeName = folder.name.replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '') || 'folder';
    downloadJsonFile(`${safeName}.axoz-folder.json`, bundle);
    showToast(`تم تصدير مجلد "${folder.name}" (${bundle.workflows.length} تدفق)`, 'success');
  };

  const renderWorkflowRow = (wf: WorkflowDocument, nested = false) => {
    const isCurrent = wf.id === activeWorkflow?.id;
    const isMoving = movingWfId === wf.id;

    return (
      <div key={wf.id} className="flex flex-col gap-1">
        <div
          className={`group flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-[12px] transition-colors ${
            nested ? 'mr-3 border-r border-[var(--oc-border-subtle)] pr-2.5' : ''
          } ${
            isCurrent
              ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
              : 'text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setActiveWorkflow(wf.id);
              setWfMenuOpen(false);
              setMovingWfId(null);
            }}
            className="min-w-0 flex-1 truncate text-right"
          >
            {wf.name}
          </button>
          <span
            className={`shrink-0 text-[9.5px] ${
              wf.active ? 'text-[#22c55e]' : 'text-[var(--oc-text-muted)]'
            }`}
          >
            {wf.active ? 'نشط' : 'مسودة'}
          </span>
          <button
            type="button"
            data-testid={`move-wf-${wf.id}`}
            aria-label={`نقل ${wf.name} إلى مجلد`}
            title="نقل إلى مجلد"
            onClick={(e) => {
              e.stopPropagation();
              setMovingWfId(isMoving ? null : wf.id);
            }}
            className={`rounded p-1 transition-colors ${
              isMoving
                ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                : 'text-[var(--oc-text-muted)] hover:bg-[var(--oc-bg-panel)] hover:text-[var(--oc-text-primary)]'
            }`}
          >
            <FolderInput size={12} />
          </button>
          <button
            type="button"
            aria-label={`تكرار ${wf.name}`}
            title="تكرار التدفق"
            onClick={() => {
              duplicateWorkflow(wf.id);
              setWfMenuOpen(false);
            }}
            className="rounded p-1 text-[var(--oc-text-muted)] hover:bg-[var(--oc-bg-panel)] hover:text-[var(--oc-text-primary)]"
          >
            <Copy size={12} />
          </button>
          <button
            type="button"
            data-testid={`delete-wf-${wf.id}`}
            aria-label={`حذف ${wf.name}`}
            title="حذف التدفق"
            onClick={() => {
              setConfirmDeleteWorkflowId(wf.id);
              setWfMenuOpen(false);
            }}
            className="rounded p-1 text-[var(--oc-text-muted)] hover:bg-[#dc2626]/15 hover:text-[#dc2626]"
          >
            <Trash2 size={12} />
          </button>
        </div>

        {isMoving && (
          <div
            className={`flex flex-wrap items-center gap-1 rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-1.5 ${
              nested ? 'mr-3' : ''
            }`}
          >
            <span className="px-1 text-[10px] text-[var(--oc-text-muted)]">نقل إلى:</span>
            <button
              type="button"
              onClick={() => {
                moveWorkflowToFolder(wf.id, null);
                setMovingWfId(null);
              }}
              className={`rounded px-2 py-0.5 text-[10.5px] transition-colors ${
                !wf.folderId
                  ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                  : 'bg-[var(--oc-bg-elevated)] text-[var(--oc-text-secondary)] hover:text-[var(--oc-text-primary)]'
              }`}
            >
              بدون مجلد
            </button>
            {folders.map((folder) => (
              <button
                key={folder.id}
                type="button"
                onClick={() => {
                  moveWorkflowToFolder(wf.id, folder.id);
                  setMovingWfId(null);
                }}
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10.5px] transition-colors ${
                  wf.folderId === folder.id
                    ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                    : 'bg-[var(--oc-bg-elevated)] text-[var(--oc-text-secondary)] hover:text-[var(--oc-text-primary)]'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: folder.color ?? '#14866d' }}
                />
                <span>{folder.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  const isCopilotVisible = isCopilotOpen && !copilotCollapsed;

  return (
    <header
      dir="rtl"
      className="flex h-[54px] shrink-0 items-center justify-between gap-2 border-b border-[var(--oc-border-subtle)] bg-[var(--oc-bg-panel)] px-3.5 transition-colors duration-200"
    >
      {/* Right side (RTL Start): Brand, Workflow & Folder Management Popover, Active Switch */}
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--oc-accent-border)] bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]">
          <Workflow size={16} />
        </div>

        {/* Workflow Manager Popover Trigger */}
        <div ref={wfMenuRef} className="relative">
          <button
            type="button"
            data-testid="workflow-menu-btn"
            aria-haspopup="menu"
            aria-expanded={wfMenuOpen}
            onClick={() => setWfMenuOpen((v) => !v)}
            className="flex h-8 max-w-[260px] items-center gap-2 rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-2.5 text-[12.5px] font-medium text-[var(--oc-text-primary)] transition-colors hover:border-[var(--oc-border-strong)] hover:bg-[var(--oc-bg-elevated)]"
          >
            <span className="truncate">{activeWorkflow?.name ?? 'لا توجد تدفقات'}</span>
            <ChevronDown
              size={13}
              className={`shrink-0 text-[var(--oc-text-muted)] transition-transform ${
                wfMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {wfMenuOpen && (
            <div
              role="menu"
              data-testid="workflow-menu-popover"
              className="oc-animate-in absolute right-0 top-[calc(100%+6px)] z-50 w-[356px] max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-panel)] p-3 shadow-[var(--oc-shadow-lg)]"
            >
              {/* Rename active workflow inline */}
              {activeWorkflow && (
                <div className="mb-2.5 border-b border-[var(--oc-border-subtle)] pb-2.5">
                  <label className="mb-1 block text-[10.5px] font-medium text-[var(--oc-text-muted)]">
                    اسم التدفق الحالي
                  </label>
                  <input
                    type="text"
                    aria-label="تعديل اسم التدفق"
                    value={activeWorkflow.name}
                    onChange={(e) => renameActiveWorkflow(e.target.value)}
                    className="h-8 w-full rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-2.5 text-[12px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                  />
                </div>
              )}

              {/* Search + New Folder header */}
              <div className="mb-2 flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Search
                    size={12}
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--oc-text-muted)]"
                  />
                  <input
                    type="text"
                    value={wfQuery}
                    onChange={(e) => setWfQuery(e.target.value)}
                    placeholder="ابحث في المجلدات والتدفقات..."
                    aria-label="بحث في التدفقات والمجلدات"
                    className="h-7 w-full rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] pr-7 pl-2 text-[11.5px] text-[var(--oc-text-primary)] placeholder:text-[var(--oc-text-muted)] focus:border-[var(--oc-accent)] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  data-testid="new-folder-toggle-btn"
                  onClick={() => setCreatingFolder((v) => !v)}
                  className={`flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors ${
                    creatingFolder
                      ? 'border-[var(--oc-accent-border)] bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                      : 'border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)] text-[var(--oc-text-secondary)] hover:text-[var(--oc-text-primary)]'
                  }`}
                >
                  <FolderPlus size={12} />
                  <span>فولدر جديد</span>
                </button>
              </div>

              {/* Inline Create Folder Form */}
              {creatingFolder && (
                <form
                  onSubmit={handleCreateFolderSubmit}
                  className="mb-2.5 flex flex-col gap-2 rounded-lg border border-[var(--oc-accent-border)] bg-[var(--oc-bg-input)] p-2"
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      autoFocus
                      data-testid="new-folder-name-input"
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder="اسم المجلد الجديد..."
                      className="h-7 flex-1 rounded-md border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-panel)] px-2 text-[11.5px] text-[var(--oc-text-primary)] placeholder:text-[var(--oc-text-muted)] focus:border-[var(--oc-accent)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      data-testid="create-folder-submit-btn"
                      className="flex h-7 items-center gap-1 rounded-md bg-[var(--oc-accent)] px-2.5 text-[11px] font-semibold text-white hover:bg-[var(--oc-accent-hover)]"
                    >
                      <Check size={12} />
                      <span>إنشاء</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      {FOLDER_COLOR_PALETTE.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`لون المجلد ${hex}`}
                          onClick={() => setNewFolderColor(hex)}
                          style={{ backgroundColor: hex }}
                          className={`h-3.5 w-3.5 rounded-full transition-transform hover:scale-125 ${
                            newFolderColor === hex
                              ? 'ring-2 ring-[var(--oc-text-primary)] ring-offset-1 ring-offset-[var(--oc-bg-input)]'
                              : 'opacity-70'
                          }`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setCreatingFolder(false)}
                      className="text-[10.5px] text-[var(--oc-text-muted)] hover:text-[var(--oc-text-primary)]"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              )}

              {/* Grouped Folders + Ungrouped Workflows */}
              <div className="mb-1 flex items-center justify-between text-[10.5px] font-semibold text-[var(--oc-text-muted)]">
                <span>
                  المجلدات ({folders.length}) · التدفقات ({workflows.length})
                </span>
              </div>

              <div className="flex max-h-[260px] flex-col gap-1 overflow-y-auto pr-0.5">
                {grouped.groups.map(({ folder, workflows: folderWorkflows }) => {
                  const isEditing = editingFolderId === folder.id;
                  const FolderGlyph = folder.collapsed ? Folder : FolderOpen;

                  return (
                    <div
                      key={folder.id}
                      data-testid={`folder-group-${folder.id}`}
                      className="rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)]/55 p-1"
                    >
                      <div className="flex items-center justify-between gap-1 px-1 py-1">
                        {isEditing ? (
                          <div className="flex flex-1 items-center gap-1">
                            <input
                              type="text"
                              autoFocus
                              value={editingFolderDraft}
                              onChange={(e) => setEditingFolderDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  renameFolder(folder.id, editingFolderDraft);
                                  setEditingFolderId(null);
                                } else if (e.key === 'Escape') {
                                  setEditingFolderId(null);
                                }
                              }}
                              className="h-6 flex-1 rounded bg-[var(--oc-bg-panel)] px-2 text-[11.5px] text-[var(--oc-text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--oc-accent)]"
                            />
                            <button
                              type="button"
                              aria-label="حفظ اسم المجلد"
                              onClick={() => {
                                renameFolder(folder.id, editingFolderDraft);
                                setEditingFolderId(null);
                              }}
                              className="rounded p-1 text-[#22c55e] hover:bg-[var(--oc-bg-hover)]"
                            >
                              <Check size={12} />
                            </button>
                            <button
                              type="button"
                              aria-label="إلغاء التعديل"
                              onClick={() => setEditingFolderId(null)}
                              className="rounded p-1 text-[var(--oc-text-muted)] hover:bg-[var(--oc-bg-hover)]"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => toggleFolderCollapsed(folder.id)}
                              className="flex min-w-0 flex-1 items-center gap-1.5 text-right"
                            >
                              {folder.collapsed ? (
                                <ChevronLeft size={12} className="shrink-0 text-[var(--oc-text-muted)]" />
                              ) : (
                                <ChevronDown size={12} className="shrink-0 text-[var(--oc-text-muted)]" />
                              )}
                              <FolderGlyph
                                size={13}
                                className="shrink-0"
                                style={{ color: folder.color ?? '#14866d' }}
                              />
                              <span className="truncate text-[11.5px] font-semibold text-[var(--oc-text-primary)]">
                                {folder.name}
                              </span>
                              <span className="font-mono text-[10px] text-[var(--oc-text-muted)]">
                                ({folderWorkflows.length})
                              </span>
                            </button>

                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                aria-label={`تدفق جديد داخل ${folder.name}`}
                                title="إنشاء تدفق داخل المجلد"
                                onClick={() => {
                                  createWorkflow(undefined, folder.id);
                                  setWfMenuOpen(false);
                                }}
                                className="rounded p-1 text-[var(--oc-text-muted)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-accent-bright)]"
                              >
                                <Plus size={11} />
                              </button>
                              <button
                                type="button"
                                aria-label={`تصدير مجلد ${folder.name}`}
                                title="تصدير المجلد كاملاً (JSON)"
                                onClick={() => handleExportFolder(folder.id)}
                                className="rounded p-1 text-[var(--oc-text-muted)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
                              >
                                <Download size={11} />
                              </button>
                              <button
                                type="button"
                                aria-label={`إعادة تسمية مجلد ${folder.name}`}
                                title="إعادة تسمية المجلد"
                                onClick={() => {
                                  setEditingFolderId(folder.id);
                                  setEditingFolderDraft(folder.name);
                                }}
                                className="rounded p-1 text-[var(--oc-text-muted)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
                              >
                                <Pencil size={11} />
                              </button>
                              <button
                                type="button"
                                aria-label={`حذف مجلد ${folder.name}`}
                                title="حذف المجلد (تُحفظ التدفقات في الرئيسية)"
                                onClick={() => {
                                  setConfirmDeleteFolderId(folder.id);
                                  setWfMenuOpen(false);
                                }}
                                className="rounded p-1 text-[var(--oc-text-muted)] hover:bg-[#dc2626]/15 hover:text-[#dc2626]"
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          </>
                        )}
                      </div>

                      {!folder.collapsed && (
                        <div className="mt-0.5 flex flex-col gap-0.5 pb-0.5">
                          {folderWorkflows.length === 0 ? (
                            <div className="px-4 py-1.5 text-[10.5px] text-[var(--oc-text-muted)]">
                              المجلد فارغ — استخدم زر النقل في أي تدفق لإضافته هنا.
                            </div>
                          ) : (
                            folderWorkflows.map((wf) => renderWorkflowRow(wf, true))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {grouped.ungrouped.length > 0 && (
                  <div className="flex flex-col gap-0.5 pt-0.5">
                    {folders.length > 0 && (
                      <div className="px-1.5 py-0.5 text-[10px] font-medium text-[var(--oc-text-muted)]">
                        بدون مجلد ({grouped.ungrouped.length})
                      </div>
                    )}
                    {grouped.ungrouped.map((wf) => renderWorkflowRow(wf, false))}
                  </div>
                )}

                {grouped.groups.length === 0 && grouped.ungrouped.length === 0 && (
                  <div className="py-4 text-center text-[11.5px] text-[var(--oc-text-muted)]">
                    {workflows.length === 0
                      ? 'لا توجد تدفقات بعد. أنشئ تدفقاً جديداً للبدء.'
                      : 'لا توجد تدفقات مطابقة للبحث.'}
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="mt-2.5 flex items-center gap-1.5 border-t border-[var(--oc-border-subtle)] pt-2.5">
                <button
                  type="button"
                  onClick={() => {
                    createWorkflow();
                    setWfMenuOpen(false);
                  }}
                  className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--oc-accent)] text-[12px] font-medium text-white hover:bg-[var(--oc-accent-hover)]"
                >
                  <Plus size={13} />
                  <span>تدفق جديد</span>
                </button>
                <button
                  type="button"
                  data-testid="import-folder-menu-btn"
                  onClick={() => {
                    openJsonModal('folder');
                    setWfMenuOpen(false);
                  }}
                  className="flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] px-3 text-[11.5px] font-medium text-[var(--oc-text-primary)] hover:border-[var(--oc-accent-border)] hover:text-[var(--oc-accent-bright)]"
                >
                  <Upload size={12} />
                  <span>استيراد فولدر</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {activeWorkflow && (
          <button
            type="button"
            onClick={toggleActiveWorkflowEnabled}
            aria-label={activeWorkflow.active ? 'إيقاف التدفق' : 'تفعيل التدفق'}
            aria-pressed={activeWorkflow.active}
            className={`flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-[11.5px] font-medium transition-colors ${
              activeWorkflow.active
                ? 'border-[#16a34a]/40 bg-[#16a34a]/15 text-[#22c55e]'
                : 'border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] text-[var(--oc-text-secondary)] hover:text-[var(--oc-text-primary)]'
            }`}
          >
            {activeWorkflow.active ? 'نشط' : 'مسودة'}
          </button>
        )}
      </div>

      {/* Center: Focused Authoring Tools (accessible from md up) */}
      <div className="hidden items-center gap-1 md:flex">
        <button
          type="button"
          onClick={() => setUiFlag('isNodeDrawerOpen', !isNodeDrawerOpen)}
          aria-pressed={isNodeDrawerOpen}
          className={`flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-[12px] font-medium transition-colors ${
            isNodeDrawerOpen
              ? 'border-[var(--oc-accent-border)] bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
              : 'border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)] text-[var(--oc-text-primary)] hover:bg-[var(--oc-bg-hover)]'
          }`}
        >
          <Plus size={14} />
          <span>عقدة</span>
        </button>

        <button
          type="button"
          aria-label="إضافة ملاحظة"
          title="إضافة ملاحظة على اللوحة"
          onClick={() => addStickyNote()}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--oc-text-secondary)] hover:border-[var(--oc-border-subtle)] hover:bg-[var(--oc-bg-elevated)] hover:text-[var(--oc-text-primary)]"
        >
          <StickyNote size={14} />
        </button>

        <div className="mx-1 hidden h-4 w-px bg-[var(--oc-border-subtle)] lg:block" />

        <button
          type="button"
          aria-label="تراجع"
          title="تراجع (Ctrl+Z)"
          disabled={!canUndo}
          onClick={undo}
          className="hidden h-8 w-8 items-center justify-center rounded-lg text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-elevated)] hover:text-[var(--oc-text-primary)] disabled:opacity-35 lg:flex"
        >
          <Undo2 size={14} />
        </button>
        <button
          type="button"
          aria-label="إعادة"
          title="إعادة (Ctrl+Y)"
          disabled={!canRedo}
          onClick={redo}
          className="hidden h-8 w-8 items-center justify-center rounded-lg text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-elevated)] hover:text-[var(--oc-text-primary)] disabled:opacity-35 lg:flex"
        >
          <Redo2 size={14} />
        </button>

        <div className="mx-1 hidden h-4 w-px bg-[var(--oc-border-subtle)] lg:block" />

        <button
          type="button"
          aria-label="فتح لوحة الأوامر"
          title="بحث وأوامر سريعة (Ctrl+K)"
          onClick={() => setUiFlag('isCommandPaletteOpen', true)}
          className="flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-2.5 text-[11.5px] text-[var(--oc-text-secondary)] hover:border-[var(--oc-border-strong)] hover:text-[var(--oc-text-primary)]"
        >
          <Search size={13} />
          <span className="hidden lg:inline">بحث</span>
          <kbd
            dir="ltr"
            className="hidden rounded bg-[var(--oc-bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--oc-text-muted)] lg:inline"
          >
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          data-testid="json-transfer-btn"
          aria-label="استيراد أو تصدير JSON"
          title="استيراد وتصدير التدفقات والمجلدات (JSON)"
          onClick={() => openJsonModal('workflow')}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-elevated)] hover:text-[var(--oc-text-primary)]"
        >
          <Braces size={14} />
        </button>

        <button
          type="button"
          data-testid="execution-console-btn"
          aria-label="سجل التنفيذ"
          title="سجل التنفيذ والأخطاء"
          aria-pressed={isExecutionConsoleOpen}
          onClick={() => setUiFlag('isExecutionConsoleOpen', !isExecutionConsoleOpen)}
          className={`flex h-8 w-8 items-center justify-center rounded-lg ${
            isExecutionConsoleOpen
              ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
              : 'text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-elevated)] hover:text-[var(--oc-text-primary)]'
          }`}
        >
          <Terminal size={14} />
        </button>
      </div>

      {/* Left side (RTL End): Theme Switcher, Save, Run/Stop, Copilot toggle, ICON-ONLY Registry Button */}
      <div className="flex shrink-0 items-center gap-1.5">
        {/* Host-Adaptive Axoz Theme Switcher (mapped onto OpenClaw host theme contract) */}
        <div ref={themeMenuRef} className="relative">
          <button
            type="button"
            data-testid="theme-switcher-btn"
            aria-label="تبديل سمة Axoz"
            title="سمة الهوية (Axoz)"
            onClick={() => setThemeMenuOpen((v) => !v)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)] text-[var(--oc-text-secondary)] transition-colors hover:border-[var(--oc-border-strong)] hover:text-[var(--oc-text-primary)]"
          >
            <Palette size={14} />
          </button>

          {themeMenuOpen && (
            <div
              role="menu"
              data-testid="theme-menu"
              className="oc-animate-in absolute left-0 top-[calc(100%+6px)] z-50 w-[240px] overflow-hidden rounded-xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-panel)] p-1.5 shadow-[var(--oc-shadow-lg)]"
            >
              <div className="px-2 py-1 text-[10.5px] font-semibold text-[var(--oc-text-muted)]">
                سمات Axoz الاحترافية
              </div>
              {THEME_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`theme-option-${opt.id}`}
                  role="menuitem"
                  onClick={() => {
                    setThemeMode(opt.id);
                    setThemeMenuOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-right transition-colors ${
                    themeMode === opt.id
                      ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                      : 'text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
                  }`}
                >
                  <span
                    className="relative flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[var(--oc-border-strong)]"
                    style={{ backgroundColor: opt.swatch }}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: opt.accent }}
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-semibold leading-tight">
                      {opt.label}
                    </div>
                    <div className="truncate text-[10px] text-[var(--oc-text-muted)]">
                      {opt.desc}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          aria-label="حفظ التدفق"
          title="حفظ (Ctrl+S)"
          onClick={() => saveActiveWorkflow()}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)] text-[var(--oc-text-primary)] hover:bg-[var(--oc-bg-hover)]"
        >
          <Save size={14} />
        </button>

        {isExecuting ? (
          <button
            type="button"
            onClick={stopWorkflow}
            className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dc2626]/50 bg-[#dc2626]/20 px-3.5 text-[12px] font-semibold text-[#fca5a5] hover:bg-[#dc2626]/30"
          >
            <Square size={12} className="fill-current" />
            <span>إيقاف</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => runWorkflow('manual')}
            className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--oc-accent-border)] bg-[var(--oc-accent)] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[var(--oc-accent-hover)]"
          >
            <Play size={13} className="fill-current" />
            <span>تشغيل</span>
          </button>
        )}

        <button
          type="button"
          aria-label="تبديل لوحة الوكيل الذكي"
          title="منشئ الوكلاء والتدفقات"
          aria-pressed={isCopilotVisible}
          onClick={() => setCopilotCollapsed(!copilotCollapsed)}
          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
            isCopilotVisible
              ? 'border-[var(--oc-accent-border)] bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
              : 'border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)] text-[var(--oc-text-secondary)] hover:text-[var(--oc-text-primary)]'
          }`}
        >
          <Bot size={15} />
        </button>

        {/* Top-left Registry Icon Button — deliberately icon-only without "سوق" text */}
        <button
          type="button"
          data-testid="registry-icon-btn"
          aria-label="مكتبة الإضافات وخوادم MCP"
          title="الإضافات وخوادم MCP"
          onClick={() => setUiFlag('isRegistryOpen', true)}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)] text-[var(--oc-text-secondary)] transition-colors hover:border-[var(--oc-accent-border)] hover:bg-[var(--oc-accent-soft)] hover:text-[var(--oc-accent-bright)]"
        >
          <Blocks size={15} />
        </button>
      </div>
    </header>
  );
};
