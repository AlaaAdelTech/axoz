import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  FileCode2,
  FolderGit2,
  KeyRound,
  Lock,
  Pause,
  Play,
  Search,
  Shield,
  ShieldCheck,
  Terminal,
  Wrench,
  X,
} from 'lucide-react';
import type { InstalledHubItem, Locale } from '../types';
import { AgentLogo, type AgentLogoKey } from './AgentLogos';
import { AxozLogoAnimated, OpenClawMark } from './BrandMarks';

export interface TerminalAgentSpec {
  id: string;
  harness: AgentLogoKey;
  name: string;
  vendor: string;
  tier: 'core' | 'official' | 'community';
  protocol: string;
  installCmd: string;
  spawnCmd: string;
  packageName: string;
  summary: { en: string; ar: string };
  highlights: { en: string[]; ar: string[] };
  actionStyle: 'connect' | 'copy';
  scopes: string[];
  sampleTask: { en: string; ar: string };
}

/**
 * Verified OpenClaw ACP terminal coding agents & universal MCP harnesses.
 */
export const OPENCLAW_TERMINAL_AGENTS: TerminalAgentSpec[] = [
  {
    id: 'agent:claude-code',
    harness: 'claude',
    name: 'Claude Code',
    vendor: 'Anthropic',
    tier: 'core',
    protocol: 'ACP · stdio',
    packageName: '@anthropic-ai/claude-code',
    installCmd: 'npm install -g @anthropic-ai/claude-code',
    spawnCmd: '/acp spawn claude',
    actionStyle: 'connect',
    summary: {
      en: 'Anthropic’s autonomous terminal coding agent managed as an ACP session with native sub-agents and git diffs.',
      ar: 'وكيل البرمجة الطرفي الرسمي من Anthropic يعمل كجلسة ACP معزولة مع دعم الوكلاء الفرعيين ومراجعة الفروقات.',
    },
    highlights: {
      en: ['Native sub-agent loops', 'Context compaction & git diffs', 'Session-bound workspace threads'],
      ar: ['حلقات وكلاء فرعية مدمجة', 'ضغط السياق ومراجعة التعديلات', 'ربط مباشر بمحادثات مساحة العمل'],
    },
    scopes: ['workspace:read', 'workspace:write', 'terminal:exec'],
    sampleTask: {
      en: 'Audit auth routes, patch rate-limit gaps, and open a verified summary in Notion.',
      ar: 'افحص مسارات المصادقة وأغلق ثغرات التقييد ثم أرسل ملخصاً موثّقاً.',
    },
  },
  {
    id: 'agent:codex-cli',
    harness: 'codex',
    name: 'Codex CLI',
    vendor: 'OpenAI',
    tier: 'core',
    protocol: 'ACP / App-Server',
    packageName: '@openai/codex',
    installCmd: 'npm install -g @openai/codex',
    spawnCmd: '/acp spawn codex',
    actionStyle: 'connect',
    summary: {
      en: 'OpenAI’s sandboxed CLI coding loop with dual routing: native app-server plugin (/codex) or explicit ACP adapter.',
      ar: 'وكيل Codex الطرفي من OpenAI مع دعم مزدوج عبر الإضافة المدمجة أو محول ACP المعزول.',
    },
    highlights: {
      en: ['Native /codex & /acp routes', 'Sandboxed shell execution', 'Interactive patch approval'],
      ar: ['مسارات تشغيل مزدوجة', 'تنفيذ أوامر داخل بيئة معزولة', 'موافقة تفاعلية على التعديلات'],
    },
    scopes: ['workspace:read', 'workspace:write', 'terminal:exec'],
    sampleTask: {
      en: 'Run unit tests in sandbox, fix failing fixtures, and return a clean patch.',
      ar: 'شغّل الاختبارات في البيئة المعزولة وأصلح الحالات المتعطلة.',
    },
  },
  {
    id: 'agent:gemini-cli',
    harness: 'gemini',
    name: 'Gemini CLI',
    vendor: 'Google',
    tier: 'core',
    protocol: 'ACP · stdio',
    packageName: '@google/gemini-cli',
    installCmd: 'npm install -g @google/gemini-cli',
    spawnCmd: '/acp spawn gemini',
    actionStyle: 'connect',
    summary: {
      en: 'Google’s official command-line developer agent piped into OpenClaw for multi-file edits, search, and MCP tool calls.',
      ar: 'وكيل الطرفية الرسمي من Google متصل بـ OpenClaw لتحرير الملفات والبحث واستدعاء خوادم MCP.',
    },
    highlights: {
      en: ['Long-context codebase edits', 'MCP tool server support', 'Built-in command approvals'],
      ar: ['سياق واسع لقراءة المشاريع', 'دعم خوادم أدوات MCP', 'نظام موافقات مدمج للأوامر'],
    },
    scopes: ['workspace:read', 'workspace:write', 'mcp:invoke'],
    sampleTask: {
      en: 'Map all API contracts across src/ and sync a clean architecture briefing.',
      ar: 'حلّل جميع عقود الواجهة البرمجية وأنشئ ملخصاً معمارياً منظماً.',
    },
  },
  {
    id: 'agent:cursor-cli',
    harness: 'cursor',
    name: 'Cursor CLI',
    vendor: 'Cursor',
    tier: 'official',
    protocol: 'ACP · cursor-agent',
    packageName: 'cursor-agent',
    installCmd: 'curl https://cursor.com/install -fsS | bash',
    spawnCmd: '/acp spawn cursor',
    actionStyle: 'connect',
    summary: {
      en: 'Invoke Cursor’s headless CLI agent from OpenClaw sessions to apply structured refactors and PR reviews.',
      ar: 'استدعاء وكيل Cursor الطرفي من جلسات OpenClaw لإعادة هيكلة الشيفرة ومراجعة طلبات الدمج.',
    },
    highlights: {
      en: ['Headless cursor-agent acp', 'Structured codebase rules', 'Fast multi-file patching'],
      ar: ['تشغيل طرفي غير تفاعلي', 'احترام قواعد المشروع تلقائياً', 'تعديل سريع لعدة ملفات'],
    },
    scopes: ['workspace:read', 'workspace:write', 'terminal:exec'],
    sampleTask: {
      en: 'Apply TypeScript strict-mode fixes while preserving workspace formatting rules.',
      ar: 'طبّق إصلاحات النوع الصارمة مع الحفاظ على تنسيق المشروع.',
    },
  },
  {
    id: 'agent:opencode',
    harness: 'opencode',
    name: 'OpenCode',
    vendor: 'OpenCode AI',
    tier: 'core',
    protocol: 'ACP · opencode-ai',
    packageName: 'opencode-ai',
    installCmd: 'npm install -g opencode-ai',
    spawnCmd: '/acp spawn opencode',
    actionStyle: 'connect',
    summary: {
      en: 'Open-source, multi-provider terminal coding harness speaking native ACP to swap models without lock-in.',
      ar: 'وكيل طرفي مفتوح المصدر متعدد المزودين يتحدث ببروتوكول ACP مباشرةً لتبديل النماذج بحرية.',
    },
    highlights: {
      en: ['Multi-provider LLM routing', '100% open-source runtime', 'Native ACP bridge mode'],
      ar: ['توجيه مرن لعدة مزودي نماذج', 'بيئة مفتوحة المصدر بالكامل', 'جسر ACP أصلي بدون وسطاء'],
    },
    scopes: ['workspace:read', 'workspace:write', 'network:external'],
    sampleTask: {
      en: 'Refactor data adapters using your preferred open or enterprise model.',
      ar: 'أعد هيكلة محوّلات البيانات باستخدام النموذج المفضّل لديك.',
    },
  },
  {
    id: 'agent:copilot-cli',
    harness: 'copilot',
    name: 'GitHub Copilot CLI',
    vendor: 'GitHub',
    tier: 'official',
    protocol: 'ACP · stdio',
    packageName: '@github/copilot',
    installCmd: 'gh extension install github/gh-copilot',
    spawnCmd: '/acp spawn copilot',
    actionStyle: 'connect',
    summary: {
      en: 'Connect GitHub’s official CLI assistant for shell explanations, repo operations, and automated PR workflows.',
      ar: 'ربط مساعد GitHub الطرفي الرسمي لإدارة المستودعات وتنفيذ أوامر الصدفة ومراجعة الكود.',
    },
    highlights: {
      en: ['Native GitHub auth scope', 'Repo & issue automation', 'Enterprise policy aligned'],
      ar: ['تكامل أصلي مع صلاحيات GitHub', 'أتمتة المستودعات والمهام', 'متوافق مع سياسات الشركات'],
    },
    scopes: ['workspace:read', 'terminal:exec'],
    sampleTask: {
      en: 'Triage open issues, draft changelog notes, and validate CI status.',
      ar: 'صنّف المشاكل المفتوحة وصغ سجل التغييرات وتحقق من حالة البناء.',
    },
  },
  {
    id: 'agent:antigravity',
    harness: 'antigravity',
    name: 'Google Antigravity',
    vendor: 'Google',
    tier: 'official',
    protocol: 'ACP · agy acp',
    packageName: 'antigravity-cli',
    installCmd: 'agy --version',
    spawnCmd: '/acp spawn antigravity',
    actionStyle: 'connect',
    summary: {
      en: 'Run Google Antigravity’s autonomous planning & execution harness over OpenClaw’s native agy acp transport.',
      ar: 'تشغيل وكيل Google Antigravity للتخطيط والتنفيذ الذاتي عبر بروتوكول agy acp القياسي.',
    },
    highlights: {
      en: ['Stateful multi-step planning', 'Native agy acp protocol', 'Tool & verification loops'],
      ar: ['تخطيط متعدد الخطوات', 'بروتوكول agy acp أصلي', 'حلقات تحقق وتنفيذ متكاملة'],
    },
    scopes: ['workspace:read', 'workspace:write', 'mcp:invoke'],
    sampleTask: {
      en: 'Plan and ship a multi-module feature with automated build checks.',
      ar: 'خطّط ونفّذ ميزة متعددة الوحدات مع فحص بناء تلقائي.',
    },
  },
  {
    id: 'agent:openclaw',
    harness: 'openclaw',
    name: 'OpenClaw Native',
    vendor: 'OpenClaw',
    tier: 'core',
    protocol: 'Native · ClawHub',
    packageName: 'openclaw',
    installCmd: 'npm install -g openclaw',
    spawnCmd: 'openclaw acp --native',
    actionStyle: 'copy',
    summary: {
      en: 'Run the native OpenClaw orchestrator directly against Axoz Hub permissions, ClawHub skills, and MCP gateways.',
      ar: 'تشغيل منسّق OpenClaw الأصلي مباشرةً مع صلاحيات Axoz Hub ومهارات ClawHub وخوادم MCP.',
    },
    highlights: {
      en: ['Zero-hop ClawHub skill loading', 'Shared sandbox guardrails', 'Unified audit & trace log'],
      ar: ['تحميل فوري لمهارات ClawHub', 'ضوابط عزل موحدة', 'سجل نشاط ومراجعة شامل'],
    },
    scopes: ['workspace:read', 'workspace:write', 'mcp:invoke'],
    sampleTask: {
      en: 'Sync team skills and enforce least-privilege policies on every tool call.',
      ar: 'زامن مهارات الفريق وطبّق أقل صلاحية ممكنة على كل استدعاء.',
    },
  },
  {
    id: 'agent:factory-droid',
    harness: 'droid',
    name: 'Factory Droid',
    vendor: 'Factory',
    tier: 'community',
    protocol: 'ACP · acpx',
    packageName: 'droid-cli',
    installCmd: 'npm install -g @factory-ai/droid',
    spawnCmd: '/acp spawn droid',
    actionStyle: 'connect',
    summary: {
      en: 'Specialized software engineering droid wired through OpenClaw’s acpx adapter for CI repair and issue execution.',
      ar: 'وكيل هندسة برمجيات متصل عبر محول acpx لإصلاح الاختبارات وتنفيذ تذاكر التطوير.',
    },
    highlights: {
      en: ['CI/CD failure remediation', 'Automated PR summaries', 'acpx adapter compliant'],
      ar: ['إصلاح أعطال التكامل المستمر', 'تلخيص تلقائي لطلبات الدمج', 'متوافق مع معيار acpx'],
    },
    scopes: ['workspace:read', 'workspace:write', 'terminal:exec'],
    sampleTask: {
      en: 'Inspect failed pipeline logs and propose a minimal verified fix.',
      ar: 'راجع سجلات الفشل واقترح إصلاحاً دقيقاً وموثّقاً.',
    },
  },
  {
    id: 'agent:fast-agent',
    harness: 'fast-agent',
    name: 'Fast-Agent',
    vendor: 'Open Source',
    tier: 'community',
    protocol: 'ACP · stdio',
    packageName: 'fast-agent-mcp',
    installCmd: 'uv tool install fast-agent-mcp',
    spawnCmd: '/acp spawn fast-agent',
    actionStyle: 'copy',
    summary: {
      en: 'Lightweight MCP-first terminal framework built for rapid multi-agent workflows and strict tool orchestration.',
      ar: 'إطار عمل خفيف يعتمد على MCP أولاً لتشغيل تدفقات متعددة الوكلاء بسرعة واستقرار.',
    },
    highlights: {
      en: ['MCP-native tool loops', 'Low-overhead Python runtime', 'Composable agent chains'],
      ar: ['حلقات أدوات MCP أصلية', 'استهلاك موارد منخفض جداً', 'تركيب سلاسل وكلاء مرنة'],
    },
    scopes: ['mcp:invoke', 'workspace:read'],
    sampleTask: {
      en: 'Chain MCP search, summarize findings, and emit structured JSON.',
      ar: 'اربط أدوات MCP لتجميع النتائج وإخراج بيانات منظمة.',
    },
  },
  {
    id: 'agent:any-mcp',
    harness: 'mcp',
    name: 'Any MCP Client',
    vendor: 'Universal',
    tier: 'official',
    protocol: 'MCP · Streamable HTTP',
    packageName: '@modelcontextprotocol/sdk',
    installCmd: 'npx @openclaw/mcp-bridge --hub axoz',
    spawnCmd: 'https://hub.axoz.local/mcp/v1',
    actionStyle: 'copy',
    summary: {
      en: 'Attach any MCP-compliant IDE, CLI, or custom runner to Axoz Hub using a single scoped endpoint URL.',
      ar: 'اربط أي بيئة تطوير أو عميل يدعم بروتوكول MCP بـ Axoz Hub عبر رابط نقطة نهاية واحد بصلاحيات محددة.',
    },
    highlights: {
      en: ['Scoped bearer token access', 'Per-tool approval rules', 'Works with any MCP SDK'],
      ar: ['مصادقة برمز محدود الصلاحيات', 'قواعد موافقة لكل أداة', 'متوافق مع جميع عملاء MCP'],
    },
    scopes: ['mcp:invoke', 'workspace:read'],
    sampleTask: {
      en: 'Expose approved workspace connectors via a single governed MCP URL.',
      ar: 'أتِح موصلات مساحة العمل المعتمدة عبر رابط MCP واحد محكوم.',
    },
  },
];

const HUB_LAYERS = [
  { key: 'tools', labelEn: 'TOOLS', labelAr: 'الأدوات', valueEn: 'find_action', valueAr: 'بحث فوري', icon: Search, active: true },
  { key: 'accounts', labelEn: 'ACCOUNTS', labelAr: 'الحسابات', valueEn: 'Tenant scoped', valueAr: 'عزل مستقل', icon: KeyRound, active: true },
  { key: 'permissions', labelEn: 'PERMISSIONS', labelAr: 'الصلاحيات', valueEn: 'Per action', valueAr: 'لكل إجراء', icon: Lock, active: false },
  { key: 'skills', labelEn: 'SKILLS', labelAr: 'المهارات', valueEn: 'ClawHub sync', valueAr: 'مزامنة ClawHub', icon: Wrench, active: true },
  { key: 'sandbox', labelEn: 'SANDBOX', labelAr: 'العزل', valueEn: 'Isolated exec', valueAr: 'تشغيل معزول', icon: Shield, active: false },
  { key: 'trace', labelEn: 'AUDIT LOG', labelAr: 'السجل', valueEn: 'Recorded', valueAr: 'موثّق بالكامل', icon: FileCode2, active: true },
] as const;

export function TerminalAgentsView({
  locale,
  installedById,
  onEnableAgent,
  onConfigurePermissions,
}: {
  locale: Locale;
  installedById: Map<string, InstalledHubItem>;
  onEnableAgent: (agent: TerminalAgentSpec) => void;
  onConfigurePermissions: (installed: InstalledHubItem) => void;
}) {
  const [tierFilter, setTierFilter] = useState<'all' | 'core' | 'official' | 'community'>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeAgentId, setActiveAgentId] = useState<string>('agent:claude-code');
  const [detailAgent, setDetailAgent] = useState<TerminalAgentSpec | null>(null);
  const [signalRunning, setSignalRunning] = useState(true);

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  const filtered = useMemo(
    () =>
      OPENCLAW_TERMINAL_AGENTS.filter(
        (a) => tierFilter === 'all' || a.tier === tierFilter
      ),
    [tierFilter]
  );

  const activeAgent =
    OPENCLAW_TERMINAL_AGENTS.find((a) => a.id === activeAgentId) ||
    OPENCLAW_TERMINAL_AGENTS[0];

  const openclawAgent = OPENCLAW_TERMINAL_AGENTS.find((a) => a.id === 'agent:openclaw')!;
  const geminiAgent = OPENCLAW_TERMINAL_AGENTS.find((a) => a.id === 'agent:gemini-cli')!;

  return (
    <section className="space-y-8">
      {/* ── 1. Architectural Central Hub Flow Showcase (Cobalt-Carbon) ── */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0B0B10] p-5 sm:p-7">
        {/* Subtle electric cobalt radial ambience + hairline grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_65%_at_50%_50%,rgba(37,99,235,0.16),transparent_70%)]"
        />
        <div
          aria-hidden="true"
          className="axoz-surface-hairline pointer-events-none absolute inset-0 opacity-65"
        />
        <div aria-hidden="true" className="axoz-pixel-rail pointer-events-none absolute inset-x-0 top-0 h-[3px]" />

        <div className="relative z-10 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#60A5FA]">
              <Terminal className="h-3.5 w-3.5" />
              <span>
                {locale === 'ar'
                  ? 'جسر وكلاء الطرفية · بروتوكول OpenClaw ACP'
                  : 'OpenClaw ACP Runtime · Governed Agent Bridge'}
              </span>
            </div>
            <h1
              className={`mt-2 text-2xl font-bold text-[#F4F4F6] sm:text-[32px] sm:leading-[1.15] [text-wrap:balance] ${
                locale === 'ar' ? 'tracking-normal' : 'tracking-[-0.03em]'
              }`}
            >
              {locale === 'ar' ? (
                <>
                  يعمل مع <span className="text-[#3B82F6]">كل وكيل طرفي</span>
                </>
              ) : (
                <>
                  Works with <span className="text-[#3B82F6]">any terminal agent</span>
                </>
              )}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => copy('bridge', 'openclaw acp --spawn ' + activeAgent.harness)}
              className="inline-flex h-8 items-center gap-2 rounded-lg border border-white/[0.12] bg-[#101016] px-3 font-mono text-[11px] text-[#E4E4EA] transition-colors hover:border-[#3B82F6]/60"
            >
              <span dir="ltr">openclaw acp --spawn {activeAgent.harness}</span>
              {copiedKey === 'bridge' ? (
                <Check className="h-3.5 w-3.5 text-[#10B981]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#60A5FA]" />
              )}
            </button>
            <button
              type="button"
              aria-label={signalRunning ? 'Pause diagram motion' : 'Resume diagram motion'}
              onClick={() => setSignalRunning((v) => !v)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.12] bg-[#101016] text-[#A1A1AE] transition-colors hover:border-white/[0.24] hover:text-white"
            >
              {signalRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Interactive 3-column Architecture Diagram */}
        <div className="relative z-10 mt-6 grid items-center gap-4 lg:grid-cols-[1fr_auto_1.05fr_auto_0.92fr]">
          {/* LEFT: Terminal Agent Surface */}
          <div className="rounded-xl border border-white/[0.1] bg-[#0F0F15]/95 p-4 shadow-[0_14px_34px_rgba(0,0,0,0.45)]">
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
              <div className="flex items-center gap-2">
                <AgentLogo harness={activeAgent.harness} className="h-5 w-5" />
                <span className="text-xs font-semibold text-[#F4F4F6]">{activeAgent.name}</span>
              </div>
              <span dir="ltr" className="font-mono text-[10px] text-[#71717F]">
                ~/{activeAgent.harness}
              </span>
            </div>

            <div className="mt-3.5 rounded-lg border border-white/[0.07] bg-[#15151E] p-3 text-xs leading-relaxed text-[#E4E4EA]">
              {activeAgent.sampleTask[locale]}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[#2563EB]/30 bg-[#2563EB]/10 px-2.5 py-1.5 font-mono text-[10.5px] text-[#93C5FD]">
              <span dir="ltr" className="truncate">
                {activeAgent.spawnCmd}
              </span>
              <span className="shrink-0 text-[#60A5FA]">ACP</span>
            </div>

            {/* Quick agent switcher dots/icons inside terminal card */}
            <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pt-1">
              {OPENCLAW_TERMINAL_AGENTS.slice(0, 6).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  title={a.name}
                  onClick={() => setActiveAgentId(a.id)}
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors ${
                    activeAgent.id === a.id
                      ? 'border-[#3B82F6] bg-[#2563EB]/20'
                      : 'border-white/[0.08] bg-[#121218] opacity-70 hover:opacity-100'
                  }`}
                >
                  <AgentLogo harness={a.harness} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          {/* Connector Beam 1 */}
          <div className="relative hidden h-[2px] w-10 overflow-hidden bg-white/[0.1] lg:block" aria-hidden="true">
            <div
              className={`axoz-signal-pulse h-full w-6 bg-gradient-to-r from-transparent via-[#3B82F6] to-transparent ${
                signalRunning ? '' : 'axoz-signal-paused'
              }`}
            />
          </div>

          {/* CENTER: Axoz Hub Middleware Rail */}
          <div className="rounded-xl border border-[#2563EB]/40 bg-[#0D101B]/95 p-3 shadow-[0_0_48px_rgba(37,99,235,0.2)]">
            <div className="space-y-1.5">
              {HUB_LAYERS.slice(0, 3).map((layer) => {
                const Icon = layer.icon;
                return (
                  <div
                    key={layer.key}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[10.5px] ${
                      layer.active
                        ? 'border-[#3B82F6]/35 bg-[#2563EB]/10 text-[#93C5FD]'
                        : 'border-white/[0.07] bg-[#12141E] text-[#A1A1AE]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-mono font-semibold">
                      <Icon className="h-3 w-3" />
                      {locale === 'ar' ? layer.labelAr : layer.labelEn}
                    </span>
                    <span className="truncate opacity-85">
                      {locale === 'ar' ? layer.valueAr : layer.valueEn}
                    </span>
                  </div>
                );
              })}

              {/* Central Axoz Hub Seal */}
              <div className="my-2 flex items-center justify-center gap-2 rounded-lg border border-white/[0.16] bg-[#08090F] px-3 py-2 shadow-inner">
                <AxozLogoAnimated size={20} />
                <span className="text-xs font-bold tracking-[-0.02em] text-[#F4F4F6]">Axoz Hub</span>
              </div>

              {HUB_LAYERS.slice(3).map((layer) => {
                const Icon = layer.icon;
                return (
                  <div
                    key={layer.key}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[10.5px] ${
                      layer.active
                        ? 'border-[#3B82F6]/35 bg-[#2563EB]/10 text-[#93C5FD]'
                        : 'border-white/[0.07] bg-[#12141E] text-[#A1A1AE]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-mono font-semibold">
                      <Icon className="h-3 w-3" />
                      {locale === 'ar' ? layer.labelAr : layer.labelEn}
                    </span>
                    <span className="truncate opacity-85">
                      {locale === 'ar' ? layer.valueAr : layer.valueEn}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Connector Beam 2 */}
          <div className="relative hidden h-[2px] w-10 overflow-hidden bg-white/[0.1] lg:block" aria-hidden="true">
            <div
              className={`axoz-signal-pulse h-full w-6 bg-gradient-to-r from-transparent via-[#60A5FA] to-transparent ${
                signalRunning ? '' : 'axoz-signal-paused'
              }`}
            />
          </div>

          {/* RIGHT: Target Workspace / MCP Gateway */}
          <div className="rounded-xl border border-white/[0.1] bg-[#0F0F15]/95 p-4 shadow-[0_14px_34px_rgba(0,0,0,0.45)]">
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
              <div className="flex items-center gap-2">
                <FolderGit2 className="h-4 w-4 text-[#10B981]" />
                <span className="text-xs font-semibold text-[#F4F4F6]">
                  {locale === 'ar' ? 'مساحة العمل · MCP' : 'Workspace · MCP'}
                </span>
              </div>
              <span className="text-[10px] font-medium text-[#10B981]">
                {locale === 'ar' ? 'محكوم' : 'Scoped'}
              </span>
            </div>

            <div className="mt-3.5 space-y-2">
              {activeAgent.scopes.map((scope) => (
                <div
                  key={scope}
                  className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#14141C] px-2.5 py-2 text-[11px]"
                >
                  <span dir="ltr" className="font-mono text-[#E4E4EA]">{scope}</span>
                  <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
                </div>
              ))}
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-[#71717F]">
              {locale === 'ar'
                ? 'لا تصل أي أداة إلى ملفاتك خارج النطاقات المعتمدة في إعدادات الصلاحيات.'
                : 'No tool call escapes the scopes approved in Settings & Access.'}
            </p>
          </div>
        </div>
      </div>

      {/* ── 2. Clean Composio-Inspired Agent Grid (4-col on xl) ── */}
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0B0B10] p-1">
            {(
              [
                { id: 'all', en: `All (${OPENCLAW_TERMINAL_AGENTS.length})`, ar: `الكل (${OPENCLAW_TERMINAL_AGENTS.length})` },
                { id: 'core', en: 'Core Built-in', ar: 'الأساسية' },
                { id: 'official', en: 'Vendor Official', ar: 'رسمية' },
                { id: 'community', en: 'Ecosystem', ar: 'منظومة OpenClaw' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTierFilter(tab.id)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                  tierFilter === tab.id
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#A1A1AE] hover:text-[#F4F4F6]'
                }`}
              >
                {tab[locale]}
              </button>
            ))}
          </div>

          <a
            href="https://openclaw.ai"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#A1A1AE] transition-colors hover:text-[#60A5FA]"
          >
            <span>{locale === 'ar' ? 'توثيق ACP الرسمي' : 'OpenClaw ACP docs'}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((agent) => {
            const installed = installedById.get(agent.id);
            const isSelected = activeAgent.id === agent.id;
            const isCopied = copiedKey === agent.id;

            return (
              <article
                key={agent.id}
                onClick={() => setActiveAgentId(agent.id)}
                className={`group flex cursor-pointer flex-col justify-between rounded-xl border p-4 transition-all duration-150 ${
                  isSelected
                    ? 'border-[#3B82F6]/55 bg-[#111524]'
                    : 'border-white/[0.08] bg-[#101015] hover:border-white/[0.2] hover:bg-[#14141B]'
                }`}
              >
                {/* Centered Icon + Clean Title (Composio card rhythm) */}
                <div className="flex flex-col items-center pt-2 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.1] bg-[#0B0B10] shadow-inner transition-transform duration-150 group-hover:-translate-y-0.5">
                    <AgentLogo harness={agent.harness} className="h-8 w-8" />
                  </div>
                  <h2 className="mt-3.5 text-[14.5px] font-semibold text-[#F4F4F6]">
                    {agent.name}
                  </h2>
                  <p className="mt-0.5 text-[11.5px] text-[#71717F]">
                    {agent.vendor} · <span dir="ltr" className="font-mono">{agent.protocol}</span>
                  </p>
                </div>

                {/* Single Crisp Action Button + Subtle Spec Trigger */}
                <div className="mt-5 space-y-2">
                  {installed ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onConfigurePermissions(installed);
                      }}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3 text-xs font-semibold text-[#10B981] transition-colors hover:bg-[#10B981]/18"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{locale === 'ar' ? 'مربوط · الصلاحيات' : 'Connected'}</span>
                    </button>
                  ) : agent.actionStyle === 'copy' ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        copy(agent.id, agent.spawnCmd);
                      }}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-white/[0.14] bg-[#16161F] px-3 text-xs font-semibold text-[#F4F4F6] transition-colors hover:border-[#3B82F6]/60 hover:bg-[#1C2133]"
                    >
                      {isCopied ? (
                        <Check className="h-3.5 w-3.5 text-[#10B981]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#60A5FA]" />
                      )}
                      <span>
                        {isCopied
                          ? locale === 'ar' ? 'تم النسخ' : 'Copied'
                          : agent.harness === 'mcp'
                            ? locale === 'ar' ? 'نسخ رابط MCP' : 'Copy MCP URL'
                            : locale === 'ar' ? 'نسخ أمر التشغيل' : 'Copy spawn cmd'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEnableAgent(agent);
                      }}
                      className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-[#F4F4F6] px-3 text-xs font-semibold text-[#060609] transition-colors hover:bg-white"
                    >
                      {locale === 'ar' ? 'ربط الوكيل' : 'Connect'}
                    </button>
                  )}

                  <div className="flex items-center justify-between px-1 text-[11px] text-[#71717F]">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        copy(`${agent.id}-inst`, agent.installCmd);
                      }}
                      className="transition-colors hover:text-[#F4F4F6]"
                    >
                      {copiedKey === `${agent.id}-inst`
                        ? locale === 'ar' ? 'نُسخ التثبيت' : 'Copied cmd'
                        : locale === 'ar' ? 'أمر التثبيت' : 'Install cmd'}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetailAgent(agent);
                      }}
                      className="font-medium text-[#60A5FA] transition-colors hover:text-white"
                    >
                      {locale === 'ar' ? 'التفاصيل' : 'Details'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* ── 3. Editorial Campaign Promo (User's OpenClaw × Gemini Artwork) ── */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0B0B10] min-h-[240px] flex flex-col justify-end p-6 sm:p-8">
        <img
          src="/assets/aistudio/image_c5cc879b.png"
          alt="OpenClaw × Gemini — Polyagentmorous Campaign"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-90"
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${
            locale === 'ar'
              ? 'bg-gradient-to-l from-[#060609]/95 via-[#060609]/75 to-transparent'
              : 'bg-gradient-to-r from-[#060609]/95 via-[#060609]/75 to-transparent'
          }`}
        />
        <div className="relative z-10 max-w-xl">
          <div className="flex items-center gap-2.5 text-xs font-semibold">
            <OpenClawMark className="h-5 w-5" />
            <span className="text-[#FB923C]">OpenClaw</span>
            <span className="text-[#71717F]">×</span>
            <AgentLogo harness="gemini" className="h-4 w-4" />
            <span className="text-[#93C5FD]">Gemini CLI</span>
          </div>
          <h2 className="mt-3 text-xl font-bold text-[#F4F4F6] sm:text-2xl [text-wrap:balance]">
            {locale === 'ar'
              ? 'وكلاء متعددون. مساحة عمل واحدة محكومة.'
              : 'Polyagent workflows. One governed runtime.'}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#D4D4DD] sm:text-[13px]">
            {locale === 'ar'
              ? 'امزج بين Gemini CLI وClaude Code وCodex وOpenClaw داخل نفس الجلسة بدون تشتت أو فقدان لضوابط الأمان.'
              : 'Orchestrate Gemini CLI, Claude Code, Codex, and OpenClaw together under a single Axoz Hub policy plane.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onEnableAgent(geminiAgent)}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#2563EB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#3B82F6]"
            >
              <AgentLogo harness="gemini" className="h-4 w-4" monochrome />
              <span>{locale === 'ar' ? 'ربط Gemini CLI' : 'Connect Gemini CLI'}</span>
            </button>
            <button
              type="button"
              onClick={() => copy('oc-promo', openclawAgent.spawnCmd)}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/[0.2] bg-[#0B0B10]/85 px-4 text-xs font-semibold text-[#F4F4F6] backdrop-blur-md transition-colors hover:border-white/[0.38]"
            >
              <Copy className="h-3.5 w-3.5 text-[#FB923C]" />
              <span>
                {copiedKey === 'oc-promo'
                  ? locale === 'ar' ? 'تم النسخ' : 'Copied'
                  : openclawAgent.spawnCmd}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Lightweight Detail Modal (keeps main grid razor-clean) ── */}
      {detailAgent && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setDetailAgent(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-white/[0.12] bg-[#0F0F15] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.1] bg-[#0A0A0F]">
                  <AgentLogo harness={detailAgent.harness} className="h-7 w-7" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#F4F4F6]">{detailAgent.name}</h3>
                  <p className="text-xs text-[#71717F]">
                    {detailAgent.vendor} · <span dir="ltr" className="font-mono">{detailAgent.protocol}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setDetailAgent(null)}
                className="rounded-lg p-1.5 text-[#71717F] hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#A1A1AE]">
              {detailAgent.summary[locale]}
            </p>

            <ul className="mt-4 space-y-2 text-xs text-[#E4E4EA]">
              {detailAgent.highlights[locale].map((h) => (
                <li key={h} className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#10B981]" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 space-y-2.5">
              <div className="rounded-lg border border-white/[0.08] bg-[#09090D] p-3">
                <div className="flex items-center justify-between text-[10.5px] text-[#71717F]">
                  <span>{locale === 'ar' ? 'أمر التثبيت' : 'Install command'}</span>
                  <button
                    type="button"
                    onClick={() => copy('dlg-inst', detailAgent.installCmd)}
                    className="text-[#60A5FA] hover:text-white"
                  >
                    {copiedKey === 'dlg-inst' ? (locale === 'ar' ? 'نُسخ' : 'Copied') : (locale === 'ar' ? 'نسخ' : 'Copy')}
                  </button>
                </div>
                <code dir="ltr" className="mt-1 block truncate font-mono text-xs text-[#F4F4F6]">
                  {detailAgent.installCmd}
                </code>
              </div>

              <div className="rounded-lg border border-[#2563EB]/30 bg-[#2563EB]/[0.08] p-3">
                <div className="flex items-center justify-between text-[10.5px] text-[#93C5FD]">
                  <span>{locale === 'ar' ? 'أمر التشغيل (ACP)' : 'Spawn command'}</span>
                  <button
                    type="button"
                    onClick={() => copy('dlg-spawn', detailAgent.spawnCmd)}
                    className="text-white hover:underline"
                  >
                    {copiedKey === 'dlg-spawn' ? (locale === 'ar' ? 'نُسخ' : 'Copied') : (locale === 'ar' ? 'نسخ' : 'Copy')}
                  </button>
                </div>
                <code dir="ltr" className="mt-1 block truncate font-mono text-xs text-white">
                  {detailAgent.spawnCmd}
                </code>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDetailAgent(null)}
                className="h-9 rounded-lg border border-white/[0.12] px-4 text-xs font-medium text-[#A1A1AE] hover:text-white"
              >
                {locale === 'ar' ? 'إغلاق' : 'Close'}
              </button>
              {installedById.get(detailAgent.id) ? (
                <button
                  type="button"
                  onClick={() => {
                    const inst = installedById.get(detailAgent.id)!;
                    setDetailAgent(null);
                    onConfigurePermissions(inst);
                  }}
                  className="h-9 rounded-lg bg-[#10B981] px-4 text-xs font-semibold text-[#060609]"
                >
                  {locale === 'ar' ? 'إدارة الصلاحيات' : 'Manage permissions'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onEnableAgent(detailAgent);
                    setDetailAgent(null);
                  }}
                  className="h-9 rounded-lg bg-[#2563EB] px-4 text-xs font-semibold text-white hover:bg-[#3B82F6]"
                >
                  {locale === 'ar' ? 'ربط في Axoz Hub' : 'Connect in Axoz Hub'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
