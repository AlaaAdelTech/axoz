import {
  Bot,
  ChevronDown,
  History,
  MessageSquarePlus,
  Play,
  RotateCcw,
  Send,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useAutomationStore } from '../../store/useAutomationStore';

const QUICK_PROMPTS = [
  'ابني أتمتة Webhook تستقبل رسالة، تحللها بالذكاء الاصطناعي وتتحقق بشرط IF وترسل إشعار HTTP',
  'Create a Scheduled Knowledge Base sync workflow connected to Filesystem MCP',
];

export const AiCopilotSidebar: React.FC = () => {
  const {
    agents,
    skillsCatalog,
    aiSessions,
    activeAiSessionId,
    isAiBuilding,
    createAiSession,
    switchAiSession,
    deleteAiSession,
    setSessionAgent,
    toggleSessionSkill,
    setSessionCustomContext,
    setSessionIncludeCanvas,
    setSessionModel,
    setSessionReasoning,
    sendAiPrompt,
    setAiSidebarOpen,
    executeActiveWorkflow,
    undo,
  } = useAutomationStore();

  const [input, setInput] = useState('');
  const [showSessionsDrawer, setShowSessionsDrawer] = useState(false);
  const [showContextConfig, setShowContextConfig] = useState(false);
  const [sessionFilter, setSessionFilter] = useState('');

  const activeSession = useMemo(
    () => aiSessions.find((s) => s.id === activeAiSessionId) || aiSessions[0],
    [aiSessions, activeAiSessionId]
  );

  const activeAgent = useMemo(
    () => agents.find((a) => a.id === activeSession.agentId) || agents[0],
    [agents, activeSession]
  );

  const filteredSessions = aiSessions.filter((s) =>
    s.title.toLowerCase().includes(sessionFilter.toLowerCase())
  );

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendAiPrompt(input);
    setInput('');
  };

  return (
    <aside className="oc-copilot-sidebar">
      {/* Top Chat Header: Sessions, New Chat, Config, Close */}
      <div className="oc-chat-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            className={`oc-btn ${showSessionsDrawer ? 'oc-btn-primary' : 'oc-btn-ghost'}`}
            style={{ padding: '4px 7px' }}
            title="Chat History & Sessions"
            onClick={() => {
              setShowSessionsDrawer(!showSessionsDrawer);
              setShowContextConfig(false);
            }}
          >
            <History size={14} />
          </button>
          <span style={{ fontWeight: 600, fontSize: 12.5, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {activeSession.title}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            className="oc-btn oc-btn-ghost"
            style={{ padding: '4px 7px' }}
            title="New Conversation"
            onClick={() => {
              createAiSession();
              setShowSessionsDrawer(false);
            }}
          >
            <MessageSquarePlus size={14} />
          </button>
          <button
            className={`oc-btn ${showContextConfig ? 'oc-btn-primary' : 'oc-btn-ghost'}`}
            style={{ padding: '4px 7px' }}
            title="Agent Skills & Context"
            onClick={() => {
              setShowContextConfig(!showContextConfig);
              setShowSessionsDrawer(false);
            }}
          >
            <Sliders size={14} />
          </button>
          <button className="oc-btn oc-btn-ghost" style={{ padding: 4 }} onClick={() => setAiSidebarOpen(false)}>
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Agent Selector Bar */}
      <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--oc-border-subtle)', background: 'var(--oc-bg-elevated)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flex: 1 }}>
            <Bot size={14} color={activeAgent.badgeColor} />
            <select
              className="oc-select"
              style={{ padding: '4px 8px', fontSize: 11.5 }}
              value={activeAgent.id}
              onChange={(e) => setSessionAgent(e.target.value)}
            >
              {agents.map((ag) => (
                <option key={ag.id} value={ag.id}>
                  {ag.name} ({ag.role})
                </option>
              ))}
            </select>
          </div>
          <span className="oc-count-pill" title="Active Skills">
            {activeSession.enabledSkillIds.length} skills
          </span>
        </div>
      </div>

      {/* Sessions History Panel (Collapsible inside Chat) */}
      {showSessionsDrawer && (
        <div className="oc-chat-subpanel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--oc-text-secondary)' }}>CONVERSATIONS ({aiSessions.length})</span>
            <button className="oc-btn oc-btn-primary" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => { createAiSession(); setShowSessionsDrawer(false); }}>
              + New Chat
            </button>
          </div>
          <input
            className="oc-input"
            style={{ marginBottom: 8, padding: '5px 8px', fontSize: 11 }}
            placeholder="Filter conversations..."
            value={sessionFilter}
            onChange={(e) => setSessionFilter(e.target.value)}
          />
          <div style={{ maxHeight: 210, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
            {filteredSessions.map((sess) => (
              <div
                key={sess.id}
                className={`oc-session-row ${sess.id === activeAiSessionId ? 'active' : ''}`}
                onClick={() => {
                  switchAiSession(sess.id);
                  setShowSessionsDrawer(false);
                }}
              >
                <div style={{ overflow: 'hidden' }}>
                  <div style={{ fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {sess.title}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--oc-text-muted)' }}>
                    {sess.messages.length} msgs • {sess.updatedAt}
                  </div>
                </div>
                <button
                  className="oc-btn oc-btn-ghost"
                  style={{ padding: 3, color: '#ef4444' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteAiSession(sess.id);
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Agent Skills & Context Configurator */}
      {showContextConfig && (
        <div className="oc-chat-subpanel">
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--oc-text-secondary)', marginBottom: 6 }}>
            ASSIGNED AGENT SKILLS
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 10 }}>
            {skillsCatalog.map((sk) => {
              const active = activeSession.enabledSkillIds.includes(sk.id);
              return (
                <button
                  key={sk.id}
                  className={`oc-skill-chip ${active ? 'active' : ''}`}
                  title={sk.description}
                  onClick={() => toggleSessionSkill(sk.id)}
                >
                  {active ? '✓ ' : '+ '}
                  {sk.name}
                </button>
              );
            })}
          </div>

          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11, marginBottom: 8 }}>
            <span>Include Live Canvas Graph as Context</span>
            <input
              type="checkbox"
              checked={activeSession.includeCanvasContext}
              onChange={(e) => setSessionIncludeCanvas(e.target.checked)}
            />
          </label>

          <div style={{ fontSize: 11, color: 'var(--oc-text-secondary)', marginBottom: 4 }}>Custom Agent Context / Rules</div>
          <textarea
            className="oc-textarea"
            style={{ minHeight: 62, fontSize: 11 }}
            placeholder="e.g. Always include error fallback branches and respond in Arabic..."
            value={activeSession.customContext}
            onChange={(e) => setSessionCustomContext(e.target.value)}
          />
        </div>
      )}

      {/* Messages Feed */}
      <div className="oc-chat-messages">
        {activeSession.messages.map((m) => (
          <div key={m.id} className={`oc-msg ${m.role}`}>
            {m.role === 'assistant' && m.agentName && (
              <div style={{ fontSize: 10.5, color: '#2dd4bf', fontWeight: 600, marginBottom: 4, display: 'flex', justifyContent: 'space-between' }}>
                <span>{m.agentName}</span>
                <span style={{ color: 'var(--oc-text-muted)' }}>{m.timestamp}</span>
              </div>
            )}
            <div style={{ whiteSpace: 'pre-wrap' }}>{m.content}</div>
            {m.steps && m.steps.length > 0 && (
              <div className="oc-msg-steps">
                {m.steps.map((st, idx) => (
                  <div key={idx}>✓ {st}</div>
                ))}
              </div>
            )}
            {m.builtNodesCount && m.builtNodesCount > 0 && (
              <div style={{ marginTop: 10, display: 'flex', gap: 6 }}>
                <button className="oc-btn oc-btn-primary" style={{ fontSize: 11, padding: '4px 9px' }} onClick={() => executeActiveWorkflow()}>
                  <Play size={11} /> Test Flow
                </button>
                <button className="oc-btn" style={{ fontSize: 11, padding: '4px 9px' }} onClick={() => undo()}>
                  <RotateCcw size={11} /> Revert
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Starter Suggestions */}
      {activeSession.messages.length <= 1 && (
        <div style={{ padding: '0 12px 8px', display: 'flex', flexDirection: 'column', gap: 5 }}>
          {QUICK_PROMPTS.map((q, idx) => (
            <button
              key={idx}
              className="oc-btn"
              style={{ fontSize: 11, justifyContent: 'flex-start', textAlign: 'start', whiteSpace: 'normal' }}
              disabled={isAiBuilding}
              onClick={() => sendAiPrompt(q)}
            >
              <Sparkles size={12} color="#2dd4bf" style={{ flexShrink: 0 }} /> {q}
            </button>
          ))}
        </div>
      )}

      {/* OpenClaw-Matched Bottom Composer Pill */}
      <form onSubmit={handleSend} className="oc-chat-composer">
        <textarea
          className="oc-composer-input"
          rows={2}
          placeholder={isAiBuilding ? 'Agent is building workflow on canvas...' : 'Ask agent to build or modify automation...'}
          value={input}
          disabled={isAiBuilding}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend(e);
            }
          }}
        />
        <div className="oc-composer-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <select
              className="oc-mini-select"
              value={activeSession.model}
              onChange={(e) => setSessionModel(e.target.value)}
            >
              <option value="DeepSeek V4.1 Flash">DeepSeek V4.1 Flash</option>
              <option value="Claude 3.7 Sonnet">Claude 3.7 Sonnet</option>
              <option value="GPT-4o">GPT-4o</option>
            </select>
            <select
              className="oc-mini-select"
              value={activeSession.reasoning}
              onChange={(e) => setSessionReasoning(e.target.value as 'Low' | 'Medium' | 'High')}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
            <ChevronDown size={11} color="var(--oc-text-muted)" />
          </div>

          <button type="submit" className="oc-send-orb" disabled={isAiBuilding || !input.trim()}>
            <Send size={13} />
          </button>
        </div>
      </form>
    </aside>
  );
};
