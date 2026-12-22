import { Command, LayoutGrid, Play, Plus, Search, StickyNote, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useAutomationStore } from '../../store/useAutomationStore';

/**
 * Spotlight-style Command & Quick-Node Picker (`Ctrl+K` or `+` on Edges/Ports).
 */
export const CommandPaletteModal: React.FC = () => {
  const {
    isCommandPaletteOpen,
    setCommandPaletteOpen,
    pendingEdgeInsertId,
    pendingPortConnect,
    catalog,
    addNodeFromDef,
    insertNodeOnEdge,
    addAndConnectFromNode,
    addStickyNote,
    autoLayout,
    executeActiveWorkflow,
  } = useAutomationStore();

  const [query, setQuery] = useState('');

  const filteredNodes = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return catalog;
    return catalog.filter(
      (n) =>
        n.label.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q)
    );
  }, [catalog, query]);

  if (!isCommandPaletteOpen) return null;

  const isContextualPick = Boolean(pendingEdgeInsertId || pendingPortConnect);

  const handlePickNode = (def: (typeof catalog)[number]) => {
    if (pendingEdgeInsertId) {
      insertNodeOnEdge(pendingEdgeInsertId, def);
    } else if (pendingPortConnect) {
      addAndConnectFromNode(pendingPortConnect.nodeId, pendingPortConnect.handleId, def);
    } else {
      addNodeFromDef(def);
    }
    setQuery('');
    setCommandPaletteOpen(false);
  };

  return (
    <div className="oc-modal-backdrop" onClick={() => setCommandPaletteOpen(false)}>
      <div className="oc-cmd-modal" onClick={(e) => e.stopPropagation()}>
        <div className="oc-cmd-search">
          <Search size={16} color="var(--oc-accent-bright)" />
          <input
            autoFocus
            placeholder={
              pendingEdgeInsertId
                ? 'Select a node to insert between connected nodes...'
                : pendingPortConnect
                ? 'Select next node to connect...'
                : 'Search nodes, MCP tools, or commands (Ctrl+K)...'
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="oc-btn oc-btn-ghost" onClick={() => setCommandPaletteOpen(false)}>
            <X size={15} />
          </button>
        </div>

        <div className="oc-cmd-list">
          {!isContextualPick && !query && (
            <div style={{ marginBottom: 10 }}>
              <div className="oc-cmd-group">Quick Actions</div>
              <button className="oc-cmd-row" onClick={() => { executeActiveWorkflow(); setCommandPaletteOpen(false); }}>
                <span><Play size={13} color="#2dd4bf" /> Execute Active Workflow</span>
                <span className="oc-kbd">Run</span>
              </button>
              <button className="oc-cmd-row" onClick={() => { autoLayout(); setCommandPaletteOpen(false); }}>
                <span><LayoutGrid size={13} color="#818cf8" /> Auto-Layout DAG</span>
                <span className="oc-kbd">Dagre</span>
              </button>
              <button className="oc-cmd-row" onClick={() => { addStickyNote(); setCommandPaletteOpen(false); }}>
                <span><StickyNote size={13} color="#f59e0b" /> Add Sticky Note</span>
                <span className="oc-kbd">Note</span>
              </button>
            </div>
          )}

          <div className="oc-cmd-group">
            <Command size={11} /> Nodes & Integrations ({filteredNodes.length})
          </div>
          {filteredNodes.map((def) => (
            <button key={def.type} className="oc-cmd-row" onClick={() => handlePickNode(def)}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: def.color }} />
                <strong>{def.label}</strong>
                <span style={{ color: 'var(--oc-text-muted)', fontSize: 11 }}>{def.description}</span>
              </span>
              <Plus size={13} color="var(--oc-text-secondary)" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
