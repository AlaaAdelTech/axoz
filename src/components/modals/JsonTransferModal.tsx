import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  FileJson,
  FolderOpen,
  FolderUp,
  Upload,
  X,
} from 'lucide-react';
import { useAutomationStore } from '../../store/useAutomationStore';
import { validateWorkflowDocumentJson } from '../../engine/dagRunner';
import {
  buildFolderBundle,
  parseFolderBundleJson,
  parseUploadedDirectoryFiles,
  type FolderParseResult,
} from '../../utils/workflowFolders';

function triggerJsonDownload(fileName: string, data: string): void {
  const blob = new Blob([data], { type: 'application/json' });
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
 * Unified JSON Transfer & Full Folder Import/Export Modal.
 * Theme-adaptive via `--oc-*` tokens.
 */
export const JsonTransferModal: React.FC = () => {
  const isOpen = useAutomationStore((s) => s.isJsonModalOpen);
  const jsonModalMode = useAutomationStore((s) => s.jsonModalMode);
  const jsonModalTargetFolderId = useAutomationStore((s) => s.jsonModalTargetFolderId);
  const setUiFlag = useAutomationStore((s) => s.setUiFlag);
  const workflows = useAutomationStore((s) => s.workflows);
  const folders = useAutomationStore((s) => s.folders);
  const activeWorkflowId = useAutomationStore((s) => s.activeWorkflowId);
  const importWorkflowJson = useAutomationStore((s) => s.importWorkflowJson);
  const importFolderWorkflows = useAutomationStore((s) => s.importFolderWorkflows);
  const showToast = useAutomationStore((s) => s.showToast);

  const activeWorkflow = workflows.find((w) => w.id === activeWorkflowId) ?? workflows[0];

  const [tab, setTab] = useState<'workflow' | 'folder'>('workflow');
  const [jsonText, setJsonText] = useState('');
  const [singleImportMode, setSingleImportMode] = useState<'replace' | 'create'>('replace');
  const [targetFolderId, setTargetFolderId] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Folder import/export state
  const [exportFolderId, setExportFolderId] = useState<string>('');
  const [folderJsonText, setFolderJsonText] = useState('');
  const [folderPreview, setFolderPreview] = useState<FolderParseResult | null>(null);
  const [customFolderName, setCustomFolderName] = useState('');

  const singleFileRef = useRef<HTMLInputElement>(null);
  const bundleFileRef = useRef<HTMLInputElement>(null);
  const directoryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTab(jsonModalMode);
    setErrorMsg(null);
    setFolderPreview(null);
    setFolderJsonText('');
    setCustomFolderName('');
    setTargetFolderId(jsonModalTargetFolderId ?? activeWorkflow?.folderId ?? '');
    setExportFolderId(folders[0]?.id ?? '');
    if (activeWorkflow) {
      setJsonText(JSON.stringify(activeWorkflow, null, 2));
      setSingleImportMode('replace');
    } else {
      setJsonText('');
      setSingleImportMode('create');
    }
  }, [isOpen, jsonModalMode, jsonModalTargetFolderId, activeWorkflow, folders]);

  // Attach webkitdirectory attribute safely without TS conflict
  useEffect(() => {
    if (directoryInputRef.current) {
      directoryInputRef.current.setAttribute('webkitdirectory', '');
      directoryInputRef.current.setAttribute('directory', '');
    }
  }, [isOpen, tab]);

  if (!isOpen) return null;

  const close = () => setUiFlag('isJsonModalOpen', false);

  const handleCopySingle = () => {
    navigator.clipboard?.writeText(jsonText).catch(() => {});
    showToast('تم نسخ مخطط التدفق إلى الحافظة', 'success');
  };

  const handleDownloadSingle = () => {
    const safeName =
      (activeWorkflow?.name ?? 'workflow')
        .replace(/[^\p{L}\p{N}_-]+/gu, '_')
        .replace(/^_+|_+$/g, '') || 'workflow';
    triggerJsonDownload(`${safeName}.json`, jsonText);
    showToast('تم تنزيل ملف التدفق', 'success');
  };

  const handleSingleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setJsonText(text);
    setErrorMsg(null);
    e.target.value = '';
  };

  const handleImportSingle = () => {
    const check = validateWorkflowDocumentJson(jsonText);
    if (!check.ok || !check.data) {
      setErrorMsg(check.error ?? 'مخطط JSON غير صالح.');
      return;
    }
    importWorkflowJson(check.data.name, check.data.nodes, check.data.edges, {
      createNew: singleImportMode === 'create',
      folderId: targetFolderId || null,
    });
    close();
  };

  const handleExportSelectedFolder = () => {
    const folder = folders.find((f) => f.id === exportFolderId);
    if (!folder) return;
    const bundle = buildFolderBundle(folder, workflows);
    const safeName =
      folder.name.replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '') || 'folder';
    triggerJsonDownload(`${safeName}.axoz-folder.json`, JSON.stringify(bundle, null, 2));
    showToast(`تم تصدير مجلد "${folder.name}" (${bundle.workflows.length} تدفق)`, 'success');
  };

  const handleCopySelectedFolder = () => {
    const folder = folders.find((f) => f.id === exportFolderId);
    if (!folder) return;
    const bundle = buildFolderBundle(folder, workflows);
    navigator.clipboard?.writeText(JSON.stringify(bundle, null, 2)).catch(() => {});
    showToast(`تم نسخ حزمة مجلد "${folder.name}"`, 'success');
  };

  const handleBundleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setFolderJsonText(text);
    // Strip both current .axoz-folder.json and legacy OpenClaw .openclaw-folder.json suffixes.
    const fallbackName = file.name.replace(/\.((?:axoz|openclaw)-folder\.)?json$/i, '').trim() || 'فولدر مستورد';
    const parsed = parseFolderBundleJson(text, fallbackName);
    setFolderPreview(parsed);
    setCustomFolderName(parsed.folderName);
    setErrorMsg(parsed.ok ? null : parsed.error ?? 'حزمة الفولدر غير صالحة.');
    e.target.value = '';
  };

  const handleDirectoryChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const entries: Array<{ name: string; content: string; relativePath?: string }> = [];
    for (const file of Array.from(fileList)) {
      if (!file.name.toLowerCase().endsWith('.json')) continue;
      const content = await file.text();
      entries.push({
        name: file.name,
        content,
        relativePath: (file as File & { webkitRelativePath?: string }).webkitRelativePath,
      });
    }

    const parsed = parseUploadedDirectoryFiles(entries, 'مجلد مستورد');
    setFolderPreview(parsed);
    setCustomFolderName(parsed.folderName);
    setErrorMsg(parsed.ok ? null : parsed.error ?? 'لم يتم العثور على تدفقات صالحة.');
    e.target.value = '';
  };

  const handleValidateFolderText = () => {
    if (!folderJsonText.trim()) {
      setErrorMsg('ألصق محتوى حزمة المجلد أو اختر مجلداً من جهازك أولاً.');
      return;
    }
    const parsed = parseFolderBundleJson(folderJsonText, customFolderName || 'فولدر مستورد');
    setFolderPreview(parsed);
    if (parsed.ok) {
      setCustomFolderName(parsed.folderName);
      setErrorMsg(null);
    } else {
      setErrorMsg(parsed.error ?? 'المحتوى غير صالح.');
    }
  };

  const handleCommitFolderImport = () => {
    let preview = folderPreview;
    if (!preview && folderJsonText.trim()) {
      preview = parseFolderBundleJson(folderJsonText, customFolderName || 'فولدر مستورد');
    }
    if (!preview || !preview.ok || preview.workflows.length === 0) {
      setErrorMsg(preview?.error ?? 'اختر مجلداً أو ألصق حزمة JSON صالحة أولاً.');
      return;
    }
    importFolderWorkflows(
      customFolderName.trim() || preview.folderName,
      preview.workflows,
      preview.folderColor
    );
    close();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="استيراد وتصدير التدفقات والمجلدات"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={close}
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="oc-animate-in flex h-[min(680px,88vh)] w-[min(820px,95vw)] flex-col overflow-hidden rounded-2xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-panel)] shadow-[var(--oc-shadow-lg)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)] px-4 py-3">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--oc-text-primary)]">
              استيراد وتصدير التدفقات والمجلدات
            </h2>
            <p className="mt-0.5 text-[11px] text-[var(--oc-text-muted)]">
              صدّر تدفقاً واحداً أو مجلداً كاملاً، أو استورد ملفات JSON من جهازك مباشرة.
            </p>
          </div>
          <button
            type="button"
            aria-label="إغلاق نافذة JSON"
            onClick={close}
            className="rounded-lg p-1.5 text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
          >
            <X size={16} />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-1 border-b border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-4 py-2">
          <button
            type="button"
            data-testid="json-tab-workflow"
            onClick={() => {
              setTab('workflow');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
              tab === 'workflow'
                ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                : 'text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
            }`}
          >
            <FileJson size={13} />
            <span>تدفق واحد</span>
          </button>
          <button
            type="button"
            data-testid="json-tab-folder"
            onClick={() => {
              setTab('folder');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
              tab === 'folder'
                ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                : 'text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
            }`}
          >
            <FolderOpen size={13} />
            <span>فولدر كامل</span>
          </button>
        </div>

        {/* Body */}
        {tab === 'workflow' ? (
          <div className="flex flex-1 flex-col gap-3 overflow-hidden p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-1 text-[11.5px]">
                <button
                  type="button"
                  onClick={() => setSingleImportMode('replace')}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    singleImportMode === 'replace'
                      ? 'bg-[var(--oc-accent)] font-medium text-white'
                      : 'text-[var(--oc-text-secondary)] hover:text-[var(--oc-text-primary)]'
                  }`}
                >
                  استبدال التدفق الحالي
                </button>
                <button
                  type="button"
                  onClick={() => setSingleImportMode('create')}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    singleImportMode === 'create'
                      ? 'bg-[var(--oc-accent)] font-medium text-white'
                      : 'text-[var(--oc-text-secondary)] hover:text-[var(--oc-text-primary)]'
                  }`}
                >
                  إنشاء كتدفق جديد
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-[11px] text-[var(--oc-text-muted)]">المجلد المستهدف:</label>
                <div className="relative">
                  <select
                    aria-label="المجلد المستهدف"
                    value={targetFolderId}
                    onChange={(e) => setTargetFolderId(e.target.value)}
                    className="h-8 appearance-none rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] pr-2.5 pl-7 text-[11.5px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                  >
                    <option value="">بدون مجلد</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={13}
                    className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[var(--oc-text-muted)]"
                  />
                </div>

                <input
                  ref={singleFileRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleSingleFileChange}
                />
                <button
                  type="button"
                  onClick={() => singleFileRef.current?.click()}
                  className="flex h-8 items-center gap-1.5 rounded-lg border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] px-2.5 text-[11.5px] text-[var(--oc-text-primary)] hover:border-[var(--oc-accent-border)]"
                >
                  <Upload size={12} />
                  <span>فتح ملف</span>
                </button>
              </div>
            </div>

            <textarea
              dir="ltr"
              value={jsonText}
              onChange={(e) => {
                setJsonText(e.target.value);
                setErrorMsg(null);
              }}
              aria-label="محتوى مخطط JSON"
              className="flex-1 resize-none rounded-xl border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-3 font-mono text-[11.5px] leading-relaxed text-[var(--oc-accent-bright)] focus:border-[var(--oc-accent)] focus:outline-none"
            />

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-lg border border-[#dc2626]/40 bg-[#dc2626]/10 px-3 py-2 text-[12px] text-[#ef4444]">
                <AlertCircle size={14} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto p-4">
            {/* Import Local Directory or Bundle Card */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-3.5">
                <div>
                  <h3 className="text-[12.5px] font-semibold text-[var(--oc-text-primary)]">
                    استيراد مجلد من جهازك
                  </h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--oc-text-muted)]">
                    اختر مجلداً يحتوي على ملفات تدفق JSON وسيتم إنشاؤه تلقائياً مع كل تدفقاته الصالحة.
                  </p>
                </div>
                <input
                  ref={directoryInputRef}
                  type="file"
                  multiple
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleDirectoryChange}
                />
                <button
                  type="button"
                  data-testid="pick-local-folder-btn"
                  onClick={() => directoryInputRef.current?.click()}
                  className="flex h-9 items-center justify-center gap-2 rounded-lg bg-[var(--oc-accent)] text-[12px] font-semibold text-white hover:bg-[var(--oc-accent-hover)]"
                >
                  <FolderUp size={15} />
                  <span>اختيار مجلد كامل</span>
                </button>
              </div>

              <div className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-3.5">
                <div>
                  <h3 className="text-[12.5px] font-semibold text-[var(--oc-text-primary)]">
                    تصدير مجلد محفوظ
                  </h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--oc-text-muted)]">
                    اجمع كل تدفقات مجلد محدد في ملف حزمة واحد قابل للمشاركة أو إعادة الاستيراد لاحقاً.
                  </p>
                </div>
                {folders.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[var(--oc-border-subtle)] px-3 py-2 text-center text-[11px] text-[var(--oc-text-muted)]">
                    أنشئ مجلداً من قائمة التدفقات أولاً لتصديره.
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <div className="relative flex-1">
                      <select
                        aria-label="اختيار مجلد للتصدير"
                        value={exportFolderId}
                        onChange={(e) => setExportFolderId(e.target.value)}
                        className="h-9 w-full appearance-none rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-panel)] pr-3 pl-8 text-[12px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                      >
                        {folders.map((f) => {
                          const count = workflows.filter((w) => w.folderId === f.id).length;
                          return (
                            <option key={f.id} value={f.id}>
                              {f.name} ({count})
                            </option>
                          );
                        })}
                      </select>
                      <ChevronDown
                        size={14}
                        className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--oc-text-muted)]"
                      />
                    </div>
                    <button
                      type="button"
                      title="نسخ حزمة المجلد"
                      onClick={handleCopySelectedFolder}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] text-[var(--oc-text-primary)] hover:border-[var(--oc-accent-border)]"
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      title="تنزيل حزمة المجلد"
                      onClick={handleExportSelectedFolder}
                      className="flex h-9 items-center gap-1.5 rounded-lg border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] px-3 text-[11.5px] font-medium text-[var(--oc-text-primary)] hover:border-[var(--oc-accent-border)]"
                    >
                      <Download size={13} />
                      <span>تنزيل</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Bundle JSON Paste / File Upload */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11.5px] font-semibold text-[var(--oc-text-secondary)]">
                  أو ألصق حزمة مجلد JSON (أو مصفوفة تدفقات)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={bundleFileRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={handleBundleFileChange}
                  />
                  <button
                    type="button"
                    onClick={() => bundleFileRef.current?.click()}
                    className="flex h-7 items-center gap-1 rounded-md border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)] px-2.5 text-[11px] text-[var(--oc-text-secondary)] hover:text-[var(--oc-text-primary)]"
                  >
                    <Upload size={11} />
                    <span>رفع ملف حزمة</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleValidateFolderText}
                    className="flex h-7 items-center gap-1 rounded-md border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)] px-2.5 text-[11px] text-[var(--oc-text-primary)] hover:border-[var(--oc-accent-border)]"
                  >
                    <span>فحص ومعاينة</span>
                  </button>
                </div>
              </div>
              <textarea
                dir="ltr"
                rows={5}
                data-testid="folder-bundle-textarea"
                value={folderJsonText}
                onChange={(e) => {
                  setFolderJsonText(e.target.value);
                  setFolderPreview(null);
                  setErrorMsg(null);
                }}
                // Note: "openclaw.folder.bundle.v1" is the underlying OpenClaw bundle format identifier.
                placeholder='{"format": "openclaw.folder.bundle.v1", "folder": {"name": "مبيعات"}, "workflows": [...]}'
                className="w-full resize-y rounded-xl border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-3 font-mono text-[11px] leading-relaxed text-[var(--oc-accent-bright)] placeholder:text-[var(--oc-text-muted)] focus:border-[var(--oc-accent)] focus:outline-none"
              />
            </div>

            {/* Live Folder Import Preview */}
            {folderPreview && folderPreview.ok && (
              <div className="rounded-xl border border-[#16a34a]/40 bg-[#16a34a]/10 p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#22c55e]">
                    <CheckCircle2 size={14} />
                    <span>
                      جاهز لاستيراد {folderPreview.workflows.length} تدفق
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label className="text-[11px] text-[var(--oc-text-secondary)]">اسم المجلد:</label>
                    <input
                      type="text"
                      value={customFolderName}
                      onChange={(e) => setCustomFolderName(e.target.value)}
                      className="h-7 w-[180px] rounded-md border border-[var(--oc-border-strong)] bg-[var(--oc-bg-panel)] px-2 text-[11.5px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {folderPreview.workflows.map((wf, idx) => (
                    <span
                      key={`${wf.name}-${idx}`}
                      className="rounded-md border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-panel)] px-2 py-0.5 text-[11px] text-[var(--oc-text-primary)]"
                    >
                      {wf.name} ({wf.nodes.length} عقدة)
                    </span>
                  ))}
                </div>
                {folderPreview.skipped.length > 0 && (
                  <p className="mt-2 text-[10.5px] text-[#f59e0b]">
                    تم تجاوز {folderPreview.skipped.length} ملف غير صالح:{' '}
                    {folderPreview.skipped.map((s) => s.fileName).join('، ')}
                  </p>
                )}
              </div>
            )}

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-lg border border-[#dc2626]/40 bg-[#dc2626]/10 px-3 py-2 text-[12px] text-[#ef4444]">
                <AlertCircle size={14} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-4 py-3">
          {tab === 'workflow' ? (
            <>
              <button
                type="button"
                onClick={handleDownloadSingle}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] px-3 text-[12px] font-medium text-[var(--oc-text-primary)] hover:bg-[var(--oc-bg-hover)]"
              >
                <Download size={13} />
                <span>تنزيل</span>
              </button>
              <button
                type="button"
                onClick={handleCopySingle}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] px-3.5 text-[12px] font-medium text-[var(--oc-text-primary)] hover:bg-[var(--oc-bg-hover)]"
              >
                <Copy size={13} />
                <span>نسخ JSON</span>
              </button>
              <button
                type="button"
                onClick={handleImportSingle}
                className="flex h-9 items-center gap-1.5 rounded-lg bg-[var(--oc-accent)] px-4 text-[12px] font-semibold text-white hover:bg-[var(--oc-accent-hover)]"
              >
                <Upload size={13} />
                <span>تطبيق واستيراد</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={close}
                className="flex h-9 items-center rounded-lg border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] px-3.5 text-[12px] font-medium text-[var(--oc-text-primary)] hover:bg-[var(--oc-bg-hover)]"
              >
                إغلاق
              </button>
              <button
                type="button"
                data-testid="commit-folder-import-btn"
                onClick={handleCommitFolderImport}
                className="flex h-9 items-center gap-1.5 rounded-lg bg-[var(--oc-accent)] px-4 text-[12px] font-semibold text-white hover:bg-[var(--oc-accent-hover)]"
              >
                <FolderUp size={13} />
                <span>استيراد الفولدر بالكامل</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
