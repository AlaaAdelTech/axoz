import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Pin,
  PinOff,
  Play,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import { useAutomationStore } from '../../store/useAutomationStore';
import { getNodeDefinition } from '../../registry/nodeRegistry';
import {
  evaluateTemplate,
  extractSchemaPaths,
  hasExpressionSyntax,
} from '../../engine/expressionEngine';
import { NodeIcon } from '../common/NodeIcon';

type DataViewMode = 'json' | 'table' | 'schema';

function renderDataView(
  data: Record<string, unknown> | null | undefined,
  mode: DataViewMode,
  onInsertExpr?: (path: string) => void
) {
  if (!data || Object.keys(data).length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[var(--oc-border-strong)] p-6 text-center text-[12px] text-[var(--oc-text-muted)]">
        لا توجد بيانات متاحة بعد. شغّل التدفق أو اختبر الخطوة لعرض المخرجات.
      </div>
    );
  }

  if (mode === 'json') {
    return (
      <pre
        dir="ltr"
        className="overflow-auto rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-3 font-mono text-[11px] leading-relaxed text-[var(--oc-accent-bright)] whitespace-pre-wrap break-words"
      >
        {JSON.stringify(data, null, 2)}
      </pre>
    );
  }

  if (mode === 'table') {
    const entries = Object.entries(data);
    return (
      <div className="overflow-x-auto rounded-lg border border-[var(--oc-border-subtle)]">
        <table dir="ltr" className="w-full border-collapse text-left text-[11.5px]">
          <thead>
            <tr className="border-b border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)] text-[var(--oc-text-secondary)]">
              <th className="px-3 py-2 font-medium">Field</th>
              <th className="px-3 py-2 font-medium">Value</th>
            </tr>
          </thead>
          <tbody>
            {entries.map(([k, v]) => (
              <tr
                key={k}
                className="border-b border-[var(--oc-border-subtle)]/70 last:border-b-0 hover:bg-[var(--oc-bg-hover)]"
              >
                <td className="px-3 py-2 font-mono text-[var(--oc-accent-bright)]">{k}</td>
                <td className="max-w-[180px] truncate px-3 py-2 font-mono text-[var(--oc-text-primary)]">
                  {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const schemaFields = extractSchemaPaths(data);
  return (
    <div dir="ltr" className="flex flex-col gap-1">
      {schemaFields.map((field) => (
        <button
          key={field.path}
          type="button"
          onClick={() => onInsertExpr?.(field.path)}
          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-2.5 py-1.5 text-left transition-colors hover:border-[var(--oc-accent-border)]"
        >
          <span className="truncate font-mono text-[11px] text-[var(--oc-text-primary)]">
            {field.path}
          </span>
          <span className="shrink-0 font-mono text-[10px] text-[var(--oc-text-muted)]">
            {field.type}
          </span>
        </button>
      ))}
      {onInsertExpr && (
        <p className="mt-1.5 text-right text-[10.5px] text-[var(--oc-text-muted)]" dir="rtl">
          انقر على أي حقل لنسخ تعبيره <code className="font-mono">{'{{ $json.* }}'}</code>
        </p>
      )}
    </div>
  );
}

/**
 * 3-Pane Node Inspector Modal.
 * Fully theme-adaptive via `--oc-*` tokens with RTL-aware horizontal split resizing.
 */
export const NodeInspectorModal: React.FC = () => {
  const inspectedNodeId = useAutomationStore((s) => s.inspectedNodeId);
  const setInspectedNodeId = useAutomationStore((s) => s.setInspectedNodeId);
  const workflows = useAutomationStore((s) => s.workflows);
  const activeWorkflowId = useAutomationStore((s) => s.activeWorkflowId);
  const catalog = useAutomationStore((s) => s.catalog);
  const updateNodeData = useAutomationStore((s) => s.updateNodeData);
  const testSingleNode = useAutomationStore((s) => s.testSingleNode);
  const showToast = useAutomationStore((s) => s.showToast);

  const [inputMode, setInputMode] = useState<DataViewMode>('json');
  const [outputMode, setOutputMode] = useState<DataViewMode>('json');
  const [centerTab, setCenterTab] = useState<'params' | 'settings'>('params');

  const [inputWidthPct, setInputWidthPct] = useState<number>(29);
  const [outputWidthPct, setOutputWidthPct] = useState<number>(29);
  const [resizingPane, setResizingPane] = useState<'input' | 'output' | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!resizingPane) return;
    const prevSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'ew-resize';

    const onMove = (e: PointerEvent) => {
      if (!bodyRef.current) return;
      const rect = bodyRef.current.getBoundingClientRect();
      const total = Math.max(rect.width, 1);
      if (resizingPane === 'input') {
        // Right pane in RTL
        const pct = Math.min(48, Math.max(18, Math.round(((rect.right - e.clientX) / total) * 100)));
        setInputWidthPct(pct);
      } else {
        // Left pane in RTL
        const pct = Math.min(48, Math.max(18, Math.round(((e.clientX - rect.left) / total) * 100)));
        setOutputWidthPct(pct);
      }
    };

    const onUp = () => setResizingPane(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      document.body.style.userSelect = prevSelect;
      document.body.style.cursor = prevCursor;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [resizingPane]);

  const activeWorkflow = workflows.find((w) => w.id === activeWorkflowId) ?? workflows[0];
  const node = activeWorkflow?.nodes.find((n) => n.id === inspectedNodeId);

  const def = useMemo(
    () => (node ? getNodeDefinition(node.data.nodeType, catalog) : undefined),
    [node, catalog]
  );

  if (!inspectedNodeId || !activeWorkflow || !node) return null;

  const incomingEdges = activeWorkflow.edges.filter((e) => e.target === node.id);
  let inputJson: Record<string, unknown> = {};
  const nodeOutputsByLabel: Record<string, Record<string, unknown>> = {};
  for (const wfNode of activeWorkflow.nodes) {
    if (wfNode.data.runtimeOutput) {
      nodeOutputsByLabel[wfNode.data.label] = wfNode.data.runtimeOutput;
    }
  }
  for (const edge of incomingEdges) {
    const parent = activeWorkflow.nodes.find((n) => n.id === edge.source);
    if (parent?.data.runtimeOutput) {
      inputJson = { ...inputJson, ...parent.data.runtimeOutput };
    }
  }

  const effectiveOutput = node.data.pinnedOutput ?? node.data.runtimeOutput ?? null;
  const exprCtx = { currentJson: inputJson, nodeOutputsByLabel };

  const handleCopyExpression = (path: string) => {
    const expr = `{{ ${path} }}`;
    navigator.clipboard?.writeText(expr).catch(() => {});
    showToast(`تم نسخ التعبير ${expr}`, 'info');
  };

  const updateParam = (key: string, value: unknown) => {
    updateNodeData(node.id, {
      params: { ...node.data.params, [key]: value },
    });
  };

  const updateSetting = (key: string, value: unknown) => {
    updateNodeData(node.id, {
      settings: { ...node.data.settings, [key]: value },
    });
  };

  const handleTogglePin = () => {
    if (node.data.pinnedOutput) {
      updateNodeData(node.id, { pinnedOutput: null }, true);
      showToast('تم إلغاء تثبيت البيانات', 'info');
    } else if (node.data.runtimeOutput) {
      updateNodeData(node.id, { pinnedOutput: node.data.runtimeOutput }, true);
      showToast('تم تثبيت مخرجات الخطوة للاختبار السريع', 'success');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`فحص وتعديل العقدة ${node.data.label}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={() => setInspectedNodeId(null)}
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="oc-animate-in flex h-[min(740px,88vh)] w-[min(1260px,95vw)] flex-col overflow-hidden rounded-2xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-panel)] shadow-[var(--oc-shadow-lg)]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
              style={{ backgroundColor: def?.accentColor ?? '#14866d' }}
            >
              <NodeIcon name={def?.icon} size={18} />
            </div>
            <div className="min-w-0">
              <input
                type="text"
                aria-label="اسم العقدة"
                value={node.data.label}
                onChange={(e) => updateNodeData(node.id, { label: e.target.value })}
                className="w-[260px] max-w-full rounded border border-transparent bg-transparent px-1.5 py-0.5 text-[14px] font-semibold text-[var(--oc-text-primary)] hover:border-[var(--oc-border-strong)] focus:border-[var(--oc-accent)] focus:bg-[var(--oc-bg-input)] focus:outline-none"
              />
              <div className="px-1.5 text-[11px] text-[var(--oc-text-muted)]" dir="ltr">
                {def?.name ?? node.data.nodeType} · v{def?.version ?? '1.0'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => testSingleNode(node.id)}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-[var(--oc-accent-border)] bg-[var(--oc-accent)] px-3.5 text-[12px] font-semibold text-white hover:bg-[var(--oc-accent-hover)]"
            >
              <Play size={12} className="fill-current" />
              <span>اختبار الخطوة</span>
            </button>
            <button
              type="button"
              aria-label="إغلاق نافذة العقدة"
              onClick={() => setInspectedNodeId(null)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* 3-Column Resizable Body */}
        <div
          ref={bodyRef}
          className="flex flex-1 flex-col overflow-hidden lg:flex-row"
        >
          {/* Pane 1 (Right in RTL): Input */}
          <div
            style={{ flexBasis: `${inputWidthPct}%` }}
            className="flex min-w-[200px] shrink-0 flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3.5 py-2">
              <span className="text-[11.5px] font-semibold text-[var(--oc-text-primary)]">
                المدخلات (Input)
              </span>
              <div className="flex items-center gap-0.5 rounded-md border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-panel)] p-0.5">
                {(['json', 'table', 'schema'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setInputMode(m)}
                    className={`rounded px-2 py-0.5 font-mono text-[10px] uppercase ${
                      inputMode === m
                        ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                        : 'text-[var(--oc-text-muted)] hover:text-[var(--oc-text-primary)]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3.5">
              {renderDataView(inputJson, inputMode, handleCopyExpression)}
            </div>
          </div>

          {/* Splitter 1: Input <-> Parameters */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="اسحب لتغيير عرض المدخلات"
            onPointerDown={(e) => {
              e.preventDefault();
              setResizingPane('input');
            }}
            onDoubleClick={() => setInputWidthPct(29)}
            className={`hidden w-[5px] shrink-0 cursor-ew-resize border-x border-[var(--oc-border-subtle)] transition-colors lg:block ${
              resizingPane === 'input'
                ? 'bg-[var(--oc-accent)]/45'
                : 'bg-[var(--oc-bg-canvas)] hover:bg-[var(--oc-accent)]/30'
            }`}
          />

          {/* Pane 2: Parameters & Settings */}
          <div className="flex min-w-[260px] flex-1 flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3.5 py-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCenterTab('params')}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-medium ${
                    centerTab === 'params'
                      ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                      : 'text-[var(--oc-text-secondary)] hover:text-[var(--oc-text-primary)]'
                  }`}
                >
                  <Sliders size={12} />
                  <span>المعاملات</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCenterTab('settings')}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-medium ${
                    centerTab === 'settings'
                      ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                      : 'text-[var(--oc-text-secondary)] hover:text-[var(--oc-text-primary)]'
                  }`}
                >
                  <Sparkles size={12} />
                  <span>الإعدادات والموثوقية</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {centerTab === 'params' ? (
                <div className="flex flex-col gap-4">
                  {(def?.parameters ?? []).length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[var(--oc-border-strong)] p-6 text-center text-[12px] text-[var(--oc-text-muted)]">
                      هذه العقدة لا تتطلب معاملات إضافية.
                    </div>
                  ) : (
                    (def?.parameters ?? []).map((param) => {
                      const val = node.data.params?.[param.key] ?? param.defaultValue ?? '';
                      const isExpr = hasExpressionSyntax(val);
                      const preview =
                        isExpr && Object.keys(inputJson).length > 0
                          ? evaluateTemplate(val, exprCtx)
                          : null;

                      return (
                        <div key={param.key} className="flex flex-col gap-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-[12px] font-medium text-[var(--oc-text-primary)]">
                              {param.label}
                              {param.required && <span className="mr-1 text-[#ef4444]">*</span>}
                            </label>
                            {param.supportsExpression && (
                              <span className="font-mono text-[10px] text-[var(--oc-accent-bright)]">
                                {isExpr ? 'Expression active' : 'fx'}
                              </span>
                            )}
                          </div>

                          {param.type === 'select' ? (
                            <div className="relative">
                              <select
                                value={String(val)}
                                onChange={(e) => updateParam(param.key, e.target.value)}
                                className="h-9 w-full appearance-none rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] pr-3 pl-8 text-[12px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                              >
                                {(param.options ?? []).map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown
                                size={14}
                                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--oc-text-muted)]"
                              />
                            </div>
                          ) : param.type === 'textarea' || param.type === 'json' || param.type === 'code' ? (
                            <textarea
                              dir={param.type === 'json' || param.type === 'code' ? 'ltr' : 'auto'}
                              rows={param.type === 'code' ? 7 : 4}
                              value={String(val)}
                              onChange={(e) => updateParam(param.key, e.target.value)}
                              className={`rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-2.5 text-[12px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none ${
                                param.type === 'json' || param.type === 'code'
                                  ? 'font-mono text-[var(--oc-accent-bright)]'
                                  : ''
                              }`}
                            />
                          ) : param.type === 'number' ? (
                            <input
                              type="number"
                              value={String(val)}
                              onChange={(e) => updateParam(param.key, Number(e.target.value))}
                              className="h-9 rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3 font-mono text-[12px] tabular-nums text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                            />
                          ) : (
                            <input
                              type="text"
                              dir="auto"
                              value={String(val)}
                              placeholder={param.placeholder}
                              onChange={(e) => updateParam(param.key, e.target.value)}
                              className="h-9 rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3 font-mono text-[12px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                            />
                          )}

                          {preview !== null && (
                            <div
                              dir="ltr"
                              className="rounded-md border border-[var(--oc-accent-border)] bg-[var(--oc-accent-soft)] px-2.5 py-1 font-mono text-[10.5px] text-[var(--oc-accent-bright)]"
                            >
                              Preview: {preview}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  <label className="flex items-center justify-between rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3.5 py-2.5">
                    <span className="text-[12.5px] text-[var(--oc-text-primary)]">
                      إعادة المحاولة عند الفشل (Retry)
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(node.data.settings.retryOnFail)}
                      onChange={(e) => updateSetting('retryOnFail', e.target.checked)}
                      className="h-4 w-4 accent-[var(--oc-accent)]"
                    />
                  </label>
                  {node.data.settings.retryOnFail && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1">
                        <label className="text-[11px] text-[var(--oc-text-muted)]">عدد المحاولات</label>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={node.data.settings.maxRetries}
                          onChange={(e) => updateSetting('maxRetries', Number(e.target.value))}
                          className="h-9 rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3 font-mono text-[12px] tabular-nums text-[var(--oc-text-primary)]"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[11px] text-[var(--oc-text-muted)]">الفاصل الزمني (ms)</label>
                        <input
                          type="number"
                          step={250}
                          value={node.data.settings.retryDelayMs}
                          onChange={(e) => updateSetting('retryDelayMs', Number(e.target.value))}
                          className="h-9 rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3 font-mono text-[12px] tabular-nums text-[var(--oc-text-primary)]"
                        />
                      </div>
                    </div>
                  )}

                  <label className="flex items-center justify-between rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3.5 py-2.5">
                    <span className="text-[12.5px] text-[var(--oc-text-primary)]">
                      متابعة التدفق عند الخطأ
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(node.data.settings.continueOnFail)}
                      onChange={(e) => updateSetting('continueOnFail', e.target.checked)}
                      className="h-4 w-4 accent-[var(--oc-accent)]"
                    />
                  </label>

                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-[var(--oc-text-muted)]">
                      المهلة القصوى (Timeout ms)
                    </label>
                    <input
                      type="number"
                      step={500}
                      value={node.data.settings.timeoutMs}
                      onChange={(e) => updateSetting('timeoutMs', Number(e.target.value))}
                      className="h-9 rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3 font-mono text-[12px] tabular-nums text-[var(--oc-text-primary)]"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-[var(--oc-text-muted)]">ملاحظات التوثيق</label>
                    <textarea
                      rows={3}
                      value={node.data.settings.notes ?? ''}
                      onChange={(e) => updateSetting('notes', e.target.value)}
                      placeholder="اشرح الغرض التشغيلي لهذه العقدة..."
                      className="rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-2.5 text-[12px] text-[var(--oc-text-primary)] placeholder:text-[var(--oc-text-muted)]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Splitter 2: Parameters <-> Output */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="اسحب لتغيير عرض المخرجات"
            onPointerDown={(e) => {
              e.preventDefault();
              setResizingPane('output');
            }}
            onDoubleClick={() => setOutputWidthPct(29)}
            className={`hidden w-[5px] shrink-0 cursor-ew-resize border-x border-[var(--oc-border-subtle)] transition-colors lg:block ${
              resizingPane === 'output'
                ? 'bg-[var(--oc-accent)]/45'
                : 'bg-[var(--oc-bg-canvas)] hover:bg-[var(--oc-accent)]/30'
            }`}
          />

          {/* Pane 3 (Left in RTL): Output */}
          <div
            style={{ flexBasis: `${outputWidthPct}%` }}
            className="flex min-w-[200px] shrink-0 flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3.5 py-2">
              <div className="flex items-center gap-2">
                <span className="text-[11.5px] font-semibold text-[var(--oc-text-primary)]">
                  المخرجات (Output)
                </span>
                {typeof node.data.runtimeDurationMs === 'number' && (
                  <span className="font-mono text-[10px] tabular-nums text-[#22c55e]">
                    <Check size={10} className="ml-0.5 inline" />
                    {node.data.runtimeDurationMs}ms
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!node.data.runtimeOutput && !node.data.pinnedOutput}
                  aria-label={node.data.pinnedOutput ? 'إلغاء تثبيت البيانات' : 'تثبيت البيانات'}
                  title={node.data.pinnedOutput ? 'إلغاء تثبيت المخرجات' : 'تثبيت المخرجات للاختبار'}
                  onClick={handleTogglePin}
                  className={`rounded p-1 transition-colors disabled:opacity-35 ${
                    node.data.pinnedOutput
                      ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                      : 'text-[var(--oc-text-muted)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
                  }`}
                >
                  {node.data.pinnedOutput ? <PinOff size={13} /> : <Pin size={13} />}
                </button>
                <div className="flex items-center gap-0.5 rounded-md border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-panel)] p-0.5">
                  {(['json', 'table', 'schema'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setOutputMode(m)}
                      className={`rounded px-2 py-0.5 font-mono text-[10px] uppercase ${
                        outputMode === m
                          ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                          : 'text-[var(--oc-text-muted)] hover:text-[var(--oc-text-primary)]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3.5">
              {renderDataView(effectiveOutput, outputMode)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
