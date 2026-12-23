import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Blocks,
  Bot,
  MessageCircle,
  Server,
  ShieldCheck,
} from 'lucide-react';
import type { ClawHubItem, Locale } from '../types';
import openclawPromoCampaign from '../../../assets/images/openclaw_marketplace_promo_1798006397337.jpg';
import { AgentLogo, type AgentLogoKey } from './AgentLogos';

/**
 * Transparent Axoz ribbon mark with subtle Google-inspired calm sheen.
 */
export function AxozLogoAnimated({
  size = 28,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`axoz-logo-animated shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src="/brand/axoz-icon-transparent.png"
        alt="Axoz"
        referrerPolicy="no-referrer"
        className="h-full w-full object-contain"
      />
    </span>
  );
}

/**
 * Geometric OpenClaw emblem — precision vector mark tuned to coral-copper.
 */
export function OpenClawMark({
  className = 'h-5 w-5',
  monochrome = false,
}: {
  className?: string;
  monochrome?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {!monochrome && (
        <defs>
          <linearGradient id="ax-oc-grad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FB923C" />
            <stop offset="100%" stopColor="#EA580C" />
          </linearGradient>
        </defs>
      )}
      <path
        d="M16 28.5C9.2 28.5 4.5 23.8 4.5 17.5C4.5 11.4 8.3 6.2 13.7 4C11.9 7.8 11.6 11.8 13.3 15.2C14.1 16.8 15.2 17.9 16 18.4C16.8 17.9 17.9 16.8 18.7 15.2C20.4 11.8 20.1 7.8 18.3 4C23.7 6.2 27.5 11.4 27.5 17.5C27.5 23.8 22.8 28.5 16 28.5Z"
        fill={monochrome ? 'currentColor' : 'url(#ax-oc-grad)'}
      />
      <path
        d="M11.8 21.8C13.2 23.1 14.6 23.6 16 23.6C17.4 23.6 18.8 23.1 20.2 21.8"
        stroke="#060609"
        strokeWidth="1.9"
        strokeLinecap="round"
        opacity={monochrome ? 0.5 : 0.8}
      />
      <path
        d="M15.99 5.5L13.5 12.2"
        stroke={monochrome ? 'currentColor' : '#FED7AA'}
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
}

/**
 * Larger crisp OpenClaw icon tile with deterministic artwork fallback.
 */
function RegistryIconTile({
  item,
  onClick,
}: {
  item: ClawHubItem;
  onClick: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const Icon = item.kind === 'mcp-server' ? Server : item.kind === 'plugin' ? Blocks : Bot;

  return (
    <button
      type="button"
      onClick={onClick}
      title={`${item.displayName} · @${item.ownerHandle}`}
      className="group relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/14 bg-[#101016]/90 backdrop-blur-md transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#3B82F6]/70"
    >
      {item.iconUrl && !failed ? (
        <img
          src={item.iconUrl}
          alt={item.displayName}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <Icon className="h-5 w-5 text-[#60A5FA]" />
      )}
    </button>
  );
}

const ECOSYSTEM_AGENTS: Array<{ key: AgentLogoKey; label: string }> = [
  { key: 'claude', label: 'Claude Code' },
  { key: 'codex', label: 'Codex' },
  { key: 'gemini', label: 'Gemini CLI' },
  { key: 'opencode', label: 'OpenCode' },
  { key: 'cursor', label: 'Cursor' },
  { key: 'copilot', label: 'Copilot' },
  { key: 'openclaw', label: 'OpenClaw' },
  { key: 'mcp', label: 'MCP' },
];

/**
 * Editorial Marketplace Campaign Spotlight:
 * Cobalt-carbon hero banner + real attached OpenClaw campaign artwork + ecosystem strip.
 */
export function MarketplaceSpotlight({
  locale,
  officialCount,
  liveItems,
  onOpenOfficial,
  onOpenClawHub,
  onOpenTerminalAgents,
  onInspectSkill,
}: {
  locale: Locale;
  officialCount: number;
  liveItems: ClawHubItem[];
  onOpenOfficial: () => void;
  onOpenClawHub: () => void;
  onOpenTerminalAgents: () => void;
  onInspectSkill: (item: ClawHubItem) => void;
}) {
  const previewIcons = liveItems.slice(0, 6);

  return (
    <section className="space-y-4">
      {/* Full-width Hero Announcement Banner with Electric Cobalt Accent Rail */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0B0B10] min-h-[272px] flex flex-col justify-between p-6 sm:p-8 lg:p-9">
        <img
          src={openclawPromoCampaign}
          alt="OpenClaw Marketplace"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-75"
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${
            locale === 'ar'
              ? 'bg-gradient-to-l from-[#060609] via-[#060609]/88 to-[#060609]/30'
              : 'bg-gradient-to-r from-[#060609] via-[#060609]/88 to-[#060609]/30'
          }`}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_50%_60%_at_0%_0%,rgba(37,99,235,0.22),transparent_65%)]"
        />
        <div aria-hidden="true" className="axoz-pixel-rail pointer-events-none absolute inset-x-0 top-0 h-[3px]" />

        <div className="relative z-10 max-w-2xl">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <AxozLogoAnimated size={24} />
              <span className="text-xs font-semibold text-[#F4F4F6]">Axoz Hub</span>
            </div>
            <span aria-hidden="true" className="text-[#525263]">×</span>
            <div className="flex items-center gap-1.5">
              <OpenClawMark className="h-5 w-5" />
              <span className="text-xs font-semibold text-[#FB923C]">OpenClaw ClawHub</span>
            </div>
          </div>

          <h1
            className={`mt-4 text-2xl font-bold text-[#F4F4F6] sm:text-[36px] sm:leading-[1.14] [text-wrap:balance] ${
              locale === 'ar' ? 'tracking-normal' : 'tracking-[-0.03em]'
            }`}
          >
            {locale === 'ar'
              ? 'سوق OpenClaw الرسمي بالكامل داخل Axoz Hub'
              : 'The full OpenClaw marketplace inside Axoz Hub'}
          </h1>

          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-[#D4D4DD]">
            {locale === 'ar'
              ? 'استورد المهارات وخوادم MCP والإضافات ووكلاء الطرفية مباشرةً مع تحكم كامل في الصلاحيات وعزل تلقائي لكل إضافة مجتمعية.'
              : 'Browse and import live skills, MCP servers, plugins, and ACP terminal agents with built-in permission policies and automatic sandbox defaults.'}
          </p>
        </div>

        {/* Actions + Live Registry Icon Dock */}
        <div className="relative z-10 mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.1] pt-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenClawHub}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-[#2563EB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#3B82F6]"
            >
              <OpenClawMark className="h-4 w-4" monochrome />
              <span>{locale === 'ar' ? 'استكشاف سوق OpenClaw' : 'Explore OpenClaw Hub'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenOfficial}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-white/[0.18] bg-[#0F0F15]/85 px-4 text-xs font-semibold text-[#F4F4F6] backdrop-blur-md transition-colors hover:border-[#3B82F6]/50"
            >
              <ShieldCheck className="h-4 w-4 text-[#10B981]" />
              <span>
                {locale === 'ar'
                  ? `تكاملات Axoz الرسمية (${officialCount})`
                  : `Axoz Official (${officialCount})`}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto">
            {previewIcons.map((skill) => (
              <RegistryIconTile
                key={skill.id}
                item={skill}
                onClick={() => onInspectSkill(skill)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Campaign Promo Row — User's Attached Editorial Visuals */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* OpenClaw × Gemini Campaign Card */}
        <button
          type="button"
          onClick={onOpenTerminalAgents}
          className="group relative flex min-h-[196px] flex-col justify-end overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0B0B10] p-5 text-start transition-colors hover:border-[#3B82F6]/55 lg:col-span-7"
        >
          <img
            src="/assets/aistudio/image_c5cc879b.png"
            alt="OpenClaw × Gemini — Terminal Agents"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 ${
              locale === 'ar'
                ? 'bg-gradient-to-l from-[#060609]/95 via-[#060609]/72 to-transparent'
                : 'bg-gradient-to-r from-[#060609]/95 via-[#060609]/72 to-transparent'
            }`}
          />
          <div className="relative z-10 max-w-md">
            <div className="flex items-center gap-2 text-[11px] font-semibold">
              <OpenClawMark className="h-4 w-4" />
              <span className="text-[#FB923C]">OpenClaw</span>
              <span className="text-[#71717F]">×</span>
              <AgentLogo harness="gemini" className="h-3.5 w-3.5" />
              <span className="text-[#93C5FD]">Gemini CLI</span>
            </div>
            <h2 className="mt-2 text-lg font-bold leading-snug text-[#F4F4F6]">
              {locale === 'ar'
                ? 'وكلاء الطرفية — كل الوكلاء في جسر واحد'
                : 'Terminal Agents — one governed ACP bridge'}
            </h2>
            <span className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#60A5FA] group-hover:text-white">
              <span>{locale === 'ar' ? 'فتح قسم وكلاء الطرفية' : 'Open Terminal Agents'}</span>
              <ArrowRight className={`h-3.5 w-3.5 ${locale === 'ar' ? 'rotate-180' : ''}`} />
            </span>
          </div>
        </button>

        {/* OpenClaw Discord Community Promo Card */}
        <a
          href="https://discord.com/invite/clawd"
          target="_blank"
          rel="noopener noreferrer"
          className="group relative flex min-h-[196px] flex-col justify-end overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0B0B10] p-5 text-start transition-colors hover:border-[#F97316]/50 lg:col-span-5"
        >
          <img
            src="/assets/aistudio/image_195080e9.png"
            alt="OpenClaw Community on Discord"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060609] via-[#060609]/80 to-transparent"
          />
          <div className="relative z-10">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#FB923C]">
              <MessageCircle className="h-3.5 w-3.5" />
              <span>{locale === 'ar' ? 'مجتمع OpenClaw' : 'OpenClaw Community'}</span>
            </div>
            <h2 className="mt-1.5 text-base font-bold text-[#F4F4F6]">
              {locale === 'ar' ? 'انضم إلى المطورين على Discord' : 'Pull up a chair on Discord'}
            </h2>
            <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#D4D4DD] group-hover:text-white">
              <span>{locale === 'ar' ? 'دخول المجتمع' : 'Join Discord'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </a>
      </div>

      {/* Slim Monochrome Compatible Agents Bar + Official Guarantee */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#0E0E13] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="text-[11px] font-medium text-[#71717F]">
            {locale === 'ar' ? 'متوافق مع' : 'Works with'}
          </span>
          {ECOSYSTEM_AGENTS.map((a) => (
            <button
              key={a.key}
              type="button"
              onClick={onOpenTerminalAgents}
              className="inline-flex items-center gap-1.5 text-[#A1A1AE] transition-colors hover:text-[#F4F4F6]"
            >
              <AgentLogo harness={a.key} className="h-4 w-4" monochrome />
              <span className="text-xs font-medium">{a.label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onOpenOfficial}
          className="relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-[#10B981] hover:text-white"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>{locale === 'ar' ? 'تكاملات رسمية معزولة' : 'Audited Official'}</span>
          <ArrowRight className={`h-3.5 w-3.5 ${locale === 'ar' ? 'rotate-180' : ''}`} />
        </button>
      </div>
    </section>
  );
}
