import { Plug, Plus, Puzzle, Search, StickyNote, X } from 'lucide-react';
import React, { useState } from 'react';
import { useAutomationStore } from '../../store/useAutomationStore';

export const MarketplaceDrawer: React.FC = () => {
  const {
    catalog,
    extensions,
    mcpServers,
    addNodeFromDef,
    addStickyNote,
    toggleInstallExtension,
    toggleMcpConnection,
    addMcpServer,
    setAxozOpen,
  } = useAutomationStore();

  const [tab, setTab] = useState<'nodes' | 'openclaw' | 'mcp'>('nodes');
  const [search, setSearch] = useState('');
  const [mcpName, setMcpName] = useState('');
  const [mcpEndpoint, setMcpEndpoint] = useState('');

  const filteredCatalog = catalog.filter(
    (c) =>
      c.label.toLowerCase().includes(search.toLowerCase()) ||
      c.description.toLowerCase().includes(search.toLowerCase())
  );

  const handleRegisterMcp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mcpName.trim() || !mcpEndpoint.trim()) return;
    addMcpServer({
      id: `mcp_${Date.now()}`,
      name: mcpName.trim(),
      transport: 'streamable-http',
      endpoint: mcpEndpoint.trim(),
      connected: true,
      tools: [
        {
          name: `${mcpName.toLowerCase().replace(/\s+/g, '_')}_action`,
          description: `Execute tool on ${mcpName}`,
          inputSchema: { payload: { type: 'string', description: 'Tool arguments', required: true } },
        },
      ],
    });
    setMcpName('');
    setMcpEndpoint('');
  };

  return (
    <aside className="oc-drawer-left">
      <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--oc-border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: 600 }}>Nodes & Marketplace</span>
        <button className="oc-btn oc-btn-ghost" style={{ padding: 4 }} onClick={() => setAxozOpen(false)}>
          <X size={15} />
        </button>
      </div>

      {/* Category Tabs */}
      <div style={{ display: 'flex', gap: 4, padding: '8px 10px', borderBottom: '1px solid var(--oc-border-subtle)' }}>
        <button className={`oc-btn ${tab === 'nodes' ? 'oc-btn-primary' : 'oc-btn-ghost'}`} style={{ flex: 1, justifyContent: 'center' }} onClick={() => setTab('nodes')}>
          Canvas Nodes
        </button>
        <button className={`oc-btn ${tab === 'openclaw' ? 'oc-btn-primary' : 'oc-btn-ghost'}`} style={{ flex: 1, justifyContent: 'center' }} onClick={() => setTab('openclaw')}>
          OpenClaw
        </button>
        <button className={`oc-btn ${tab === 'mcp' ? 'oc-btn-primary' : 'oc-btn-ghost'}`} style={{ flex: 1, justifyContent: 'center' }} onClick={() => setTab('mcp')}>
          MCP
        </button>
      </div>

      <div style={{ padding: '10px 12px', flex: 1, overflowY: 'auto' }}>
        {tab === 'nodes' && (
          <>
            <div style={{ position: 'relative', marginBottom: 10 }}>
              <Search size={13} style={{ position: 'absolute', left: 9, top: 9, color: 'var(--oc-text-muted)' }} />
              <input
                className="oc-input"
                style={{ paddingLeft: 28 }}
                placeholder="Search Core, OpenClaw & MCP nodes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <button
              className="oc-btn"
              style={{ width: '100%', justifyContent: 'center', marginBottom: 12 }}
              onClick={() => addStickyNote()}
            >
              <StickyNote size={14} color="#f59e0b" /> Add Sticky Note
            </button>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {filteredCatalog.map((def) => (
                <div
                  key={def.type}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('application/openclaw-node', def.type)}
                  onClick={() => addNodeFromDef(def)}
                  style={{
                    padding: '9px 10px',
                    borderRadius: 10,
                    background: 'var(--oc-bg-canvas)',
                    border: '1px solid var(--oc-border-subtle)',
                    cursor: 'grab',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <div style={{ overflow: 'hidden' }}>
                    <div style={{ fontWeight: 600, fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: def.color }} />
                      {def.label}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--oc-text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {def.source.toUpperCase()} • {def.description}
                    </div>
                  </div>
                  <Plus size={14} color="var(--oc-text-secondary)" />
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'openclaw' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 11, color: 'var(--oc-text-secondary)', marginBottom: 4 }}>
              Synced from OpenClaw Extension Registry (`HostBridge`)
            </div>
            {extensions.map((ext) => (
              <div key={ext.id} style={{ padding: 10, borderRadius: 10, background: 'var(--oc-bg-canvas)', border: '1px solid var(--oc-border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 600, fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Puzzle size={13} color="#10b981" /> {ext.name}
                  </span>
                  <button
                    className={`oc-btn ${ext.installed ? '' : 'oc-btn-primary'}`}
                    style={{ padding: '3px 8px', fontSize: 11 }}
                    onClick={() => toggleInstallExtension(ext.id)}
                  >
                    {ext.installed ? 'Remove' : 'Enable'}
                  </button>
                </div>
                <div style={{ fontSize: 11, color: 'var(--oc-text-muted)', marginTop: 4 }}>{ext.description}</div>
              </div>
            ))}
          </div>
        )}

        {tab === 'mcp' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 11, color: 'var(--oc-text-secondary)' }}>
              MCP Server tools automatically appear as automation nodes.
            </div>
            {mcpServers.map((srv) => (
              <div key={srv.id} style={{ padding: 10, borderRadius: 10, background: 'var(--oc-bg-canvas)', border: '1px solid var(--oc-border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 600, fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Plug size={13} color="#c084fc" /> {srv.name}
                  </span>
                  <button className="oc-btn" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => toggleMcpConnection(srv.id)}>
                    {srv.connected ? 'Connected' : 'Connect'}
                  </button>
                </div>
                <div style={{ fontSize: 10, color: 'var(--oc-text-muted)', marginTop: 4 }}>{srv.endpoint}</div>
                <div style={{ fontSize: 10, color: '#c084fc', marginTop: 4 }}>{srv.tools.length} tools exposed</div>
              </div>
            ))}

            <form onSubmit={handleRegisterMcp} style={{ marginTop: 8, paddingTop: 10, borderTop: '1px solid var(--oc-border-subtle)' }}>
              <div style={{ fontWeight: 600, fontSize: 11, marginBottom: 6 }}>Register Custom MCP Server</div>
              <input className="oc-input" style={{ marginBottom: 6 }} placeholder="Server Name (e.g. Notion MCP)" value={mcpName} onChange={(e) => setMcpName(e.target.value)} />
              <input className="oc-input" style={{ marginBottom: 8 }} placeholder="http://localhost:3200/mcp" value={mcpEndpoint} onChange={(e) => setMcpEndpoint(e.target.value)} />
              <button type="submit" className="oc-btn oc-btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                Add MCP Server
              </button>
            </form>
          </div>
        )}
      </div>
    </aside>
  );
};
