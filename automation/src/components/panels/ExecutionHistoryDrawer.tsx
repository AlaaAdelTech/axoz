import { CheckCircle2, History, RotateCcw, X, XCircle } from 'lucide-react';
import React from 'react';
import { useAutomationStore } from '../../store/useAutomationStore';

export const ExecutionHistoryDrawer: React.FC = () => {
  const { executions, isHistoryOpen, setHistoryOpen, loadExecutionIntoCanvas, selectedExecutionId } =
    useAutomationStore();
  if (!isHistoryOpen) return null;

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 14,
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'min(680px, 92%)',
        maxHeight: 260,
        background: 'var(--oc-bg-panel)',
        border: '1px solid var(--oc-border-strong)',
        borderRadius: 14,
        boxShadow: 'var(--oc-shadow)',
        zIndex: 30,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--oc-border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
          <History size={14} /> Execution History ({executions.length})
        </span>
        <button className="oc-btn oc-btn-ghost" style={{ padding: 3 }} onClick={() => setHistoryOpen(false)}>
          <X size={14} />
        </button>
      </div>
      <div style={{ overflowY: 'auto', padding: 10 }}>
        {executions.length === 0 ? (
          <div style={{ color: 'var(--oc-text-muted)', fontSize: 12, padding: 8 }}>No executions recorded yet.</div>
        ) : (
          executions.map((ex) => (
            <div
              key={ex.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '7px 10px',
                borderRadius: 8,
                background: selectedExecutionId === ex.id ? 'var(--oc-accent-soft)' : 'var(--oc-bg-canvas)',
                border: selectedExecutionId === ex.id ? '1px solid var(--oc-accent)' : '1px solid transparent',
                marginBottom: 6,
                fontSize: 12,
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                {ex.status === 'success' ? <CheckCircle2 size={14} color="#10b981" /> : <XCircle size={14} color="#ef4444" />}
                {ex.workflowName}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ color: 'var(--oc-text-muted)', fontSize: 11 }}>
                  {ex.startedAt} • {ex.durationMs}ms
                </span>
                <button
                  className="oc-btn"
                  style={{ padding: '3px 8px', fontSize: 11 }}
                  onClick={() => loadExecutionIntoCanvas(ex.id)}
                >
                  <RotateCcw size={11} /> Load to Editor
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
