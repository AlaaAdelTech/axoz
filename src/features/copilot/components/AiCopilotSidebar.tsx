import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bot,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  GripHorizontal,
  Loader2,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelRightClose,
  Pencil,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useAutomationStore } from '../../../store/useAutomationStore';
import { getNodeDefinition } from '../../../registry/nodeRegistry';
import { defaultCopilotAdapter } from '../services/copilotPlanner';
import type { CopilotMessage, CopilotSession, ThinkingLevel } from '../types/copilot';
import { AgentSelector } from './AgentSelector';
import { AxozNeuralComposerField } from '../neural/AxozNeuralComposerField';

// Bundled avatar asset inherited from the underlying OpenClaw base template.
const BUILDER_AVATAR_URL = '/src/assets/images/openclaw_builder_avatar_1797950583494.jpg';
// localStorage key retained for compatibility with existing OpenClaw host sessions.
const SESSIONS_STORAGE_KEY = 'openclaw.automation.sessions.v1';

// Model routing IDs bound to the underlying OpenClaw engine runtime.
const MODEL_OPTIONS = [
  { id: 'openclaw/orchestrator-pro', label: 'orchestrator-pro' },
  { id: 'openclaw/data-coder', label: 'data-coder' },
  { id: 'openclaw/ops-sentinel', label: 'ops-sentinel' },
  { id: 'openclaw/fast-flash', label: 'fast-flash' },
];

const THINKING_OPTIONS: Array<{
  id: ThinkingLevel;
  label: string;
  shortLabel: string;
  desc: string;
}> = [
  { id: 'off', label: 'إيقاف التفكير', shortLabel: 'سريع', desc: 'استجابة فورية مباشرة بدون سلسلة تفكير' },
  { id: 'low', label: 'تفكير منخفض', shortLabel: 'منخفض', desc: 'مراجعة سريعة للهدف قبل تنفيذ الخطوات' },
  { id: 'medium', label: 'تفكير متوسط', shortLabel: 'متوسط', desc: 'تحليل متوازن لبنية التدفق والروابط' },
  { id: 'high', label: 'تفكير مرتفع', shortLabel: 'مرتفع', desc: 'تخطيط معمّق وفحص الاعتماديات والحلقات' },
];

const STARTER_CARDS = [
  {
    title: 'إنشاء تدفق جديد من البداية',
    desc: 'ابدأ ببناء مسار أتمتة من خطوات واضحة ومترابطة على اللوحة.',
    prompt: 'ابني تدفق أتمتة جديد يبدأ بجدولة دورية ثم تحليل البيانات وتوجيهها بشرط',
  },
  {
    title: 'تحسين التدفق الحالي',
    desc: 'مراجعة العقد والروابط الحالية واقتراح مسار أوضح وأكثر كفاءة.',
    prompt: 'حلل التدفق الحالي واقترح تحسينات واضحة مع خطوات عملية لرفع كفاءته',
  },
  {
    title: 'إضافة خطوة تحليل أو شرط',
    desc: 'أضف عقدة معالجة ذكية أو تصفية بيانات مباشرة إلى لوحة العمل.',
    prompt: 'أضف عقدة تحليل ذكي ثم شرط توجيه لتنظيم مخرجات هذا المسار',
  },
];

function createSession(agentId: string, index: number): CopilotSession {
  const now = new Date().toISOString();
  return {
    id: `sess_${Date.now().toString(36)}_${index}`,
    title: index === 1 ? 'محادثة جديدة' : `محادثة جديدة ${index}`,
    agentId,
    thinkingLevel: 'medium',
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

function loadSessions(): CopilotSession[] {
  if (typeof window === 'undefined') return [createSession('', 1)];
  try {
    const raw = window.localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (!raw) return [createSession('', 1)];
    const parsed = JSON.parse(raw) as CopilotSession[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : [createSession('', 1)];
  } catch {
    return [createSession('', 1)];
  }
}

export const AiCopilotSidebar: React.FC = () => {
  const isOpen = useAutomationStore((s) => s.isCopilotOpen);
  const copilotDock = useAutomationStore((s) => s.copilotDock);
  const copilotWidth = useAutomationStore((s) => s.copilotWidth);
  const copilotCollapsed = useAutomationStore((s) => s.copilotCollapsed);
  const setCopilotDock = useAutomationStore((s) => s.setCopilotDock);
  const setCopilotWidth = useAutomationStore((s) => s.setCopilotWidth);
  const setCopilotCollapsed = useAutomationStore((s) => s.setCopilotCollapsed);
  const agents = useAutomationStore((s) => s.agents);
  const catalog = useAutomationStore((s) => s.catalog);
  const workflows = useAutomationStore((s) => s.workflows);
  const activeWorkflowId = useAutomationStore((s) => s.activeWorkflowId);
  const addNodeFromDef = useAutomationStore((s) => s.addNodeFromDef);
  const applyAutoLayout = useAutomationStore((s) => s.applyAutoLayout);
  const layoutDirection = useAutomationStore((s) => s.layoutDirection);
  const showToast = useAutomationStore((s) => s.showToast);

  const [sessions, setSessions] = useState<CopilotSession[]>(() => loadSessions());
  const [activeSessionId, setActiveSessionId] = useState<string>(() => loadSessions()[0].id);
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [selectedModel, setSelectedModel] = useState<string>(MODEL_OPTIONS[0].id);
  const [thinkingLevel, setThinkingLevel] = useState<ThinkingLevel>('medium');
  const [showHistory, setShowHistory] = useState(false);
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [showThinkingMenu, setShowThinkingMenu] = useState(false);
  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [expandedTraces, setExpandedTraces] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState('');
  const [isComposerFocused, setIsComposerFocused] = useState(false);
  const [isComposerHovered, setIsComposerHovered] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // @ mention agent autocomplete state
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartIdx, setMentionStartIdx] = useState<number>(-1);

  // Resize drag state
  const [isResizing, setIsResizing] = useState(false);

  // Floating window position state
  const [floatPos, setFloatPos] = useState({ x: 32, y: 72 });
  const floatDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const composerCardRef = useRef<HTMLDivElement>(null);
  const modelMenuRef = useRef<HTMLDivElement>(null);
  const thinkingMenuRef = useRef<HTMLDivElement>(null);

  // Persist sessions in localStorage so renamed conversations remain across reloads
  useEffect(() => {
    try {
      window.localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions));
    } catch {
      // Ignore quota errors
    }
  }, [sessions]);

  useEffect(() => {
    if (agents.length > 0 && !agents.some((a) => a.id === selectedAgentId)) {
      setSelectedAgentId(agents[0].id);
    }
  }, [agents, selectedAgentId]);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? sessions[0];
  const activeAgent = agents.find((a) => a.id === selectedAgentId) ?? agents[0];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.messages.length, isStreaming]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setShowModelMenu(false);
      }
      if (thinkingMenuRef.current && !thinkingMenuRef.current.contains(e.target as Node)) {
        setShowThinkingMenu(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const mentionCandidates = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return agents.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.role.toLowerCase().includes(q) ||
        a.runtimeKey.toLowerCase().includes(q)
    );
  }, [agents, mentionQuery]);

  if (!isOpen) return null;

  const startRenameSession = (sess: CopilotSession) => {
    setRenamingSessionId(sess.id);
    setRenameDraft(sess.title);
  };

  const commitRenameSession = (id: string) => {
    const cleaned = renameDraft.trim();
    if (cleaned) {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === id ? { ...s, title: cleaned, updatedAt: new Date().toISOString() } : s
        )
      );
      showToast('تم إعادة تسمية المحادثة', 'success');
    }
    setRenamingSessionId(null);
    setRenameDraft('');
  };

  const handleResizePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    setIsResizing(true);
    const startX = e.clientX;
    const startWidth = copilotWidth;
    const side = copilotDock;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const nextWidth = side === 'left' ? startWidth + dx : startWidth - dx;
      setCopilotWidth(nextWidth);
    };
    const onUp = () => {
      setIsResizing(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleFloatHeaderPointerDown = (e: React.PointerEvent) => {
    if (copilotDock !== 'floating') return;
    if ((e.target as HTMLElement).closest('button, input')) return;
    e.preventDefault();
    floatDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: floatPos.x,
      origY: floatPos.y,
    };

    const onMove = (ev: PointerEvent) => {
      if (!floatDragRef.current) return;
      const nx = floatDragRef.current.origX + (ev.clientX - floatDragRef.current.startX);
      const ny = floatDragRef.current.origY + (ev.clientY - floatDragRef.current.startY);
      const maxX = Math.max(12, window.innerWidth - copilotWidth - 12);
      const maxY = Math.max(58, window.innerHeight - 260);
      setFloatPos({
        x: Math.min(maxX, Math.max(12, nx)),
        y: Math.min(maxY, Math.max(58, ny)),
      });
    };
    const onUp = () => {
      floatDragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleNewSession = () => {
    const next = createSession(selectedAgentId, sessions.length + 1);
    setSessions((prev) => [next, ...prev]);
    setActiveSessionId(next.id);
    setShowHistory(false);
    setDraft('');
  };

  const handleDeleteSession = (id: string) => {
    if (sessions.length <= 1) {
      const fresh = createSession(selectedAgentId, 1);
      setSessions([fresh]);
      setActiveSessionId(fresh.id);
      return;
    }
    const nextList = sessions.filter((s) => s.id !== id);
    setSessions(nextList);
    if (activeSessionId === id) {
      setActiveSessionId(nextList[0].id);
    }
  };

  const handleDraftChange = (val: string, cursorPos: number) => {
    setDraft(val);
    const beforeCursor = val.slice(0, cursorPos);
    const atIndex = beforeCursor.lastIndexOf('@');
    if (atIndex >= 0) {
      const charBefore = atIndex > 0 ? beforeCursor[atIndex - 1] : ' ';
      const segment = beforeCursor.slice(atIndex + 1);
      if ((charBefore === ' ' || charBefore === '\n' || atIndex === 0) && !segment.includes(' ')) {
        setMentionQuery(segment);
        setMentionStartIdx(atIndex);
        return;
      }
    }
    setMentionQuery(null);
    setMentionStartIdx(-1);
  };

  const insertMentionAgent = (agentId: string, agentName: string) => {
    if (mentionStartIdx < 0) return;
    const before = draft.slice(0, mentionStartIdx);
    const afterStart = mentionStartIdx + 1 + (mentionQuery?.length ?? 0);
    const after = draft.slice(afterStart);
    const inserted = `@${agentName} `;
    setDraft(`${before}${inserted}${after}`);
    setSelectedAgentId(agentId);
    setMentionQuery(null);
    setMentionStartIdx(-1);
    setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const handleSend = async (customPrompt?: string) => {
    const text = (customPrompt ?? draft).trim();
    if (!text || isStreaming) return;
    if (!activeAgent) {
      showToast('لا يوجد وكيل متصل حالياً بعد.', 'info');
      return;
    }

    const mentionedAgent = agents.find((a) => text.includes(`@${a.name}`));
    const turnAgent = mentionedAgent ?? activeAgent;
    if (mentionedAgent) setSelectedAgentId(mentionedAgent.id);

    setDraft('');
    setMentionQuery(null);
    setMentionStartIdx(-1);
    setIsStreaming(true);

    const userMsg: CopilotMessage = {
      id: `m_u_${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
      thinkingLevel,
      attachedSkills: [selectedModel.split('/').pop() ?? 'orchestrator'],
    };

    const assistantMsgId = `m_a_${Date.now() + 1}`;
    const placeholderAssistant: CopilotMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: `يتولى "${turnAgent.name}" تحليل الطلب...`,
      createdAt: new Date().toISOString(),
      agentId: turnAgent.id,
      agentName: turnAgent.name,
      thinkingLevel,
      steps: [],
    };

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              title: s.messages.length === 0 ? text.slice(0, 32) : s.title,
              agentId: turnAgent.id,
              thinkingLevel,
              updatedAt: new Date().toISOString(),
              messages: [...s.messages, userMsg, placeholderAssistant],
            }
          : s
      )
    );

    let currentWf: (typeof workflows)[number] | undefined =
      workflows.find((w) => w.id === activeWorkflowId) ?? workflows[0];
    if (!currentWf) {
      useAutomationStore.getState().createWorkflow();
      currentWf = useAutomationStore.getState().getActiveWorkflow();
    }
    if (!currentWf) {
      setIsStreaming(false);
      return;
    }
    const activeWorkflow = currentWf;

    try {
      const plan = await defaultCopilotAdapter.planTurn({
        prompt: text,
        agent: turnAgent,
        attachedSkills: ['DAG Builder', 'MCP Context', selectedModel],
        thinkingLevel,
        workflow: activeWorkflow,
        catalog,
      });

      const initialSteps = plan.nodesToAdd.map((spec, idx) => ({
        id: `st_${idx}`,
        label: `إضافة: ${spec.label}`,
        status: 'pending' as const,
        nodeType: spec.nodeType,
      }));

      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSession.id
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        content: plan.replyText,
                        reasoningTrace: plan.reasoningTrace,
                        steps: initialSteps,
                      }
                    : m
                ),
              }
            : s
        )
      );

      let prevNodeId = activeWorkflow.nodes.filter((n) => n.type !== 'stickyNote').slice(-1)[0]?.id;

      for (let i = 0; i < plan.nodesToAdd.length; i += 1) {
        const spec = plan.nodesToAdd[i];
        setSessions((prev) =>
          prev.map((s) =>
            s.id === activeSession.id
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          steps: m.steps?.map((st, idx) =>
                            idx === i ? { ...st, status: 'running' } : st
                          ),
                        }
                      : m
                  ),
                }
              : s
          )
        );

        await new Promise((resolve) => setTimeout(resolve, 320));
        const def = getNodeDefinition(spec.nodeType, catalog);
        if (def) {
          const connectFrom =
            spec.connectToPrev && prevNodeId
              ? { sourceId: prevNodeId, sourceHandle: spec.sourceHandle }
              : undefined;
          const created = addNodeFromDef(def, undefined, connectFrom);
          useAutomationStore.getState().updateNodeData(created.id, {
            label: spec.label,
            ...(spec.params ? { params: { ...created.data.params, ...spec.params } } : {}),
          });
          prevNodeId = created.id;
        }

        setSessions((prev) =>
          prev.map((s) =>
            s.id === activeSession.id
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          steps: m.steps?.map((st, idx) =>
                            idx === i ? { ...st, status: 'done' } : st
                          ),
                        }
                      : m
                  ),
                }
              : s
          )
        );
      }

      if (plan.nodesToAdd.length > 0) {
        applyAutoLayout(layoutDirection);
        showToast(`أضاف ${turnAgent.name} ${plan.nodesToAdd.length} خطوات جديدة`, 'success');
      }
    } finally {
      setIsStreaming(false);
    }
  };

  // Collapsed slim vertical rail
  if (copilotCollapsed && copilotDock !== 'floating') {
    return (
      <aside
        dir="rtl"
        data-testid="copilot-rail"
        aria-label="شريط الوكيل المصغّر"
        className={`flex h-full w-[46px] shrink-0 flex-col items-center gap-2 bg-[var(--oc-bg-panel)] py-3 ${
          copilotDock === 'left'
            ? 'border-r border-[var(--oc-border-subtle)]'
            : 'border-l border-[var(--oc-border-subtle)]'
        }`}
      >
        <button
          type="button"
          data-testid="copilot-expand-btn"
          aria-label="توسيع لوحة منشئ الوكلاء"
          title="فتح منشئ الوكلاء"
          onClick={() => setCopilotCollapsed(false)}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-elevated)] text-[var(--oc-text-primary)] transition-colors hover:border-[var(--oc-accent-border)] hover:text-[var(--oc-accent-bright)]"
        >
          <Bot size={15} />
        </button>

        <button
          type="button"
          aria-label="جلسة جديدة"
          title="محادثة جديدة"
          onClick={() => {
            handleNewSession();
            setCopilotCollapsed(false);
          }}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--oc-text-muted)] transition-colors hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
        >
          <Plus size={15} />
        </button>

        <button
          type="button"
          aria-label="سجل الجلسات"
          title="سجل الجلسات"
          onClick={() => {
            setShowHistory(true);
            setCopilotCollapsed(false);
          }}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--oc-text-muted)] transition-colors hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
        >
          <Clock size={14} />
        </button>

        <div className="mt-auto">
          <button
            type="button"
            aria-label="نقل لوحة الوكيل إلى الجانب الآخر"
            title="نقل إلى الجانب الآخر"
            onClick={() => setCopilotDock(copilotDock === 'left' ? 'right' : 'left')}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--oc-text-muted)] transition-colors hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
          >
            <ArrowLeftRight size={14} />
          </button>
        </div>
      </aside>
    );
  }

  const isComposerActive = isComposerFocused || isComposerHovered || draft.trim().length > 0;
  const isNeuralFieldSuppressed =
    isComposerFocused ||
    draft.trim().length > 0 ||
    isStreaming ||
    showModelMenu ||
    showThinkingMenu ||
    mentionQuery !== null;
  const activeModelObj = MODEL_OPTIONS.find((m) => m.id === selectedModel) ?? MODEL_OPTIONS[0];
  const activeThinkingObj = THINKING_OPTIONS.find((t) => t.id === thinkingLevel) ?? THINKING_OPTIONS[2];

  const isFloating = copilotDock === 'floating';
  const containerStyle: React.CSSProperties = isFloating
    ? {
        width: `${copilotWidth}px`,
        height: 'min(76vh, 720px)',
        left: `${floatPos.x}px`,
        top: `${floatPos.y}px`,
      }
    : { width: `${copilotWidth}px` };

  const dockBorderClass = isFloating
    ? 'fixed z-40 rounded-2xl border border-[var(--oc-border-strong)] shadow-[var(--oc-shadow-lg)] oc-animate-in'
    : copilotDock === 'left'
    ? 'relative shrink-0 border-r border-[var(--oc-border-subtle)]'
    : 'relative shrink-0 border-l border-[var(--oc-border-subtle)]';

  return (
    <aside
      dir="rtl"
      data-testid="copilot-sidebar"
      data-dock={copilotDock}
      aria-label="منشئ الوكلاء والتدفقات"
      style={containerStyle}
      className={`flex h-full flex-col bg-[var(--oc-bg-panel)] text-[var(--oc-text-primary)] transition-[background-color,border-color] duration-200 ${dockBorderClass}`}
    >
      {/* Inner Drag Resize Handle */}
      {!isFloating && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="سحب لتغيير عرض لوحة الوكيل"
          data-dragging={isResizing}
          onPointerDown={handleResizePointerDown}
          className={`oc-resize-handle ${copilotDock === 'left' ? 'right-0' : 'left-0'}`}
        />
      )}

      {/* Slim Header with active session title & quick inline rename */}
      <div
        onPointerDown={handleFloatHeaderPointerDown}
        className={`flex h-[44px] shrink-0 items-center justify-between gap-2 px-3 ${
          isFloating ? 'cursor-grab border-b border-[var(--oc-border-subtle)] active:cursor-grabbing' : ''
        }`}
      >
        <div className="flex min-w-0 items-center gap-0.5">
          <button
            type="button"
            aria-label="محادثة جديدة"
            title="محادثة جديدة"
            onClick={handleNewSession}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--oc-text-secondary)] transition-colors hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
          >
            <Plus size={16} />
          </button>
          <button
            type="button"
            data-testid="copilot-history-btn"
            aria-label="سجل المحادثات"
            title="سجل الجلسات وإعادة التسمية"
            onClick={() => setShowHistory((v) => !v)}
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
              showHistory
                ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                : 'text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
            }`}
          >
            <Clock size={15} />
          </button>

          {/* Subtle active session title — click pencil to rename right from header */}
          {renamingSessionId === activeSession.id && !showHistory ? (
            <div className="mr-1 flex min-w-0 items-center gap-1">
              <input
                type="text"
                autoFocus
                data-testid="session-rename-input"
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitRenameSession(activeSession.id);
                  if (e.key === 'Escape') setRenamingSessionId(null);
                }}
                onBlur={() => commitRenameSession(activeSession.id)}
                className="h-6 w-[135px] rounded border border-[var(--oc-accent)] bg-[var(--oc-bg-input)] px-1.5 text-[11.5px] text-[var(--oc-text-primary)] focus:outline-none"
              />
            </div>
          ) : (
            <button
              type="button"
              data-testid="header-rename-session-btn"
              title="انقر لإعادة تسمية المحادثة الحالية"
              onClick={() => startRenameSession(activeSession)}
              className="mr-1 flex min-w-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] text-[var(--oc-text-muted)] transition-colors hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
            >
              <span className="truncate max-w-[125px]">{activeSession.title}</span>
              <Pencil size={10} className="shrink-0 opacity-70" />
            </button>
          )}
        </div>

        {isFloating && (
          <div className="hidden items-center gap-1 text-[11px] font-medium text-[var(--oc-text-muted)] sm:flex">
            <GripHorizontal size={14} />
          </div>
        )}

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            data-testid="copilot-swap-dock-btn"
            aria-label="نقل لوحة الوكيل إلى الجانب الآخر"
            title={copilotDock === 'left' ? 'نقل لليمين' : 'نقل لليسار'}
            onClick={() => setCopilotDock(copilotDock === 'left' ? 'right' : 'left')}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--oc-text-secondary)] transition-colors hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
          >
            <ArrowLeftRight size={14} />
          </button>

          <button
            type="button"
            data-testid="copilot-float-btn"
            aria-label={isFloating ? 'إعادة التثبيت على الحافة' : 'فصل كنافذة عائمة قابلة للسحب'}
            title={isFloating ? 'إعادة التثبيت' : 'نافذة عائمة'}
            onClick={() => setCopilotDock(isFloating ? 'left' : 'floating')}
            className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
              isFloating
                ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                : 'text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
            }`}
          >
            {isFloating ? <Minimize2 size={14} /> : <Maximize2 size={13} />}
          </button>

          {!isFloating && (
            <button
              type="button"
              data-testid="copilot-collapse-btn"
              aria-label="طي اللوحة إلى شريط أيقونات"
              title="طي إلى شريط جانبي"
              onClick={() => setCopilotCollapsed(true)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--oc-text-secondary)] transition-colors hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
            >
              {copilotDock === 'left' ? <PanelLeftClose size={14} /> : <PanelRightClose size={14} />}
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Session History with Inline Rename */}
      {showHistory && (
        <div
          data-testid="session-history-panel"
          className="oc-animate-in border-y border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-2.5"
        >
          <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-semibold text-[var(--oc-text-muted)]">
            <span>الجلسات ({sessions.length})</span>
            <span className="font-normal">انقر القلم لإعادة التسمية</span>
          </div>
          <div className="flex max-h-[168px] flex-col gap-0.5 overflow-y-auto">
            {sessions.map((sess) => {
              const isRenaming = renamingSessionId === sess.id;
              return (
                <div
                  key={sess.id}
                  className={`flex items-center justify-between gap-1.5 rounded-lg px-2 py-1.5 text-[12px] transition-colors ${
                    sess.id === activeSession.id
                      ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                      : 'text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
                  }`}
                >
                  {isRenaming ? (
                    <div className="flex flex-1 items-center gap-1">
                      <input
                        type="text"
                        autoFocus
                        data-testid="history-rename-input"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRenameSession(sess.id);
                          if (e.key === 'Escape') setRenamingSessionId(null);
                        }}
                        className="h-6 min-w-0 flex-1 rounded border border-[var(--oc-accent)] bg-[var(--oc-bg-panel)] px-1.5 text-[11.5px] text-[var(--oc-text-primary)] focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label="حفظ الاسم الجديد"
                        onClick={() => commitRenameSession(sess.id)}
                        className="rounded p-1 text-[#22c55e] hover:bg-[#16a34a]/15"
                      >
                        <Check size={12} />
                      </button>
                      <button
                        type="button"
                        aria-label="إلغاء إعادة التسمية"
                        onClick={() => setRenamingSessionId(null)}
                        className="rounded p-1 text-[var(--oc-text-muted)] hover:bg-[var(--oc-bg-panel)]"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSessionId(sess.id);
                          setShowHistory(false);
                        }}
                        onDoubleClick={() => startRenameSession(sess)}
                        className="min-w-0 flex-1 truncate text-right"
                      >
                        {sess.title}
                      </button>
                      <button
                        type="button"
                        aria-label={`إعادة تسمية ${sess.title}`}
                        title="إعادة تسمية"
                        onClick={() => startRenameSession(sess)}
                        className="rounded p-1 text-[var(--oc-text-muted)] hover:bg-[var(--oc-bg-panel)] hover:text-[var(--oc-text-primary)]"
                      >
                        <Pencil size={11} />
                      </button>
                      <button
                        type="button"
                        aria-label={`حذف جلسة ${sess.title}`}
                        title="حذف الجلسة"
                        onClick={() => handleDeleteSession(sess.id)}
                        className="rounded p-1 text-[var(--oc-text-muted)] hover:bg-[#dc2626]/15 hover:text-[#dc2626]"
                      >
                        <Trash2 size={11} />
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Messages / Bottom-anchored Empty State */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-2">
        {activeSession.messages.length === 0 ? (
          <div className="mt-auto flex flex-col pt-6">
            <div className="mb-3.5 h-[62px] w-[62px] overflow-hidden rounded-2xl">
              {!avatarFailed ? (
                <img
                  src={BUILDER_AVATAR_URL}
                  alt="منشئ وكلاء Axoz"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-2xl bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]">
                  <Bot size={28} />
                </div>
              )}
            </div>

            <h2 className="text-[21px] font-bold tracking-tight text-[var(--oc-text-primary)]">
              منشئ الوكلاء والتدفقات
            </h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--oc-text-secondary)]">
              أخبرني بما تريد أتمتته — تحليل بيانات، ربط أدوات MCP، أو تنبيهات فورية. أنت تحدد الهدف والمعايير؛ وأنا أقسمها إلى عقد ووكلاء قابلين للتشغيل داخل بنية Axoz.
            </p>

            <div className="mt-5 flex flex-col gap-2">
              {STARTER_CARDS.map((card) => (
                <button
                  key={card.title}
                  type="button"
                  onClick={() => handleSend(card.prompt)}
                  className="group rounded-xl border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] px-3.5 py-2.5 text-right transition-all duration-150 hover:border-[var(--oc-border-strong)] hover:bg-[var(--oc-bg-elevated)]"
                >
                  <div className="text-[12.5px] font-semibold text-[var(--oc-text-primary)] group-hover:text-[var(--oc-accent-bright)]">
                    {card.title}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[var(--oc-text-muted)]">
                    {card.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 py-3">
            {activeSession.messages.map((msg) => {
              const isTraceOpen = Boolean(expandedTraces[msg.id]);
              return (
                <div
                  key={msg.id}
                  className={`oc-animate-in rounded-xl border px-3 py-2.5 text-[12.5px] leading-relaxed ${
                    msg.role === 'user'
                      ? 'max-w-[90%] self-start border-[var(--oc-accent-border)] bg-[var(--oc-accent-soft)] text-[var(--oc-text-primary)]'
                      : 'w-full border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] text-[var(--oc-text-primary)]'
                  }`}
                >
                  {msg.role === 'assistant' && msg.agentName && (
                    <div className="mb-1 flex items-center justify-between gap-2 text-[10.5px]">
                      <span className="font-semibold text-[var(--oc-accent-bright)]">
                        {msg.agentName}
                      </span>
                      {msg.thinkingLevel && msg.thinkingLevel !== 'off' && (
                        <span className="inline-flex items-center gap-1 font-mono text-[9.5px] text-[var(--oc-text-muted)]">
                          <Brain size={10} />
                          {THINKING_OPTIONS.find((t) => t.id === msg.thinkingLevel)?.shortLabel}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Collapsible Reasoning Trace */}
                  {msg.role === 'assistant' && msg.reasoningTrace && (
                    <div className="mb-2 overflow-hidden rounded-lg border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-panel)]">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedTraces((prev) => ({ ...prev, [msg.id]: !isTraceOpen }))
                        }
                        className="flex w-full items-center justify-between px-2.5 py-1.5 text-[11px] text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)]"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Brain size={11} className="text-[var(--oc-accent-bright)]" />
                          مسار التفكير
                        </span>
                        {isTraceOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                      </button>
                      {isTraceOpen && (
                        <pre className="whitespace-pre-wrap border-t border-[var(--oc-border-subtle)] px-2.5 py-2 font-sans text-[11px] leading-relaxed text-[var(--oc-text-muted)]">
                          {msg.reasoningTrace}
                        </pre>
                      )}
                    </div>
                  )}

                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  {msg.steps && msg.steps.length > 0 && (
                    <div className="mt-2.5 flex flex-col gap-1 border-t border-[var(--oc-border-subtle)] pt-2">
                      {msg.steps.map((st) => (
                        <div
                          key={st.id}
                          className="flex items-center gap-2 text-[11px] text-[var(--oc-text-secondary)]"
                        >
                          {st.status === 'done' ? (
                            <CheckCircle2 size={12} className="shrink-0 text-[#22c55e]" />
                          ) : st.status === 'running' ? (
                            <Loader2 size={12} className="shrink-0 animate-spin text-[var(--oc-accent-bright)]" />
                          ) : (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--oc-border-strong)]" />
                          )}
                          <span className="truncate">{st.label}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Bottom Composer Area */}
      <div className="relative shrink-0 px-4 pb-3.5 pt-1.5">
        <div className="relative z-40 mb-1.5 flex items-center justify-between">
          <AgentSelector
            variant="switch"
            agents={agents}
            selectedAgentId={selectedAgentId}
            onSelect={(id) => {
              setSelectedAgentId(id);
              const chosen = agents.find((a) => a.id === id);
              if (chosen) showToast(`تم التبديل إلى "${chosen.name}"`, 'info');
            }}
          />
        </div>

        <div
          ref={composerCardRef}
          onMouseEnter={() => setIsComposerHovered(true)}
          onMouseLeave={() => setIsComposerHovered(false)}
          className={`relative flex flex-col rounded-2xl border border-[var(--oc-border-subtle)] bg-[var(--oc-bg-input)] p-3 ${
            showModelMenu || showThinkingMenu || mentionQuery !== null ? 'z-50' : 'z-20'
          } ${isComposerActive ? 'oc-composer-active' : 'oc-composer-idle'}`}
        >
          <AxozNeuralComposerField
            suppressed={isNeuralFieldSuppressed}
            hovered={isComposerHovered}
            composerRef={composerCardRef}
          />
          {/* @ Mention Agent Autocomplete Popover */}
          {mentionQuery !== null && mentionCandidates.length > 0 && (
            <div
              data-testid="mention-popover"
              role="listbox"
              aria-label="إسناد المهمة لوكيل عبر @"
              className="oc-animate-in absolute bottom-[calc(100%+6px)] left-0 right-0 z-50 overflow-hidden rounded-xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-panel)] p-1.5 shadow-[var(--oc-shadow-lg)]"
            >
              <div className="px-2 py-1 text-[10px] font-semibold text-[var(--oc-text-muted)]">
                إسناد المهمة إلى وكيل Axoz
              </div>
              {mentionCandidates.map((ag) => (
                <button
                  key={ag.id}
                  type="button"
                  role="option"
                  aria-selected={ag.id === selectedAgentId}
                  onClick={() => insertMentionAgent(ag.id, ag.name)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-right text-[12px] text-[var(--oc-text-primary)] transition-colors hover:bg-[var(--oc-bg-hover)]"
                >
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-white"
                    style={{ backgroundColor: ag.color }}
                  >
                    <Bot size={11} />
                  </span>
                  <span className="truncate font-medium">{ag.name}</span>
                  <span className="mr-auto truncate font-mono text-[10px] text-[var(--oc-text-muted)]" dir="ltr">
                    {ag.role}
                  </span>
                </button>
              ))}
            </div>
          )}

          <textarea
            ref={textareaRef}
            rows={2}
            value={draft}
            onFocus={() => setIsComposerFocused(true)}
            onBlur={() => setIsComposerFocused(false)}
            onChange={(e) => handleDraftChange(e.target.value, e.target.selectionStart ?? e.target.value.length)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && mentionQuery !== null) {
                setMentionQuery(null);
                return;
              }
              if (e.key === 'Enter' && !e.shiftKey && mentionQuery === null) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="اطلب، أنشئ، أو ابدأ مهمة. استخدم @ لإسناد المهام لوكيل آخر."
            aria-label="رسالة إلى منشئ الوكلاء"
            className="w-full resize-none bg-transparent text-[12.5px] leading-relaxed text-[var(--oc-text-primary)] placeholder:text-[var(--oc-text-muted)] focus:outline-none"
          />

          {/* Composer Bottom Row: Thinking Level + Model Picker + Send */}
          <div className="mt-2 flex items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-1">
              {/* Thinking Effort Selector */}
              <div ref={thinkingMenuRef} className="relative">
                <button
                  type="button"
                  data-testid="thinking-selector-btn"
                  aria-haspopup="menu"
                  aria-expanded={showThinkingMenu}
                  aria-label={`قدرة التفكير: ${activeThinkingObj.label}`}
                  title="قدرة التفكير والتحليل للوكيل"
                  onClick={() => setShowThinkingMenu((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors ${
                    thinkingLevel !== 'off'
                      ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                      : 'text-[var(--oc-text-muted)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
                  }`}
                >
                  <Brain size={12} />
                  <span>{activeThinkingObj.shortLabel}</span>
                </button>

                {showThinkingMenu && (
                  <div
                    role="menu"
                    data-testid="thinking-menu"
                    className="oc-animate-in absolute bottom-[calc(100%+6px)] right-0 z-50 w-[235px] overflow-hidden rounded-xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-panel)] p-1.5 shadow-[var(--oc-shadow-lg)]"
                  >
                    <div className="px-2 py-1 text-[10px] font-semibold text-[var(--oc-text-muted)]">
                      قدرة التفكير للوكيل
                    </div>
                    {THINKING_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`thinking-option-${opt.id}`}
                        role="menuitem"
                        onClick={() => {
                          setThinkingLevel(opt.id);
                          setShowThinkingMenu(false);
                        }}
                        className={`flex w-full flex-col rounded-lg px-2.5 py-1.5 text-right transition-colors ${
                          thinkingLevel === opt.id
                            ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                            : 'text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[12px] font-semibold">
                          <span>{opt.label}</span>
                          {thinkingLevel === opt.id && <Check size={12} />}
                        </div>
                        <span className="mt-0.5 text-[10px] text-[var(--oc-text-muted)]">
                          {opt.desc}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Model Picker */}
              <div ref={modelMenuRef} className="relative">
                <button
                  type="button"
                  aria-label="اختيار نموذج التشغيل"
                  onClick={() => setShowModelMenu((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 font-mono text-[10.5px] text-[var(--oc-text-secondary)] transition-colors hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
                  dir="ltr"
                >
                  <span className="max-w-[115px] truncate">{activeModelObj.label}</span>
                  <ChevronDown size={11} />
                </button>

                {showModelMenu && (
                  <div
                    role="menu"
                    className="oc-animate-in absolute bottom-[calc(100%+6px)] left-0 z-50 min-w-[175px] overflow-hidden rounded-xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-panel)] p-1 shadow-[var(--oc-shadow-lg)]"
                    dir="ltr"
                  >
                    {MODEL_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setSelectedModel(opt.id);
                          setShowModelMenu(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-mono text-[11px] transition-colors ${
                          selectedModel === opt.id
                            ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent-bright)]'
                            : 'text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
                        }`}
                      >
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={!draft.trim() || isStreaming || !activeAgent}
              aria-label="إرسال الطلب للوكيل"
              title={!activeAgent ? 'لا يوجد وكيل متصل حالياً' : 'إرسال الطلب للوكيل'}
              onClick={() => handleSend()}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--oc-send-bg)] text-[var(--oc-send-fg)] transition-transform duration-150 hover:scale-[1.04] active:scale-[0.96] disabled:opacity-40"
            >
              {isStreaming ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Send size={14} className="-rotate-90" />
              )}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
