import React from 'react';
import {
  Blocks,
  Compass,
  PackageCheck,
  Plus,
  Server,
  Settings2,
  ShieldCheck,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';
import {
  getCategoryLabel,
  type HubCategory,
  type HubView,
  type LiveCategoryEntry,
  type Locale,
} from '../types';
import { AxozLogoAnimated, OpenClawMark } from './BrandMarks';

interface HubSidebarProps {
  locale: Locale;
  view: HubView;
  category: HubCategory;
  liveCategories: LiveCategoryEntry[];
  installedCount: number;
  officialCount: number;
  terminalAgentsCount: number;
  mobileOpen: boolean;
  onSelectView: (view: HubView) => void;
  onSelectCategory: (category: HubCategory) => void;
  onOpenImport: () => void;
  onCloseMobile: () => void;
}

export function HubSidebar({
  locale,
  view,
  category,
  liveCategories,
  installedCount,
  officialCount,
  terminalAgentsCount,
  mobileOpen,
  onSelectView,
  onSelectCategory,
  onOpenImport,
  onCloseMobile,
}: HubSidebarProps) {
  const navGroups: Array<{
    title?: { en: string; ar: string };
    items: Array<{
      id: HubView;
      label: { en: string; ar: string };
      renderIcon: (active: boolean) => React.ReactNode;
      count?: number;
    }>;
  }> = [
    {
      items: [
        {
          id: 'explore',
          label: { en: 'Explore All', ar: 'استكشف الكل' },
          renderIcon: (active) => (
            <Compass className={`h-4 w-4 shrink-0 ${active ? 'text-[#F4F4F5]' : 'text-[#71717A]'}`} />
          ),
        },
        {
          id: 'official',
          label: { en: 'Axoz Official', ar: 'تكاملات Axoz الرسمية' },
          renderIcon: (active) => (
            <ShieldCheck className={`h-4 w-4 shrink-0 ${active ? 'text-[#10B981]' : 'text-[#71717A]'}`} />
          ),
          count: officialCount,
        },
      ],
    },
    {
      title: { en: 'OpenClaw Registry', ar: 'سجل OpenClaw' },
      items: [
        {
          id: 'clawhub-skills',
          label: { en: 'Skills', ar: 'المهارات' },
          renderIcon: (active) => (
            <OpenClawMark className="h-4 w-4 shrink-0" monochrome={!active} />
          ),
        },
        {
          id: 'mcp-servers',
          label: { en: 'MCP Servers', ar: 'خوادم MCP' },
          renderIcon: (active) => (
            <Server className={`h-4 w-4 shrink-0 ${active ? 'text-[#FB923C]' : 'text-[#71717A]'}`} />
          ),
        },
        {
          id: 'plugins',
          label: { en: 'Plugins', ar: 'الإضافات' },
          renderIcon: (active) => (
            <Blocks className={`h-4 w-4 shrink-0 ${active ? 'text-[#FB923C]' : 'text-[#71717A]'}`} />
          ),
        },
        {
          id: 'terminal-agents',
          label: { en: 'Terminal Agents', ar: 'وكلاء الطرفية' },
          renderIcon: (active) => (
            <Terminal className={`h-4 w-4 shrink-0 ${active ? 'text-[#60A5FA]' : 'text-[#71717A]'}`} />
          ),
          count: terminalAgentsCount,
        },
      ],
    },
    {
      title: { en: 'Workspace', ar: 'مساحة العمل' },
      items: [
        {
          id: 'apps',
          label: { en: 'Axoz Apps', ar: 'تطبيقات Axoz' },
          renderIcon: (active) => (
            <Smartphone className={`h-4 w-4 shrink-0 ${active ? 'text-[#10B981]' : 'text-[#71717A]'}`} />
          ),
        },
        {
          id: 'installed',
          label: { en: 'Installed', ar: 'المثبتة لدي' },
          renderIcon: (active) => (
            <PackageCheck className={`h-4 w-4 shrink-0 ${active ? 'text-[#F4F4F5]' : 'text-[#71717A]'}`} />
          ),
          count: installedCount,
        },
        {
          id: 'settings',
          label: { en: 'Settings & Access', ar: 'الإعدادات والصلاحيات' },
          renderIcon: (active) => (
            <Settings2 className={`h-4 w-4 shrink-0 ${active ? 'text-[#10B981]' : 'text-[#71717A]'}`} />
          ),
        },
      ],
    },
  ];

  const totalLiveItems = liveCategories.reduce((sum, c) => sum + c.total, 0);

  const content = (
    <div className="flex h-full flex-col bg-[#0A0A0E]">
      {/* Brand Header with transparent animated Axoz logo */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.07] px-5">
        <button
          type="button"
          onClick={() => {
            onSelectView('explore');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-start"
        >
          <AxozLogoAnimated size={28} />
          <span
            className={`text-[15px] font-bold text-[#F4F4F5] whitespace-nowrap ${
              locale === 'ar' ? 'tracking-normal' : 'tracking-[-0.02em]'
            }`}
          >
            Axoz Hub
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label={locale === 'ar' ? 'إغلاق القائمة' : 'Close sidebar'}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#71717A] hover:bg-white/[0.05] hover:text-[#F4F4F5] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="axoz-hub-scroll flex-1 overflow-y-auto px-3 py-4">
        <nav aria-label={locale === 'ar' ? 'التنقل الرئيسي' : 'Primary navigation'} className="space-y-4">
          {navGroups.map((group, gIdx) => (
            <div key={gIdx} className={gIdx > 0 ? 'border-t border-white/[0.06] pt-3.5' : ''}>
              {group.title && (
                <div className="mb-1.5 px-3 text-[11px] font-medium text-[#71717A]">
                  {group.title[locale]}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = view === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectView(item.id);
                        onCloseMobile();
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors duration-150 ${
                        active
                          ? 'border border-[#2563EB]/35 bg-[#2563EB]/15 text-[#F4F4F6]'
                          : 'border border-transparent text-[#A1A1AE] hover:bg-white/[0.04] hover:text-[#F4F4F6]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        {item.renderIcon(active)}
                        <span className="truncate">{item.label[locale]}</span>
                      </span>
                      {typeof item.count === 'number' && (
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            active ? 'text-[#F4F4F5]' : 'text-[#71717A]'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Live Synced Categories Filter (Official + OpenClaw ClawHub) */}
        <div className="mt-5 border-t border-white/[0.07] pt-4">
          <div className="mb-2 flex items-center justify-between px-3 text-[11px] font-medium text-[#71717A]">
            <span>{locale === 'ar' ? 'تصنيفات السوق الحية' : 'Live Categories'}</span>
            {totalLiveItems > 0 && (
              <span className="font-mono tabular-nums text-[#52525B]">{totalLiveItems}</span>
            )}
          </div>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onSelectCategory('all');
                onCloseMobile();
              }}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-start text-[12px] font-medium transition-colors ${
                category === 'all'
                  ? 'bg-white/[0.06] text-[#F4F4F5]'
                  : 'text-[#71717A] hover:bg-white/[0.03] hover:text-[#D4D4D8]'
              }`}
            >
              <span>{locale === 'ar' ? 'جميع التصنيفات' : 'All categories'}</span>
            </button>
            {liveCategories.slice(0, 12).map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat.id);
                    onCloseMobile();
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-start text-[12px] font-medium transition-colors ${
                    active
                      ? 'bg-white/[0.06] text-[#F4F4F5]'
                      : 'text-[#71717A] hover:bg-white/[0.03] hover:text-[#D4D4D8]'
                  }`}
                >
                  <span className="truncate">{getCategoryLabel(cat.id, locale)}</span>
                  <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-[#52525B]">
                    {cat.total}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Import Action */}
      <div className="shrink-0 border-t border-white/[0.07] p-3">
        <button
          type="button"
          onClick={() => {
            onOpenImport();
            onCloseMobile();
          }}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#2563EB]/35 bg-[#101320] px-3 text-xs font-semibold text-[#F4F4F6] transition-colors hover:border-[#3B82F6]/65 hover:bg-[#151B30]"
        >
          <Plus className="h-3.5 w-3.5 text-[#60A5FA]" />
          <span>{locale === 'ar' ? 'استيراد Manifest أو رابط' : 'Import Manifest / URL'}</span>
        </button>
        <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-[#71717A]">
          <OpenClawMark className="h-3.5 w-3.5" monochrome />
          <span>
            {locale === 'ar' ? 'متزامن مع OpenClaw ClawHub' : 'Synced with ClawHub'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden h-full w-[256px] shrink-0 border-e border-white/[0.08] lg:block">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={onCloseMobile} />
          <aside className="relative z-10 h-full w-[268px] border-e border-white/[0.1] shadow-2xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
