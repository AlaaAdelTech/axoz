import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Maximize2,
  Minimize2,
  PauseCircle,
  RotateCcw,
  Terminal,
  X,
} from 'lucide-react';
import { useAutomationStore } from '../../store/useAutomationStore';

// localStorage key retained for compatibility with existing OpenClaw host layouts.
const CONSOLE_PREFS_KEY = 'openclaw.automation.consoleLayout.v1';

interface ConsoleLayoutPrefs {
  height: number;
  runsWidth: number;
  detailWidthPct: number;
}

const DEFAULT_LAYOUT: ConsoleLayoutPrefs = {
  height: 248,
  runsWidth: 204,
  detailWidthPct: 40,
};

function loadConsoleLayout(): ConsoleLayoutPrefs {
  if (typeof window === 'undefined') return DEFAULT_LAYOUT;
  try {
    const raw = window.localStorage.getItem(CONSOLE_PREFS_KEY);
    if (!raw) return DEFAULT_LAYOUT;
    const parsed = JSON.parse(raw) as Partial<ConsoleLayoutPrefs>;
    return {
      height:
        typeof parsed.height === 'number'
          ? Math.min(720, Math.max(150, Math.round(parsed.height)))
          : DEFAULT_LAYOUT.height,
      runsWidth:
        typeof parsed.runsWidth === 'number'
          ? Math.min(360, Math.max(140, Math.round(parsed.runsWidth)))
          : DEFAULT_LAYOUT.runsWidth,
      detailWidthPct:
        typeof parsed.detailWidthPct === 'number'
          ? Math.min(68, Math.max(22, Math.round(parsed.detailWidthPct)))
          : DEFAULT_LAYOUT.detailWidthPct,
    };
  } catch {
    return DEFAULT_LAYOUT;
  }
}

function saveConsoleLayout(prefs: ConsoleLayoutPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONSOLE_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

type StepFilter = 'all' | 'errors' | 'success';

/**
 * Enterprise Bottom Execution & Error Console.
 *
 * - Vertical resize handle on top edge (drag upward/downward freely, double-click to reset)
 * - Horizontal split-pane handles between Runs History | Steps/Errors | Payload Inspector (RTL-aware)
 * - Dedicated Errors filter tab & inline error banner
 * - Persists dimensions in localStorage
 */
export const ExecutionConsoleDrawer: React.FC = () => {
  const isOpen = useAutomationStore((s) => s.isExecutionConsoleOpen);
  const setUiFlag = useAutomationStore((s) => s.setUiFlag);
  const executionHistory = useAutomationStore((s) => s.executionHistory);
  const activeRunId = useAutomationStore((s) => s.activeRunId);
  const selectRunRecord = useAutomationStore((s) => s.selectRunRecord);
  const focusNodeOnCanvas = useAutomationStore((s) => s.focusNodeOnCanvas);
  const replayRun = useAutomationStore((s) => s.replayRun);
  const isExecuting = useAutomationStore((s) => s.isExecuting);
  const isReplaying = useAutomationStore((s) => s.isReplaying);

  const [selectedStepKey, setSelectedStepKey] = useState<string | null>(null);
  const [stepFilter, setStepFilter] = useState<StepFilter>('all');
  const [layout, setLayout] = useState<ConsoleLayoutPrefs>(loadConsoleLayout);
  const [isMaximized, setIsMaximized] = useState(false);
  const [dragMode, setDragMode] = useState<'height' | 'runs' | 'detail' | null>(null);

  const containerRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const preMaxHeightRef = useRef<number>(layout.height);

  // Persist layout changes
  useEffect(() => {
    saveConsoleLayout(layout);
  }, [layout]);

  // Global drag listeners for smooth resizing
  useEffect(() => {
    if (!dragMode) return;
    const prevUserSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = dragMode === 'height' ? 'ns-resize' : 'ew-resize';

    const onMove = (e: PointerEvent) => {
      if (dragMode === 'height') {
        const maxH = Math.round(window.innerHeight * 0.78);
        const nextH = Math.min(maxH, Math.max(150, Math.round(window.innerHeight - e.clientY)));
        setIsMaximized(false);
        setLayout((prev) => ({ ...prev, height: nextH }));
      } else if (dragMode === 'runs' && bodyRef.current) {
        // In RTL, Runs pane sits on the RIGHT edge; dragging LEFT increases its width
        const rect = bodyRef.current.getBoundingClientRect();
        const nextW = Math.min(360, Math.max(140, Math.round(rect.right - e.clientX)));
        setLayout((prev) => ({ ...prev, runsWidth: nextW }));
      } else if (dragMode === 'detail' && bodyRef.current) {
        // In RTL, Detail inspector sits on the LEFT edge; dragging RIGHT increases its width
        const rect = bodyRef.current.getBoundingClientRect();
        const widthPx = e.clientX - rect.left;
        const pct = Math.min(68, Math.max(22, Math.round((widthPx / Math.max(rect.width, 1)) * 100)));
        setLayout((prev) => ({ ...prev, detailWidthPct: pct }));
      }
    };

    const onUp = () => {
      setDragMode(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      document.body.style.userSelect = prevUserSelect;
      document.body.style.cursor = prevCursor;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragMode]);

  const activeRun =
    executionHistory.find((r) => r.id === activeRunId) ?? executionHistory[0] ?? null;

  const errorCount = useMemo(
    () => (activeRun?.steps ?? []).filter((s) => s.status === 'error').length,
    [activeRun]
  );

  const visibleSteps = useMemo(() => {
    const all = activeRun?.steps ?? [];
    if (stepFilter === 'errors') return all.filter((s) => s.status === 'error');
    if (stepFilter === 'success') return all.filter((s) => s.status === 'success');
    return all;
  }, [activeRun, stepFilter]);

  const activeStep = useMemo(() => {
    if (!activeRun || visibleSteps.length === 0) return null;
    if (selectedStepKey) {
      const match = visibleSteps.find((s) => `${s.nodeId}-${s.stepIndex}` === selectedStepKey);
      if (match) return match;
    }
    return visibleSteps[0];
  }, [activeRun, visibleSteps, selectedStepKey]);

  if (!isOpen) return null;

  const toggleMaximize = () => {
    if (isMaximized) {
      setIsMaximized(false);
      setLayout((prev) => ({ ...prev, height: preMaxHeightRef.current || DEFAULT_LAYOUT.height }));
    } else {
      preMaxHeightRef.current = layout.height;
      setIsMaximized(true);
      const maxH = Math.round(window.innerHeight * 0.68);
      setLayout((prev) => ({ ...prev, height: Math.max(360, maxH) }));
    }
  };

  const effectiveHeight = Math.min(
    typeof window !== 'undefined' ? Math.round(window.innerHeight * 0.78) : 640,
    Math.max(150, layout.height)
  );

  return (
    <section
      ref={containerRef}
      dir="rtl"
      data-testid="execution-console-drawer"
      aria-label="سجل تنفيذ التدفق والأخطاء"
      style={{ height: `${effectiveHeight}px` }}
      className="oc-animate-in relative flex shrink-0 flex-col border-t border-[var(--oc-border-strong)] bg-[var(--oc-bg-canvas)]"
    >
      {/* Top Edge Vertical Resize Handle */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="اسحب لتغيير ارتفاع سجل التنفيذ"
        title="اسحب لأعلى أو لأسفل لتغيير الارتفاع (انقر مرتين لإعادة الضبط)"
        data-testid="console-resize-height"
        onPointerDown={(e) => {
          e.preventDefault();
          setDragMode('height');
        }}
        onDoubleClick={() => {
          setIsMaximized(false);
          setLayout((prev) => ({ ...prev, height: DEFAULT_LAYOUT.height }));
        }}
        className={`group absolute inset-x-0 -top-[4px] z-20 flex h-[8px] cursor-ns-resize items-center justify-center transition-colors ${
          dragMode === 'height' ? 'bg-[var(--oc-accent)]/35' : 'hover:bg-[var(--oc-accent)]/25'
        }`}
      >
        <div
          className={`h-[3px] w-14 rounded-full transition-colors ${
            dragMode === 'height'
              ? 'bg-[var(--oc-accent-bright)]'
              : 'bg-[var(--oc-border-strong)] group-hover:bg-[var(--oc-accent-bright)]'
          }`}
        />
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--oc-border-subtle)] bg-[var(--oc-bg-panel)] px-3.5 py-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--oc-text-primary)]">
            <Terminal size={13} className="text-[var(--oc-accent-bright)]" />
            <span>سجل التنفيذ والأخطاء</span>
          </div>

          <div className="flex items-center gap-0.5 rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setStepFilter('all')}
              className={`rounded-md px-2 py-0.5 transition-colors ${
                stepFilter === 'all'
                  ? 'bg-[var(--oc-accent-soft)] font-medium text-[var(--oc-accent-bright)]'
                  : 'text-[var(--oc-text-secondary)] hover:text-[var(--oc-text-primary)]'
              }`}
            >
              الكل ({activeRun?.steps.length ?? 0})
            </button>
            <button
              type="button"
              data-testid="console-filter-errors"
              onClick={() => setStepFilter('errors')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition-colors ${
                stepFilter === 'errors'
                  ? 'bg-[#dc2626]/20 font-medium text-[#ef4444]'
                  : errorCount > 0
                  ? 'text-[#ef4444] hover:bg-[#dc2626]/10'
                  : 'text-[var(--oc-text-secondary)] hover:text-[var(--oc-text-primary)]'
              }`}
            >
              <AlertCircle size={11} />
              <span>الأخطاء ({errorCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setStepFilter('success')}
              className={`rounded-md px-2 py-0.5 transition-colors ${
                stepFilter === 'success'
                  ? 'bg-[#16a34a]/20 font-medium text-[#22c55e]'
                  : 'text-[var(--oc-text-secondary)] hover:text-[var(--oc-text-primary)]'
              }`}
            >
              الناجحة
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {activeRun && (
            <button
              type="button"
              disabled={isExecuting || isReplaying || activeRun.steps.length === 0}
              onClick={() => replayRun(activeRun.id)}
              className="flex h-6 items-center gap-1 rounded border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] px-2 text-[11px] text-[var(--oc-text-secondary)] hover:border-[var(--oc-accent-border)] hover:text-[var(--oc-accent-bright)] disabled:opacity-40"
            >
              <RotateCcw size={11} />
              <span>إعادة عرض</span>
            </button>
          )}
          <button
            type="button"
            aria-label={isMaximized ? 'استعادة ارتفاع السجل' : 'تكبير سجل التنفيذ'}
            title={isMaximized ? 'استعادة الحجم' : 'تكبير اللوحة'}
            onClick={toggleMaximize}
            className="rounded p-1 text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
          >
            {isMaximized ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
          <button
            type="button"
            aria-label="إغلاق سجل التنفيذ"
            onClick={() => setUiFlag('isExecutionConsoleOpen', false)}
            className="rounded p-1 text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Body with Horizontally Resizable Split Panes */}
      <div ref={bodyRef} className="flex min-h-0 flex-1 overflow-hidden">
        {/* Right Pane (RTL Start): Execution Runs History Rail */}
        <aside
          style={{ width: `${layout.runsWidth}px` }}
          className="hidden shrink-0 flex-col overflow-hidden bg-[var(--oc-bg-panel)] md:flex"
        >
          <div className="flex items-center gap-1.5 border-b border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)] px-3 py-1.5 text-[10.5px] font-semibold text-[var(--oc-text-muted)]">
            <Clock size={11} />
            <span>سجل الجلسات ({executionHistory.length})</span>
          </div>
          <div className="flex-1 overflow-y-auto p-1.5">
            {executionHistory.length === 0 ? (
              <div className="p-3 text-center text-[11px] text-[var(--oc-text-muted)]">
                لا توجد عمليات تشغيل بعد.
              </div>
            ) : (
              executionHistory.map((run) => {
                const isSelected = run.id === activeRun?.id;
                const runErrs = run.steps.filter((s) => s.status === 'error').length;
                return (
                  <button
                    key={run.id}
                    type="button"
                    onClick={() => {
                      selectRunRecord(run.id);
                      setSelectedStepKey(null);
                    }}
                    className={`mb-1 flex w-full flex-col gap-0.5 rounded-lg border px-2.5 py-1.5 text-right transition-colors ${
                      isSelected
                        ? 'border-[var(--oc-accent-border)] bg-[var(--oc-accent-soft)]'
                        : 'border-transparent hover:bg-[var(--oc-bg-hover)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        dir="ltr"
                        className="truncate font-mono text-[10.5px] font-semibold text-[var(--oc-text-primary)]"
                      >
                        {run.id}
                      </span>
                      <span
                        className={`text-[9.5px] font-medium ${
                          run.status === 'success'
                            ? 'text-[#22c55e]'
                            : run.status === 'error'
                            ? 'text-[#ef4444]'
                            : 'text-[var(--oc-text-muted)]'
                        }`}
                      >
                        {run.status === 'success'
                          ? 'نجح'
                          : run.status === 'error'
                          ? `${runErrs} خطأ`
                          : run.status === 'running'
                          ? 'جارٍ'
                          : 'ملغى'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[var(--oc-text-muted)]">
                      <span>{run.steps.length} خطوة</span>
                      <span dir="ltr" className="font-mono tabular-nums">
                        {run.totalDurationMs}ms
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Horizontal Resize Handle 1: Right Runs Rail <-> Center Steps Table */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="اسحب لتغيير عرض قائمة الجلسات"
          title="اسحب يميناً أو يساراً لتغيير العرض (انقر مرتين لإعادة الضبط)"
          data-testid="console-resize-runs"
          onPointerDown={(e) => {
            e.preventDefault();
            setDragMode('runs');
          }}
          onDoubleClick={() => setLayout((prev) => ({ ...prev, runsWidth: DEFAULT_LAYOUT.runsWidth }))}
          className={`hidden w-[5px] shrink-0 cursor-ew-resize items-center justify-center border-x border-[var(--oc-border-subtle)] transition-colors md:flex ${
            dragMode === 'runs'
              ? 'bg-[var(--oc-accent)]/45'
              : 'bg-[var(--oc-bg-canvas)] hover:bg-[var(--oc-accent)]/30'
          }`}
        />

        {/* Center Pane: Steps / Errors Table */}
        <div className="flex min-w-[180px] flex-1 flex-col overflow-hidden bg-[var(--oc-bg-panel)]">
          {!activeRun ? (
            <div className="flex flex-1 items-center justify-center px-4 text-center text-[12px] text-[var(--oc-text-muted)]">
              اضغط على زر "تشغيل" لبدء محاكاة تنفيذ التدفق واستعراض الخطوات والأخطاء هنا.
            </div>
          ) : visibleSteps.length === 0 ? (
            <div className="flex flex-1 items-center justify-center px-4 text-center text-[12px] text-[var(--oc-text-muted)]">
              {stepFilter === 'errors'
                ? 'لا توجد أخطاء مسجّلة في هذه الجلسة.'
                : 'لا توجد خطوات مطابقة للفلتر المحدد.'}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto">
              <table className="w-full border-collapse text-right text-[11.5px]">
                <thead className="sticky top-0 z-10 bg-[var(--oc-bg-elevated)] text-[var(--oc-text-muted)]">
                  <tr className="border-b border-[var(--oc-border-subtle)]">
                    <th className="px-3 py-1.5 font-medium">#</th>
                    <th className="px-3 py-1.5 font-medium">العقدة</th>
                    <th className="px-3 py-1.5 font-medium">الحالة</th>
                    <th className="px-3 py-1.5 text-left font-medium">الزمن</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleSteps.map((step) => {
                    const key = `${step.nodeId}-${step.stepIndex}`;
                    const isSelected = activeStep && `${activeStep.nodeId}-${activeStep.stepIndex}` === key;
                    return (
                      <tr
                        key={key}
                        onClick={() => {
                          setSelectedStepKey(key);
                          focusNodeOnCanvas(step.nodeId);
                        }}
                        className={`cursor-pointer border-b border-[var(--oc-border-subtle)] transition-colors ${
                          isSelected
                            ? 'bg-[var(--oc-accent-soft)]'
                            : 'hover:bg-[var(--oc-bg-hover)]'
                        }`}
                      >
                        <td className="px-3 py-1.5 font-mono text-[10.5px] tabular-nums text-[var(--oc-text-muted)]">
                          {step.stepIndex}
                        </td>
                        <td className="max-w-[220px] truncate px-3 py-1.5 font-medium text-[var(--oc-text-primary)]">
                          {step.nodeLabel}
                        </td>
                        <td className="px-3 py-1.5">
                          {step.status === 'success' && (
                            <span className="inline-flex items-center gap-1 text-[#22c55e]">
                              <CheckCircle2 size={11} />
                              نجح
                            </span>
                          )}
                          {step.status === 'running' && (
                            <span className="inline-flex items-center gap-1 text-[var(--oc-accent-bright)]">
                              <Loader2 size={11} className="animate-spin" />
                              جارٍ
                            </span>
                          )}
                          {step.status === 'error' && (
                            <span className="inline-flex items-center gap-1 text-[#ef4444]">
                              <AlertCircle size={11} />
                              خطأ
                            </span>
                          )}
                          {step.status === 'skipped' && (
                            <span className="inline-flex items-center gap-1 text-[var(--oc-text-muted)]">
                              <PauseCircle size={11} />
                              تخطي
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-1.5 text-left font-mono text-[10.5px] tabular-nums text-[var(--oc-text-secondary)]">
                          {step.durationMs}ms
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Horizontal Resize Handle 2: Center Steps Table <-> Left Output/Error Inspector */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="اسحب لتغيير عرض نافذة المخرجات والتفاصيل"
          title="اسحب يميناً أو يساراً لتغيير العرض (انقر مرتين لإعادة الضبط)"
          data-testid="console-resize-detail"
          onPointerDown={(e) => {
            e.preventDefault();
            setDragMode('detail');
          }}
          onDoubleClick={() =>
            setLayout((prev) => ({ ...prev, detailWidthPct: DEFAULT_LAYOUT.detailWidthPct }))
          }
          className={`flex w-[5px] shrink-0 cursor-ew-resize items-center justify-center border-x border-[var(--oc-border-subtle)] transition-colors ${
            dragMode === 'detail'
              ? 'bg-[var(--oc-accent)]/45'
              : 'bg-[var(--oc-bg-canvas)] hover:bg-[var(--oc-accent)]/30'
          }`}
        />

        {/* Left Pane (RTL End): Output & Error Detail Inspector */}
        <div
          style={{ width: `${layout.detailWidthPct}%` }}
          className="flex min-w-[160px] shrink-0 flex-col overflow-hidden bg-[var(--oc-bg-input)] px-3.5 py-2.5"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-[var(--oc-text-secondary)]">
            <span className="truncate font-medium">
              {activeStep?.status === 'error' ? 'تفاصيل الخطأ: ' : 'مخرجات الخطوة: '}
              {activeStep?.nodeLabel ?? '-'}
            </span>
            <span dir="ltr" className="shrink-0 font-mono text-[10px] tabular-nums text-[var(--oc-text-muted)]">
              {activeStep?.outputItems ?? 0} item
            </span>
          </div>

          {activeStep?.error && (
            <div className="mb-2 flex items-start gap-2 rounded-lg border border-[#dc2626]/40 bg-[#dc2626]/10 px-2.5 py-1.5 text-[11.5px] text-[#ef4444]">
              <AlertCircle size={13} className="mt-0.5 shrink-0" />
              <span className="break-words">{activeStep.error}</span>
            </div>
          )}

          <pre
            dir="ltr"
            className="flex-1 overflow-auto font-mono text-[11px] leading-relaxed text-[var(--oc-accent-bright)] whitespace-pre-wrap break-words"
          >
            {activeStep?.outputPreview
              ? JSON.stringify(activeStep.outputPreview, null, 2)
              : activeStep?.error
              ? `// Error: ${activeStep.error}`
              : '// No output payload recorded'}
          </pre>
        </div>
      </div>
    </section>
  );
};
