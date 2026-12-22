import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  Pencil,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { t } from '../i18n';
import { formatDisplayTime } from '../platformSync';
import { useCustomerServiceStore } from '../store/useCustomerServiceStore';
import type { AutoReplyScope } from '../types';

export const AgentSideChatPanel: React.FC = () => {
  const {
    locale,
    timeFormat,
    customers,
    conversations,
    selectedConversationId,
    agents,
    activeSideAgentId,
    sideChatByConversation,
    setActiveSideAgentId,
    sendSideChatMessage,
    setSideChatDraftStatus,
    clearSideChat,
    sendAgentReply,
    setReplyDraft,
    setReplyMode,
    upsertAgent,
    updateAgentAutoReply,
    pushToast,
  } = useCustomerServiceStore();

  const [prompt, setPrompt] = useState('');
  const [scopeOpen, setScopeOpen] = useState(false);
  const [addingAgent, setAddingAgent] = useState(false);
  const [agentName, setAgentName] = useState('');
  const [agentInternalName, setAgentInternalName] = useState('');
  const [agentRole, setAgentRole] = useState('');
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editedDraft, setEditedDraft] = useState('');

  const inputRef = useRef<HTMLTextAreaElement>(null);

  const conversation = conversations.find((c) => c.id === selectedConversationId) ?? null;
  const customer = conversation
    ? customers.find((c) => c.id === conversation.customerId) ?? null
    : null;

  const activeAgent =
    (activeSideAgentId ? agents.find((a) => a.id === activeSideAgentId) : undefined) ??
    agents[0] ??
    null;

  const thread = conversation ? sideChatByConversation[conversation.id] ?? [] : [];

  const effectiveAutoScope: AutoReplyScope = useMemo(() => {
    if (!activeAgent) return 'off';
    if (activeAgent.autoReplyScope === 'global') return 'global';
    if (conversation && activeAgent.autoReplyConversations.includes(conversation.id)) {
      return 'conversation';
    }
    return 'off';
  }, [activeAgent, conversation]);

  const handleAddAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentName.trim()) return;
    const created = await upsertAgent({
      name: agentName.trim(),
      internalName: agentInternalName.trim() || undefined,
      role: agentRole.trim() || 'Customer Service',
    });
    if (created) {
      setActiveSideAgentId(created.id);
      setAgentName('');
      setAgentInternalName('');
      setAgentRole('');
      setAddingAgent(false);
    }
  };

  const handleSend = () => {
    if (!conversation || !prompt.trim()) return;
    sendSideChatMessage(conversation.id, prompt.trim(), activeAgent?.id);
    setPrompt('');
  };

  const handleApproveSend = async (msgId: string, text: string, fallbackName: string) => {
    if (!conversation || !text.trim()) return;
    const ok = await sendAgentReply(conversation.id, {
      text: text.trim(),
      agentId: activeAgent?.id,
      agentName: activeAgent?.name || fallbackName,
      internalAgentName: activeAgent?.internalName,
      autoReplied: false,
    });
    if (ok) {
      setSideChatDraftStatus(conversation.id, msgId, 'approved');
      setEditingMsgId(null);
      setEditedDraft('');
    }
  };

  return (
    <div
      className="flex h-full min-h-0 flex-1 flex-col"
      style={{ backgroundColor: 'var(--oc-bg-panel)' }}
    >
      {/* Agent picker & permissions bar */}
      <div
        className="flex shrink-0 flex-col gap-2 border-b px-3 py-2.5"
        style={{ borderColor: 'var(--oc-border-subtle)' }}
      >
        <div className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            {agents.length > 0 ? (
              <select
                value={activeAgent?.id ?? ''}
                onChange={(e) => setActiveSideAgentId(e.target.value || null)}
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              >
                {agents.map((ag) => (
                  <option key={ag.id} value={ag.id}>
                    {t(locale, 'agentChat.attribution', { name: ag.name })} · {ag.role}
                  </option>
                ))}
              </select>
            ) : (
              <div
                className="flex items-center gap-1.5 rounded-lg border border-dashed px-2.5 py-1.5 text-[11px]"
                style={{
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-muted)',
                }}
              >
                <Bot className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t(locale, 'agentChat.noAgentsTitle')}</span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setAddingAgent((v) => !v)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors"
            style={{
              backgroundColor: addingAgent ? 'var(--oc-accent-soft)' : 'var(--oc-bg-elevated)',
              borderColor: addingAgent ? 'var(--oc-accent-border)' : 'var(--oc-border-subtle)',
              color: 'var(--oc-accent-bright)',
            }}
            title={t(locale, 'agentChat.addAgent')}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          {conversation && thread.length > 0 && (
            <button
              type="button"
              onClick={() => clearSideChat(conversation.id)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors"
              style={{
                backgroundColor: 'var(--oc-bg-elevated)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-muted)',
              }}
              title={t(locale, 'common.delete')}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Inline add agent form */}
        {addingAgent && (
          <form
            onSubmit={handleAddAgent}
            className="flex flex-col gap-2 rounded-xl border p-2.5"
            style={{
              backgroundColor: 'var(--oc-bg-canvas)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            <input
              type="text"
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              placeholder={t(locale, 'agentChat.agentName')}
              className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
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
              className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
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
              className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
              style={{
                backgroundColor: 'var(--oc-bg-input)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-text-primary)',
              }}
            />
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setAddingAgent(false)}
                className="rounded-lg border px-2.5 py-1 text-[11px]"
                style={{ borderColor: 'var(--oc-border-subtle)', color: 'var(--oc-text-muted)' }}
              >
                {t(locale, 'common.cancel')}
              </button>
              <button
                type="submit"
                disabled={!agentName.trim()}
                className="rounded-lg px-3 py-1 text-[11px] font-medium text-white disabled:opacity-40"
                style={{ backgroundColor: 'var(--oc-accent)' }}
              >
                {t(locale, 'common.add')}
              </button>
            </div>
          </form>
        )}

        {/* Automatic Customer Scope Lock */}
        <div
          className="rounded-lg border px-2.5 py-1.5"
          style={{
            backgroundColor: customer ? 'var(--oc-accent-soft)' : 'var(--oc-bg-canvas)',
            borderColor: customer ? 'var(--oc-accent-border)' : 'var(--oc-border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => customer && setScopeOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-2 text-start text-[11px] font-medium"
            style={{ color: customer ? 'var(--oc-accent-bright)' : 'var(--oc-text-muted)' }}
          >
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <Lock className="h-3 w-3 shrink-0" />
              <span className="truncate">
                {customer
                  ? t(locale, 'agentChat.scopedTo', { name: customer.name })
                  : t(locale, 'agentChat.scopeUnbound')}
              </span>
            </span>
            {customer &&
              (scopeOpen ? (
                <ChevronUp className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 shrink-0" />
              ))}
          </button>

          {customer && scopeOpen && (
            <div
              className="mt-2 space-y-1 border-t pt-2 text-[10px] leading-relaxed"
              style={{
                borderColor: 'var(--oc-accent-border)',
                color: 'var(--oc-text-secondary)',
              }}
            >
              <p>
                {t(locale, 'agentChat.contextSummary', {
                  messages: conversation?.messages.length ?? 0,
                  orders: customer.orders.length,
                  fields: customer.customFields?.length ?? 0,
                  notes: customer.notes.length,
                })}
              </p>
              <p className="truncate">
                {[customer.phone, customer.email, customer.city].filter(Boolean).join(' · ') || '—'}
              </p>
              {(customer.customFields?.length ?? 0) > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {customer.customFields.slice(0, 4).map((f) => (
                    <span
                      key={f.id}
                      className="rounded border px-1.5 py-0.5"
                      style={{
                        backgroundColor: 'var(--oc-bg-panel)',
                        borderColor: 'var(--oc-border-subtle)',
                      }}
                    >
                      {f.label}: {f.value || '—'}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Auto-reply permission selector */}
        {activeAgent && (
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span
              className="inline-flex shrink-0 items-center gap-1"
              style={{ color: 'var(--oc-text-muted)' }}
            >
              <ShieldCheck className="h-3 w-3" />
              <span>{t(locale, 'agentChat.autoReplyLabel')}</span>
            </span>
            <select
              value={effectiveAutoScope}
              onChange={(e) => {
                const next = e.target.value as AutoReplyScope;
                void updateAgentAutoReply(
                  activeAgent.id,
                  next,
                  next === 'conversation' || next === 'off' ? conversation?.id : undefined
                );
              }}
              className="min-w-0 max-w-[165px] rounded-md border px-2 py-1 text-[10px] font-medium outline-none"
              style={{
                backgroundColor:
                  effectiveAutoScope === 'off'
                    ? 'var(--oc-bg-input)'
                    : 'rgba(22, 163, 74, 0.14)',
                borderColor:
                  effectiveAutoScope === 'off'
                    ? 'var(--oc-border-subtle)'
                    : 'rgba(22, 163, 74, 0.4)',
                color: effectiveAutoScope === 'off' ? 'var(--oc-text-secondary)' : '#22c55e',
              }}
            >
              <option value="off">{t(locale, 'agentChat.autoOff')}</option>
              <option value="conversation" disabled={!conversation}>
                {t(locale, 'agentChat.autoConv')}
              </option>
              <option value="global">{t(locale, 'agentChat.autoAll')}</option>
            </select>
          </div>
        )}
      </div>

      {/* Side-chat thread */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {!conversation ? (
          <div
            className="flex h-full flex-col items-center justify-center px-4 text-center text-xs leading-relaxed"
            style={{ color: 'var(--oc-text-muted)' }}
          >
            <Sparkles className="mb-2 h-5 w-5 opacity-60" />
            <span>{t(locale, 'ai.noSelection')}</span>
          </div>
        ) : thread.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-2 text-center">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: 'var(--oc-bg-canvas)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-accent-bright)',
              }}
            >
              <Bot className="h-5 w-5" />
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--oc-text-muted)' }}>
              {t(locale, 'agentChat.emptyChat')}
            </p>
            <div className="flex flex-wrap justify-center gap-1.5 pt-1">
              {(locale === 'ar'
                ? ['لخص المحادثة', 'اقترح رداً للعميل', 'اعرض بيانات العميل والحقول']
                : ['Summarize thread', 'Draft a reply', 'Show customer profile & fields']
              ).map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => sendSideChatMessage(conversation.id, chip, activeAgent?.id)}
                  className="rounded-lg border px-2.5 py-1 text-[11px] transition-colors"
                  style={{
                    backgroundColor: 'var(--oc-bg-canvas)',
                    borderColor: 'var(--oc-border-subtle)',
                    color: 'var(--oc-text-secondary)',
                  }}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {thread.map((msg) => {
              const isUser = msg.role === 'user';
              const isEditing = editingMsgId === msg.id;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1.5 ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className="max-w-[92%] rounded-xl border px-3 py-2 text-xs leading-relaxed"
                    style={{
                      backgroundColor: isUser ? 'var(--oc-bg-elevated)' : 'var(--oc-bg-canvas)',
                      borderColor: isUser ? 'var(--oc-border-strong)' : 'var(--oc-border-subtle)',
                      color: 'var(--oc-text-primary)',
                    }}
                  >
                    {!isUser && (
                      <div
                        className="mb-1 flex items-center justify-between gap-2 text-[10px] font-semibold"
                        style={{ color: 'var(--oc-accent-bright)' }}
                      >
                        <span className="inline-flex items-center gap-1">
                          <Bot className="h-3 w-3" />
                          <span>{t(locale, 'agentChat.attribution', { name: msg.agentName })}</span>
                        </span>
                        <span className="tabular-nums opacity-75">
                          {formatDisplayTime(msg.createdAt, locale, timeFormat)}
                        </span>
                      </div>
                    )}
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                  </div>

                  {/* Draft approval card */}
                  {!isUser && msg.draftReply && (
                    <div
                      className="w-full rounded-xl border p-2.5 text-xs"
                      style={{
                        backgroundColor: 'var(--oc-bg-canvas)',
                        borderColor:
                          msg.draftStatus === 'approved'
                            ? 'rgba(22, 163, 74, 0.4)'
                            : 'var(--oc-accent-border)',
                      }}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span
                          className="text-[10px] font-semibold"
                          style={{ color: 'var(--oc-text-secondary)' }}
                        >
                          {t(locale, 'agentChat.draftLabel')}
                        </span>
                        {msg.draftStatus === 'approved' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-500">
                            <Check className="h-3 w-3" />
                            <span>{t(locale, 'agentChat.sentBadge')}</span>
                          </span>
                        )}
                        {msg.draftStatus === 'discarded' && (
                          <span className="text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>
                            {t(locale, 'agentChat.discardedBadge')}
                          </span>
                        )}
                      </div>

                      {isEditing ? (
                        <textarea
                          rows={3}
                          value={editedDraft}
                          onChange={(e) => setEditedDraft(e.target.value)}
                          className="mb-2 w-full resize-none rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--oc-bg-input)',
                            borderColor: 'var(--oc-border-subtle)',
                            color: 'var(--oc-text-primary)',
                          }}
                        />
                      ) : (
                        <p
                          className="mb-2 whitespace-pre-wrap rounded-lg border px-2.5 py-2 leading-relaxed"
                          style={{
                            backgroundColor: 'var(--oc-bg-panel)',
                            borderColor: 'var(--oc-border-subtle)',
                            color: 'var(--oc-text-primary)',
                          }}
                        >
                          {msg.draftReply}
                        </p>
                      )}

                      {msg.draftStatus === 'pending' && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void handleApproveSend(
                                msg.id,
                                isEditing ? editedDraft : msg.draftReply || '',
                                msg.agentName
                              )
                            }
                            className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-white"
                            style={{ backgroundColor: 'var(--oc-accent)' }}
                          >
                            <Check className="h-3 w-3" />
                            <span>{t(locale, 'agentChat.approveSend')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditing) {
                                setEditingMsgId(null);
                              } else {
                                setEditedDraft(msg.draftReply || '');
                                setEditingMsgId(msg.id);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px]"
                            style={{
                              borderColor: 'var(--oc-border-subtle)',
                              color: 'var(--oc-text-secondary)',
                            }}
                            title={t(locale, 'agentChat.editDraft')}
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReplyDraft(isEditing ? editedDraft : msg.draftReply || '');
                              setReplyMode('reply');
                              pushToast(t(locale, 'toast.draftInserted'), 'info');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px]"
                            style={{
                              borderColor: 'var(--oc-border-subtle)',
                              color: 'var(--oc-text-secondary)',
                            }}
                            title={t(locale, 'agentChat.insertComposer')}
                          >
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSideChatDraftStatus(conversation.id, msg.id, 'discarded')}
                            className="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px]"
                            style={{
                              borderColor: 'var(--oc-border-subtle)',
                              color: 'var(--oc-text-muted)',
                            }}
                            title={t(locale, 'agentChat.discard')}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Input */}
      {conversation && (
        <div
          className="shrink-0 border-t p-2.5"
          style={{ borderColor: 'var(--oc-border-subtle)' }}
        >
          <div
            className="flex items-end gap-1.5 rounded-xl border p-2"
            style={{
              backgroundColor: 'var(--oc-bg-input)',
              borderColor: 'var(--oc-border-subtle)',
            }}
          >
            <textarea
              ref={inputRef}
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={t(locale, 'agentChat.inputPlaceholder')}
              className="min-w-0 flex-1 resize-none bg-transparent text-xs outline-none"
              style={{ color: 'var(--oc-text-primary)' }}
            />
            <button
              type="button"
              onClick={handleSend}
              disabled={!prompt.trim()}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white disabled:opacity-40"
              style={{ backgroundColor: 'var(--oc-accent)' }}
              aria-label={t(locale, 'agentChat.send')}
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
