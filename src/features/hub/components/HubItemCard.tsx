import React, { useState } from 'react';
import {
  Blocks,
  Bot,
  Check,
  Database,
  Download,
  Globe,
  MessageSquare,
  Package,
  Plug,
  Server,
  Shield,
  ShieldCheck,
  Star,
  Terminal,
  Workflow,
  Zap,
} from 'lucide-react';
import {
  KIND_LABEL,
  type ClawHubItem,
  type HubKind,
  type LayoutMode,
  type Locale,
  type OfficialIntegration,
} from '../types';
import { OpenClawMark } from './BrandMarks';

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function getKindIcon(kind: HubKind, category?: string, slug = '') {
  const hay = `${category || ''} ${slug}`.toLowerCase();
  if (hay.includes('security') || hay.includes('vetter') || hay.includes('audit')) return Shield;
  if (hay.includes('data') || hay.includes('sql') || hay.includes('db') || hay.includes('memory')) return Database;
  if (hay.includes('web') || hay.includes('browser') || hay.includes('search') || hay.includes('http')) return Globe;
  if (hay.includes('shell') || hay.includes('cli') || hay.includes('code') || hay.includes('terminal')) return Terminal;
  if (hay.includes('commerce') || hay.includes('shop') || hay.includes('order')) return Package;
  if (hay.includes('automation') || hay.includes('workflow')) return Workflow;
  if (hay.includes('fast') || hay.includes('auto')) return Zap;
  if (kind === 'channel') return MessageSquare;
  if (kind === 'mcp-server') return Server;
  if (kind === 'skill') return Bot;
  if (kind === 'plugin') return Blocks;
  return Plug;
}

const FALLBACK_PALETTES = [
  'from-[#1C1A17] to-[#111114] border-[#F97316]/25 text-[#FB923C]',
  'from-[#111A18] to-[#111114] border-[#10B981]/25 text-[#34D399]',
  'from-[#14171D] to-[#111114] border-[#3B82F6]/25 text-[#60A5FA]',
  'from-[#1A1713] to-[#111114] border-[#F59E0B]/25 text-[#FBBF24]',
  'from-[#18181B] to-[#111114] border-white/[0.14] text-[#E4E4E7]',
];

function hashIndex(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) h = (h * 31 + input.charCodeAt(i)) | 0;
  return Math.abs(h) % FALLBACK_PALETTES.length;
}

/**
 * Larger mandatory visual tile (48x48 on grid, 44x44 on list) for every
 * skill, MCP server, and plugin — loads real registry/owner icons first and
 * falls back seamlessly to rich deterministic domain artwork.
 */
function RegistryVisualTile({
  item,
  sizeClass,
}: {
  item: ClawHubItem;
  sizeClass: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const Icon = getKindIcon(item.kind, item.categories[0], item.slug);
  const palette = FALLBACK_PALETTES[hashIndex(item.slug || item.id)];

  if (item.iconUrl && !imgFailed) {
    return (
      <div className={`${sizeClass} shrink-0 overflow-hidden rounded-xl border border-white/[0.12] bg-[#18181D]`}>
        <img
          src={item.iconUrl}
          alt={item.displayName}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br ${palette}`}
    >
      <Icon className="h-5 w-5" />
    </div>
  );
}

export function OfficialItemCard({
  item,
  locale,
  installed,
  layout = 'grid',
  onInspect,
  onInstall,
}: {
  item: OfficialIntegration;
  locale: Locale;
  installed: boolean;
  layout?: LayoutMode;
  onInspect: () => void;
  onInstall: () => void;
}) {
  const Icon = getKindIcon(item.kind, item.category, item.slug);
  const readOnly = !item.scopes.some((s) => /write|send|admin/i.test(s));

  if (layout === 'list') {
    return (
      <article
        onClick={onInspect}
        className="group flex cursor-pointer items-center justify-between gap-4 border-b border-white/[0.06] px-4 py-3.5 transition-colors last:border-b-0 hover:bg-white/[0.025]"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#10B981]/25 bg-gradient-to-br from-[#0E1D18] to-[#111114] text-[#10B981]">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h3 className="truncate text-[13.5px] font-semibold text-[#F4F4F5] group-hover:text-white">
                {item.displayName[locale]}
              </h3>
              <span className="text-[11px] font-medium text-[#10B981]">
                {locale === 'ar' ? 'رسمي' : 'Official'}
              </span>
              <span aria-hidden="true" className="text-[#52525B]">·</span>
              <span className="text-[11px] text-[#71717A]">{KIND_LABEL[item.kind][locale]}</span>
              <span aria-hidden="true" className="text-[#52525B]">·</span>
              <span dir="ltr" className="font-mono text-[11px] text-[#71717A]">v{item.version}</span>
            </div>
            <p className="mt-0.5 line-clamp-1 text-xs text-[#A1A1AA]">{item.summary[locale]}</p>
          </div>
        </div>

        <div className="shrink-0">
          {item.status === 'phase2' ? (
            <span className="text-[11px] text-[#71717A]">
              {locale === 'ar' ? 'المرحلة 2' : 'Phase 2'}
            </span>
          ) : installed ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#10B981]">
              <Check className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'مفعّل' : 'Installed'}
            </span>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInstall();
              }}
              className="h-8 whitespace-nowrap rounded-lg bg-[#F4F4F5] px-3 text-xs font-semibold text-[#09090B] hover:bg-white"
            >
              {locale === 'ar' ? 'تثبيت' : 'Install'}
            </button>
          )}
        </div>
      </article>
    );
  }

  return (
    <article
      onClick={onInspect}
      className="group flex h-full cursor-pointer flex-col justify-between rounded-xl border border-white/[0.08] bg-[#101015] p-5 transition-colors duration-150 hover:border-[#3B82F6]/45 hover:bg-[#13141C]"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#10B981]/25 bg-gradient-to-br from-[#0F1E19] to-[#141418] text-[#10B981]">
            <Icon className="h-5 w-5" />
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#10B981]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{locale === 'ar' ? 'Axoz رسمي' : 'Official'}</span>
          </div>
        </div>

        <h3 className="mt-4 text-[15px] font-semibold leading-snug text-[#F4F4F5] group-hover:text-white">
          {item.displayName[locale]}
        </h3>

        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-[#71717A]">
          <span>{KIND_LABEL[item.kind][locale]}</span>
          <span aria-hidden="true">·</span>
          <span dir="ltr" className="font-mono">v{item.version}</span>
          <span aria-hidden="true">·</span>
          <span>
            {readOnly
              ? locale === 'ar' ? 'قراءة فقط' : 'Read-only'
              : locale === 'ar' ? 'قراءة وكتابة' : 'Read & write'}
          </span>
        </div>

        <p className="mt-3 line-clamp-2 text-[12.5px] leading-relaxed text-[#A1A1AA]">
          {item.summary[locale]}
        </p>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3.5">
        <span className="text-[11px] text-[#71717A]">
          {item.status === 'phase2'
            ? locale === 'ar' ? 'المرحلة 2 · قريباً' : 'Phase 2 · Planned'
            : locale === 'ar' ? 'موثّق وجاهز' : 'Audited · ready'}
        </span>

        {item.status === 'phase2' ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInspect();
            }}
            className="h-8 whitespace-nowrap rounded-lg border border-white/[0.12] px-3 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-white/[0.24] hover:text-[#F4F4F5]"
          >
            {locale === 'ar' ? 'التفاصيل' : 'Details'}
          </button>
        ) : installed ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInspect();
            }}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3 text-xs font-semibold text-[#10B981]"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{locale === 'ar' ? 'مفعّل' : 'Installed'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInstall();
            }}
            className="h-8 whitespace-nowrap rounded-lg bg-[#F4F4F5] px-3.5 text-xs font-semibold text-[#09090B] transition-colors hover:bg-white"
          >
            {locale === 'ar' ? 'تثبيت' : 'Install'}
          </button>
        )}
      </div>
    </article>
  );
}

export function ClawHubItemCard({
  item,
  locale,
  installed,
  layout = 'grid',
  onInspect,
  onImport,
}: {
  item: ClawHubItem;
  locale: Locale;
  installed: boolean;
  layout?: LayoutMode;
  onInspect: () => void;
  onImport: () => void;
}) {
  if (layout === 'list') {
    return (
      <article
        onClick={onInspect}
        className="group flex cursor-pointer items-center justify-between gap-4 border-b border-white/[0.06] px-4 py-3.5 transition-colors last:border-b-0 hover:bg-white/[0.025]"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <RegistryVisualTile item={item} sizeClass="h-11 w-11" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h3 className="truncate text-[13.5px] font-semibold text-[#F4F4F5] group-hover:text-white">
                {item.displayName}
              </h3>
              <span dir="ltr" className="text-[11px] text-[#71717A]">@{item.ownerHandle}</span>
              <span aria-hidden="true" className="text-[#52525B]">·</span>
              <span className="text-[11px] text-[#71717A]">{KIND_LABEL[item.kind][locale]}</span>
              <span aria-hidden="true" className="text-[#52525B]">·</span>
              <span dir="ltr" className="font-mono text-[11px] text-[#71717A]">
                {formatCompact(item.stats.downloads)} dl
              </span>
            </div>
            <p className="mt-0.5 line-clamp-1 text-xs text-[#A1A1AA]">
              {item.summary || (locale === 'ar' ? 'مدرج في سجل OpenClaw ClawHub الرسمي.' : 'Listed on OpenClaw ClawHub.')}
            </p>
          </div>
        </div>

        <div className="shrink-0">
          {installed ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#10B981]">
              <Check className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'مستورد' : 'Imported'}
            </span>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onImport();
              }}
              className="h-8 whitespace-nowrap rounded-lg border border-[#F97316]/35 bg-[#F97316]/10 px-3 text-xs font-semibold text-[#FB923C] hover:bg-[#F97316]/20"
            >
              {locale === 'ar' ? 'استيراد' : 'Import'}
            </button>
          )}
        </div>
      </article>
    );
  }

  return (
    <article
      onClick={onInspect}
      className="group flex h-full cursor-pointer flex-col justify-between rounded-xl border border-white/[0.08] bg-[#111114] p-5 transition-colors duration-150 hover:border-[#F97316]/35 hover:bg-[#151519]"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <RegistryVisualTile item={item} sizeClass="h-12 w-12" />

          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#FB923C]">
            <OpenClawMark className="h-3.5 w-3.5" />
            <span>{KIND_LABEL[item.kind][locale]}</span>
          </span>
        </div>

        <h3 className="mt-4 line-clamp-1 text-[15px] font-semibold text-[#F4F4F5] group-hover:text-white">
          {item.displayName}
        </h3>

        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-[#71717A]">
          <span dir="ltr" className="truncate max-w-[130px]">@{item.ownerHandle}</span>
          <span aria-hidden="true">·</span>
          <span dir="ltr" className="font-mono">v{item.version}</span>
        </div>

        <p className="mt-3 line-clamp-2 text-[12.5px] leading-relaxed text-[#A1A1AA]">
          {item.summary || (locale === 'ar' ? 'مهارة أو إضافة مستوردة من سجل OpenClaw الرسمي.' : 'Listed on the official OpenClaw ClawHub registry.')}
        </p>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3.5">
        <div dir="ltr" className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-[#71717A]">
          <span className="inline-flex items-center gap-1" title="Downloads">
            <Download className="h-3 w-3" />
            {formatCompact(item.stats.downloads)}
          </span>
          <span className="inline-flex items-center gap-1" title="Stars">
            <Star className="h-3 w-3" />
            {formatCompact(item.stats.stars)}
          </span>
        </div>

        {installed ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInspect();
            }}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3 text-xs font-semibold text-[#10B981]"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{locale === 'ar' ? 'مستورد' : 'Imported'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onImport();
            }}
            className="h-8 whitespace-nowrap rounded-lg border border-[#F97316]/35 bg-[#F97316]/10 px-3.5 text-xs font-semibold text-[#FB923C] transition-colors hover:bg-[#F97316]/20 hover:text-white"
          >
            {locale === 'ar' ? 'استيراد' : 'Import'}
          </button>
        )}
      </div>
    </article>
  );
}
