import React, { useState } from 'react';
import {
  Bell,
  Bot,
  Folder,
  Hash,
  KeyRound,
  Pencil,
  Plus,
  Settings,
  ShieldCheck,
  Store,
  Trash2,
  Users,
} from 'lucide-react';
import { initialsOf, t } from '../i18n';
import { useCustomerServiceStore } from '../store/useCustomerServiceStore';
import type { AutoReplyScope, CustomerFolder, SettingsTab } from '../types';
import { ApiKeysView } from './ApiKeysView';
import { ConnectorsView } from './ConnectorsView';
import { FolderModal } from './FolderModal';

const SETTINGS_TABS: Array<{
  id: SettingsTab;
  icon: React.ComponentType<{ className?: string }>;
  labelKey: string;
}> = [
  { id: 'agents', icon: Bot, labelKey: 'settings.tab.agents' },
  { id: 'channels', icon: Store, labelKey: 'settings.tab.channels' },
  { id: 'apiKeys', icon: KeyRound, labelKey: 'settings.tab.apiKeys' },
  { id: 'folders', icon: Folder, labelKey: 'settings.tab.folders' },
  { id: 'team', icon: Users, labelKey: 'settings.tab.team' },
];

export const SettingsView: React.FC = () => {
  const {
    locale,
    activeSettingsTab,
    setActiveSettingsTab,
    agents,
    upsertAgent,
    updateAgentAutoReply,
    removeAgent,
    teamMembers,
    upsertTeamMember,
    removeTeamMember,
    folders,
    folderSettings,
    customers,
    conversations,
    updateFolderSettings,
  } = useCustomerServiceStore();

  // Agents form state
  const [agentName, setAgentName] = useState('');
  const [agentInternalName, setAgentInternalName] = useState('');
  const [agentRole, setAgentRole] = useState('');

  // Team form state
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState('');
  const [memberHandle, setMemberHandle] = useState('');

  // Folders modal state
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<CustomerFolder | null>(null);

  const validCustomerIds = new Set(customers.map((c) => c.id));

  const renderAgentsTab = () => (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 md:px-8">
      <div>
        <h1 className="text-xl font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
          {t(locale, 'settings.agents.title')}
        </h1>
        <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--oc-text-muted)' }}>
          {t(locale, 'settings.agents.subtitle')}
        </p>
      </div>

      {/* Add agent card */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!agentName.trim()) return;
          const created = await upsertAgent({
            name: agentName.trim(),
            internalName: agentInternalName.trim() || undefined,
            role: agentRole.trim() || 'Customer Service',
          });
          if (created) {
            setAgentName('');
            setAgentInternalName('');
            setAgentRole('');
          }
        }}
        className="grid gap-3 rounded-2xl border p-5 sm:grid-cols-4"
        style={{
          backgroundColor: 'var(--oc-bg-panel)',
          borderColor: 'var(--oc-border-subtle)',
        }}
      >
        <input
          type="text"
          value={agentName}
          onChange={(e) => setAgentName(e.target.value)}
          placeholder={t(locale, 'agentChat.agentName')}
          className="rounded-lg border px-3 py-2 text-xs outline-none"
          style={{
            backgroundColor: 'var(--oc-bg-input)',
            borderColor: 'var(--oc-border-subtle)',
            color: 'var(--oc-text-primary)',
          }}
        />
        <input
          type="text"
          value={agentInternalName}
          onChange={(e) => setAgentInternalName(e.target.value)}
          placeholder={t(locale, 'agentChat.agentInternalName')}
          className="rounded-lg border px-3 py-2 text-xs outline-none"
          style={{
            backgroundColor: 'var(--oc-bg-input)',
            borderColor: 'var(--oc-border-subtle)',
            color: 'var(--oc-text-primary)',
          }}
        />
        <input
          type="text"
          value={agentRole}
          onChange={(e) => setAgentRole(e.target.value)}
          placeholder={t(locale, 'agentChat.agentRole')}
          className="rounded-lg border px-3 py-2 text-xs outline-none"
          style={{
            backgroundColor: 'var(--oc-bg-input)',
            borderColor: 'var(--oc-border-subtle)',
            color: 'var(--oc-text-primary)',
          }}
        />
        <button
          type="submit"
          disabled={!agentName.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
          style={{ backgroundColor: 'var(--oc-accent)' }}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t(locale, 'agentChat.addAgent')}</span>
        </button>
      </form>

      {agents.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center"
          style={{
            backgroundColor: 'var(--oc-bg-panel)',
            borderColor: 'var(--oc-border-subtle)',
          }}
        >
          <Bot className="mb-3 h-6 w-6 opacity-60" style={{ color: 'var(--oc-text-muted)' }} />
          <p className="text-xs" style={{ color: 'var(--oc-text-muted)' }}>
            {t(locale, 'settings.agents.empty')}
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
          {agents.map((ag) => (
            <div
              key={ag.id}
              className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: 'var(--oc-accent-soft)',
                    borderColor: 'var(--oc-accent-border)',
                    color: 'var(--oc-accent-bright)',
                  }}
                >
                  <Bot className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                    {t(locale, 'agentChat.attribution', { name: ag.name })}
                  </p>
                  <p className="truncate text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                    {ag.role}
                    {ag.internalName ? ` · ${ag.internalName}` : ''}
                    {ag.source === 'host' ? ' · Host' : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--oc-text-muted)' }} />
                  <select
                    value={ag.autoReplyScope === 'global' ? 'global' : 'off'}
                    onChange={(e) =>
                      void updateAgentAutoReply(ag.id, e.target.value as AutoReplyScope)
                    }
                    className="rounded-lg border px-2.5 py-1.5 text-[11px] outline-none"
                    style={{
                      backgroundColor:
                        ag.autoReplyScope === 'global'
                          ? 'rgba(22, 163, 74, 0.14)'
                          : 'var(--oc-bg-input)',
                      borderColor:
                        ag.autoReplyScope === 'global'
                          ? 'rgba(22, 163, 74, 0.4)'
                          : 'var(--oc-border-subtle)',
                      color: ag.autoReplyScope === 'global' ? '#22c55e' : 'var(--oc-text-secondary)',
                    }}
                  >
                    <option value="off">{t(locale, 'agentChat.autoOff')}</option>
                    <option value="global">{t(locale, 'agentChat.autoAll')}</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => void removeAgent(ag.id)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border text-red-400 hover:bg-red-500/10"
                  style={{ borderColor: 'var(--oc-border-subtle)' }}
                  title={t(locale, 'common.delete')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderFoldersTab = () => (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
            {t(locale, 'folders.title')}
          </h1>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--oc-text-muted)' }}>
            {t(locale, 'folders.subtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingFolder(null);
            setFolderModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white"
          style={{ backgroundColor: 'var(--oc-accent)' }}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t(locale, 'folders.create')}</span>
        </button>
      </div>

      {/* Global Folder Badge & Glow Settings */}
      <section
        className="flex flex-col gap-4 rounded-2xl border p-5"
        style={{
          backgroundColor: 'var(--oc-bg-panel)',
          borderColor: 'var(--oc-border-subtle)',
        }}
      >
        <h2 className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
          {t(locale, 'folders.settingsTitle')}
        </h2>

        <label className="flex cursor-pointer items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Hash className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--oc-accent-bright)' }} />
            <div>
              <p className="text-xs font-medium" style={{ color: 'var(--oc-text-primary)' }}>
                {t(locale, 'folders.globalShowCount')}
              </p>
              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                {t(locale, 'folders.globalShowCountDesc')}
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={folderSettings.showContactCount}
            onChange={(e) =>
              void updateFolderSettings({ showContactCount: e.target.checked })
            }
            className="h-4 w-4 shrink-0 accent-teal-600"
          />
        </label>

        <div className="border-t" style={{ borderColor: 'var(--oc-border-subtle)' }} />

        <label className="flex cursor-pointer items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Bell className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--oc-accent-bright)' }} />
            <div>
              <p className="text-xs font-medium" style={{ color: 'var(--oc-text-primary)' }}>
                {t(locale, 'folders.globalShowGlow')}
              </p>
              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                {t(locale, 'folders.globalShowGlowDesc')}
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={folderSettings.showUnreadGlow}
            onChange={(e) =>
              void updateFolderSettings({ showUnreadGlow: e.target.checked })
            }
            className="h-4 w-4 shrink-0 accent-teal-600"
          />
        </label>
      </section>

      {/* Folders list */}
      {folders.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center"
          style={{
            backgroundColor: 'var(--oc-bg-panel)',
            borderColor: 'var(--oc-border-subtle)',
          }}
        >
          <Folder className="mb-3 h-6 w-6 opacity-60" style={{ color: 'var(--oc-text-muted)' }} />
          <h3 className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
            {t(locale, 'folders.emptyTitle')}
          </h3>
          <p className="mt-1 max-w-sm text-xs" style={{ color: 'var(--oc-text-muted)' }}>
            {t(locale, 'folders.emptyBody')}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {folders.map((folder) => {
            const memberCount = folder.customerIds.filter((id) => validCustomerIds.has(id)).length;
            const memberSet = new Set(folder.customerIds);
            const unreadTotal = conversations
              .filter((c) => memberSet.has(c.customerId))
              .reduce((sum, c) => sum + (c.unread || 0), 0);
            const showCount = folder.showCount ?? folderSettings.showContactCount;
            const showGlow = folder.showUnreadGlow ?? folderSettings.showUnreadGlow;
            const isGlowing = showGlow && unreadTotal > 0;

            return (
              <div
                key={folder.id}
                className={`flex items-center justify-between gap-3 rounded-2xl border p-4 transition-shadow ${
                  isGlowing ? 'oc-folder-glow' : ''
                }`}
                style={{
                  backgroundColor: 'var(--oc-bg-panel)',
                  borderColor: isGlowing ? 'var(--oc-accent-border)' : 'var(--oc-border-subtle)',
                }}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: folder.color || '#14866d' }}
                  >
                    <Folder className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="truncate text-xs font-semibold"
                        style={{ color: 'var(--oc-text-primary)' }}
                      >
                        {folder.name}
                      </span>
                      {showCount && (
                        <span
                          className="tabular-nums rounded px-1.5 py-0.5 text-[10px] font-medium"
                          style={{
                            backgroundColor: 'var(--oc-bg-elevated)',
                            color: 'var(--oc-text-secondary)',
                          }}
                        >
                          {memberCount}
                        </span>
                      )}
                      {isGlowing && (
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: 'var(--oc-accent-bright)' }}
                        />
                      )}
                    </div>
                    <p className="mt-0.5 text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>
                      {t(locale, 'folders.contactsCount', { count: memberCount })}
                      {unreadTotal > 0
                        ? ` · ${t(locale, 'folders.unreadCount', { count: unreadTotal })}`
                        : ''}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingFolder(folder);
                    setFolderModalOpen(true);
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: 'var(--oc-bg-elevated)',
                    borderColor: 'var(--oc-border-subtle)',
                    color: 'var(--oc-text-secondary)',
                  }}
                >
                  <Pencil className="h-3 w-3" />
                  <span>{t(locale, 'common.edit')}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderTeamTab = () => (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 md:px-8">
      <div>
        <h1 className="text-xl font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
          {t(locale, 'settings.team.title')}
        </h1>
        <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--oc-text-muted)' }}>
          {t(locale, 'settings.team.subtitle')}
        </p>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!memberName.trim()) return;
          const created = await upsertTeamMember({
            name: memberName.trim(),
            role: memberRole.trim() || 'Support',
            handle: memberHandle.trim() || undefined,
          });
          if (created) {
            setMemberName('');
            setMemberRole('');
            setMemberHandle('');
          }
        }}
        className="grid gap-3 rounded-2xl border p-5 sm:grid-cols-4"
        style={{
          backgroundColor: 'var(--oc-bg-panel)',
          borderColor: 'var(--oc-border-subtle)',
        }}
      >
        <input
          type="text"
          value={memberName}
          onChange={(e) => setMemberName(e.target.value)}
          placeholder={t(locale, 'transfer.memberName')}
          className="rounded-lg border px-3 py-2 text-xs outline-none"
          style={{
            backgroundColor: 'var(--oc-bg-input)',
            borderColor: 'var(--oc-border-subtle)',
            color: 'var(--oc-text-primary)',
          }}
        />
        <input
          type="text"
          value={memberRole}
          onChange={(e) => setMemberRole(e.target.value)}
          placeholder={t(locale, 'transfer.memberRole')}
          className="rounded-lg border px-3 py-2 text-xs outline-none"
          style={{
            backgroundColor: 'var(--oc-bg-input)',
            borderColor: 'var(--oc-border-subtle)',
            color: 'var(--oc-text-primary)',
          }}
        />
        <input
          type="text"
          value={memberHandle}
          onChange={(e) => setMemberHandle(e.target.value)}
          placeholder={t(locale, 'transfer.memberHandle')}
          className="rounded-lg border px-3 py-2 text-xs outline-none"
          style={{
            backgroundColor: 'var(--oc-bg-input)',
            borderColor: 'var(--oc-border-subtle)',
            color: 'var(--oc-text-primary)',
          }}
        />
        <button
          type="submit"
          disabled={!memberName.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
          style={{ backgroundColor: 'var(--oc-accent)' }}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t(locale, 'common.add')}</span>
        </button>
      </form>

      {teamMembers.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center"
          style={{
            backgroundColor: 'var(--oc-bg-panel)',
            borderColor: 'var(--oc-border-subtle)',
          }}
        >
          <Users className="mb-3 h-6 w-6 opacity-60" style={{ color: 'var(--oc-text-muted)' }} />
          <p className="text-xs" style={{ color: 'var(--oc-text-muted)' }}>
            {t(locale, 'settings.team.empty')}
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
          {teamMembers.map((member) => (
            <div key={member.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                  style={{ backgroundColor: member.color || '#14866d' }}
                >
                  {initialsOf(member.name)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                    {member.name}
                  </p>
                  <p className="truncate text-[11px]" style={{ color: 'var(--oc-text-muted)' }}>
                    {member.role} · @{member.handle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void removeTeamMember(member.id)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border text-red-400 hover:bg-red-500/10"
                style={{ borderColor: 'var(--oc-border-subtle)' }}
                title={t(locale, 'common.delete')}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row" style={{ backgroundColor: 'var(--oc-bg-canvas)' }}>
      {/* Settings Navigation Sidebar */}
      <aside
        className="flex shrink-0 flex-row gap-1 overflow-x-auto border-b p-3 md:w-60 md:flex-col md:border-b-0 md:border-e md:p-4"
        style={{
          backgroundColor: 'var(--oc-bg-panel)',
          borderColor: 'var(--oc-border-subtle)',
        }}
      >
        <div className="mb-2 hidden items-center gap-2 px-2 pb-2 md:flex" style={{ borderColor: 'var(--oc-border-subtle)' }}>
          <Settings className="h-4 w-4" style={{ color: 'var(--oc-accent-bright)' }} />
          <span className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
            {t(locale, 'settings.title')}
          </span>
        </div>

        {SETTINGS_TABS.map(({ id, icon: Icon, labelKey }) => {
          const active = activeSettingsTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveSettingsTab(id)}
              className="flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition-colors"
              style={{
                backgroundColor: active ? 'var(--oc-accent-soft)' : 'transparent',
                color: active ? 'var(--oc-accent-bright)' : 'var(--oc-text-secondary)',
                border: active ? '1px solid var(--oc-accent-border)' : '1px solid transparent',
              }}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{t(locale, labelKey)}</span>
            </button>
          );
        })}
      </aside>

      {/* Active Settings Section */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
        {activeSettingsTab === 'agents' && renderAgentsTab()}
        {activeSettingsTab === 'channels' && <ConnectorsView />}
        {activeSettingsTab === 'apiKeys' && <ApiKeysView />}
        {activeSettingsTab === 'folders' && renderFoldersTab()}
        {activeSettingsTab === 'team' && renderTeamTab()}
      </div>

      <FolderModal
        open={folderModalOpen}
        folder={editingFolder}
        onClose={() => setFolderModalOpen(false)}
      />
    </div>
  );
};
