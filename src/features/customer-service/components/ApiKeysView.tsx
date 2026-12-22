import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Copy,
  KeyRound,
  Pause,
  Play,
  Plus,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { t } from '../i18n';
import { csApi } from '../services/api';
import { useCustomerServiceStore } from '../store/useCustomerServiceStore';
import { AGENT_SCOPES, type AgentKeyMeta, type AgentScope } from '../types';
import { Modal } from './Modal';

const DEFAULT_CREATE_SCOPES: AgentScope[] = [
  'customers:read',
  'customers:write',
  'addresses:write',
  'notes:write',
  'orders:read',
  'orders:write',
  'conversations:read',
  'conversations:write',
  'channels:read',
];

const API_REFERENCE_ROWS: Array<{ method: string; path: string; scope: AgentScope }> = [
  { method: 'GET', path: '/api/v1/customers', scope: 'customers:read' },
  { method: 'GET', path: '/api/v1/customers/:id/profile', scope: 'customers:read' },
  { method: 'POST / PATCH', path: '/api/v1/customers/:id?', scope: 'customers:write' },
  { method: 'DELETE', path: '/api/v1/customers/:id', scope: 'customers:delete' },
  { method: 'POST / DELETE', path: '/api/v1/customers/:id/addresses', scope: 'addresses:write' },
  { method: 'POST / DELETE', path: '/api/v1/customers/:id/notes', scope: 'notes:write' },
  { method: 'GET', path: '/api/v1/orders', scope: 'orders:read' },
  { method: 'POST / PATCH / DELETE', path: '/api/v1/customers/:id/orders', scope: 'orders:write' },
  { method: 'GET', path: '/api/v1/conversations', scope: 'conversations:read' },
  { method: 'POST / PATCH / DELETE', path: '/api/v1/conversations/:id/messages', scope: 'conversations:write' },
  { method: 'GET', path: '/api/v1/channels', scope: 'channels:read' },
];

export const ApiKeysView: React.FC = () => {
  const { locale, pushToast } = useCustomerServiceStore();
  const [keys, setKeys] = useState<AgentKeyMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [newScopes, setNewScopes] = useState<AgentScope[]>(DEFAULT_CREATE_SCOPES);
  const [creating, setCreating] = useState(false);
  const [revealedToken, setRevealedToken] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<AgentKeyMeta | null>(null);
  const [editingKey, setEditingKey] = useState<AgentKeyMeta | null>(null);
  const [editScopes, setEditScopes] = useState<AgentScope[]>([]);

  const loadKeys = useCallback(async () => {
    setLoading(true);
    try {
      const res = await csApi.listAgentKeys();
      setKeys(res.keys);
    } catch (error) {
      pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
    } finally {
      setLoading(false);
    }
  }, [locale, pushToast]);

  useEffect(() => {
    void loadKeys();
  }, [loadKeys]);

  const toggleScope = (list: AgentScope[], scope: AgentScope): AgentScope[] =>
    list.includes(scope) ? list.filter((s) => s !== scope) : [...list, scope];

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      pushToast(t(locale, 'toast.error'), 'error');
    }
  };

  // SaaS origin only — never display localhost in SaaS docs
  const saasOrigin =
    typeof window !== 'undefined' && !/^https?:\/\/(localhost|127\.0\.0\.1)/i.test(window.location.origin)
      ? window.location.origin
      : 'https://your-workspace.axoz.app';

  const curlExample = `curl -H "Authorization: Bearer YOUR_AGENT_KEY" \\\n  ${saasOrigin}/api/v1/customers`;
  const profileExample = `curl -H "Authorization: Bearer YOUR_AGENT_KEY" \\\n  ${saasOrigin}/api/v1/customers/{CUSTOMER_ID}/profile`;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto" style={{ backgroundColor: 'var(--oc-bg-canvas)' }}>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 md:px-8">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
            {t(locale, 'apiKeys.title')}
          </h1>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed" style={{ color: 'var(--oc-text-muted)' }}>
            {t(locale, 'apiKeys.subtitle')}
          </p>
        </div>

        {/* Human-only security boundary notice */}
        <div
          className="flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs"
          style={{
            backgroundColor: 'var(--oc-bg-panel)',
            borderColor: 'var(--oc-accent-border)',
            color: 'var(--oc-text-primary)',
          }}
        >
          <ShieldAlert className="h-4 w-4 shrink-0" style={{ color: 'var(--oc-accent-bright)' }} />
          <span>{t(locale, 'apiKeys.humanOnlyBadge')}</span>
        </div>

        {/* Create Key Form with Scopes */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newName.trim() || newScopes.length === 0) return;
            setCreating(true);
            try {
              const res = await csApi.createAgentKey(newName.trim(), newScopes);
              setKeys((prev) => [...prev, res.key]);
              setRevealedToken(res.token);
              setNewName('');
              setNewScopes(DEFAULT_CREATE_SCOPES);
              pushToast(t(locale, 'toast.created'), 'success');
            } catch (error) {
              pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
            } finally {
              setCreating(false);
            }
          }}
          className="flex flex-col gap-4 rounded-2xl border p-5"
          style={{
            backgroundColor: 'var(--oc-bg-panel)',
            borderColor: 'var(--oc-border-subtle)',
          }}
        >
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t(locale, 'apiKeys.namePlaceholder')}
              className="min-w-[220px] flex-1 rounded-lg border px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--oc-bg-input)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-primary)',
              }}
            />
            <button
              type="submit"
              disabled={creating || !newName.trim() || newScopes.length === 0}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: 'var(--oc-accent)' }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t(locale, 'apiKeys.create')}</span>
            </button>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold" style={{ color: 'var(--oc-text-secondary)' }}>
              {t(locale, 'apiKeys.selectScopes')}
            </p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {AGENT_SCOPES.map((scope) => {
                const checked = newScopes.includes(scope);
                const isDanger = scope === 'customers:delete';
                return (
                  <label
                    key={scope}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[11px] transition-colors"
                    style={{
                      backgroundColor: checked ? 'var(--oc-accent-soft)' : 'var(--oc-bg-canvas)',
                      borderColor: checked ? 'var(--oc-accent-border)' : 'var(--oc-border-subtle)',
                      color: isDanger ? '#f87171' : 'var(--oc-text-primary)',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => setNewScopes((prev) => toggleScope(prev, scope))}
                      className="accent-teal-600"
                    />
                    <span className="truncate">{t(locale, `scope.${scope}`)}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </form>

        {/* One-time reveal banner */}
        {revealedToken && (
          <div
            className="flex flex-col gap-2.5 rounded-2xl border p-4"
            style={{
              backgroundColor: 'rgba(217, 119, 6, 0.08)',
              borderColor: 'rgba(217, 119, 6, 0.4)',
            }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-500">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{t(locale, 'apiKeys.onceNotice')}</span>
            </div>
            <div className="flex items-center gap-2">
              <code
                className="min-w-0 flex-1 overflow-x-auto rounded-lg border px-3 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              >
                {revealedToken}
              </code>
              <button
                type="button"
                onClick={() => void handleCopy(revealedToken, 'revealed')}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-white"
                style={{ backgroundColor: 'var(--oc-accent)' }}
              >
                {copiedId === 'revealed' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId === 'revealed' ? t(locale, 'common.copied') : t(locale, 'common.copy')}</span>
              </button>
            </div>
          </div>
        )}

        {/* Issued Keys */}
        {loading ? (
          <div className="py-10 text-center text-xs" style={{ color: 'var(--oc-text-muted)' }}>
            {t(locale, 'common.loading')}
          </div>
        ) : keys.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            <KeyRound className="mb-3 h-6 w-6 opacity-60" style={{ color: 'var(--oc-text-muted)' }} />
            <h2 className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
              {t(locale, 'apiKeys.emptyTitle')}
            </h2>
            <p className="mt-1 max-w-sm text-xs" style={{ color: 'var(--oc-text-muted)' }}>
              {t(locale, 'apiKeys.emptyBody')}
            </p>
          </div>
        ) : (
          <div
            className="divide-y rounded-2xl border"
            style={{
              backgroundColor: 'var(--oc-bg-panel)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            {keys.map((k) => (
              <div key={k.id} className="flex flex-col gap-3 px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                        {k.name}
                      </span>
                      <code className="text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                        {k.prefix}
                      </code>
                      <span
                        className="text-[11px] font-medium"
                        style={{ color: k.enabled ? '#16a34a' : '#d97706' }}
                      >
                        {t(locale, k.enabled ? 'common.enabled' : 'common.disabled')}
                      </span>
                    </div>
                    <p className="tabular-nums mt-0.5 text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                      {t(locale, `apiKeys.source.${k.source}`)}
                      {k.createdAt ? ` · ${t(locale, 'apiKeys.createdAt')}: ${k.createdAt.slice(0, 10)}` : ''}
                      {k.lastUsedAt ? ` · ${t(locale, 'apiKeys.lastUsed')}: ${k.lastUsedAt.slice(0, 16).replace('T', ' ')}` : ''}
                    </p>
                  </div>

                  {k.source === 'workspace' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingKey(k);
                          setEditScopes([...k.scopes]);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium"
                        style={{
                          borderColor: 'var(--oc-border-subtle)',
                          color: 'var(--oc-text-primary)',
                        }}
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                        <span>{t(locale, 'apiKeys.editScopes')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await csApi.updateAgentKey(k.id, { enabled: !k.enabled });
                            setKeys((prev) => prev.map((item) => (item.id === k.id ? res.key : item)));
                            pushToast(t(locale, 'toast.saved'), 'success');
                          } catch (error) {
                            pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium"
                        style={{
                          borderColor: 'var(--oc-border-subtle)',
                          color: 'var(--oc-text-secondary)',
                        }}
                      >
                        {k.enabled ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                        <span>{t(locale, k.enabled ? 'apiKeys.pause' : 'apiKeys.resume')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRevokeTarget(k)}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium text-red-400"
                        style={{ borderColor: 'var(--oc-border-subtle)' }}
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>{t(locale, 'apiKeys.revoke')}</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {k.scopes.map((sc) => (
                    <span
                      key={sc}
                      className="rounded border px-2 py-0.5 font-mono text-[10px]"
                      style={{
                        backgroundColor: 'var(--oc-bg-canvas)',
                        borderColor: 'var(--oc-border-subtle)',
                        color: 'var(--oc-text-secondary)',
                      }}
                    >
                      {sc}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* SaaS Documentation & Agent Guidance */}
        <section
          className="flex flex-col gap-4 rounded-2xl border p-5"
          style={{
            backgroundColor: 'var(--oc-bg-panel)',
            borderColor: 'var(--oc-border-subtle)',
          }}
        >
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4" style={{ color: 'var(--oc-accent-bright)' }} />
            <h2 className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
              {t(locale, 'apiKeys.docsTitle')}
            </h2>
          </div>

          <p
            className="rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--oc-bg-canvas)',
              borderColor: 'var(--oc-border-subtle)',
              color: 'var(--oc-text-secondary)',
            }}
          >
            {t(locale, 'apiKeys.docsAgentHint')}
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr
                  className="border-b"
                  style={{ borderColor: 'var(--oc-border-subtle)', color: 'var(--oc-text-muted)' }}
                >
                  <th className="py-2 text-start font-medium">{t(locale, 'apiKeys.endpointCol')}</th>
                  <th className="py-2 text-start font-medium">{t(locale, 'apiKeys.scopeCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--oc-border-subtle)' }}>
                {API_REFERENCE_ROWS.map((row) => (
                  <tr key={`${row.method}-${row.path}`}>
                    <td className="py-2 font-mono text-[11px]" dir="ltr" style={{ color: 'var(--oc-text-primary)' }}>
                      <span className="me-2 font-semibold" style={{ color: 'var(--oc-accent-bright)' }}>
                        {row.method}
                      </span>
                      {row.path}
                    </td>
                    <td className="py-2 font-mono text-[11px]" style={{ color: 'var(--oc-text-secondary)' }}>
                      {row.scope}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {[
              { id: 'list', code: curlExample },
              { id: 'profile', code: profileExample },
            ].map((ex) => (
              <div key={ex.id} className="relative">
                <pre
                  className="overflow-x-auto rounded-xl border p-3.5 text-[11px] leading-relaxed"
                  style={{
                    backgroundColor: 'var(--oc-bg-input)',
                    borderColor: 'var(--oc-border-subtle)',
                    color: 'var(--oc-text-primary)',
                  }}
                  dir="ltr"
                >
                  {ex.code}
                </pre>
                <button
                  type="button"
                  onClick={() => void handleCopy(ex.code, ex.id)}
                  className="absolute end-2 top-2 rounded-md border px-2 py-1 text-[10px]"
                  style={{
                    backgroundColor: 'var(--oc-bg-panel)',
                    borderColor: 'var(--oc-border-subtle)',
                    color: 'var(--oc-accent-bright)',
                  }}
                >
                  {copiedId === ex.id ? t(locale, 'common.copied') : t(locale, 'common.copy')}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Edit Scopes Modal */}
      <Modal
        open={Boolean(editingKey)}
        title={editingKey ? `${t(locale, 'apiKeys.editScopes')} — ${editingKey.name}` : ''}
        onClose={() => setEditingKey(null)}
      >
        <div className="flex flex-col gap-3">
          <div className="grid gap-2 sm:grid-cols-2">
            {AGENT_SCOPES.map((scope) => {
              const checked = editScopes.includes(scope);
              return (
                <label
                  key={scope}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[11px]"
                  style={{
                    backgroundColor: checked ? 'var(--oc-accent-soft)' : 'var(--oc-bg-canvas)',
                    borderColor: checked ? 'var(--oc-accent-border)' : 'var(--oc-border-subtle)',
                    color: 'var(--oc-text-primary)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => setEditScopes((prev) => toggleScope(prev, scope))}
                    className="accent-teal-600"
                  />
                  <span>{t(locale, `scope.${scope}`)}</span>
                </label>
              );
            })}
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setEditingKey(null)}
              className="rounded-lg border px-3.5 py-2 text-xs font-medium"
              style={{ borderColor: 'var(--oc-border-subtle)', color: 'var(--oc-text-secondary)' }}
            >
              {t(locale, 'common.cancel')}
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!editingKey) return;
                try {
                  const res = await csApi.updateAgentKey(editingKey.id, { scopes: editScopes });
                  setKeys((prev) => prev.map((item) => (item.id === editingKey.id ? res.key : item)));
                  pushToast(t(locale, 'toast.saved'), 'success');
                  setEditingKey(null);
                } catch (error) {
                  pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
                }
              }}
              className="rounded-lg px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--oc-accent)' }}
            >
              {t(locale, 'apiKeys.saveScopes')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Revoke confirmation modal */}
      <Modal
        open={Boolean(revokeTarget)}
        title={t(locale, 'apiKeys.revoke')}
        onClose={() => setRevokeTarget(null)}
        maxWidthClass="max-w-sm"
      >
        <p className="text-xs leading-relaxed" style={{ color: 'var(--oc-text-secondary)' }}>
          {t(locale, 'apiKeys.revokeConfirm')}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setRevokeTarget(null)}
            className="rounded-lg border px-3.5 py-2 text-xs font-medium"
            style={{ borderColor: 'var(--oc-border-subtle)', color: 'var(--oc-text-secondary)' }}
          >
            {t(locale, 'common.cancel')}
          </button>
          <button
            type="button"
            onClick={async () => {
              if (!revokeTarget) return;
              try {
                await csApi.revokeAgentKey(revokeTarget.id);
                setKeys((prev) => prev.filter((item) => item.id !== revokeTarget.id));
                pushToast(t(locale, 'toast.deleted'), 'success');
              } catch (error) {
                pushToast(error instanceof Error ? error.message : t(locale, 'toast.error'), 'error');
              } finally {
                setRevokeTarget(null);
              }
            }}
            className="rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white"
          >
            {t(locale, 'common.confirmDelete')}
          </button>
        </div>
      </Modal>
    </div>
  );
};
