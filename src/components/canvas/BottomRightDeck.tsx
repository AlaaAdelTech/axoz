import React, { useState } from 'react';
import { MiniMap, useReactFlow, useViewport } from '@xyflow/react';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Grid3X3,
  LayoutGrid,
  Lock,
  Map,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  Unlock,
} from 'lucide-react';
import { useAutomationStore } from '../../store/useAutomationStore';
import { getNodeDefinition } from '../../registry/nodeRegistry';

/**
 * Enterprise-grade Bottom-Right Spatial Radar & Live Execution Control Deck.
 * Features:
 *   - High-precision architectural MiniMap with radar corner reticles & category color coding
 *   - Live execution progress bar + step scrubber chips + replay trigger
 *   - Precision Zoom presets (50% / 100% / Fit), LR/TB auto-layout toggle, snap, lock
 *   - Sleek compact collapsed bar mode when maximizing canvas space
 */
export const BottomRightDeck: React.FC = () => {
  const { zoomIn, zoomOut, fitView, setViewport } = useReactFlow();
  const viewport = useViewport();
  const isExecutionConsoleOpen = useAutomationStore((s) => s.isExecutionConsoleOpen);
  const [minimapExpanded, setMinimapExpanded] = useState(true);

  React.useEffect(() => {
    setMinimapExpanded(!isExecutionConsoleOpen);
  }, [isExecutionConsoleOpen]);

  const isCanvasLocked = useAutomationStore((s) => s.isCanvasLocked);
  const snapToGrid = useAutomationStore((s) => s.snapToGrid);
  const layoutDirection = useAutomationStore((s) => s.layoutDirection);
  const setLayoutDirection = useAutomationStore((s) => s.setLayoutDirection);
  const setUiFlag = useAutomationStore((s) => s.setUiFlag);
  const applyAutoLayout = useAutomationStore((s) => s.applyAutoLayout);
  const executionHistory = useAutomationStore((s) => s.executionHistory);
  const activeRunId = useAutomationStore((s) => s.activeRunId);
  const isExecuting = useAutomationStore((s) => s.isExecuting);
  const isReplaying = useAutomationStore((s) => s.isReplaying);
  const replayRun = useAutomationStore((s) => s.replayRun);
  const focusNodeOnCanvas = useAutomationStore((s) => s.focusNodeOnCanvas);
  const workflows = useAutomationStore((s) => s.workflows);
  const activeWorkflowId = useAutomationStore((s) => s.activeWorkflowId);
  const catalog = useAutomationStore((s) => s.catalog);

  const activeWorkflow = workflows.find((w) => w.id === activeWorkflowId) ?? workflows[0];
  const nodeCount = activeWorkflow?.nodes.filter((n) => n.type !== 'stickyNote').length ?? 0;
  const noteCount = activeWorkflow?.nodes.filter((n) => n.type === 'stickyNote').length ?? 0;
  const edgeCount = activeWorkflow?.edges.length ?? 0;
  const activeRun =
    executionHistory.find((r) => r.id === activeRunId) ?? executionHistory[0] ?? null;

  const zoomPercent = Math.round(viewport.zoom * 100);
  const completedSteps = activeRun?.steps.length ?? 0;
  const progressPct =
    nodeCount > 0 ? Math.min(100, Math.round((completedSteps / nodeCount) * 100)) : 0;

  return (
    <div
      dir="ltr"
      data-testid="automation-viewport-deck"
      className={`oc-animate-in pointer-events-auto absolute bottom-3 right-3 z-20 flex flex-col overflow-hidden rounded-xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-panel)]/95 shadow-[var(--oc-shadow-lg)] backdrop-blur-md transition-[width] duration-200 ${
        minimapExpanded ? 'w-[288px]' : 'w-[258px]'
      }`}
    >
      {/* Live Execution Progress Hairline */}
      {(isExecuting || isReplaying) && (
        <div className="h-[2.5px] w-full overflow-hidden bg-[var(--oc-bg-elevated)]">
          <div
            className="h-full bg-[var(--oc-accent-bright)] transition-[width] duration-300 ease-out"
            style={{ width: `${Math.max(10, progressPct)}%` }}
          />
        </div>
      )}

      {/* Deck Header */}
      <div
        className="flex items-center justify-between border-b border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)]/60 px-3 py-2"
        dir="rtl"
      >
        <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--oc-text-primary)]">
          {minimapExpanded ? (
            <Map size={13} className="text-[var(--oc-accent-bright)]" />
          ) : (
            <Activity size={13} className="text-[var(--oc-accent-bright)]" />
          )}
          <span>الخريطة والتحكم الحي</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] tabular-nums text-[var(--oc-text-muted)]" dir="ltr">
            {nodeCount}N · {edgeCount}E{noteCount > 0 ? ` · ${noteCount}M` : ''}
          </span>
          <button
            type="button"
            aria-label={minimapExpanded ? 'طي الخريطة المصغرة' : 'إظهار الخريطة المصغرة'}
            onClick={() => setMinimapExpanded((v) => !v)}
            className="flex h-5 w-5 items-center justify-center rounded text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
          >
            {minimapExpanded ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          </button>
        </div>
      </div>

      {/* Pro Radar MiniMap Viewport */}
      {minimapExpanded && (
        <div className="p-2.5 pb-2">
          <div className="relative overflow-hidden rounded-[10px]">
            {/* Subtle Radar Corner Reticles */}
            <span className="pointer-events-none absolute left-1.5 top-1.5 z-10 h-2.5 w-2.5 border-l border-t border-[var(--oc-accent-bright)]/60" />
            <span className="pointer-events-none absolute right-1.5 top-1.5 z-10 h-2.5 w-2.5 border-r border-t border-[var(--oc-accent-bright)]/60" />
            <span className="pointer-events-none absolute bottom-1.5 left-1.5 z-10 h-2.5 w-2.5 border-b border-l border-[var(--oc-accent-bright)]/60" />
            <span className="pointer-events-none absolute bottom-1.5 right-1.5 z-10 h-2.5 w-2.5 border-b border-r border-[var(--oc-accent-bright)]/60" />

            <MiniMap
              pannable
              zoomable
              nodeBorderRadius={5}
              className="oc-deck-minimap"
              maskColor="var(--oc-minimap-mask)"
              maskStrokeColor="var(--oc-accent-bright)"
              maskStrokeWidth={1.5}
              nodeColor={(node) => {
                if (node.type === 'stickyNote') return '#d97706';
                const status = node.data?.runtimeStatus;
                if (status === 'running') return '#2dd4bf';
                if (status === 'success') return '#22c55e';
                if (status === 'error') return '#ef4444';
                const nodeType = typeof node.data?.nodeType === 'string' ? node.data.nodeType : '';
                const def = getNodeDefinition(nodeType, catalog);
                return def?.accentColor ?? '#64748b';
              }}
              nodeStrokeWidth={1.5}
              nodeStrokeColor="rgba(255,255,255,0.22)"
            />
          </div>

          {/* Subtle Category Legend + Zoom Presets */}
          <div className="mt-2 flex items-center justify-between gap-2 text-[9.5px] text-[var(--oc-text-muted)]">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#14866d]" />
                Trigger
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#7c3aed]" />
                AI
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#d97706]" />
                Logic
              </span>
            </div>
            <div className="flex items-center gap-1 font-mono">
              <button
                type="button"
                onClick={() => setViewport({ x: viewport.x, y: viewport.y, zoom: 0.5 }, { duration: 180 })}
                className="rounded px-1 py-0.5 hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
              >
                50%
              </button>
              <button
                type="button"
                onClick={() => setViewport({ x: viewport.x, y: viewport.y, zoom: 1 }, { duration: 180 })}
                className="rounded px-1 py-0.5 hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
              >
                100%
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Execution Strip */}
      {activeRun && (
        <div
          dir="rtl"
          className="mx-2.5 mb-1.5 flex items-center justify-between rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-2.5 py-1.5 text-[11px]"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`font-medium ${
                activeRun.status === 'running'
                  ? 'text-[var(--oc-accent-bright)]'
                  : activeRun.status === 'success'
                  ? 'text-[#22c55e]'
                  : 'text-[#ef4444]'
              }`}
            >
              {activeRun.status === 'running'
                ? 'جارٍ التشغيل'
                : activeRun.status === 'success'
                ? 'نجح'
                : 'توقف/خطأ'}
            </span>
            <span className="font-mono text-[10px] tabular-nums text-[var(--oc-text-muted)]">
              {activeRun.steps.length} خطوات · {activeRun.totalDurationMs}ms
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={isExecuting || isReplaying || activeRun.steps.length === 0}
              aria-label="إعادة عرض التشغيل"
              title="إعادة عرض الخطوات على اللوحة"
              onClick={() => replayRun(activeRun.id)}
              className="rounded p-1 text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-accent-bright)] disabled:opacity-40"
            >
              <RotateCcw size={12} />
            </button>
            <button
              type="button"
              aria-label="فتح سجل التنفيذ التفصيلي"
              title="فتح سجل التنفيذ"
              onClick={() => setUiFlag('isExecutionConsoleOpen', !isExecutionConsoleOpen)}
              className="rounded px-1.5 py-0.5 text-[10px] font-medium text-[var(--oc-accent-bright)] hover:bg-[var(--oc-accent-soft)]"
            >
              السجل
            </button>
          </div>
        </div>
      )}

      {/* Executed Step Scrubber Chips */}
      {activeRun && activeRun.steps.length > 0 && minimapExpanded && (
        <div className="mx-2.5 mb-2 flex items-center gap-1 overflow-x-auto pb-0.5">
          {activeRun.steps.map((step) => (
            <button
              key={`${activeRun.id}-${step.stepIndex}`}
              type="button"
              aria-label={`الانتقال إلى ${step.nodeLabel}`}
              title={`${step.nodeLabel} (${step.durationMs}ms)`}
              onClick={() => focusNodeOnCanvas(step.nodeId)}
              className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] tabular-nums transition-colors ${
                step.status === 'success'
                  ? 'border-[#16a34a]/40 bg-[#16a34a]/10 text-[#22c55e] hover:bg-[#16a34a]/20'
                  : step.status === 'error'
                  ? 'border-[#dc2626]/40 bg-[#dc2626]/10 text-[#ef4444]'
                  : 'border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] text-[var(--oc-text-secondary)]'
              }`}
            >
              #{step.stepIndex}
            </button>
          ))}
        </div>
      )}

      {/* Precision Viewport Toolbar */}
      <div className="flex items-center justify-between border-t border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-2 py-1.5">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label="تصغير اللوحة"
            title="تصغير (Zoom Out)"
            onClick={() => zoomOut({ duration: 160 })}
            className="flex h-7 w-6 items-center justify-center rounded-md text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
          >
            <Minus size={12} />
          </button>
          <button
            type="button"
            aria-label="إعادة ضبط التكبير إلى 100%"
            title="انقر لإعادة الضبط إلى 100%"
            onClick={() => setViewport({ x: viewport.x, y: viewport.y, zoom: 1 }, { duration: 180 })}
            className="min-w-[42px] rounded-md px-1 py-1 text-center font-mono text-[10.5px] font-semibold tabular-nums text-[var(--oc-text-primary)] hover:bg-[var(--oc-bg-hover)]"
          >
            {zoomPercent}%
          </button>
          <button
            type="button"
            aria-label="تكبير اللوحة"
            title="تكبير (Zoom In)"
            onClick={() => zoomIn({ duration: 160 })}
            className="flex h-7 w-6 items-center justify-center rounded-md text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
          >
            <Plus size={12} />
          </button>
        </div>

        <div className="h-4 w-px bg-[var(--oc-border-subtle)]" />

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label="ملاءمة العرض"
            title="ملاءمة المخطط (Fit View)"
            onClick={() => fitView({ padding: 0.22, duration: 240 })}
            className="flex h-7 w-6 items-center justify-center rounded-md text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
          >
            <Maximize2 size={12} />
          </button>
          <button
            type="button"
            aria-label="تبديل اتجاه الترتيب التلقائي"
            title={layoutDirection === 'LR' ? 'اتجاه أفقي (LR)' : 'اتجاه رأسي (TB)'}
            onClick={() => {
              const nextDir = layoutDirection === 'LR' ? 'TB' : 'LR';
              setLayoutDirection(nextDir);
              applyAutoLayout(nextDir);
              setTimeout(() => fitView({ padding: 0.22, duration: 260 }), 40);
            }}
            className="flex h-7 w-6 items-center justify-center rounded-md text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-accent-bright)]"
          >
            {layoutDirection === 'LR' ? <ArrowRight size={12} /> : <ArrowDown size={12} />}
          </button>
          <button
            type="button"
            aria-label="ترتيب المخطط تلقائياً"
            title="ترتيب تلقائي (Auto-Layout)"
            onClick={() => {
              applyAutoLayout(layoutDirection);
              setTimeout(() => fitView({ padding: 0.22, duration: 260 }), 40);
            }}
            className="flex h-7 w-6 items-center justify-center rounded-md text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-accent-bright)]"
          >
            <LayoutGrid size={12} />
          </button>
          <button
            type="button"
            aria-label={snapToGrid ? 'تعطيل المحاذاة للشبكة' : 'تفعيل المحاذاة للشبكة'}
            title="محاذاة للشبكة (Snap to Grid)"
            aria-pressed={snapToGrid}
            onClick={() => setUiFlag('snapToGrid', !snapToGrid)}
            className={`flex h-7 w-6 items-center justify-center rounded-md ${
              snapToGrid
                ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                : 'text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
            }`}
          >
            <Grid3X3 size={12} />
          </button>
          <button
            type="button"
            aria-label={isCanvasLocked ? 'فتح قفل اللوحة' : 'قفل اللوحة'}
            title={isCanvasLocked ? 'فتح تحريك العقد' : 'قفل تحريك العقد'}
            aria-pressed={isCanvasLocked}
            onClick={() => setUiFlag('isCanvasLocked', !isCanvasLocked)}
            className={`flex h-7 w-6 items-center justify-center rounded-md ${
              isCanvasLocked
                ? 'bg-[#d97706]/20 text-[#fbbf24]'
                : 'text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
            }`}
          >
            {isCanvasLocked ? <Lock size={12} /> : <Unlock size={12} />}
          </button>
        </div>
      </div>
    </div>
  );
};
