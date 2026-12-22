import { Plus, Settings, Trash2, X } from 'lucide-react';
import React, { useState } from 'react';
import { useAutomationStore } from '../../store/useAutomationStore';

/**
 * Global Workflow Settings & Environment Variables (`$vars`) Modal.
 */
export const WorkflowSettingsModal: React.FC = () => {
  const {
    isSettingsOpen,
    setSettingsOpen,
    workflows,
    activeWorkflowId,
    updateWorkflowSettings,
    variables,
    addVariable,
    deleteVariable,
  } = useAutomationStore();

  const [varKey, setVarKey] = useState('');
  const [varVal, setVarVal] = useState('');

  if (!isSettingsOpen) return null;
  const activeWf = workflows.find((w) => w.id === activeWorkflowId);
  if (!activeWf) return null;

  const handleAddVar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!varKey.trim()) return;
    addVariable({ id: `var_${Date.now()}`, key: varKey.trim(), value: varVal });
    setVarKey('');
    setVarVal('');
  };

  return (
    <div className="oc-modal-backdrop" onClick={() => setSettingsOpen(false)}>
      <div className="oc-small-modal" onClick={(e) => e.stopPropagation()}>
        <div className="oc-axoz-header">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <Settings size={16} color="#2dd4bf" /> Workflow Settings & Variables ($vars)
          </span>
          <button className="oc-btn oc-btn-ghost" onClick={() => setSettingsOpen(false)}>
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
            <div className="oc-field">
              <label>Timezone</label>
              <input
                className="oc-input"
                value={activeWf.settings.timezone}
                onChange={(e) => updateWorkflowSettings({ timezone: e.target.value })}
              />
            </div>
            <div className="oc-field">
              <label>Execution Timeout (seconds)</label>
              <input
                className="oc-input"
                type="number"
                value={activeWf.settings.executionTimeoutSec}
                onChange={(e) => updateWorkflowSettings({ executionTimeoutSec: Number(e.target.value) })}
              />
            </div>
            <div className="oc-field">
              <label>Error Handler Workflow</label>
              <select
                className="oc-select"
                value={activeWf.settings.errorWorkflowId}
                onChange={(e) => updateWorkflowSettings({ errorWorkflowId: e.target.value })}
              >
                <option value="">None</option>
                {workflows
                  .filter((w) => w.id !== activeWorkflowId)
                  .map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
              </select>
            </div>
            <div className="oc-field" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 18 }}>
              <span style={{ fontSize: 12 }}>Save Execution Progress</span>
              <input
                type="checkbox"
                checked={activeWf.settings.saveExecutionProgress}
                onChange={(e) => updateWorkflowSettings({ saveExecutionProgress: e.target.checked })}
              />
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--oc-border-subtle)', paddingTop: 14 }}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>
              Environment Variables <span style={{ color: '#2dd4bf', fontSize: 11 }}>{'({{ $vars.KEY }})'}</span>
            </div>
            <form onSubmit={handleAddVar} style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr auto', gap: 8, marginBottom: 10 }}>
              <input className="oc-input" placeholder="KEY_NAME" value={varKey} onChange={(e) => setVarKey(e.target.value)} />
              <input className="oc-input" placeholder="Value" value={varVal} onChange={(e) => setVarVal(e.target.value)} />
              <button type="submit" className="oc-btn oc-btn-primary">
                <Plus size={13} /> Add Var
              </button>
            </form>
            {variables.map((v) => (
              <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 10px', borderRadius: 8, background: 'var(--oc-bg-canvas)', marginBottom: 6, fontSize: 12 }}>
                <span><strong>{v.key}</strong> = <span style={{ color: 'var(--oc-text-secondary)' }}>{v.value}</span></span>
                <button className="oc-btn oc-btn-ghost" style={{ color: '#ef4444' }} onClick={() => deleteVariable(v.id)}>
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
