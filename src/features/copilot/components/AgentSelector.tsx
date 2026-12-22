import React, { useEffect, useRef, useState } from 'react';
import { Bot, Check, Cpu, RefreshCw } from 'lucide-react';
// Note: OpenClawAgent is the host agent contract from the underlying OpenClaw runtime powering Axoz.
import type { OpenClawAgent } from '../../../types/automation';

interface AgentSelectorProps {
  agents: OpenClawAgent[];
  selectedAgentId: string;
  onSelect: (agentId: string) => void;
  /** Compact minimal "Switch" trigger matching the Agent Builder reference screenshot */
  variant?: 'switch' | 'full';
}

/**
 * Professional Axoz Agent Selector.
 * Populated dynamically from `hostBridge.getAgents()` (backed by the underlying OpenClaw host runtime).
 */
export const AgentSelector: React.FC<AgentSelectorProps> = ({
  agents,
  selectedAgentId,
  onSelect,
  variant = 'switch',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeAgent = agents.find((a) => a.id === selectedAgentId) ?? agents[0];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  if (!activeAgent) {
    return (
      <div className="flex items-center gap-1.5 text-[12px] text-[var(--oc-text-muted)]">
        <Bot size={14} />
        <span>لا يوجد وكلاء</span>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative inline-block">
      {variant === 'switch' ? (
        <button
          type="button"
          data-testid="agent-selector-btn"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`تبديل وكيل Axoz: الحالي ${activeAgent.name}`}
          onClick={() => setOpen((v) => !v)}
          className="group inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12.5px] font-medium text-[var(--oc-text-secondary)] transition-colors hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]"
        >
          <RefreshCw
            size={13}
            className={`transition-transform duration-200 ${open ? 'rotate-180 text-[var(--oc-accent-bright)]' : 'group-hover:rotate-90'}`}
          />
          <span>تبديل</span>
          <span className="text-[11px] text-[var(--oc-text-muted)]">· {activeAgent.name}</span>
        </button>
      ) : (
        <button
          type="button"
          data-testid="agent-selector-btn"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`اختيار وكيل Axoz: الحالي ${activeAgent.name}`}
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 rounded-lg border border-[var(--oc-border-strong)] bg-[var(--oc-bg-input)] px-2.5 py-1.5 text-right transition-colors hover:border-[var(--oc-accent-border)] hover:bg-[var(--oc-bg-hover)]"
        >
          <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white"
            style={{ backgroundColor: activeAgent.color }}
          >
            <Bot size={13} />
          </span>
          <div className="min-w-0 max-w-[140px]">
            <div className="truncate text-[12px] font-semibold leading-tight text-[var(--oc-text-primary)]">
              {activeAgent.name}
            </div>
            <div className="truncate font-mono text-[9.5px] text-[var(--oc-text-muted)]" dir="ltr">
              {activeAgent.role}
            </div>
          </div>
        </button>
      )}

      {open && (
        <div
          role="listbox"
          aria-label="قائمة وكلاء Axoz المتاحين"
          className={`oc-animate-in absolute z-[70] w-[308px] overflow-hidden rounded-xl border border-[var(--oc-border-strong)] bg-[var(--oc-bg-elevated)] p-1.5 shadow-[var(--oc-shadow-lg)] ${
            variant === 'switch' ? 'bottom-[calc(100%+8px)] right-0' : 'top-[calc(100%+6px)] right-0'
          }`}
        >
          <div className="px-2.5 py-1.5 text-[10.5px] font-semibold text-[var(--oc-text-muted)]">
            وكلاء Axoz المتاحون
          </div>
          <div className="flex flex-col gap-0.5">
            {agents.map((agent) => {
              const isSelected = agent.id === activeAgent.id;
              return (
                <button
                  key={agent.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onSelect(agent.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-start gap-2.5 rounded-lg p-2 text-right transition-colors ${
                    isSelected
                      ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-text-primary)]'
                      : 'text-[var(--oc-text-secondary)] hover:bg-[var(--oc-bg-hover)] hover:text-[var(--oc-text-primary)]'
                  }`}
                >
                  <span
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
                    style={{ backgroundColor: agent.color }}
                  >
                    <Bot size={14} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[12px] font-semibold text-[var(--oc-text-primary)]">
                        {agent.name}
                      </span>
                      {isSelected && (
                        <Check size={13} className="shrink-0 text-[var(--oc-accent-bright)]" />
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[var(--oc-text-secondary)]">
                      {agent.description}
                    </p>
                    <div
                      className="mt-1.5 flex items-center gap-1.5 font-mono text-[9.5px] text-[var(--oc-text-muted)]"
                      dir="ltr"
                    >
                      <Cpu size={10} />
                      <span className="truncate">{agent.model}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
