import { KeyRound, Plus, Trash2, X } from 'lucide-react';
import React, { useState } from 'react';
import { useAutomationStore } from '../../store/useAutomationStore';
import type { CredentialItem } from '../../types/workflow';

/**
 * n8n-style Credentials Vault allowing nodes to reference secrets by ID
 * instead of hardcoding API tokens directly in workflow parameters.
 */
export const CredentialsVaultModal: React.FC = () => {
  const { isCredentialsOpen, setCredentialsOpen, credentials, addCredential, deleteCredential } =
    useAutomationStore();

  const [name, setName] = useState('');
  const [type, setType] = useState<CredentialItem['type']>('bearerToken');
  const [secretValue, setSecretValue] = useState('');

  if (!isCredentialsOpen) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addCredential({
      id: `cred_${Date.now()}`,
      name: name.trim(),
      type,
      fields: { token: secretValue },
      updatedAt: new Date().toLocaleTimeString(),
    });
    setName('');
    setSecretValue('');
  };

  return (
    <div className="oc-modal-backdrop" onClick={() => setCredentialsOpen(false)}>
      <div className="oc-small-modal" onClick={(e) => e.stopPropagation()}>
        <div className="oc-axoz-header">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <KeyRound size={16} color="#2dd4bf" /> Credentials Vault
          </span>
          <button className="oc-btn oc-btn-ghost" onClick={() => setCredentialsOpen(false)}>
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
          <form onSubmit={handleCreate} style={{ display: 'grid', gridTemplateColumns: '1fr 140px 1fr auto', gap: 8, marginBottom: 16 }}>
            <input className="oc-input" placeholder="Credential Name (e.g. DeepSeek Key)" value={name} onChange={(e) => setName(e.target.value)} />
            <select className="oc-select" value={type} onChange={(e) => setType(e.target.value as CredentialItem['type'])}>
              <option value="bearerToken">Bearer Token</option>
              <option value="apiKey">API Key</option>
              <option value="oauth2">OAuth2</option>
              <option value="basicAuth">Basic Auth</option>
            </select>
            <input className="oc-input" type="password" placeholder="Secret Value (optional for dry-run)" value={secretValue} onChange={(e) => setSecretValue(e.target.value)} />
            <button type="submit" className="oc-btn oc-btn-primary">
              <Plus size={13} /> Add
            </button>
          </form>

          {credentials.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 28, color: 'var(--oc-text-muted)', border: '1px dashed var(--oc-border-strong)', borderRadius: 12 }}>
              No credentials saved yet. Add API keys or tokens above to reference them securely in HTTP & AI nodes.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {credentials.map((c) => (
                <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: 10, background: 'var(--oc-bg-canvas)', border: '1px solid var(--oc-border-subtle)' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--oc-text-muted)' }}>Type: {c.type} • ID: {c.id}</div>
                  </div>
                  <button className="oc-btn oc-btn-ghost" style={{ color: '#ef4444' }} onClick={() => deleteCredential(c.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
