import React, { useMemo, useState } from 'react';
import {
  Blocks,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Plug,
  Plus,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useAutomationStore } from '../../store/useAutomationStore';
import type { McpServerDefinition, NodeCategory, NodeDefinition } from '../../types/automation';
import { NodeIcon } from '../common/NodeIcon';

type RegistryFilter = 'all' | 'extensions' | 'mcp' | 'active' | 'developer';

interface SelectedItem {
  kind: 'extension' | 'mcp';
  id: string;
}

const DEV_COLORS = ['#14866d', '#2563eb', '#7c3aed', '#d97706', '#dc2626', '#0891b2'];

export const RegistryModal: React.FC = () => {
  const isOpen = useAutomationStore((s) => s.isRegistryOpen);
  const setUiFlag = useAutomationStore((s) => s.setUiFlag);
  const extensions = useAutomationStore((s) => s.extensions);
  const mcpServers = useAutomationStore((s) => s.mcpServers);
  const customNodeDefs = useAutomationStore((s) => s.customNodeDefs);
  const toggleExtensionInstall = useAutomationStore((s) => s.toggleExtensionInstall);
  const toggleMcpServerConnection = useAutomationStore((s) => s.toggleMcpServerConnection);
  const addCustomNodeDef = useAutomationStore((s) => s.addCustomNodeDef);
  const deleteCustomNodeDef = useAutomationStore((s) => s.deleteCustomNodeDef);
  const addCustomMcpServer = useAutomationStore((s) => s.addCustomMcpServer);
  const showToast = useAutomationStore((s) => s.showToast);

  const [filter, setFilter] = useState<RegistryFilter>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<SelectedItem | null>(null);

  // Developer Custom Node Form
  const [devMode, setDevMode] = useState<'node' | 'mcp'>('node');
  const [nodeName, setNodeName] = useState('');
  const [nodeTypeKey, setNodeTypeKey] = useState('');
  const [nodeCategory, setNodeCategory] = useState<NodeCategory>('action');
  const [nodeColor, setNodeColor] = useState('#14866d');
  const [nodeDesc, setNodeDesc] = useState('');
  const [nodeOutputsMode, setNodeOutputsMode] = useState<'single' | 'branch'>('single');
  const [nodeDefaultParams, setNodeDefaultParams] = useState('{\n  "endpoint": "/api/custom",\n  "mode": "sync"\n}');

  // Developer Custom MCP Form
  const [mcpName, setMcpName] = useState('');
  const [mcpTransport, setMcpTransport] = useState<'http' | 'sse' | 'stdio'>('http');
  const [mcpEndpoint, setMcpEndpoint] = useState('https://mcp.example.internal/sse');
  const [mcpToolName, setMcpToolName] = useState('run_action');
  const [mcpToolDesc, setMcpToolDesc] = useState('تنفيذ أداة مخصصة عبر خادم MCP.');

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: Array<
      | { kind: 'extension'; data: typeof extensions[number] }
      | { kind: 'mcp'; data: typeof mcpServers[number] }
    > = [];

    if (filter === 'all' || filter === 'extensions' || filter === 'active') {
      for (const ext of extensions) {
        if (filter === 'active' && !ext.installed) continue;
        if (
          q &&
          !ext.name.toLowerCase().includes(q) &&
          !ext.description.toLowerCase().includes(q)
        ) {
          continue;
        }
        list.push({ kind: 'extension', data: ext });
      }
    }

    if (filter === 'all' || filter === 'mcp' || filter === 'active') {
      for (const srv of mcpServers) {
        if (filter === 'active' && !srv.connected) continue;
        if (
          q &&
          !srv.name.toLowerCase().includes(q) &&
          !srv.description.toLowerCase().includes(q)
        ) {
          continue;
        }
        list.push({ kind: 'mcp', data: srv });
      }
    }
    return list;
  }, [extensions, mcpServers, filter, query]);

  if (!isOpen) return null;

  const activeSelection =
    selected ??
    (items[0] ? { kind: items[0].kind, id: items[0].data.id } : null);

  const selectedExt =
    activeSelection?.kind === 'extension'
      ? extensions.find((e) => e.id === activeSelection.id)
      : undefined;
  const selectedMcp =
    activeSelection?.kind === 'mcp'
      ? mcpServers.find((s) => s.id === activeSelection.id)
      : undefined;

  const installedCount =
    extensions.filter((e) => e.installed).length +
    mcpServers.filter((s) => s.connected).length;

  const handleRegisterCustomNode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nodeName.trim();
    const slug = (nodeTypeKey.trim() || cleanName.toLowerCase().replace(/[^a-z0-9_]+/g, '_'))
      .replace(/^custom\./, '');
    if (!cleanName || !slug) {
      showToast('أدخل اسم العقدة والمفتاح البرمجي أولاً', 'error');
      return;
    }

    let parsedParams: Record<string, unknown> = {};
    try {
      parsedParams = JSON.parse(nodeDefaultParams) as Record<string, unknown>;
    } catch {
      showToast('صيغة JSON للمعاملات الافتراضية غير صحيحة', 'error');
      return;
    }

    const def: NodeDefinition = {
      type: `custom.${slug}`,
      name: cleanName,
      shortDesc: nodeDesc.trim() || 'عقدة مخصصة مضافة بواسطة المطور',
      category: nodeCategory,
      source: 'custom',
      icon: 'Code2',
      accentColor: nodeColor,
      inputs: 1,
      outputs:
        nodeOutputsMode === 'branch'
          ? [
              { id: 'true', label: 'True' },
              { id: 'false', label: 'False' },
            ]
          : [{ id: 'out', label: 'المخرجات' }],
      parameters: Object.entries(parsedParams).map(([key, value]) => ({
        key,
        label: key,
        type: typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'string',
        defaultValue: value,
        supportsExpression: typeof value === 'string',
      })),
      defaultParams: parsedParams,
      // Note: Runtime execution stub kept for compatibility with the underlying OpenClaw host.
      mockOutput: { ok: true, node: `custom.${slug}`, executedBy: 'openclaw-dev-stub' },
      version: '1.0',
    };

    addCustomNodeDef(def);
    setNodeName('');
    setNodeTypeKey('');
    setNodeDesc('');
  };

  const handleRegisterCustomMcp = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = mcpName.trim();
    const cleanTool = mcpToolName.trim().replace(/[^a-z0-9_]+/gi, '_');
    if (!cleanName || !cleanTool) {
      showToast('أدخل اسم الخادم واسم الأداة أولاً', 'error');
      return;
    }

    const server: McpServerDefinition = {
      id: `mcp-custom-${Date.now().toString(36)}`,
      name: cleanName,
      transport: mcpTransport,
      endpoint: mcpEndpoint.trim() || 'https://mcp.local',
      description: mcpToolDesc.trim() || 'خادم MCP مخصص مضاف عبر وضع المطورين',
      vendor: 'Developer Custom',
      connected: true,
      version: '1.0.0',
      icon: 'Server',
      accentColor: '#0891b2',
      tools: [
        {
          name: cleanTool,
          displayName: `${cleanName}: ${cleanTool}`,
          description: mcpToolDesc.trim() || 'أداة MCP مخصصة',
          inputSchema: {
            payload: {
              type: 'json',
              label: 'المدخلات (JSON)',
              placeholder: '{ "query": "test" }',
              defaultValue: '{}',
            },
          },
          mockOutput: { ok: true, server: cleanName, tool: cleanTool },
        },
      ],
    };

    addCustomMcpServer(server);
    setMcpName('');
    setMcpToolName('run_action');
  };

  const copySdkSnippet = () => {
    const snippet = `// Phase-2 Axoz Host Registration Snippet (runs on OpenClaw host bridge)
hostBridge.registerCustomNode({
  type: 'custom.${nodeTypeKey.trim() || 'my_handler'}',
  name: '${nodeName.trim() || 'My Custom Node'}',
  category: '${nodeCategory}',
  accentColor: '${nodeColor}',
  defaultParams: ${nodeDefaultParams},
});`;
    navigator.clipboard?.writeText(snippet).catch(() => {});
    showToast('تم نسخ كود الربط مع Axoz SDK', 'success');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="مكتبة الإضافات وخوادم MCP وأدوات المطورين"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={() => setUiFlag('isRegistryOpen', false)}
    >
      <div
        dir="rtl"
        data-testid="registry-modal"
        onClick={(e) => e.stopPropagation()}
        className="oc-animate-in flex h-[min(760px,89vh)] w-[min(1200px,95vw)] flex-col overflow-hidden rounded-2xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-panel)] shadow-[var(--oc-shadow-lg)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--oc-accent-border)] bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]">
              <Blocks size={18} />
            </div>
            <div>
              <h2 className="text-[14.5px] font-semibold text-[var(--oc-text-primary)]">
                الإضافات، خوادم MCP، ومنصة المطورين
              </h2>
              <p className="text-[11.5px] text-[var(--oc-text-secondary)]">
                ثبّت إضافات Axoz أو اربط خوادم MCP أو أضف عقدتك البرمجية المخصصة مباشرة
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="إغلاق النافذة"
            onClick={() => setUiFlag('isRegistryOpen', false)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
          >
            <X size={16} />
          </button>
        </div>

        {/* Layout */}
        <div
          className={`grid flex-1 overflow-hidden ${
            filter === 'developer'
              ? 'grid-cols-1 lg:grid-cols-[220px_1fr]'
              : 'grid-cols-1 lg:grid-cols-[220px_1fr_320px]'
          }`}
        >
          {/* Filter Rail */}
          <nav className="flex flex-col gap-1 border-l border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-3">
            {(
              [
                { id: 'all', label: 'الكل', count: extensions.length + mcpServers.length },
                { id: 'extensions', label: 'إضافات Axoz', count: extensions.length },
                { id: 'mcp', label: 'خوادم MCP', count: mcpServers.length },
                { id: 'active', label: 'المفعّلة حالياً', count: installedCount },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-[12.5px] font-medium transition-colors ${
                  filter === tab.id
                    ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                    : 'text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[11px] tabular-nums opacity-80">
                  {tab.count}
                </span>
              </button>
            ))}

            <div className="my-2 border-t border-[var(--oc-border-subtle)]" />

            <button
              type="button"
              data-testid="registry-dev-tab"
              onClick={() => setFilter('developer')}
              className={`flex items-center justify-between rounded-lg px-3 py-2 text-[12.5px] font-medium transition-colors ${
                filter === 'developer'
                  ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                  : 'text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Code2 size={14} />
                إضافة مطور (مخصص)
              </span>
              <span className="font-mono text-[11px] tabular-nums opacity-80">
                {customNodeDefs.length}
              </span>
            </button>

            {filter !== 'developer' && (
              <div className="mt-3 border-t border-[var(--oc-border-subtle)] pt-3">
                <div className="relative">
                  <Search
                    size={13}
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--oc-text-muted)]"
                  />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="بحث..."
                    aria-label="بحث في الإضافات وخوادم MCP"
                    className="h-8 w-full rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-panel)] pr-8 pl-2.5 text-[12px] text-[var(--oc-text-primary)] placeholder:text-[var(--oc-text-muted)] focus:border-[var(--oc-accent)] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </nav>

          {filter === 'developer' ? (
            /* Developer Extensibility Workspace */
            <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto bg-[var(--oc-bg-canvas)] p-5 xl:grid-cols-[1.2fr_1fr]">
              {/* Builder Form */}
              <div className="rounded-xl border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-panel)] p-4">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-1">
                    <button
                      type="button"
                      onClick={() => setDevMode('node')}
                      className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${
                        devMode === 'node'
                          ? 'bg-[var(--oc-accent)] text-white'
                          : 'text-[var(--oc-text-secondary)] hover:text-[var(--oc-text-primary)]'
                      }`}
                    >
                      عقدة مخصصة
                    </button>
                    <button
                      type="button"
                      onClick={() => setDevMode('mcp')}
                      className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${
                        devMode === 'mcp'
                          ? 'bg-[var(--oc-accent)] text-white'
                          : 'text-[var(--oc-text-secondary)] hover:text-[var(--oc-text-primary)]'
                      }`}
                    >
                      خادم MCP مخصص
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={copySdkSnippet}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] px-2.5 py-1.5 text-[11.5px] text-[var(--oc-text-primary)] hover:border-[var(--oc-accent-border)]"
                  >
                    <Copy size={12} />
                    <span>نسخ كود SDK</span>
                  </button>
                </div>

                {devMode === 'node' ? (
                  <form onSubmit={handleRegisterCustomNode} className="flex flex-col gap-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] text-[var(--oc-text-secondary)]">
                          اسم العقدة
                        </label>
                        <input
                          type="text"
                          value={nodeName}
                          onChange={(e) => setNodeName(e.target.value)}
                          placeholder="مثال: SMS Gateway"
                          className="h-9 w-full rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3 text-[12px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-[var(--oc-text-secondary)]">
                          المعرّف البرمجي (Type Key)
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={nodeTypeKey}
                          onChange={(e) => setNodeTypeKey(e.target.value)}
                          placeholder="custom.sms_gateway"
                          className="h-9 w-full rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3 font-mono text-[12px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] text-[var(--oc-text-secondary)]">
                          التصنيف
                        </label>
                        <div className="relative">
                          <select
                            value={nodeCategory}
                            onChange={(e) => setNodeCategory(e.target.value as NodeCategory)}
                            className="h-9 w-full appearance-none rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] pr-3 pl-8 text-[12px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                          >
                            <option value="action">إجراء (Action)</option>
                            <option value="trigger">مُشغّل (Trigger)</option>
                            <option value="logic">منطق (Logic)</option>
                            <option value="ai">ذكاء اصطناعي (AI)</option>
                            <option value="data">معالجة بيانات (Data)</option>
                            <option value="extension">إضافة (Extension)</option>
                          </select>
                          <ChevronDown
                            size={14}
                            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--oc-text-muted)]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-[var(--oc-text-secondary)]">
                          منافذ الخروج
                        </label>
                        <div className="relative">
                          <select
                            value={nodeOutputsMode}
                            onChange={(e) => setNodeOutputsMode(e.target.value as 'single' | 'branch')}
                            className="h-9 w-full appearance-none rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] pr-3 pl-8 text-[12px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                          >
                            <option value="single">مخرج واحد قياسي</option>
                            <option value="branch">تفريع شرطي (True / False)</option>
                          </select>
                          <ChevronDown
                            size={14}
                            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--oc-text-muted)]"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] text-[var(--oc-text-secondary)]">
                        وصف مختصر
                      </label>
                      <input
                        type="text"
                        value={nodeDesc}
                        onChange={(e) => setNodeDesc(e.target.value)}
                        placeholder="وظيفة العقدة وما تستقبله وتُخرجه..."
                        className="h-9 w-full rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3 text-[12px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] text-[var(--oc-text-secondary)]">
                        اللون المميز
                      </label>
                      <div className="flex items-center gap-2">
                        {DEV_COLORS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setNodeColor(hex)}
                            style={{ backgroundColor: hex }}
                            className={`h-6 w-6 rounded-md transition-transform hover:scale-110 ${
                              nodeColor === hex ? 'ring-2 ring-[var(--oc-text-primary)] ring-offset-1 ring-offset-[var(--oc-bg-panel)]' : ''
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] text-[var(--oc-text-secondary)]">
                        المعاملات الافتراضية (JSON Schema)
                      </label>
                      <textarea
                        rows={4}
                        dir="ltr"
                        value={nodeDefaultParams}
                        onChange={(e) => setNodeDefaultParams(e.target.value)}
                        className="w-full rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-2.5 font-mono text-[11.5px] text-[var(--oc-accent-bright)] focus:border-[var(--oc-accent)] focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      data-testid="register-custom-node-btn"
                      className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[var(--oc-accent)] text-[12.5px] font-semibold text-white hover:bg-[var(--oc-accent-hover)]"
                    >
                      <Plus size={15} />
                      <span>تسجيل وإضافة إلى مكتبة العقد</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleRegisterCustomMcp} className="flex flex-col gap-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] text-[var(--oc-text-secondary)]">
                          اسم خادم MCP
                        </label>
                        <input
                          type="text"
                          value={mcpName}
                          onChange={(e) => setMcpName(e.target.value)}
                          placeholder="مثال: ERP Connector"
                          className="h-9 w-full rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3 text-[12px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-[var(--oc-text-secondary)]">
                          البروتوكول (Transport)
                        </label>
                        <div className="relative">
                          <select
                            value={mcpTransport}
                            onChange={(e) => setMcpTransport(e.target.value as 'http' | 'sse' | 'stdio')}
                            className="h-9 w-full appearance-none rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] pr-3 pl-8 text-[12px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                          >
                            <option value="http">HTTP Stream</option>
                            <option value="sse">SSE</option>
                            <option value="stdio">stdio</option>
                          </select>
                          <ChevronDown
                            size={14}
                            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--oc-text-muted)]"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] text-[var(--oc-text-secondary)]">
                        عنوان الاتصال (Endpoint)
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={mcpEndpoint}
                        onChange={(e) => setMcpEndpoint(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3 font-mono text-[12px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] text-[var(--oc-text-secondary)]">
                        اسم الأداة الأولى (Tool Name)
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={mcpToolName}
                        onChange={(e) => setMcpToolName(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3 font-mono text-[12px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] text-[var(--oc-text-secondary)]">
                        وصف الأداة
                      </label>
                      <textarea
                        rows={2}
                        value={mcpToolDesc}
                        onChange={(e) => setMcpToolDesc(e.target.value)}
                        className="w-full rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-2.5 text-[12px] text-[var(--oc-text-primary)] focus:border-[var(--oc-accent)] focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[var(--oc-accent)] text-[12.5px] font-semibold text-white hover:bg-[var(--oc-accent-hover)]"
                    >
                      <Plug size={14} />
                      <span>ربط خادم MCP وإظهار الأداة</span>
                    </button>
                  </form>
                )}
              </div>

              {/* Registered Custom Nodes List */}
              <div className="flex flex-col gap-3">
                <div className="rounded-xl border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-panel)] p-4">
                  <h3 className="text-[13px] font-semibold text-[var(--oc-text-primary)]">
                    العقد المخصصة المسجّلة ({customNodeDefs.length})
                  </h3>
                  <p className="mt-1 text-[11.5px] text-[var(--oc-text-muted)]">
                    تُحفظ محلياً وتظهر فوراً داخل قائمة "إضافة عقدة" ولوحة الأوامر ⌘K.
                  </p>

                  {customNodeDefs.length === 0 ? (
                    <div className="mt-4 rounded-lg border border-dashed border-[var(--oc-border-strong)] py-8 text-center text-[12px] text-[var(--oc-text-muted)]">
                      لم يضف المطور أي عقد مخصصة بعد.
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-col gap-2">
                      {customNodeDefs.map((def) => (
                        <div
                          key={def.type}
                          className="flex items-center justify-between gap-2.5 rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
                              style={{ backgroundColor: def.accentColor }}
                            >
                              <Code2 size={15} />
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-[12px] font-semibold text-[var(--oc-text-primary)]">
                                {def.name}
                              </div>
                              <div className="truncate font-mono text-[10px] text-[var(--oc-text-muted)]" dir="ltr">
                                {def.type}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-label={`حذف ${def.name}`}
                            onClick={() => deleteCustomNodeDef(def.type)}
                            className="rounded p-1.5 text-[var(--oc-text-muted)] hover:bg-[#dc2626]/15 hover:text-[#dc2626]"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Center Grid */}
              <div className="overflow-y-auto bg-[var(--oc-bg-canvas)] p-4">
                {items.length === 0 ? (
                  <div className="mx-auto mt-16 flex max-w-[320px] flex-col items-center text-center">
                    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-panel)] text-[var(--oc-text-muted)]">
                      <Blocks size={20} />
                    </div>
                    <p className="text-[13px] font-medium text-[var(--oc-text-primary)]">
                      {extensions.length === 0 && mcpServers.length === 0
                        ? 'لا توجد إضافات أو خوادم MCP بعد'
                        : 'لا توجد عناصر مطابقة للفلتر الحالي.'}
                    </p>
                    {extensions.length === 0 && mcpServers.length === 0 && (
                      <>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--oc-text-muted)]">
                          يمكنك إضافة عقدة مخصصة أو ربط خادم MCP خاص بك مباشرة من تبويب المطورين.
                        </p>
                        <button
                          type="button"
                          onClick={() => setFilter('developer')}
                          className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--oc-accent)] px-3.5 text-[12px] font-medium text-white hover:bg-[var(--oc-accent-hover)]"
                        >
                          <Plus size={13} />
                          <span>إضافة عقدة أو خادم MCP</span>
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {items.map((item) => {
                      const isActive =
                        item.kind === 'extension'
                          ? item.data.installed
                          : item.data.connected;
                      const isSelected = activeSelection?.id === item.data.id;
                      return (
                        <button
                          key={`${item.kind}-${item.data.id}`}
                          type="button"
                          onClick={() =>
                            setSelected({ kind: item.kind, id: item.data.id })
                          }
                          className={`flex flex-col rounded-xl border p-3.5 text-right transition-colors ${
                            isSelected
                              ? 'border-[var(--oc-accent-border)] bg-[var(--oc-bg-elevated)]'
                              : 'border-[var(--oc-border-subtle)] bg-[var(--oc-bg-panel)] hover:border-[var(--oc-border-strong)]'
                          }`}
                        >
                          <div className="flex w-full items-start justify-between gap-2.5">
                            <div className="flex items-center gap-2.5">
                              <div
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                                style={{ backgroundColor: item.data.accentColor }}
                              >
                                <NodeIcon name={item.data.icon} size={16} />
                              </div>
                              <div className="min-w-0 text-right">
                                <div className="truncate text-[13px] font-semibold text-[var(--oc-text-primary)]" dir="ltr">
                                  {item.data.name}
                                </div>
                                <div className="text-[10.5px] text-[var(--oc-text-muted)]">
                                  {item.kind === 'mcp'
                                    ? `MCP · ${item.data.transport.toUpperCase()}`
                                    : item.data.vendor}
                                </div>
                              </div>
                            </div>

                            <span
                              className={`text-[10.5px] font-medium ${
                                isActive ? 'text-[#22c55e]' : 'text-[var(--oc-text-muted)]'
                              }`}
                            >
                              {isActive
                                ? item.kind === 'mcp'
                                  ? 'متصل'
                                  : 'مثبت'
                                : 'متاح'}
                            </span>
                          </div>

                          <p className="mt-2.5 line-clamp-2 text-[11.5px] leading-relaxed text-[var(--oc-text-secondary)]">
                            {item.data.description}
                          </p>
                          <div className="mt-2.5 flex items-center gap-2 font-mono text-[10px] text-[var(--oc-text-muted)]">
                            <span>v{item.data.version}</span>
                            <span>·</span>
                            <span>
                              {item.kind === 'mcp'
                                ? `${item.data.tools.length} tool`
                                : `${item.data.installsLabel} installs`}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Detail Panel */}
              <div className="flex flex-col border-r border-[var(--oc-border-subtle)] bg-[var(--oc-bg-panel)] p-4">
                {selectedExt && (
                  <>
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: selectedExt.accentColor }}
                      >
                        <NodeIcon name={selectedExt.icon} size={20} />
                      </div>
                      <div>
                        <h3 className="text-[14px] font-semibold text-[var(--oc-text-primary)]" dir="ltr">
                          {selectedExt.name}
                        </h3>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--oc-text-secondary)]">
                          <ShieldCheck size={12} className="text-[var(--oc-accent-bright)]" />
                          <span>{selectedExt.vendor}</span>
                        </div>
                      </div>
                    </div>
                    <p className="mt-4 text-[12px] leading-relaxed text-[var(--oc-text-secondary)]">
                      {selectedExt.description}
                    </p>

                    <div className="mt-4 border-t border-[var(--oc-border-subtle)] pt-3">
                      <div className="mb-2 text-[11px] font-semibold text-[var(--oc-text-secondary)]">
                        المعاملات المُولَّدة تلقائياً
                      </div>
                      <div className="flex flex-col gap-1.5">
                        {selectedExt.parameters.map((p) => (
                          <div
                            key={p.key}
                            className="flex items-center justify-between rounded-lg bg-[var(--oc-bg-input)] px-2.5 py-1.5 text-[11.5px]"
                          >
                            <span className="text-[var(--oc-text-primary)]">{p.label}</span>
                            <span className="font-mono text-[10px] text-[var(--oc-text-muted)]">{p.type}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-auto pt-4">
                      <button
                        type="button"
                        onClick={() => toggleExtensionInstall(selectedExt.id)}
                        className={`flex h-9 w-full items-center justify-center gap-2 rounded-lg text-[12.5px] font-semibold transition-colors ${
                          selectedExt.installed
                            ? 'border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] text-[#ef4444] hover:bg-[#dc2626]/15'
                            : 'bg-[var(--oc-accent)] text-white hover:bg-[var(--oc-accent-hover)]'
                        }`}
                      >
                        {selectedExt.installed ? (
                          <>
                            <Trash2 size={14} />
                            <span>إلغاء التثبيت</span>
                          </>
                        ) : (
                          <>
                            <Check size={14} />
                            <span>تثبيت وإضافة للمكتبة</span>
                          </>
                        )}
                      </button>
                    </div>
                  </>
                )}

                {selectedMcp && (
                  <>
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: selectedMcp.accentColor }}
                      >
                        <NodeIcon name={selectedMcp.icon} size={20} />
                      </div>
                      <div>
                        <h3 className="text-[14px] font-semibold text-[var(--oc-text-primary)]" dir="ltr">
                          {selectedMcp.name}
                        </h3>
                        <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10.5px] text-[var(--oc-text-secondary)]">
                          <Server size={11} className="text-[var(--oc-accent-bright)]" />
                          <span>{selectedMcp.transport.toUpperCase()}</span>
                        </div>
                      </div>
                    </div>
                    <p className="mt-4 text-[12px] leading-relaxed text-[var(--oc-text-secondary)]">
                      {selectedMcp.description}
                    </p>

                    <div className="mt-3 rounded-lg bg-[var(--oc-bg-input)] px-2.5 py-2 font-mono text-[10.5px] text-[var(--oc-text-secondary)]" dir="ltr">
                      {selectedMcp.endpoint}
                    </div>

                    <div className="mt-4 border-t border-[var(--oc-border-subtle)] pt-3">
                      <div className="mb-2 text-[11px] font-semibold text-[var(--oc-text-secondary)]">
                        الأدوات المكشوفة (Tools)
                      </div>
                      <div className="flex flex-col gap-2">
                        {selectedMcp.tools.map((t) => (
                          <div
                            key={t.name}
                            className="rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-2.5"
                          >
                            <div className="font-mono text-[11.5px] font-semibold text-[var(--oc-accent-bright)]" dir="ltr">
                              {t.name}
                            </div>
                            <p className="mt-1 text-[11px] text-[var(--oc-text-secondary)]">{t.description}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-auto pt-4">
                      <button
                        type="button"
                        onClick={() => toggleMcpServerConnection(selectedMcp.id)}
                        className={`flex h-9 w-full items-center justify-center gap-2 rounded-lg text-[12.5px] font-semibold transition-colors ${
                          selectedMcp.connected
                            ? 'border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] text-[#ef4444] hover:bg-[#dc2626]/15'
                            : 'bg-[var(--oc-accent)] text-white hover:bg-[var(--oc-accent-hover)]'
                        }`}
                      >
                        <Plug size={14} />
                        <span>{selectedMcp.connected ? 'فصل خادم MCP' : 'اتصال وتفعيل الأدوات'}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
