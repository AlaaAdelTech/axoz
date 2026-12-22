import React, { useMemo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Loader2,
  PauseCircle,
  Play,
  Plus,
  Power,
  Settings2,
  Trash2,
} from 'lucide-react';
import type { AutomationNodeData } from '../../types/automation';
import { useAutomationStore } from '../../store/useAutomationStore';
import { getNodeDefinition } from '../../registry/nodeRegistry';
import { NodeIcon } from '../common/NodeIcon';

interface AutomationNodeComponentProps extends NodeProps {
  data: AutomationNodeData;
}

export const AutomationNode: React.FC<AutomationNodeComponentProps> = ({
  id,
  data,
  selected,
}) => {
  const catalog = useAutomationStore((s) => s.catalog);
  const setInspectedNodeId = useAutomationStore((s) => s.setInspectedNodeId);
  const duplicateNode = useAutomationStore((s) => s.duplicateNode);
  const deleteNode = useAutomationStore((s) => s.deleteNode);
  const updateNodeData = useAutomationStore((s) => s.updateNodeData);
  const testSingleNode = useAutomationStore((s) => s.testSingleNode);
  const addNodeFromDef = useAutomationStore((s) => s.addNodeFromDef);
  const focusedStepNodeId = useAutomationStore((s) => s.focusedStepNodeId);

  const def = useMemo(
    () => getNodeDefinition(data.nodeType, catalog),
    [data.nodeType, catalog]
  );

  const outputs = def?.outputs ?? [{ id: 'out', label: 'Out' }];
  const hasInput = (def?.inputs ?? 1) > 0;
  const accentColor = def?.accentColor ?? '#14866d';
  const status = data.runtimeStatus ?? 'idle';
  const isFocused = focusedStepNodeId === id;

  const statusBorderClass =
    status === 'running'
      ? 'border-[var(--oc-accent-bright)] oc-node-running'
      : status === 'error'
      ? 'border-[#dc2626]'
      : status === 'success'
      ? 'border-[#16a34a]/75 oc-node-success-pop'
      : selected || isFocused
      ? 'border-[var(--oc-accent-bright)] shadow-[0_0_0_2px_var(--oc-accent-soft)]'
      : 'border-[var(--oc-border-strong)] hover:border-[var(--oc-text-muted)]';

  const handleQuickAppend = (sourceHandle: string) => {
    const httpDef = catalog.find((c) => c.type === 'httpRequest') ?? catalog[0];
    if (!httpDef) return;
    const activeNodes = useAutomationStore.getState().getActiveWorkflow()?.nodes ?? [];
    const current = activeNodes.find((n) => n.id === id);
    const nextX = (current?.position.x ?? 100) + 320;
    const nextY = (current?.position.y ?? 140) + (sourceHandle === 'false' ? 95 : 0);
    const created = addNodeFromDef(httpDef, { x: nextX, y: nextY }, { sourceId: id, sourceHandle });
    setInspectedNodeId(created.id);
  };

  return (
    <div
      dir="ltr"
      className={`group relative w-[252px] rounded-xl border bg-[var(--oc-bg-panel)] transition-[border-color,box-shadow,background-color] duration-150 ${statusBorderClass} ${
        data.disabled ? 'opacity-50' : ''
      }`}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setInspectedNodeId(id);
      }}
    >
      {/* Quick hover action bar */}
      <div className="pointer-events-none absolute -top-9 right-1 z-20 flex items-center gap-0.5 rounded-lg border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] p-0.5 opacity-0 shadow-[var(--oc-shadow-md)] transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100">
        <button
          type="button"
          aria-label={`تشغيل الخطوة ${data.label}`}
          title="اختبار هذه الخطوة"
          onClick={(e) => {
            e.stopPropagation();
            testSingleNode(id);
          }}
          className="rounded p-1.5 text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-accent-bright)]"
        >
          <Play size={12} />
        </button>
        <button
          type="button"
          aria-label={`إعدادات ${data.label}`}
          title="فتح الإعدادات"
          onClick={(e) => {
            e.stopPropagation();
            setInspectedNodeId(id);
          }}
          className="rounded p-1.5 text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
        >
          <Settings2 size={12} />
        </button>
        <button
          type="button"
          aria-label={`تكرار ${data.label}`}
          title="تكرار العقدة"
          onClick={(e) => {
            e.stopPropagation();
            duplicateNode(id);
          }}
          className="rounded p-1.5 text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
        >
          <Copy size={12} />
        </button>
        <button
          type="button"
          aria-label={data.disabled ? `تفعيل ${data.label}` : `تعطيل ${data.label}`}
          title={data.disabled ? 'تفعيل' : 'تعطيل'}
          onClick={(e) => {
            e.stopPropagation();
            updateNodeData(id, { disabled: !data.disabled }, true);
          }}
          className="rounded p-1.5 text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[#d97706]"
        >
          <Power size={12} />
        </button>
        <button
          type="button"
          aria-label={`حذف ${data.label}`}
          title="حذف العقدة"
          onClick={(e) => {
            e.stopPropagation();
            deleteNode(id);
          }}
          className="rounded p-1.5 text-[var(--oc-text-secondary)] hover:bg-[#dc2626]/15 hover:text-[#dc2626]"
        >
          <Trash2 size={12} />
        </button>
      </div>

      {/* Input Handle */}
      {hasInput && (
        <Handle
          type="target"
          position={Position.Left}
          id="in"
          className="!-left-[5px]"
        />
      )}

      {/* Main Card Body */}
      <div className="flex items-center gap-3 px-3.5 py-3">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 text-white"
          style={{ backgroundColor: accentColor }}
        >
          <NodeIcon name={def?.icon} size={17} />
        </div>
        <div className="min-w-0 flex-1 text-left">
          <div
            className="truncate text-[13px] font-semibold leading-tight text-[var(--oc-text-primary)]"
            dir="auto"
          >
            {data.label.split(/([≥≤<>]=?\s*[\d,.]+)/g).map((part, i) =>
              /^[≥≤<>]=?\s*[\d,.]+$/.test(part) ? (
                <bdi key={i} dir="ltr" className="inline-block">
                  {part}
                </bdi>
              ) : (
                <React.Fragment key={i}>{part}</React.Fragment>
              )
            )}
          </div>
          <div className="mt-0.5 truncate text-[11px] text-[var(--oc-text-secondary)]">
            {def?.name ?? data.nodeType}
            {data.disabled ? ' · معطلة' : ''}
          </div>
        </div>
      </div>

      {/* Footer Metadata (Zero-pill inline typography) */}
      <div className="flex items-center justify-between border-t border-[var(--oc-border-subtle)] px-3.5 py-1.5 text-[10.5px] text-[var(--oc-text-muted)]">
        <div className="flex items-center gap-1.5 truncate">
          {status === 'running' && (
            <span className="inline-flex items-center gap-1 font-medium text-[var(--oc-accent-bright)]">
              <Loader2 size={11} className="animate-spin" />
              جارٍ التنفيذ
            </span>
          )}
          {status === 'success' && (
            <span className="inline-flex items-center gap-1 font-medium text-[#22c55e]">
              <CheckCircle2 size={11} />
              نجح
            </span>
          )}
          {status === 'error' && (
            <span className="inline-flex items-center gap-1 font-medium text-[#ef4444]">
              <AlertCircle size={11} />
              خطأ
            </span>
          )}
          {status === 'skipped' && (
            <span className="inline-flex items-center gap-1 text-[var(--oc-text-muted)]">
              <PauseCircle size={11} />
              تم التخطي
            </span>
          )}
          {status === 'idle' && (
            <span>
              {def?.source === 'mcp'
                ? 'MCP Tool'
                : def?.source === 'extension'
                ? 'Axoz Ext'
                : def?.source === 'custom'
                ? 'Dev Node'
                : 'Core'}
            </span>
          )}
        </div>

        <div className="font-mono tabular-nums text-[var(--oc-text-muted)]">
          {typeof data.runtimeDurationMs === 'number'
            ? `${data.runtimeDurationMs}ms`
            : data.pinnedOutput
            ? 'Pinned'
            : def?.version
            ? `v${def.version}`
            : ''}
        </div>
      </div>

      {/* Output Handles (single or multi-branch) */}
      {outputs.map((out, index) => {
        const topPct =
          outputs.length === 1
            ? 50
            : ((index + 1) / (outputs.length + 1)) * 100;
        const handleColor =
          out.id === 'true'
            ? '!bg-[#22c55e]'
            : out.id === 'false'
            ? '!bg-[#ef4444]'
            : '';
        return (
          <React.Fragment key={out.id}>
            <Handle
              type="source"
              position={Position.Right}
              id={out.id}
              style={{ top: `${topPct}%` }}
              className={`!-right-[5px] ${handleColor}`}
            />
            <button
              type="button"
              aria-label={`إضافة خطوة بعد ${data.label} (${out.label})`}
              title={`إضافة عقدة متصلة بـ ${out.label}`}
              onClick={(e) => {
                e.stopPropagation();
                handleQuickAppend(out.id);
              }}
              style={{ top: `${topPct}%` }}
              className="pointer-events-none absolute -right-7 flex h-4.5 w-4.5 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--oc-border-strong)] bg-[var(--oc-bg-input)] text-[var(--oc-text-secondary)] opacity-0 transition-opacity duration-150 hover:border-[var(--oc-accent-bright)] hover:text-[var(--oc-accent-bright)] group-hover:pointer-events-auto group-hover:opacity-100"
            >
              <Plus size={10} />
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
};
