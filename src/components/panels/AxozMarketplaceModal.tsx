import {
  CheckCircle2,
  Layers,
  Plug,
  Plus,
  Puzzle,
  Search,
  Sparkles,
  StickyNote,
  Store,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useAutomationStore } from '../../store/useAutomationStore';
import type { AxozBlueprintTemplate, McpServerDescriptor, NodeDefinition, OpenClawExtensionItem } from '../../types/workflow';

type AxozSection = 'all' | 'core' | 'openclaw' | 'mcp' | 'blueprints';

export const AxozMarketplaceModal: React.FC = () => {
  const {
    isAxozOpen,
    setAxozOpen,
    catalog,
    extensions,
    mcpServers,
    blueprints,
    addNodeFromDef,
    addStickyNote,
    toggleInstallExtension,
    toggleMcpConnection,
    addMcpServer,
    importBlueprint,
  } = useAutomationStore();

  const [section, setSection] = useState<AxozSection>('all');
  const [search, setSearch] = useState('');
  const [selectedNode, setSelectedNode] = useState<NodeDefinition | null>(null);
  const [selectedBlueprint, setSelectedBlueprint] = useState<AxozBlueprintTemplate | null>(null);
  const [selectedExt, setSelectedExt] = useState<OpenClawExtensionItem | null>(null);
  const [selectedMcp, setSelectedMcp] = useState<McpServerDescriptor | null>(null);

  const [mcpName, setMcpName] = useState('');
  const [mcpEndpoint, setMcpEndpoint] = useState('');
  const [mcpTransport, setMcpTransport] = useState<'streamable-http' | 'stdio' | 'sse'>('streamable-http');

  const filteredNodes = useMemo(() => {
    return catalog.filter((item) => {
      if (section === 'core' && item.source !== 'core') return false;
      if (section === 'openclaw' && item.source !== 'openclaw-marketplace') return false;
      if (section === 'mcp' && item.source !== 'mcp') return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return item.label.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
    });
  }, [catalog, section, search]);

  if (!isAxozOpen) return null;

  const handleRegisterMcp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mcpName.trim() || !mcpEndpoint.trim()) return;
    const srv: McpServerDescriptor = {
      id: `mcp_${Date.now()}`,
      name: mcpName.trim(),
      transport: mcpTransport,
      endpoint: mcpEndpoint.trim(),
      connected: true,
      tools: [
        {
          name: `${mcpName.trim().toLowerCase().replace(/\s+/g, '_')}_execute`,
          description: `Invoke primary tool exposed by ${mcpName.trim()}`,
          inputSchema: {
            query: { type: 'string', description: 'Tool input parameter', required: true },
          },
        },
      ],
    };
    addMcpServer(srv);
    setSelectedMcp(srv);
    setMcpName('');
    setMcpEndpoint('');
  };

  return (
    <div className="oc-modal-backdrop" onClick={() => setAxozOpen(false)}>
      <div className="oc-axoz-modal" onClick={(e) => e.stopPropagation()}>
        {/* Axoz Top Header */}
        <div className="oc-axoz-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="oc-axoz-badge">
              <Store size={18} color="#2dd4bf" />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Axoz Marketplace — سوق Axoz</div>
              <div style={{ fontSize: 11, color: 'var(--oc-text-secondary)' }}>
                Core Nodes • OpenClaw Extensions • MCP Servers & Tools • Workflow Blueprints
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ position: 'relative', width: 280 }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: 9, color: 'var(--oc-text-muted)' }} />
              <input
                className="oc-input"
                style={{ paddingLeft: 32 }}
                placeholder="Search Axoz nodes, MCP tools, blueprints..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button className="oc-btn" onClick={() => { addStickyNote(); setAxozOpen(false); }}>
              <StickyNote size={14} color="#f59e0b" /> + Sticky Note
            </button>
            <button className="oc-btn oc-btn-ghost" onClick={() => setAxozOpen(false)}>
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Axoz 3-Column Body */}
        <div className="oc-axoz-body">
          {/* Left Navigation */}
          <nav className="oc-axoz-nav">
            {[
              { id: 'all', label: 'All Catalog', icon: Layers, count: catalog.length },
              { id: 'core', label: 'Core Logic & Triggers', icon: Sparkles, count: catalog.filter((c) => c.source === 'core').length },
              { id: 'openclaw', label: 'OpenClaw Extensions', icon: Puzzle, count: extensions.length },
              { id: 'mcp', label: 'MCP Servers & Tools', icon: Plug, count: mcpServers.length },
              { id: 'blueprints', label: 'Axoz Blueprints', icon: Store, count: blueprints.length },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  className={`oc-axoz-nav-item ${section === item.id ? 'active' : ''}`}
                  onClick={() => {
                    setSection(item.id as AxozSection);
                    setSelectedNode(null);
                    setSelectedBlueprint(null);
                    setSelectedExt(null);
                    setSelectedMcp(null);
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Icon size={14} /> {item.label}
                  </span>
                  <span className="oc-count-pill">{item.count}</span>
                </button>
              );
            })}
          </nav>

          {/* Center Grid */}
          <div className="oc-axoz-grid-area">
            {section === 'blueprints' ? (
              <div className="oc-axoz-cards">
                {blueprints.map((bp) => (
                  <div
                    key={bp.id}
                    className={`oc-axoz-card ${selectedBlueprint?.id === bp.id ? 'selected' : ''}`}
                    onClick={() => setSelectedBlueprint(bp)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span className="oc-tag-pill">{bp.category}</span>
                      <span style={{ fontSize: 11, color: 'var(--oc-text-muted)' }}>{bp.nodes.length} nodes</span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 5 }}>{bp.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--oc-text-secondary)', lineHeight: 1.45 }}>{bp.description}</div>
                    <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        className="oc-btn oc-btn-primary"
                        onClick={(e) => {
                          e.stopPropagation();
                          importBlueprint(bp);
                        }}
                      >
                        <Plus size={13} /> Use Blueprint
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : section === 'openclaw' ? (
              <div className="oc-axoz-cards">
                {extensions.map((ext) => (
                  <div
                    key={ext.id}
                    className={`oc-axoz-card ${selectedExt?.id === ext.id ? 'selected' : ''}`}
                    onClick={() => setSelectedExt(ext)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                        <Puzzle size={14} color="#10b981" /> {ext.name}
                      </span>
                      <span style={{ fontSize: 10, color: 'var(--oc-text-muted)' }}>v{ext.version}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--oc-text-secondary)' }}>{ext.description}</div>
                    <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: 'var(--oc-text-muted)' }}>By {ext.author}</span>
                      <button
                        className={`oc-btn ${ext.installed ? '' : 'oc-btn-primary'}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleInstallExtension(ext.id);
                        }}
                      >
                        {ext.installed ? 'Installed ✓' : 'Install & Enable'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : section === 'mcp' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="oc-axoz-cards">
                  {mcpServers.map((srv) => (
                    <div
                      key={srv.id}
                      className={`oc-axoz-card ${selectedMcp?.id === srv.id ? 'selected' : ''}`}
                      onClick={() => setSelectedMcp(srv)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                          <Plug size={14} color="#c084fc" /> {srv.name}
                        </span>
                        <span className="oc-tag-pill">{srv.transport}</span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--oc-text-muted)', wordBreak: 'break-all' }}>{srv.endpoint}</div>
                      <div style={{ marginTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 11, color: '#c084fc' }}>{srv.tools.length} Tools exposed</span>
                        <button
                          className={`oc-btn ${srv.connected ? '' : 'oc-btn-primary'}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleMcpConnection(srv.id);
                          }}
                        >
                          {srv.connected ? 'Connected' : 'Connect'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add Custom MCP Server Form */}
                <form onSubmit={handleRegisterMcp} className="oc-axoz-card" style={{ borderStyle: 'dashed' }}>
                  <div style={{ fontWeight: 600, marginBottom: 10 }}>Connect New MCP Server</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px 1.4fr auto', gap: 8 }}>
                    <input className="oc-input" placeholder="Server Name (e.g. Postgres MCP)" value={mcpName} onChange={(e) => setMcpName(e.target.value)} />
                    <select className="oc-select" value={mcpTransport} onChange={(e) => setMcpTransport(e.target.value as 'streamable-http' | 'stdio' | 'sse')}>
                      <option value="streamable-http">HTTP Stream</option>
                      <option value="stdio">stdio</option>
                      <option value="sse">SSE</option>
                    </select>
                    <input className="oc-input" placeholder="Endpoint URL or command" value={mcpEndpoint} onChange={(e) => setMcpEndpoint(e.target.value)} />
                    <button type="submit" className="oc-btn oc-btn-primary">Register</button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="oc-axoz-cards">
                {filteredNodes.map((def) => (
                  <div
                    key={def.type}
                    className={`oc-axoz-card ${selectedNode?.type === def.type ? 'selected' : ''}`}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('application/openclaw-node', def.type)}
                    onClick={() => setSelectedNode(def)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 600 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: def.color }} />
                        {def.label}
                      </span>
                      <span className="oc-tag-pill">{def.source === 'openclaw-marketplace' ? 'OpenClaw' : def.source.toUpperCase()}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--oc-text-secondary)', lineHeight: 1.4 }}>{def.description}</div>
                    <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        className="oc-btn oc-btn-primary"
                        onClick={(e) => {
                          e.stopPropagation();
                          addNodeFromDef(def);
                          setAxozOpen(false);
                        }}
                      >
                        <Plus size={13} /> Add to Canvas
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Detail Preview Panel */}
          <aside className="oc-axoz-detail">
            {selectedNode ? (
              <>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{selectedNode.label}</div>
                <div style={{ fontSize: 12, color: 'var(--oc-text-secondary)', marginBottom: 14 }}>{selectedNode.description}</div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--oc-text-muted)', marginBottom: 6 }}>PARAMETERS SCHEMA</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, overflowY: 'auto' }}>
                  {selectedNode.paramsSchema.map((p) => (
                    <div key={p.key} style={{ padding: 8, borderRadius: 8, background: 'var(--oc-bg-canvas)', fontSize: 11 }}>
                      <div style={{ fontWeight: 600 }}>{p.label} <span style={{ color: 'var(--oc-accent-bright)' }}>({p.type})</span></div>
                      {p.placeholder && <div style={{ color: 'var(--oc-text-muted)', marginTop: 2 }}>{p.placeholder}</div>}
                    </div>
                  ))}
                </div>
                <button
                  className="oc-btn oc-btn-primary"
                  style={{ width: '100%', justifyContent: 'center', marginTop: 12 }}
                  onClick={() => {
                    addNodeFromDef(selectedNode);
                    setAxozOpen(false);
                  }}
                >
                  <Plus size={14} /> Add Node to Workflow
                </button>
              </>
            ) : selectedMcp ? (
              <>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{selectedMcp.name}</div>
                <div style={{ fontSize: 11, color: 'var(--oc-text-muted)', marginBottom: 12 }}>{selectedMcp.endpoint}</div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--oc-text-muted)', marginBottom: 8 }}>EXPOSED TOOLS</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, overflowY: 'auto' }}>
                  {selectedMcp.tools.map((t) => {
                    const toolDef = catalog.find((c) => c.mcpServerId === selectedMcp.id && c.mcpToolName === t.name);
                    return (
                      <div key={t.name} style={{ padding: 10, borderRadius: 10, background: 'var(--oc-bg-canvas)', border: '1px solid var(--oc-border-subtle)' }}>
                        <div style={{ fontWeight: 600, fontSize: 12, color: '#c084fc' }}>{t.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--oc-text-secondary)', margin: '4px 0 8px' }}>{t.description}</div>
                        {toolDef && (
                          <button
                            className="oc-btn oc-btn-primary"
                            style={{ width: '100%', justifyContent: 'center', fontSize: 11 }}
                            onClick={() => {
                              addNodeFromDef(toolDef);
                              setAxozOpen(false);
                            }}
                          >
                            <Plus size={12} /> Add Tool Node
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            ) : selectedBlueprint ? (
              <>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{selectedBlueprint.title}</div>
                <div style={{ fontSize: 12, color: 'var(--oc-text-secondary)', marginBottom: 14 }}>{selectedBlueprint.description}</div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--oc-text-muted)', marginBottom: 6 }}>INCLUDED NODES</div>
                <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {selectedBlueprint.nodes.map((n) => (
                    <div key={n.id} style={{ padding: 8, borderRadius: 8, background: 'var(--oc-bg-canvas)', fontSize: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <CheckCircle2 size={13} color="#2dd4bf" /> {(n.data as { label: string }).label}
                    </div>
                  ))}
                </div>
                <button
                  className="oc-btn oc-btn-primary"
                  style={{ width: '100%', justifyContent: 'center', marginTop: 12 }}
                  onClick={() => importBlueprint(selectedBlueprint)}
                >
                  Import Blueprint to Canvas
                </button>
              </>
            ) : (
              <div style={{ color: 'var(--oc-text-muted)', fontSize: 12, margin: 'auto', textAlign: 'center' }}>
                Select any node, MCP server, extension, or blueprint in Axoz Marketplace to inspect its schema and capabilities.
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};
