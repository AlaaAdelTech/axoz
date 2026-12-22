import React, { useEffect, useState } from 'react';
import { Forward, Plus, UserPlus } from 'lucide-react';
import { initialsOf, t } from '../i18n';
import { useCustomerServiceStore } from '../store/useCustomerServiceStore';
import type { ConversationRecord } from '../types';
import { Modal } from './Modal';

interface TransferConversationModalProps {
  open: boolean;
  conversation: ConversationRecord | null;
  initialMemberId?: string | null;
  onClose: () => void;
}

export const TransferConversationModal: React.FC<TransferConversationModalProps> = ({
  open,
  conversation,
  initialMemberId,
  onClose,
}) => {
  const { locale, teamMembers, transferConversation, upsertTeamMember } =
    useCustomerServiceStore();

  const [selectedId, setSelectedId] = useState<string>('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [addingMember, setAddingMember] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newHandle, setNewHandle] = useState('');

  useEffect(() => {
    if (!open) return;
    setComment('');
    setAddingMember(false);
    setSelectedId(initialMemberId || conversation?.assigneeId || teamMembers[0]?.id || '');
  }, [open, initialMemberId, conversation?.assigneeId, teamMembers]);

  if (!conversation) return null;

  const selectedMember = teamMembers.find((m) => m.id === selectedId) ?? null;

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = await upsertTeamMember({
      name: newName.trim(),
      role: newRole.trim() || 'Support',
      handle: newHandle.trim() || newName.trim().toLowerCase().replace(/\s+/g, '_'),
    });
    if (created) {
      setSelectedId(created.id);
      setNewName('');
      setNewRole('');
      setNewHandle('');
      setAddingMember(false);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember) return;
    setSubmitting(true);
    const ok = await transferConversation(conversation.id, {
      memberId: selectedMember.id,
      memberName: selectedMember.name,
      comment: comment.trim(),
    });
    setSubmitting(false);
    if (ok) onClose();
  };

  return (
    <Modal open={open} title={t(locale, 'transfer.title')} onClose={onClose} maxWidthClass="max-w-lg">
      <p className="mb-4 text-xs leading-relaxed" style={{ color: 'var(--oc-text-muted)' }}>
        {t(locale, 'transfer.subtitle')}
      </p>

      <form onSubmit={handleTransfer} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
              {t(locale, 'transfer.selectMember')}
            </span>
            <button
              type="button"
              onClick={() => setAddingMember((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium"
              style={{
                backgroundColor: 'var(--oc-bg-elevated)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-accent-bright)',
              }}
            >
              <UserPlus className="h-3 w-3" />
              <span>{t(locale, 'transfer.addMember')}</span>
            </button>
          </div>

          {addingMember && (
            <div
              className="grid gap-2 rounded-xl border p-3 sm:grid-cols-2"
              style={{
                backgroundColor: 'var(--oc-bg-canvas)',
                borderColor: 'var(--oc-border-subtle)',
              }}
            >
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t(locale, 'transfer.memberName')}
                className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              />
              <input
                type="text"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                placeholder={t(locale, 'transfer.memberRole')}
                className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              />
              <input
                type="text"
                value={newHandle}
                onChange={(e) => setNewHandle(e.target.value)}
                placeholder={t(locale, 'transfer.memberHandle')}
                className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              />
              <button
                type="button"
                onClick={(e) => void handleAddMember(e)}
                disabled={!newName.trim()}
                className="inline-flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
                style={{ backgroundColor: 'var(--oc-accent)' }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t(locale, 'common.add')}</span>
              </button>
            </div>
          )}

          {teamMembers.length === 0 ? (
            <div
              className="rounded-xl border border-dashed px-4 py-5 text-center text-xs"
              style={{
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-muted)',
              }}
            >
              {t(locale, 'transfer.emptyTeam')}
            </div>
          ) : (
            <div className="grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2">
              {teamMembers.map((member) => {
                const active = member.id === selectedId;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setSelectedId(member.id)}
                    className="flex items-center gap-2.5 rounded-xl border px-3 py-2 text-start transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--oc-accent-soft)' : 'var(--oc-bg-canvas)',
                      borderColor: active ? 'var(--oc-accent-border)' : 'var(--oc-border-subtle)',
                    }}
                  >
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                      style={{ backgroundColor: member.color || '#14866d' }}
                    >
                      {initialsOf(member.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
                        {member.name}
                      </p>
                      <p className="truncate text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>
                        {member.role} · @{member.handle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <label className="flex flex-col gap-1.5 text-xs">
          <span className="font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
            {t(locale, 'transfer.commentLabel')}
          </span>
          <textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t(locale, 'transfer.commentPlaceholder')}
            className="resize-none rounded-xl border px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--oc-bg-input)',
              borderColor: 'var(--oc-border-subtle)',
              color: 'var(--oc-text-primary)',
            }}
          />
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border px-3.5 py-2 text-xs font-medium"
            style={{
              borderColor: 'var(--oc-border-subtle)',
              color: 'var(--oc-text-secondary)',
            }}
          >
            {t(locale, 'common.cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting || !selectedMember}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
            style={{ backgroundColor: 'var(--oc-accent)' }}
          >
            <Forward className="h-3.5 w-3.5" />
            <span>{t(locale, 'transfer.confirm')}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
