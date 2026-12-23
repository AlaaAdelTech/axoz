import React, { useState } from 'react';
import {
  AlertTriangle,
  FileJson,
  Plus,
  Server,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { installHubItem } from '../api';
import {
  KNOWN_SCOPES_META,
  type AccessMode,
  type InstalledHubItem,
  type Locale,
} from '../types';

type McpTransport = 'http' | 'sse' | 'stdio';

interface HeaderRow {
  key: string;
  value: string;
}

const SAMPLE_RAW_MCP = JSON.stringify(
  {
    mcpServers: {
      'crm-lookup-mcp': {
        transport: 'http',
        url: 'https://mcp.example.com/v1',
        scopes: ['customers:read', 'mcp:invoke'],
        accessMode: 'sandbox',
      },
    },
  },
  null,
  2
);

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function AddCustomMcpModal({
  open,
  locale,
  onClose,
  onAdded,
}: {
  open: boolean;
  locale: Locale;
  onClose: () => void;
  onAdded: (item: InstalledHubItem) => void;
}) {
  const [tab, setTab] = useState<'form' | 'raw'>('form');
  const [displayName, setDisplayName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [transport, setTransport] = useState<McpTransport>('http');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [command, setCommand] = useState('npx');
  const [argsText, setArgsText] = useState('-y @modelcontextprotocol/server-filesystem ./workspace');
  const [headers, setHeaders] = useState<HeaderRow[]>([{ key: '', value: '' }]);
  const [selectedScopes, setSelectedScopes] = useState<string[]>(['mcp:invoke']);
  const [accessMode, setAccessMode] = useState<AccessMode>('sandbox');
  const [rawJson, setRawJson] = useState(SAMPLE_RAW_MCP);
  const [acceptedRisk, setAcceptedRisk] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const toggleScope = (scope: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const resetForm = () => {
    setDisplayName('');
    setSlug('');
    setDescription('');
    setEndpointUrl('');
    setHeaders([{ key: '', value: '' }]);
    setSelectedScopes(['mcp:invoke']);
    setAccessMode('sandbox');
    setAcceptedRisk(false);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedRisk) {
      setError(
        locale === 'ar'
          ? 'يرجى تأكيد الموافقة على تحمل مسؤولية أداة الربط المخصصة.'
          : 'Please acknowledge responsibility for this custom MCP connector.'
      );
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      let finalName = displayName.trim();
      let finalSlug = slugify(slug || finalName);
      let finalDesc = description.trim();
      let finalTransport: McpTransport = transport;
      let finalUrl = endpointUrl.trim();
      let finalCli = '';
      let finalScopes = selectedScopes.length > 0 ? selectedScopes : ['mcp:invoke'];
      let finalAccess: AccessMode = accessMode;
      const config: Record<string, string> = {};

      if (tab === 'raw') {
        const parsed = JSON.parse(rawJson) as Record<string, unknown>;
        const container =
          parsed.mcpServers && typeof parsed.mcpServers === 'object'
            ? (parsed.mcpServers as Record<string, Record<string, unknown>>)
            : (parsed as Record<string, Record<string, unknown>>);

        const entries = Object.entries(container).filter(
          ([, val]) => val && typeof val === 'object'
        );
        if (entries.length === 0) {
          throw new Error(
            locale === 'ar'
              ? 'صيغة JSON غير صالحة — أضف عنصراً واحداً على الأقل داخل mcpServers.'
              : 'Invalid mcp.json — include at least one server object under mcpServers.'
          );
        }
        const [entryKey, entryVal] = entries[0];
        finalSlug = slugify(entryKey) || `custom-mcp-${Date.now()}`;
        finalName = typeof entryVal.name === 'string' ? entryVal.name : entryKey;
        finalDesc =
          typeof entryVal.description === 'string'
            ? entryVal.description
            : locale === 'ar'
              ? 'أداة ربط MCP مخصصة مضافة عبر إعداد خام.'
              : 'Custom MCP connector registered from raw JSON.';
        const rawTransport = String(entryVal.transport || (entryVal.command ? 'stdio' : 'http'));
        finalTransport =
          rawTransport === 'stdio' || rawTransport === 'sse' ? rawTransport : 'http';
        finalUrl = typeof entryVal.url === 'string' ? entryVal.url : '';
        if (typeof entryVal.command === 'string') {
          const rawArgs = Array.isArray(entryVal.args)
            ? entryVal.args.map(String).join(' ')
            : typeof entryVal.args === 'string'
              ? entryVal.args
              : '';
          finalCli = `${entryVal.command} ${rawArgs}`.trim();
        }
        if (Array.isArray(entryVal.scopes)) {
          finalScopes = entryVal.scopes.map(String).filter(Boolean);
        }
        if (
          entryVal.accessMode === 'sandbox' ||
          entryVal.accessMode === 'restricted' ||
          entryVal.accessMode === 'workspace'
        ) {
          finalAccess = entryVal.accessMode;
        }
        config.transport = finalTransport;
        if (finalUrl) config.endpointUrl = finalUrl;
        if (finalCli) config.command = finalCli;
      } else {
        if (!finalName || !finalSlug) {
          throw new Error(
            locale === 'ar' ? 'يرجى إدخال اسم أداة الربط.' : 'Please enter a connector name.'
          );
        }
        if (finalTransport !== 'stdio') {
          if (!/^https?:\/\//i.test(finalUrl)) {
            throw new Error(
              locale === 'ar'
                ? 'يرجى إدخال رابط يبدأ بـ https:// أو http://.'
                : 'Please provide a valid http:// or https:// endpoint URL.'
            );
          }
          config.endpointUrl = finalUrl;
        } else {
          finalCli = `${command.trim()} ${argsText.trim()}`.trim();
          if (!finalCli) {
            throw new Error(
              locale === 'ar' ? 'يرجى تحديد أمر التشغيل.' : 'Please specify a startup command.'
            );
          }
          config.command = finalCli;
        }
        config.transport = finalTransport;
        headers.forEach((h) => {
          const k = h.key.trim();
          if (k) config[k] = h.value.trim();
        });
      }

      const saved = await installHubItem({
        id: `custom:mcp:${finalSlug}`,
        slug: finalSlug,
        displayName: finalName,
        summary:
          finalDesc ||
          (locale === 'ar'
            ? `أداة ربط MCP عبر بروتوكول ${finalTransport.toUpperCase()}`
            : `Custom ${finalTransport.toUpperCase()} MCP connector`),
        source: 'custom',
        kind: 'mcp-server',
        category: 'developer',
        version: '1.0.0',
        ownerHandle: 'workspace-custom',
        referenceUrl: finalUrl || null,
        cliCommand: finalCli || null,
        scopes: finalScopes,
        config,
        permissions: {
          accessMode: finalAccess,
          allowedScopes: finalScopes,
          allowExternalNetwork: finalTransport !== 'stdio',
          requireApprovalForWrites: true,
        },
        acceptedCommunityRisk: true,
      });

      onAdded(saved);
      resetForm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register MCP connector.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-raw-mcp-title"
          className="fixed inset-0 z-[85] flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0D0D0E]/85 backdrop-blur-sm"
          />

          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            dir={locale === 'ar' ? 'rtl' : 'ltr'}
            className="axoz-hub-scroll relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#EAE6DD]/[0.12] bg-[#141416] p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={locale === 'ar' ? 'إغلاق' : 'Close'}
              className="absolute end-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#75716A] hover:bg-[#EAE6DD]/[0.06] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#EAE6DD]/[0.12] bg-[#1C1C1F] text-[#EAE6DD]">
                <Server className="h-5 w-5" />
              </div>
              <div>
                <h3 id="add-raw-mcp-title" className="text-base font-bold text-[#EAE6DD]">
                  {locale === 'ar' ? 'إضافة أداة ربط خام (MCP)' : 'Add Raw MCP Connector'}
                </h3>
                <p className="text-xs text-[#75716A]">
                  {locale === 'ar'
                    ? 'سجّل خادم MCP عبر HTTP أو SSE أو stdio أو بلصق إعداد mcp.json'
                    : 'Register an HTTP, SSE, or stdio MCP server via form or raw mcp.json'}
                </p>
              </div>
            </div>

            {/* Mode Tabs */}
            <div className="mt-5 inline-flex gap-1 rounded-lg border border-[#EAE6DD]/[0.08] bg-[#101012] p-1">
              <button
                type="button"
                onClick={() => setTab('form')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === 'form' ? 'bg-[#EAE6DD] text-[#0D0D0E]' : 'text-[#9E9A92] hover:text-white'
                }`}
              >
                {locale === 'ar' ? 'إعداد منظم' : 'Guided Form'}
              </button>
              <button
                type="button"
                onClick={() => setTab('raw')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === 'raw' ? 'bg-[#EAE6DD] text-[#0D0D0E]' : 'text-[#9E9A92] hover:text-white'
                }`}
              >
                <FileJson className="h-3.5 w-3.5" />
                <span>mcp.json</span>
              </button>
            </div>

            {tab === 'raw' ? (
              <div className="mt-4 space-y-2">
                <label className="text-xs font-medium text-[#9E9A92]">
                  {locale === 'ar' ? 'إعداد JSON الخام' : 'Raw mcpServers JSON'}
                </label>
                <textarea
                  dir="ltr"
                  rows={10}
                  value={rawJson}
                  onChange={(e) => setRawJson(e.target.value)}
                  className="w-full rounded-xl border border-[#EAE6DD]/[0.12] bg-[#0B0B0C] p-3.5 font-mono text-xs leading-relaxed text-[#D4CFC4] focus:border-[#EAE6DD]/[0.28] focus:outline-none"
                />
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#9E9A92]">
                      {locale === 'ar' ? 'اسم الأداة' : 'Connector name'}
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => {
                        setDisplayName(e.target.value);
                        if (!slug) setSlug(slugify(e.target.value));
                      }}
                      placeholder={locale === 'ar' ? 'مثال: خادم الطلبات الداخلي' : 'Internal Orders MCP'}
                      className="h-9 w-full rounded-lg border border-[#EAE6DD]/[0.1] bg-[#101012] px-3 text-xs text-[#EAE6DD] placeholder:text-[#595650] focus:border-[#EAE6DD]/[0.28] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#9E9A92]">
                      {locale === 'ar' ? 'المعرّف (Slug)' : 'Server ID / Slug'}
                    </label>
                    <input
                      dir="ltr"
                      type="text"
                      value={slug}
                      onChange={(e) => setSlug(slugify(e.target.value))}
                      placeholder="internal-orders-mcp"
                      className="h-9 w-full rounded-lg border border-[#EAE6DD]/[0.1] bg-[#101012] px-3 font-mono text-xs text-[#EAE6DD] placeholder:text-[#595650] focus:border-[#EAE6DD]/[0.28] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Transport selector */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#9E9A92]">
                    {locale === 'ar' ? 'نوع الاتصال (Transport)' : 'Transport protocol'}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'http', label: 'Streamable HTTP' },
                        { id: 'sse', label: 'SSE' },
                        { id: 'stdio', label: 'stdio (CLI)' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTransport(t.id)}
                        className={`h-9 rounded-lg border font-mono text-xs font-medium transition-colors ${
                          transport === t.id
                            ? 'border-[#EAE6DD]/[0.25] bg-[#EAE6DD]/[0.12] text-white'
                            : 'border-[#EAE6DD]/[0.09] bg-[#101012] text-[#9E9A92] hover:text-white'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {transport !== 'stdio' ? (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#9E9A92]">
                      {locale === 'ar' ? 'رابط نقطة النهاية (Endpoint URL)' : 'Endpoint URL'}
                    </label>
                    <input
                      dir="ltr"
                      type="url"
                      value={endpointUrl}
                      onChange={(e) => setEndpointUrl(e.target.value)}
                      placeholder="https://mcp.example.com/v1"
                      className="h-9 w-full rounded-lg border border-[#EAE6DD]/[0.1] bg-[#101012] px-3 font-mono text-xs text-[#EAE6DD] placeholder:text-[#595650] focus:border-[#EAE6DD]/[0.28] focus:outline-none"
                    />
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#9E9A92]">
                        {locale === 'ar' ? 'الأمر' : 'Command'}
                      </label>
                      <input
                        dir="ltr"
                        type="text"
                        value={command}
                        onChange={(e) => setCommand(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[#EAE6DD]/[0.1] bg-[#101012] px-3 font-mono text-xs text-[#EAE6DD] focus:border-[#EAE6DD]/[0.28] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#9E9A92]">
                        {locale === 'ar' ? 'المعاملات (Args)' : 'Arguments'}
                      </label>
                      <input
                        dir="ltr"
                        type="text"
                        value={argsText}
                        onChange={(e) => setArgsText(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[#EAE6DD]/[0.1] bg-[#101012] px-3 font-mono text-xs text-[#EAE6DD] focus:border-[#EAE6DD]/[0.28] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#9E9A92]">
                    {locale === 'ar' ? 'وصف مختصر' : 'Description'}
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={
                      locale === 'ar'
                        ? 'ما البيانات أو الأدوات التي يوفرها هذا الربط؟'
                        : 'What tools or data does this MCP connector expose?'
                    }
                    className="h-9 w-full rounded-lg border border-[#EAE6DD]/[0.1] bg-[#101012] px-3 text-xs text-[#EAE6DD] placeholder:text-[#595650] focus:border-[#EAE6DD]/[0.28] focus:outline-none"
                  />
                </div>

                {/* Headers / Env Keys */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-[#9E9A92]">
                      {transport === 'stdio'
                        ? locale === 'ar' ? 'متغيرات البيئة (ENV)' : 'Environment Variables'
                        : locale === 'ar' ? 'الترويسات المخصصة (Headers)' : 'Custom Headers'}
                    </label>
                    <button
                      type="button"
                      onClick={() => setHeaders((prev) => [...prev, { key: '', value: '' }])}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9E9A92] hover:text-white"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{locale === 'ar' ? 'إضافة صف' : 'Add row'}</span>
                    </button>
                  </div>
                  <div className="space-y-2">
                    {headers.map((row, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          dir="ltr"
                          type="text"
                          value={row.key}
                          onChange={(e) =>
                            setHeaders((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, key: e.target.value } : item))
                            )
                          }
                          placeholder={transport === 'stdio' ? 'ENV_KEY' : 'X-Tenant-Id'}
                          className="h-8 flex-1 rounded-lg border border-[#EAE6DD]/[0.09] bg-[#101012] px-2.5 font-mono text-[11px] text-[#EAE6DD] placeholder:text-[#595650]"
                        />
                        <input
                          dir="ltr"
                          type="text"
                          value={row.value}
                          onChange={(e) =>
                            setHeaders((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, value: e.target.value } : item))
                            )
                          }
                          placeholder={locale === 'ar' ? 'القيمة' : 'value'}
                          className="h-8 flex-1 rounded-lg border border-[#EAE6DD]/[0.09] bg-[#101012] px-2.5 font-mono text-[11px] text-[#EAE6DD] placeholder:text-[#595650]"
                        />
                        {headers.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setHeaders((prev) => prev.filter((_, i) => i !== idx))}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE6DD]/[0.08] text-[#75716A] hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Scopes & Access Mode */}
                <div className="grid gap-4 sm:grid-cols-[1fr_170px]">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#9E9A92]">
                      {locale === 'ar' ? 'الصلاحيات المسموحة' : 'Allowed scopes'}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {KNOWN_SCOPES_META.slice(0, 6).map((s) => {
                        const checked = selectedScopes.includes(s.scope);
                        return (
                          <button
                            key={s.scope}
                            type="button"
                            onClick={() => toggleScope(s.scope)}
                            className={`rounded-md border px-2 py-1 font-mono text-[10.5px] transition-colors ${
                              checked
                                ? 'border-[#EAE6DD]/[0.24] bg-[#EAE6DD]/[0.12] text-[#EAE6DD]'
                                : 'border-[#EAE6DD]/[0.08] bg-[#101012] text-[#75716A] hover:text-[#EAE6DD]'
                            }`}
                          >
                            {s.scope}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#9E9A92]">
                      {locale === 'ar' ? 'وضع العزل' : 'Access mode'}
                    </label>
                    <select
                      value={accessMode}
                      onChange={(e) => setAccessMode(e.target.value as AccessMode)}
                      className="h-9 w-full rounded-lg border border-[#EAE6DD]/[0.1] bg-[#101012] px-2.5 text-xs text-[#EAE6DD]"
                    >
                      <option value="sandbox">{locale === 'ar' ? 'بيئة معزولة (موصى)' : 'Sandbox (Default)'}</option>
                      <option value="restricted">{locale === 'ar' ? 'مقيد' : 'Restricted'}</option>
                      <option value="workspace">{locale === 'ar' ? 'مساحة العمل' : 'Workspace'}</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#C98F3A]/22 bg-[#C98F3A]/[0.06] p-3 text-[11px] leading-relaxed text-[#E5C585]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C98F3A]" />
              <span>
                {locale === 'ar'
                  ? 'لا تضع مفاتيح سرية إنتاجية مباشرة في المتصفح. تبدأ أدوات الربط الخام في الوضع المعزول على مسؤولية المستخدم.'
                  : 'Avoid pasting production secret keys here. Raw MCP connectors start in sandbox mode under your responsibility.'}
              </span>
            </div>

            <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 text-xs text-[#C5C0B6]">
              <input
                type="checkbox"
                checked={acceptedRisk}
                onChange={(e) => setAcceptedRisk(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#EAE6DD]"
              />
              <span>
                {locale === 'ar'
                  ? 'أتحمل مسؤولية إضافة وتشغيل أداة الربط الخام هذه.'
                  : 'I accept responsibility for registering and running this custom MCP connector.'}
              </span>
            </label>

            {error && <p className="mt-3 text-xs font-medium text-[#C98F3A]">{error}</p>}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-lg border border-[#EAE6DD]/[0.12] px-4 text-xs font-medium text-[#9E9A92] hover:text-white"
              >
                {locale === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={!acceptedRisk || submitting}
                className="h-9 rounded-lg bg-[#EAE6DD] px-4 text-xs font-semibold text-[#0D0D0E] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                {submitting
                  ? locale === 'ar' ? 'جاري التسجيل...' : 'Registering...'
                  : locale === 'ar' ? 'إضافة إلى أدوات الربط' : 'Register MCP connector'}
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );
}
