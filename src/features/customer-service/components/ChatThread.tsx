import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Forward,
  LogOut,
  MessageSquarePlus,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Send,
  Sparkles,
  StickyNote,
  Trash2,
  UserRound,
  Zap,
} from 'lucide-react';
import { AxozSynapticField } from '@/src/features/copilot/neural/AxozNeuralComposerField';
import {
  convStatusLabel,
  initialsOf,
  priorityLabel,
  QUICK_REPLY_TEMPLATES,
  t,
} from '../i18n';
import { formatDisplayTime } from '../platformSync';
import { useCustomerServiceStore } from '../store/useCustomerServiceStore';
import type { ConversationPriority, ConversationStatus } from '../types';
import { ChannelBadge } from './ChannelBadge';
import { Modal } from './Modal';
import { TransferConversationModal } from './TransferConversationModal';

const STATUS_OPTIONS: ConversationStatus[] = ['open', 'pending', 'resolved', 'escalated'];
const PRIORITY_OPTIONS: ConversationPriority[] = ['low', 'normal', 'high', 'urgent'];

export const ChatThread: React.FC = () => {
  const {
    locale,
    timeFormat,
    operatorName,
    customers,
    conversations,
    teamMembers,
    agents,
    selectedConversationId,
    inboxCollapsed,
    agentCollapsed,
    replyDraft,
    replyMode,
    toggleInbox,
    toggleAgent,
    openAgentSideChat,
    openPane,
    setReplyDraft,
    setReplyMode,
    updateConversation,
    sendMessage,
    deleteConversation,
    exitConversation,
    pushToast,
  } = useCustomerServiceStore();

  const [quickOpen, setQuickOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferInitialMemberId, setTransferInitialMemberId] = useState<string | null>(null);
  const [composerFocused, setComposerFocused] = useState(false);
  const [composerHovered, setComposerHovered] = useState(false);
  const [sending, setSending] = useState(false);
  const [customerLogMode, setCustomerLogMode] = useState(false);

  // @ mention autocomplete (supports teammates → transfer, agents → side-chat)
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartIdx, setMentionStartIdx] = useState(-1);

  const composerRef = useRef<HTMLDivElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const conversation = conversations.find((c) => c.id === selectedConversationId) ?? null;
  const customer = conversation
    ? customers.find((c) => c.id === conversation.customerId) ?? null
    : null;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation?.id, conversation?.messages.length]);

  const mentionCandidates = useMemo(() => {
    if (mentionQuery === null) return { members: [], agents: [] };
    const q = mentionQuery.toLowerCase();
    return {
      members: teamMembers.filter(
        (m) => !q || m.name.toLowerCase().includes(q) || m.handle.toLowerCase().includes(q)
      ),
      agents: agents.filter(
        (a) => !q || a.name.toLowerCase().includes(q) || a.role.toLowerCase().includes(q)
      ),
    };
  }, [mentionQuery, teamMembers, agents]);

  const handleDraftChange = (value: string, cursorPos: number | null) => {
    setReplyDraft(value);
    const pos = cursorPos ?? value.length;
    const before = value.slice(0, pos);
    const match = before.match(/(?:^|\s)@([^\s@]*)$/);
    if (match) {
      setMentionQuery(match[1]);
      setMentionStartIdx(pos - match[1].length - 1);
    } else {
      setMentionQuery(null);
      setMentionStartIdx(-1);
    }
  };

  const clearMentionToken = () => {
    if (mentionStartIdx >= 0 && mentionQuery !== null) {
      const before = replyDraft.slice(0, mentionStartIdx);
      const after = replyDraft.slice(mentionStartIdx + 1 + mentionQuery.length);
      setReplyDraft(`${before}${after}`.trimStart());
    }
    setMentionQuery(null);
    setMentionStartIdx(-1);
  };

  const handleSubmit = async () => {
    if (!conversation) return;
    const text = replyDraft.trim();
    if (!text) return;
    setSending(true);
    const type = customerLogMode ? 'customer' : replyMode === 'note' ? 'note' : 'agent';
    const ok = await sendMessage(conversation.id, text, type);
    setSending(false);
    if (ok) {
      setReplyDraft('');
      setCustomerLogMode(false);
      setMentionQuery(null);
    }
  };

  const composerActive = composerFocused || replyDraft.trim().length > 0 || quickOpen || mentionQuery !== null;
  const hasMentions =
    mentionQuery !== null &&
    (mentionCandidates.members.length > 0 || mentionCandidates.agents.length > 0);

  return (
    <main
      className="flex h-full min-h-0 min-w-0 flex-1 flex-col"
      style={{ backgroundColor: 'var(--oc-bg-canvas)' }}
    >
      {/* Top Toolbar */}
      <div
        className="flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3"
        style={{
          backgroundColor: 'var(--oc-bg-panel)',
          borderColor: 'var(--oc-border-subtle)',
        }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleInbox}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors"
            style={{
              backgroundColor: 'var(--oc-bg-elevated)',
              borderColor: 'var(--oc-border-subtle)',
              color: 'var(--oc-text-secondary)',
            }}
            title={t(locale, 'inbox.toggleList')}
          >
            {inboxCollapsed ? (
              <PanelLeftOpen className="h-3.5 w-3.5" />
            ) : (
              <PanelLeftClose className="h-3.5 w-3.5" />
            )}
          </button>

          {conversation && customer ? (
            <div className="flex min-w-0 items-center gap-2">
              <div
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white"
                style={{ backgroundColor: customer.color || '#14866d' }}
              >
                {initialsOf(customer.name)}
              </div>
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  className="truncate text-xs font-semibold"
                  style={{ color: 'var(--oc-text-primary)' }}
                >
                  {customer.name}
                </span>
                <ChannelBadge channel={conversation.channel} locale={locale} compact />
                {conversation.assignee && (
                  <span
                    className="hidden items-center gap-1 truncate rounded-md border px-1.5 py-0.5 text-[10px] font-medium xl:inline-flex"
                    style={{
                      backgroundColor: 'var(--oc-bg-elevated)',
                      borderColor: 'var(--oc-border-subtle)',
                      color: 'var(--oc-text-secondary)',
                    }}
                  >
                    <Forward className="h-2.5 w-2.5" />
                    <span>{conversation.assignee}</span>
                  </span>
                )}
              </div>
            </div>
          ) : (
            <span className="truncate text-xs" style={{ color: 'var(--oc-text-muted)' }}>
              {t(locale, 'inbox.selectConversation')}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {conversation && customer && (
            <>
              <select
                value={conversation.status}
                onChange={(e) =>
                  void updateConversation(conversation.id, {
                    status: e.target.value as ConversationStatus,
                  })
                }
                className="hidden rounded-lg border px-1.5 py-1 text-[11px] outline-none 2xl:block"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {convStatusLabel(locale, st)}
                  </option>
                ))}
              </select>

              <select
                value={conversation.priority}
                onChange={(e) =>
                  void updateConversation(conversation.id, {
                    priority: e.target.value as ConversationPriority,
                  })
                }
                className="hidden rounded-lg border px-1.5 py-1 text-[11px] outline-none 2xl:block"
                style={{
                  backgroundColor: 'var(--oc-bg-input)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
              >
                {PRIORITY_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {priorityLabel(locale, p)}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setTransferInitialMemberId(null);
                  setTransferOpen(true);
                }}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors"
                style={{
                  backgroundColor: 'var(--oc-bg-elevated)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-primary)',
                }}
                title={t(locale, 'transfer.button')}
              >
                <Forward className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">{t(locale, 'transfer.button')}</span>
              </button>

              <button
                type="button"
                onClick={() => openAgentSideChat()}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors"
                style={{
                  backgroundColor: 'var(--oc-accent-soft)',
                  borderColor: 'var(--oc-accent-border)',
                  color: 'var(--oc-accent-bright)',
                }}
                title={t(locale, 'agentChat.openBtn')}
              >
                <Bot className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">{t(locale, 'agentChat.openBtn')}</span>
              </button>

              <button
                type="button"
                onClick={() => openPane('customerProfile')}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors"
                style={{
                  backgroundColor: 'var(--oc-bg-elevated)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-secondary)',
                }}
                title={t(locale, 'thread.openProfile')}
              >
                <UserRound className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={exitConversation}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
                style={{
                  backgroundColor: 'var(--oc-bg-elevated)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-secondary)',
                }}
                title={t(locale, 'thread.exitConversation')}
              >
                <LogOut className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>

              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors hover:text-red-400"
                style={{
                  backgroundColor: 'var(--oc-bg-elevated)',
                  borderColor: 'var(--oc-border-subtle)',
                  color: 'var(--oc-text-muted)',
                }}
                title={t(locale, 'thread.deleteConv')}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={toggleAgent}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors"
            style={{
              backgroundColor: !agentCollapsed ? 'var(--oc-accent-soft)' : 'var(--oc-bg-elevated)',
              borderColor: !agentCollapsed ? 'var(--oc-accent-border)' : 'var(--oc-border-subtle)',
              color: !agentCollapsed ? 'var(--oc-accent-bright)' : 'var(--oc-text-secondary)',
            }}
            title={t(locale, 'agentChat.title')}
          >
            {agentCollapsed ? (
              <PanelRightOpen className="h-3.5 w-3.5" />
            ) : (
              <PanelRightClose className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Messages Area */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6">
        {!conversation ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div
              className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border"
              style={{
                backgroundColor: 'var(--oc-bg-panel)',
                borderColor: 'var(--oc-border-subtle)',
                color: 'var(--oc-accent-bright)',
              }}
            >
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold" style={{ color: 'var(--oc-text-primary)' }}>
              {t(locale, 'app.subtitle')}
            </p>
            <p className="mt-1 max-w-sm text-xs" style={{ color: 'var(--oc-text-muted)' }}>
              {t(locale, 'inbox.selectConversation')}
            </p>
          </div>
        ) : conversation.messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs" style={{ color: 'var(--oc-text-muted)' }}>
            {t(locale, 'thread.noMessages')}
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
            {conversation.messages.map((msg) => {
              const displayTime = formatDisplayTime(msg.time, locale, timeFormat);
              if (msg.type === 'note') {
                const authorLabel = msg.author?.trim() || operatorName;
                const isHandoff = Boolean(msg.handoffToMemberName);
                return (
                  <div
                    key={msg.id}
                    className="mx-auto w-full max-w-xl rounded-xl border border-dashed px-4 py-2.5 text-xs"
                    style={{
                      backgroundColor: isHandoff
                        ? 'rgba(59, 130, 246, 0.08)'
                        : 'rgba(217, 119, 6, 0.08)',
                      borderColor: isHandoff
                        ? 'rgba(59, 130, 246, 0.4)'
                        : 'rgba(217, 119, 6, 0.35)',
                      color: 'var(--oc-text-primary)',
                    }}
                  >
                    <div
                      className={`mb-1 flex flex-wrap items-center justify-between gap-2 text-[10px] ${
                        isHandoff ? 'text-blue-400' : 'text-amber-500'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1 font-semibold">
                        {isHandoff ? (
                          <>
                            <Forward className="h-3 w-3" />
                            <span>
                              {t(locale, 'transfer.handoffBadge', {
                                name: msg.handoffToMemberName || '',
                              })}
                            </span>
                          </>
                        ) : (
                          <>
                            <StickyNote className="h-3 w-3" />
                            <span>{t(locale, 'thread.internalNote')}</span>
                          </>
                        )}
                      </span>
                      <span className="tabular-nums inline-flex items-center gap-1.5 font-medium">
                        <span>{authorLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{displayTime}</span>
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                  </div>
                );
              }

              const isAgentSide = msg.type === 'agent';
              const isAiAgentReply = msg.authorKind === 'agent' && Boolean(msg.agentDisplayName);
              const displayedOperator = msg.operatorName?.trim() || operatorName;

              return (
                <div
                  key={msg.id}
                  className={`flex ${isAgentSide ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className="max-w-[80%] rounded-2xl border px-4 py-2.5 text-xs leading-relaxed"
                    style={{
                      backgroundColor: isAgentSide ? 'var(--oc-accent-soft)' : 'var(--oc-bg-panel)',
                      borderColor: isAgentSide ? 'var(--oc-accent-border)' : 'var(--oc-border-subtle)',
                      color: 'var(--oc-text-primary)',
                    }}
                  >
                    {/* Public agent attribution (keeps internal alias strictly separate from UI label) */}
                    {isAiAgentReply && (
                      <div
                        className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold"
                        style={{ color: 'var(--oc-accent-bright)' }}
                      >
                        <Bot className="h-3 w-3 shrink-0" />
                        <span>{displayedOperator}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {t(locale, 'agentChat.attribution', {
                            name: msg.agentDisplayName || '',
                          })}
                        </span>
                        {msg.autoReplied && (
                          <span
                            className="rounded border px-1.5 py-0.5 text-[9px] font-medium"
                            style={{
                              backgroundColor: 'rgba(22, 163, 74, 0.14)',
                              borderColor: 'rgba(22, 163, 74, 0.4)',
                              color: '#22c55e',
                            }}
                          >
                            {t(locale, 'agentChat.autoBadge')}
                          </span>
                        )}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                    <div
                      className="tabular-nums mt-1.5 flex items-center justify-end gap-1.5 text-[10px]"
                      style={{ color: 'var(--oc-text-muted)' }}
                    >
                      <span>{displayTime}</span>
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={scrollEndRef} />
          </div>
        )}
      </div>

      {/* Reply Composer with Axoz Synaptic Field (screenId="inbox") & @mention menu */}
      {conversation && (
        <div className="shrink-0 px-4 pb-3 pt-2 md:px-6">
          <div className="mx-auto max-w-3xl">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setReplyMode('reply');
                    setCustomerLogMode(false);
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors"
                  style={{
                    backgroundColor:
                      replyMode === 'reply' && !customerLogMode
                        ? 'var(--oc-accent-soft)'
                        : 'transparent',
                    borderColor:
                      replyMode === 'reply' && !customerLogMode
                        ? 'var(--oc-accent-border)'
                        : 'var(--oc-border-subtle)',
                    color:
                      replyMode === 'reply' && !customerLogMode
                        ? 'var(--oc-accent-bright)'
                        : 'var(--oc-text-secondary)',
                  }}
                >
                  <Send className="h-3 w-3" />
                  <span>{t(locale, 'thread.modeReply')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReplyMode('note');
                    setCustomerLogMode(false);
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors"
                  style={{
                    backgroundColor:
                      replyMode === 'note' && !customerLogMode
                        ? 'rgba(217, 119, 6, 0.14)'
                        : 'transparent',
                    borderColor:
                      replyMode === 'note' && !customerLogMode
                        ? 'rgba(217, 119, 6, 0.4)'
                        : 'var(--oc-border-subtle)',
                    color:
                      replyMode === 'note' && !customerLogMode
                        ? '#f59e0b'
                        : 'var(--oc-text-secondary)',
                  }}
                >
                  <StickyNote className="h-3 w-3" />
                  <span>{t(locale, 'thread.modeNote')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomerLogMode((v) => !v);
                    setReplyMode('reply');
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors"
                  style={{
                    backgroundColor: customerLogMode ? 'var(--oc-bg-elevated)' : 'transparent',
                    borderColor: customerLogMode ? 'var(--oc-border-strong)' : 'var(--oc-border-subtle)',
                    color: customerLogMode ? 'var(--oc-text-primary)' : 'var(--oc-text-muted)',
                  }}
                >
                  <MessageSquarePlus className="h-3 w-3" />
                  <span className="hidden sm:inline">{t(locale, 'thread.simulateCustomer')}</span>
                </button>
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setQuickOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors"
                  style={{
                    backgroundColor: quickOpen ? 'var(--oc-bg-elevated)' : 'transparent',
                    borderColor: 'var(--oc-border-subtle)',
                    color: 'var(--oc-text-secondary)',
                  }}
                >
                  <Zap className="h-3 w-3" />
                  <span>{t(locale, 'thread.quickReplies')}</span>
                </button>

                {quickOpen && (
                  <div
                    className="oc-animate-in absolute bottom-full end-0 z-50 mb-2 w-72 rounded-xl border p-1.5"
                    style={{
                      backgroundColor: 'var(--oc-bg-panel)',
                      borderColor: 'var(--oc-border-strong)',
                      boxShadow: 'var(--oc-shadow-lg)',
                    }}
                  >
                    {QUICK_REPLY_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setReplyDraft(t(locale, tpl.textKey));
                          setReplyMode('reply');
                          setCustomerLogMode(false);
                          setQuickOpen(false);
                          pushToast(t(locale, 'toast.draftInserted'), 'info');
                        }}
                        className="flex w-full flex-col items-start rounded-lg px-2.5 py-2 text-start transition-colors hover:opacity-90"
                        style={{ color: 'var(--oc-text-primary)' }}
                      >
                        <span className="text-xs font-medium">{t(locale, tpl.titleKey)}</span>
                        <span
                          className="mt-0.5 line-clamp-1 text-[11px]"
                          style={{ color: 'var(--oc-text-muted)' }}
                        >
                          {t(locale, tpl.textKey)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div
              className="relative"
              onMouseEnter={() => setComposerHovered(true)}
              onMouseLeave={() => setComposerHovered(false)}
            >
              {/* @ mention autocomplete popover */}
              {hasMentions && (
                <div
                  className="oc-animate-in absolute bottom-full start-0 z-50 mb-2 w-72 overflow-hidden rounded-xl border p-1.5"
                  style={{
                    backgroundColor: 'var(--oc-bg-panel)',
                    borderColor: 'var(--oc-border-strong)',
                    boxShadow: 'var(--oc-shadow-lg)',
                  }}
                >
                  {mentionCandidates.members.length > 0 && (
                    <div className="mb-1">
                      <p
                        className="px-2 py-1 text-[10px] font-semibold"
                        style={{ color: 'var(--oc-text-muted)' }}
                      >
                        {t(locale, 'agentChat.mentionTeam')}
                      </p>
                      {mentionCandidates.members.map((member) => (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => {
                            clearMentionToken();
                            setTransferInitialMemberId(member.id);
                            setTransferOpen(true);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-xs hover:bg-white/[0.04]"
                          style={{ color: 'var(--oc-text-primary)' }}
                        >
                          <Forward className="h-3.5 w-3.5 shrink-0 text-blue-400" />
                          <span className="truncate font-medium">{member.name}</span>
                          <span className="ms-auto truncate text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>
                            @{member.handle}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {mentionCandidates.agents.length > 0 && (
                    <div>
                      <p
                        className="px-2 py-1 text-[10px] font-semibold"
                        style={{ color: 'var(--oc-text-muted)' }}
                      >
                        {t(locale, 'agentChat.mentionAgents')}
                      </p>
                      {mentionCandidates.agents.map((ag) => (
                        <button
                          key={ag.id}
                          type="button"
                          onClick={() => {
                            clearMentionToken();
                            openAgentSideChat(ag.id);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-xs hover:bg-white/[0.04]"
                          style={{ color: 'var(--oc-text-primary)' }}
                        >
                          <Bot className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--oc-accent-bright)' }} />
                          <span className="truncate font-medium">
                            {t(locale, 'agentChat.attribution', { name: ag.name })}
                          </span>
                          <span className="ms-auto truncate text-[10px]" style={{ color: 'var(--oc-text-muted)' }}>
                            {ag.role}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <AxozSynapticField
                screenId="inbox"
                suppressed={composerActive}
                hovered={composerHovered}
                composerRef={composerRef}
              />
              <div
                ref={composerRef}
                className={`relative z-10 flex flex-col gap-2 rounded-2xl border p-3 ${
                  composerActive ? 'oc-composer-active' : 'oc-composer-idle'
                }`}
                style={{
                  backgroundColor: 'var(--oc-bg-panel)',
                  borderColor:
                    replyMode === 'note' && !customerLogMode
                      ? 'rgba(217, 119, 6, 0.45)'
                      : 'var(--oc-border-subtle)',
                }}
              >
                <textarea
                  rows={2}
                  value={replyDraft}
                  onChange={(e) => handleDraftChange(e.target.value, e.target.selectionStart)}
                  onFocus={() => setComposerFocused(true)}
                  onBlur={() => {
                    setComposerFocused(false);
                    window.setTimeout(() => setMentionQuery(null), 160);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && mentionQuery !== null) {
                      setMentionQuery(null);
                      return;
                    }
                    if (e.key === 'Enter' && !e.shiftKey && mentionQuery === null) {
                      e.preventDefault();
                      void handleSubmit();
                    }
                  }}
                  placeholder={
                    replyMode === 'note' && !customerLogMode
                      ? t(locale, 'thread.notePlaceholder')
                      : `${t(locale, 'thread.replyPlaceholder')} (@)`
                  }
                  className="w-full resize-none bg-transparent text-xs leading-relaxed outline-none"
                  style={{ color: 'var(--oc-text-primary)' }}
                />
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    disabled={sending || !replyDraft.trim()}
                    onClick={() => void handleSubmit()}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-1.5 text-xs font-semibold transition-opacity disabled:opacity-40"
                    style={{
                      backgroundColor:
                        replyMode === 'note' && !customerLogMode
                          ? '#d97706'
                          : 'var(--oc-send-bg)',
                      color:
                        replyMode === 'note' && !customerLogMode
                          ? '#ffffff'
                          : 'var(--oc-send-fg)',
                    }}
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>
                      {replyMode === 'note' && !customerLogMode
                        ? t(locale, 'thread.addNote')
                        : t(locale, 'thread.sendReply')}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Transfer to teammate modal */}
      <TransferConversationModal
        open={transferOpen}
        conversation={conversation}
        initialMemberId={transferInitialMemberId}
        onClose={() => setTransferOpen(false)}
      />

      {/* Delete confirmation modal */}
      <Modal
        open={deleteOpen}
        title={t(locale, 'thread.deleteConv')}
        onClose={() => setDeleteOpen(false)}
        maxWidthClass="max-w-sm"
      >
        <p className="text-xs leading-relaxed" style={{ color: 'var(--oc-text-secondary)' }}>
          {t(locale, 'thread.deleteConvConfirm')}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setDeleteOpen(false)}
            className="rounded-lg border px-3.5 py-2 text-xs font-medium"
            style={{
              borderColor: 'var(--oc-border-subtle)',
              color: 'var(--oc-text-secondary)',
            }}
          >
            {t(locale, 'common.cancel')}
          </button>
          <button
            type="button"
            onClick={async () => {
              if (!conversation) return;
              await deleteConversation(conversation.id);
              setDeleteOpen(false);
            }}
            className="rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-700"
          >
            {t(locale, 'common.confirmDelete')}
          </button>
        </div>
      </Modal>
    </main>
  );
};
