import React, { useMemo, useState } from 'react';
import {
  Bot,
  Database,
  Download,
  FileJson,
  Hash,
  Instagram,
  Mail,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Send,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
} from 'lucide-react';
import {
  AXOZ_MARKETPLACE_CATALOG,
  isChannelConfigured,
  parseMarketplaceManifestJson,
} from '../connectorsCatalog';
import { isRtlLocale, t } from '../i18n';
import { useCustomerServiceStore } from '../store/useCustomerServiceStore';
import type { ConnectorStatus, ImportedChannelRecord } from '../types';
import { Modal } from './Modal';

function ChannelIcon({ id }: { id: string }) {
  const cls = 'h-4 w-4';
  switch (id) {
    case 'whatsapp':
      return <MessageCircle className={cls} />;
    case 'instagram':
      return <Instagram className={cls} />;
    case 'telegram':
      return <Send className={cls} />;
    case 'slack':
    case 'discord':
      return <Hash className={cls} />;
    case 'messenger':
    case 'webchat':
      return <MessageSquare className={cls} />;
    case 'salla':
    case 'shopify':
    case 'woocommerce':
      return <ShoppingBag className={cls} />;
    case 'store':
      return <Store className={cls} />;
    case 'email':
      return <Mail className={cls} />;
    case 'ai':
      return <Bot className={cls} />;
    default:
      return <Database className={cls} />;
  }
}

const STATUS_COLOR: Record<ConnectorStatus, string> = {
  connected: '#16a34a',
  disconnected: '#6b7280',
  error: '#dc2626',
};

const SAMPLE_MANIFEST = `{
  "id": "custom-whatsapp-gateway",
  "name": "Custom WhatsApp Gateway",
  "kind": "channel",
  "description": "Axoz Marketplace channel manifest example",
  "apiBaseUrl": "https://api.example.com",
  "testPath": "/health",
  "authHeader": "bearer",
  "fields": [
    { "key": "apiBaseUrl", "type": "url", "required": true, "defaultValue": "https://api.example.com" },
    { "key": "accessToken", "type": "password", "required": true, "secret": true }
  ]
}`;

export const ConnectorsView: React.FC = () => {
  const {
    locale,
    importedChannels,
    connectorStates,
    testingConnectors,
    importChannel,
    removeImportedChannel,
    saveConnectorConfig,
    disconnectConnector,
    testConnector,
    testAllConfiguredConnectors,
  } = useCustomerServiceStore();

  const [tab, setTab] = useState<'installed' | 'marketplace'>('installed');
  const [editingChannel, setEditingChannel] = useState<ImportedChannelRecord | null>(null);
  const [draftConfig, setDraftConfig] = useState<Record<string, string>>({});
  const [manifestOpen, setManifestOpen] = useState(false);
  const [manifestText, setManifestText] = useState('');
  const [manifestError, setManifestError] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'channel' | 'commerce' | 'crm' | 'ai'>('all');

  const isArabic = isRtlLocale(locale);

  const importedIds = useMemo(
    () => new Set(importedChannels.map((c) => c.marketplaceId)),
    [importedChannels]
  );

  const marketplaceItems = useMemo(() => {
    return AXOZ_MARKETPLACE_CATALOG.filter((item) => kindFilter === 'all' || item.kind === kindFilter);
  }, [kindFilter]);

  const openConfig = (channel: ImportedChannelRecord) => {
    setDraftConfig({ ...(connectorStates[channel.id]?.config ?? {}) });
    setEditingChannel(channel);
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto" style={{ backgroundColor: 'var(--oc-bg-canvas)' }}>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
              {t(locale, 'connectors.title')}
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed" style={{ color: 'var(--oc-text-muted)' }}>
              {t(locale, 'connectors.subtitle')}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setManifestError('');
                setManifestText(SAMPLE_MANIFEST);
                setManifestOpen(true);
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--oc-bg-panel)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-primary)',
              }}
            >
              <FileJson className="h-3.5 w-3.5" />
              <span>{t(locale, 'connectors.importManifest')}</span>
            </button>
            {importedChannels.length > 0 && (
              <button
                type="button"
                onClick={() => void testAllConfiguredConnectors()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--oc-bg-panel)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t(locale, 'connectors.testAll')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Security Hint */}
        <div
          className="flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs"
          style={{
            backgroundColor: 'var(--oc-bg-panel)',
            borderColor: 'var(--oc-border-subtle)',
            color: 'var(--oc-text-secondary)',
          }}
        >
          <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: 'var(--oc-accent-bright)' }} />
          <span>{t(locale, 'connectors.securityHint')}</span>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--oc-border-subtle)' }}>
          <div className="flex items-center gap-1.5">
            {(['installed', 'marketplace'] as const).map((item) => {
              const active = tab === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTab(item)}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--oc-accent-soft)' : 'transparent',
                    color: active ? 'var(--oc-accent-bright)' : 'var(--oc-text-secondary)',
                    border: active ? '1px solid var(--oc-accent-border)' : '1px solid transparent',
                  }}
                >
                  <span>{t(locale, item === 'installed' ? 'connectors.tabInstalled' : 'connectors.tabMarketplace')}</span>
                  <span className="tabular-nums text-[11px] opacity-80">
                    {item === 'installed' ? importedChannels.length : AXOZ_MARKETPLACE_CATALOG.length}
                  </span>
                </button>
              );
            })}
          </div>

          {tab === 'marketplace' && (
            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)}
              className="rounded-lg border px-3 py-1.5 text-xs outline-none"
              style={{
                backgroundColor: 'var(--oc-bg-panel)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-primary)',
              }}
            >
              <option value="all">{t(locale, 'common.all')}</option>
              <option value="channel">{t(locale, 'connectors.kind.channel')}</option>
              <option value="commerce">{t(locale, 'connectors.kind.commerce')}</option>
              <option value="crm">{t(locale, 'connectors.kind.crm')}</option>
              <option value="ai">{t(locale, 'connectors.kind.ai')}</option>
            </select>
          )}
        </div>

        {/* Installed Tab */}
        {tab === 'installed' ? (
          importedChannels.length === 0 ? (
            <div
              className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-16 text-center"
              style={{
                backgroundColor: 'var(--oc-bg-panel)',
                borderColor: 'var(--oc-border-subtle)',
              }}
            >
              <div
                className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: 'var(--oc-bg-elevated)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-accent-bright)',
                }}
              >
                <Store className="h-5 w-5" />
              </div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                {t(locale, 'connectors.emptyInstalledTitle')}
              </h2>
              <p className="mt-1 max-w-md text-xs leading-relaxed" style={{ color: 'var(--oc-text-muted)' }}>
                {t(locale, 'connectors.emptyInstalledBody')}
              </p>
              <button
                type="button"
                onClick={() => setTab('marketplace')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--oc-accent)' }}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t(locale, 'connectors.browseMarketplace')}</span>
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {importedChannels.map((ch) => {
                const state = connectorStates[ch.id];
                const busy = Boolean(testingConnectors[ch.id]);
                const configured = isChannelConfigured(ch, state?.config ?? {});
                const color = STATUS_COLOR[state?.status ?? 'disconnected'];

                return (
                  <div
                    key={ch.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border p-5"
                    style={{
                      backgroundColor: 'var(--oc-bg-panel)',
                      borderColor: 'var(--oc-border-subtle)',
                    }}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                            style={{
                              backgroundColor: 'var(--oc-bg-canvas)',
                              borderColor: 'var(--oc-border-subtle)',
                              color: 'var(--oc-accent-bright)',
                            }}
                          >
                            <ChannelIcon id={ch.marketplaceId} />
                          </div>
                          <div className="min-w-0">
                            <h2 className="truncate text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                              {ch.name}
                            </h2>
                            <span className="text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                              {t(locale, `connectors.kind.${ch.kind}`)}
                            </span>
                          </div>
                        </div>

                        <span
                          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] font-medium"
                          style={{ color }}
                        >
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                          {t(locale, `connectors.status.${state?.status ?? 'disconnected'}`)}
                        </span>
                      </div>

                      {ch.description && (
                        <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--oc-text-secondary)' }}>
                          {ch.description}
                        </p>
                      )}

                      {state?.lastError && (
                        <p className="mt-2 truncate text-[11px] text-red-400" title={state.lastError}>
                          {state.lastError}
                        </p>
                      )}
                      {state?.status === 'connected' && state.lastLatencyMs !== null && (
                        <p className="tabular-nums mt-2 text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                          HTTP {state.lastStatus} · {state.lastLatencyMs}ms
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 border-t pt-3" style={{ borderColor: 'var(--oc-border-subtle)' }}>
                      <button
                        type="button"
                        onClick={() => openConfig(ch)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-medium"
                        style={{
                          backgroundColor: 'var(--oc-bg-elevated)',
                          borderColor: 'var(--oc-border-subtle)',
                          color: 'var(--oc-text-primary)',
                        }}
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                        <span>{t(locale, 'connectors.configure')}</span>
                      </button>
                      {configured && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void testConnector(ch)}
                          className="rounded-lg px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                          style={{ backgroundColor: 'var(--oc-accent)' }}
                        >
                          {t(locale, 'connectors.test')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void removeImportedChannel(ch.id)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-red-400 hover:opacity-80"
                        style={{ borderColor: 'var(--oc-border-subtle)' }}
                        title={t(locale, 'connectors.uninstall')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          /* Marketplace Catalog Tab */
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {marketplaceItems.map((tpl) => {
              const alreadyImported = importedIds.has(tpl.marketplaceId);
              return (
                <div
                  key={tpl.marketplaceId}
                  className="flex flex-col justify-between gap-4 rounded-2xl border p-5"
                  style={{
                    backgroundColor: 'var(--oc-bg-panel)',
                    borderColor: 'var(--oc-border-subtle)',
                  }}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                          style={{
                            backgroundColor: 'var(--oc-bg-canvas)',
                            borderColor: 'var(--oc-border-subtle)',
                            color: 'var(--oc-accent-bright)',
                          }}
                        >
                          <ChannelIcon id={tpl.marketplaceId} />
                        </div>
                        <div className="min-w-0">
                          <h2 className="truncate text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                            {tpl.name}
                          </h2>
                          <span className="text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                            {t(locale, `connectors.kind.${tpl.kind}`)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--oc-text-secondary)' }}>
                      {isArabic ? tpl.descriptionAr : tpl.descriptionEn}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={alreadyImported}
                    onClick={async () => {
                      const ok = await importChannel({
                        marketplaceId: tpl.marketplaceId,
                        name: tpl.name,
                        description: isArabic ? tpl.descriptionAr : tpl.descriptionEn,
                        kind: tpl.kind,
                        apiBaseUrl: tpl.apiBaseUrl,
                        testPath: tpl.testPath,
                        authHeader: tpl.authHeader,
                        fields: tpl.fields,
                        source: 'axoz-marketplace',
                      });
                      if (ok) setTab('installed');
                    }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-opacity disabled:opacity-50"
                    style={{
                      backgroundColor: alreadyImported ? 'var(--oc-bg-elevated)' : 'var(--oc-accent)',
                      color: alreadyImported ? 'var(--oc-text-secondary)' : '#ffffff',
                    }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {alreadyImported
                        ? t(locale, 'common.imported')
                        : t(locale, 'connectors.importBtn')}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Configure Modal */}
      <Modal
        open={Boolean(editingChannel)}
        title={editingChannel?.name ?? ''}
        subtitle={editingChannel?.description ?? ''}
        onClose={() => setEditingChannel(null)}
      >
        {editingChannel && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              saveConnectorConfig(editingChannel.id, draftConfig);
              await testConnector(editingChannel, draftConfig);
              setEditingChannel(null);
            }}
            className="flex flex-col gap-3.5"
          >
            {editingChannel.fields.map((field) => {
              const translated = t(locale, `connectors.field.${field.key}`);
              const label =
                field.label || (translated === `connectors.field.${field.key}` ? field.key : translated);
              return (
                <label key={field.key} className="flex flex-col gap-1 text-xs">
                  <span style={{ color: 'var(--oc-text-secondary)' }}>
                    {label}
                    {field.required ? ' *' : ''}
                  </span>
                  <input
                    type={field.type}
                    value={draftConfig[field.key] ?? ''}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    placeholder={field.placeholder ?? field.defaultValue ?? ''}
                    autoComplete="off"
                    className="rounded-lg border px-3 py-2 text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--oc-bg-input)',
                      borderColor: 'var(--oc-border-subtle)',
                      color: 'var(--oc-text-primary)',
                    }}
                  />
                </label>
              );
            })}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
              <button
                type="button"
                onClick={() => {
                  disconnectConnector(editingChannel.id);
                  setEditingChannel(null);
                }}
                className="rounded-lg border px-3 py-2 text-xs font-medium text-red-400"
                style={{ borderColor: 'var(--oc-border-subtle)' }}
              >
                {t(locale, 'connectors.disconnect')}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingChannel(null)}
                  className="rounded-lg border px-3.5 py-2 text-xs font-medium"
                  style={{ borderColor: 'var(--oc-border-subtle)', color: 'var(--oc-text-secondary)' }}
                >
                  {t(locale, 'common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={Boolean(testingConnectors[editingChannel.id])}
                  className="rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                  style={{ backgroundColor: 'var(--oc-accent)' }}
                >
                  {t(locale, 'connectors.saveAndTest')}
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* Import Manifest Modal */}
      <Modal
        open={manifestOpen}
        title={t(locale, 'connectors.manifestTitle')}
        subtitle={t(locale, 'connectors.manifestHint')}
        onClose={() => setManifestOpen(false)}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setManifestError('');
            const parsed = parseMarketplaceManifestJson(manifestText);
            if (!parsed.ok) {
              setManifestError(parsed.error);
              return;
            }
            const ok = await importChannel(parsed.payload);
            if (ok) {
              setManifestOpen(false);
              setTab('installed');
            }
          }}
          className="flex flex-col gap-3"
        >
          <textarea
            rows={12}
            value={manifestText}
            onChange={(e) => setManifestText(e.target.value)}
            dir="ltr"
            className="font-mono rounded-xl border p-3 text-xs leading-relaxed outline-none"
            style={{
              backgroundColor: 'var(--oc-bg-input)',
              borderColor: 'var(--oc-border-subtle)',
              color: 'var(--oc-text-primary)',
            }}
          />
          {manifestError && <p className="text-xs text-red-400">{manifestError}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setManifestOpen(false)}
              className="rounded-lg border px-3.5 py-2 text-xs font-medium"
              style={{ borderColor: 'var(--oc-border-subtle)', color: 'var(--oc-text-secondary)' }}
            >
              {t(locale, 'common.cancel')}
            </button>
            <button
              type="submit"
              className="rounded-lg px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--oc-accent)' }}
            >
              {t(locale, 'common.import')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
