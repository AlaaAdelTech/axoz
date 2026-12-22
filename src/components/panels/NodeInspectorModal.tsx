import { Pin, Play, Trash2, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { resolveExpressionValue } from '../../engine/expressionEngine';
import { useAutomationStore } from '../../store/useAutomationStore';
import type { OnErrorMode, WorkflowNodeData } from '../../types/workflow';
import { DataViewerPane } from './DataViewerPane';

export const NodeInspectorModal: React.FC = () => {
  const {
    nodes,
    selectedNodeId,
    catalog,
    credentials,
    variables,
    inspectorTab,
    setInspectorTab,
    updateNodeData,
    deleteNode,
    closeInspector,
    executeSingleNode,
  } = useAutomationStore();

  const [editingPin, setEditingPin] = useState(false);
  const [pinDraft, setPinDraft] = useState('');

  const node = nodes.find((n) => n.id === selectedNodeId && n.type !== 'stickyNote');
  const data = node?.data as WorkflowNodeData | undefined;

  const varsMap = useMemo(
    () => Object.fromEntries(variables.map((v) => [v.key, v.value])),
    [variables]
  );

  if (!node || !data) return null;
  const def = catalog.find((c) => c.type === data.nodeType);

  const updateParam = (key: string, val: unknown) => {
    updateNodeData(node.id, { params: { ...data.params, [key]: val } });
  };

  const toggleExprMode = (key: string) => {
    const prev = Boolean(data.expressionModes?.[key]);
    updateNodeData(node.id, {
      expressionModes: { ...(data.expressionModes || {}), [key]: !prev },
    });
  };

  const startEditPin = () => {
    const current = data.pinnedData || data.execState?.outputItems || [{ json: { ok: true } }];
    setPinDraft(JSON.stringify(current.map((i) => i.json), null, 2));
    setEditingPin(true);
  };

  const savePinDraft = () => {
    try {
      const parsed = JSON.parse(pinDraft);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      updateNodeData(node.id, { pinnedData: arr.map((json) => ({ json })) });
      setEditingPin(false);
    } catch {
      // Keep editor open if invalid JSON
    }
  };

  const sampleJson = data.execState?.inputItems?.[0]?.json || {};

  return (
    <div className="oc-modal-backdrop" onClick={closeInspector}>
      <div className="oc-inspector-modal" onClick={(e) => e.stopPropagation()}>
        {/* Top Bar */}
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--oc-border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: data.color }} />
            <input
              className="oc-wf-name"
              value={data.label}
              onChange={(e) => updateNodeData(node.id, { label: e.target.value })}
            />
            <span style={{ fontSize: 11, color: 'var(--oc-text-muted)' }}>({def?.label || data.nodeType})</span>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button className="oc-btn oc-btn-primary" onClick={() => executeSingleNode(node.id)}>
              <Play size={13} /> Test Step
            </button>
            <button className="oc-btn" onClick={startEditPin}>
              <Pin size={13} color={data.pinnedData ? '#f59e0b' : undefined} />
              {data.pinnedData ? 'Edit Pinned' : 'Pin Data'}
            </button>
            {data.pinnedData && (
              <button className="oc-btn" onClick={() => updateNodeData(node.id, { pinnedData: null })}>
                Unpin
              </button>
            )}
            <button className="oc-btn" style={{ color: '#ef4444' }} onClick={() => deleteNode(node.id)}>
              <Trash2 size={13} />
            </button>
            <button className="oc-btn oc-btn-ghost" onClick={closeInspector}>
              <X size={16} />
            </button>
          </div>
        </div>

        {/* 3-Pane Body */}
        <div className="oc-inspector-3col">
          {/* LEFT: Input Data (JSON | Table | Schema) */}
          <div className="oc-pane">
            <div className="oc-pane-header">
              <span>Input</span>
            </div>
            <div className="oc-pane-body">
              <DataViewerPane
                items={data.execState?.inputItems}
                emptyMessage="No input data yet. Click Test Step or Execute Workflow."
              />
            </div>
          </div>

          {/* CENTER: Parameters & Settings */}
          <div className="oc-pane">
            <div className="oc-pane-header">
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className={`oc-btn ${inspectorTab === 'parameters' ? 'oc-btn-primary' : 'oc-btn-ghost'}`}
                  style={{ padding: '3px 9px', fontSize: 11 }}
                  onClick={() => setInspectorTab('parameters')}
                >
                  Parameters
                </button>
                <button
                  className={`oc-btn ${inspectorTab === 'settings' ? 'oc-btn-primary' : 'oc-btn-ghost'}`}
                  style={{ padding: '3px 9px', fontSize: 11 }}
                  onClick={() => setInspectorTab('settings')}
                >
                  Settings
                </button>
              </div>
            </div>

            <div className="oc-pane-body">
              {inspectorTab === 'parameters' ? (
                <>
                  {(def?.paramsSchema || []).map((field) => {
                    const rawVal = data.params[field.key] ?? '';
                    const isExpr =
                      Boolean(data.expressionModes?.[field.key]) ||
                      (typeof rawVal === 'string' && rawVal.includes('{{'));

                    const previewVal =
                      field.supportsExpression && isExpr
                        ? resolveExpressionValue(rawVal, {
                            currentJson: sampleJson,
                            itemIndex: 0,
                            nodeOutputs: {},
                            variables: varsMap,
                          })
                        : null;

                    return (
                      <div key={field.key} className="oc-field">
                        <label>
                          <span>{field.label}</span>
                          {field.supportsExpression && (
                            <button
                              type="button"
                              className={`oc-expr-toggle ${isExpr ? 'active' : ''}`}
                              onClick={() => toggleExprMode(field.key)}
                            >
                              {isExpr ? 'Expression' : 'Fixed'}
                            </button>
                          )}
                        </label>

                        {field.type === 'credential' ? (
                          <select
                            className="oc-select"
                            value={String(rawVal)}
                            onChange={(e) => updateParam(field.key, e.target.value)}
                          >
                            <option value="">-- Select Credential --</option>
                            {credentials.map((c) => (
                              <option key={c.id} value={c.id}>{c.name} ({c.type})</option>
                            ))}
                          </select>
                        ) : field.type === 'select' ? (
                          <select
                            className="oc-select"
                            value={String(rawVal)}
                            onChange={(e) => updateParam(field.key, e.target.value)}
                          >
                            {field.options?.map((o) => (
                              <option key={o.value} value={o.value}>{o.label}</option>
                            ))}
                          </select>
                        ) : field.type === 'textarea' || field.type === 'json' ? (
                          <textarea
                            className="oc-textarea"
                            placeholder={field.placeholder}
                            value={String(rawVal)}
                            onChange={(e) => updateParam(field.key, e.target.value)}
                          />
                        ) : field.type === 'boolean' ? (
                          <input
                            type="checkbox"
                            checked={Boolean(rawVal)}
                            onChange={(e) => updateParam(field.key, e.target.checked)}
                          />
                        ) : (
                          <input
                            className="oc-input"
                            type={field.type === 'number' ? 'number' : 'text'}
                            placeholder={field.placeholder}
                            value={String(rawVal)}
                            onChange={(e) => updateParam(field.key, e.target.value)}
                          />
                        )}

                        {previewVal !== null && previewVal !== undefined && (
                          <div className="oc-expr-preview">
                            Preview: {typeof previewVal === 'object' ? JSON.stringify(previewVal) : String(previewVal)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </>
              ) : (
                <>
                  <div className="oc-field">
                    <label>On Error Behavior</label>
                    <select
                      className="oc-select"
                      value={data.settings.onError}
                      onChange={(e) =>
                        updateNodeData(node.id, {
                          settings: { ...data.settings, onError: e.target.value as OnErrorMode },
                        })
                      }
                    >
                      <option value="stopWorkflow">Stop Workflow</option>
                      <option value="continueRegularOutput">Continue (using regular output)</option>
                      <option value="continueErrorOutput">Continue (using red Error Output branch)</option>
                    </select>
                  </div>
                  <div className="oc-field">
                    <label>
                      <span>Always Output Data</span>
                      <input
                        type="checkbox"
                        checked={data.settings.alwaysOutputData}
                        onChange={(e) =>
                          updateNodeData(node.id, { settings: { ...data.settings, alwaysOutputData: e.target.checked } })
                        }
                      />
                    </label>
                  </div>
                  <div className="oc-field">
                    <label>
                      <span>Disable Node</span>
                      <input
                        type="checkbox"
                        checked={Boolean(data.disabled)}
                        onChange={(e) => updateNodeData(node.id, { disabled: e.target.checked })}
                      />
                    </label>
                  </div>
                  <div className="oc-field">
                    <label>Timeout (ms)</label>
                    <input
                      className="oc-input"
                      type="number"
                      value={data.settings.timeoutMs}
                      onChange={(e) =>
                        updateNodeData(node.id, { settings: { ...data.settings, timeoutMs: Number(e.target.value) } })
                      }
                    />
                  </div>
                  <div className="oc-field">
                    <label>Notes</label>
                    <textarea
                      className="oc-textarea"
                      value={data.settings.notes}
                      onChange={(e) =>
                        updateNodeData(node.id, { settings: { ...data.settings, notes: e.target.value } })
                      }
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* RIGHT: Output Data + Editable Pin Editor */}
          <div className="oc-pane">
            <div className="oc-pane-header">
              <span>Output {data.pinnedData ? '(Pinned)' : ''}</span>
              <span>{data.execState?.durationMs ? `${data.execState.durationMs}ms` : ''}</span>
            </div>
            <div className="oc-pane-body">
              {editingPin ? (
                <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 8 }}>
                  <textarea
                    className="oc-textarea"
                    style={{ flex: 1 }}
                    value={pinDraft}
                    onChange={(e) => setPinDraft(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                    <button className="oc-btn" onClick={() => setEditingPin(false)}>Cancel</button>
                    <button className="oc-btn oc-btn-primary" onClick={savePinDraft}>Save Pin</button>
                  </div>
                </div>
              ) : data.execState?.errorMessage ? (
                <div className="oc-json-box" style={{ color: '#ef4444' }}>{data.execState.errorMessage}</div>
              ) : (
                <DataViewerPane
                  items={data.pinnedData || data.execState?.outputItems}
                  emptyMessage="Click Test Step to run this node and inspect output items."
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
