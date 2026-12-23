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
  'from-[#1B1714] to-[#141416] border-[#C84B31]/25 text-[#DC5B40]',
  'from-[#101A17] to-[#141416] border-[#5C9E82]/25 text-[#6EB094]',
  'from-[#19191E] to-[#141416] border-[#EAE6DD]/[0.12] text-[#C5C0B6]',
  'from-[#1A1612] to-[#141416] border-[#C98F3A]/25 text-[#D4A04A]',
  'from-[#17171B] to-[#141416] border-[#EAE6DD]/[0.12] text-[#D4CFC4]',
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
      <div className={`${sizeClass} shrink-0 overflow-hidden rounded-xl border border-[#EAE6DD]/[0.09] bg-[#19191C] p-1`}>
        <div className="relative h-full w-full overflow-hidden rounded-[8px] bg-[#101012]">
          <img
            src={item.iconUrl}
            alt={item.displayName}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover opacity-85 grayscale-[22%] brightness-[0.94] contrast-[1.04] transition-all duration-200 group-hover:opacity-100 group-hover:grayscale-0 group-hover:brightness-100"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[8px] ring-1 ring-inset ring-black/20"
          />
        </div>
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
        className="group flex cursor-pointer items-center justify-between gap-4 border-b border-[#EAE6DD]/[0.06] px-4 py-3.5 transition-colors last:border-b-0 hover:bg-[#EAE6DD]/[0.025]"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#5C9E82]/25 bg-gradient-to-br from-[#0E1D18] to-[#141416] text-[#5C9E82]">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h3 className="truncate text-[13.5px] font-semibold text-[#EAE6DD] group-hover:text-white">
                {item.displayName[locale]}
              </h3>
              <span className="text-[11px] font-medium text-[#5C9E82]">
                {locale === 'ar' ? 'موثّق من Axoz' : 'Verified by Axoz'}
              </span>
              <span aria-hidden="true" className="text-[#595650]">·</span>
              <span className="text-[11px] text-[#75716A]">{KIND_LABEL[item.kind][locale]}</span>
              <span aria-hidden="true" className="text-[#595650]">·</span>
              <span dir="ltr" className="font-mono text-[11px] text-[#75716A]">v{item.version}</span>
            </div>
            <p className="mt-0.5 line-clamp-1 text-xs text-[#9E9A92]">{item.summary[locale]}</p>
          </div>
        </div>

        <div className="shrink-0">
          {item.status === 'phase2' ? (
            <span className="text-[11px] text-[#75716A]">
              {locale === 'ar' ? 'المرحلة 2' : 'Phase 2'}
            </span>
          ) : installed ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5C9E82]">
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
              className="h-8 whitespace-nowrap rounded-lg bg-[#EAE6DD] px-3 text-xs font-semibold text-[#09090B] hover:bg-white"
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
      className="axoz-card-surface group flex h-full cursor-pointer flex-col justify-between rounded-xl p-5"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#5C9E82]/25 bg-gradient-to-br from-[#0F1E19] to-[#19191C] text-[#5C9E82]">
            <Icon className="h-5 w-5" />
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5C9E82]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{locale === 'ar' ? 'موثّق من Axoz' : 'Verified by Axoz'}</span>
          </div>
        </div>

        <h3 className="mt-4 text-[15px] font-semibold leading-snug text-[#EAE6DD] group-hover:text-white">
          {item.displayName[locale]}
        </h3>

        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-[#75716A]">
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

        <p className="mt-3 line-clamp-2 text-[12.5px] leading-relaxed text-[#9E9A92]">
          {item.summary[locale]}
        </p>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#EAE6DD]/[0.06] pt-3.5">
        <span className="text-[11px] text-[#75716A]">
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
            className="h-8 whitespace-nowrap rounded-lg border border-[#EAE6DD]/[0.12] px-3 text-xs font-medium text-[#9E9A92] transition-colors hover:border-[#EAE6DD]/[0.24] hover:text-[#EAE6DD]"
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
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#5C9E82]/35 bg-[#5C9E82]/10 px-3 text-xs font-semibold text-[#5C9E82]"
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
            className="h-8 whitespace-nowrap rounded-lg bg-[#EAE6DD] px-3.5 text-xs font-semibold text-[#09090B] transition-colors hover:bg-white"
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
        className="group flex cursor-pointer items-center justify-between gap-4 border-b border-[#EAE6DD]/[0.06] px-4 py-3.5 transition-colors last:border-b-0 hover:bg-[#EAE6DD]/[0.025]"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <RegistryVisualTile item={item} sizeClass="h-11 w-11" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h3 className="truncate text-[13.5px] font-semibold text-[#EAE6DD] group-hover:text-white">
                {item.displayName}
              </h3>
              <span dir="ltr" className="text-[11px] text-[#75716A]">@{item.ownerHandle}</span>
              <span aria-hidden="true" className="text-[#595650]">·</span>
              <span className="text-[11px] text-[#75716A]">{KIND_LABEL[item.kind][locale]}</span>
              <span aria-hidden="true" className="text-[#595650]">·</span>
              <span dir="ltr" className="font-mono text-[11px] text-[#75716A]">
                {formatCompact(item.stats.downloads)} dl
              </span>
            </div>
            <p className="mt-0.5 line-clamp-1 text-xs text-[#9E9A92]">
              {item.summary || (locale === 'ar' ? 'مدرج في ClawHub.' : 'Listed on ClawHub.')}
            </p>
          </div>
        </div>

        <div className="shrink-0">
          {installed ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5C9E82]">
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
              className="h-8 whitespace-nowrap rounded-lg border border-[#C84B31]/35 bg-[#C84B31]/10 px-3 text-xs font-semibold text-[#DC5B40] hover:bg-[#C84B31]/20"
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
      className="axoz-card-surface group flex h-full cursor-pointer flex-col justify-between rounded-xl p-5"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <RegistryVisualTile item={item} sizeClass="h-12 w-12" />

          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#DC5B40]">
            <OpenClawMark className="h-3.5 w-3.5" />
            <span>{KIND_LABEL[item.kind][locale]}</span>
          </span>
        </div>

        <h3 className="mt-4 line-clamp-1 text-[15px] font-semibold text-[#EAE6DD] group-hover:text-white">
          {item.displayName}
        </h3>

        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-[#75716A]">
          <span dir="ltr" className="truncate max-w-[130px]">@{item.ownerHandle}</span>
          <span aria-hidden="true">·</span>
          <span dir="ltr" className="font-mono">v{item.version}</span>
        </div>

        <p className="mt-3 line-clamp-2 text-[12.5px] leading-relaxed text-[#9E9A92]">
          {item.summary || (locale === 'ar' ? 'مهارة أو أداة متاحة عبر ClawHub.' : 'Tool or skill available via ClawHub.')}
        </p>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#EAE6DD]/[0.06] pt-3.5">
        <div dir="ltr" className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-[#75716A]">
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
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#5C9E82]/35 bg-[#5C9E82]/10 px-3 text-xs font-semibold text-[#5C9E82]"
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
            className="h-8 whitespace-nowrap rounded-lg border border-[#C84B31]/35 bg-[#C84B31]/10 px-3.5 text-xs font-semibold text-[#DC5B40] transition-colors hover:bg-[#C84B31]/20 hover:text-white"
          >
            {locale === 'ar' ? 'استيراد' : 'Import'}
          </button>
        )}
      </div>
    </article>
  );
}
