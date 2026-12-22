import { Check, Copy, Table as TableIcon, Braces, FolderTree } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { INodeExecutionData } from '../../types/workflow';

interface DataViewerPaneProps {
  items?: INodeExecutionData[];
  emptyMessage: string;
  onSelectSchemaPath?: (expression: string) => void;
}

type ViewMode = 'json' | 'table' | 'schema';

/**
 * n8n-compatible 3-Mode Data Viewer (JSON | Table | Interactive Schema Tree).
 * Clicking any field in Schema mode copies or injects `{{ $json.<path> }}`.
 */
export const DataViewerPane: React.FC<DataViewerPaneProps> = ({
  items,
  emptyMessage,
  onSelectSchemaPath,
}) => {
  const [mode, setMode] = useState<ViewMode>('json');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const columns = useMemo(() => {
    if (!items || items.length === 0) return [];
    const keySet = new Set<string>();
    items.forEach((it) => Object.keys(it.json || {}).forEach((k) => keySet.add(k)));
    return Array.from(keySet);
  }, [items]);

  const schemaEntries = useMemo(() => {
    if (!items || items.length === 0) return [];
    const sample = items[0].json || {};
    return flattenSchema(sample);
  }, [items]);

  const handleCopyExpr = (path: string) => {
    const expr = `{{ $json.${path} }}`;
    navigator.clipboard?.writeText(expr);
    setCopiedPath(path);
    setTimeout(() => setCopiedPath(null), 1400);
    onSelectSchemaPath?.(expr);
  };

  if (!items || items.length === 0) {
    return <div style={{ color: 'var(--oc-text-muted)', fontSize: 12 }}>{emptyMessage}</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* View Switcher Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div style={{ display: 'flex', gap: 4 }}>
          {[
            { id: 'json', label: 'JSON', icon: Braces },
            { id: 'table', label: 'Table', icon: TableIcon },
            { id: 'schema', label: 'Schema', icon: FolderTree },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                className={`oc-btn ${mode === t.id ? 'oc-btn-primary' : 'oc-btn-ghost'}`}
                style={{ padding: '3px 8px', fontSize: 11 }}
                onClick={() => setMode(t.id as ViewMode)}
              >
                <Icon size={11} /> {t.label}
              </button>
            );
          })}
        </div>
        <span style={{ fontSize: 10.5, color: 'var(--oc-accent-bright)' }}>
          {items.length} {items.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      {mode === 'json' && (
        <div className="oc-json-box" style={{ flex: 1, overflowY: 'auto' }}>
          {JSON.stringify(items.map((i) => i.json), null, 2)}
        </div>
      )}

      {mode === 'table' && (
        <div style={{ overflow: 'auto', border: '1px solid var(--oc-border-subtle)', borderRadius: 8 }}>
          <table className="oc-data-table">
            <thead>
              <tr>
                <th>#</th>
                {columns.map((col) => (
                  <th key={col}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => (
                <tr key={idx}>
                  <td style={{ color: 'var(--oc-text-muted)' }}>{idx}</td>
                  {columns.map((col) => {
                    const val = item.json[col];
                    return (
                      <td key={col}>
                        {typeof val === 'object' ? JSON.stringify(val) : String(val ?? '')}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {mode === 'schema' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, overflowY: 'auto' }}>
          <div style={{ fontSize: 10.5, color: 'var(--oc-text-muted)', marginBottom: 4 }}>
            Click any field to copy its <code>{'{{ $json.* }}'}</code> expression:
          </div>
          {schemaEntries.map((entry) => (
            <button
              key={entry.path}
              className="oc-schema-row"
              onClick={() => handleCopyExpr(entry.path)}
            >
              <span>
                <span style={{ color: 'var(--oc-text-primary)', fontWeight: 500 }}>{entry.path}</span>
                <span style={{ color: 'var(--oc-text-muted)', marginLeft: 6, fontSize: 10 }}>{entry.type}</span>
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: '#2dd4bf' }}>
                {copiedPath === entry.path ? <Check size={11} /> : <Copy size={11} />}
                {copiedPath === entry.path ? 'Copied' : 'Use'}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

function flattenSchema(
  obj: Record<string, unknown>,
  prefix = ''
): Array<{ path: string; type: string }> {
  const list: Array<{ path: string; type: string }> = [];
  Object.entries(obj).forEach(([key, val]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    const type = Array.isArray(val) ? 'array' : val === null ? 'null' : typeof val;
    list.push({ path, type });
    if (type === 'object' && val !== null) {
      list.push(...flattenSchema(val as Record<string, unknown>, path));
    }
  });
  return list;
}
