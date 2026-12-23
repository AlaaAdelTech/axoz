import React from 'react';
import { motion } from 'framer-motion';
import {
  Blocks,
  BookOpen,
  Compass,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Server,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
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
  hiddenCategories: string[];
  installedCount: number;
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onSelectView: (view: HubView) => void;
  onSelectCategory: (category: HubCategory) => void;
  onOpenFilterOptions: () => void;
  onOpenImport: () => void;
  onCloseMobile: () => void;
}

export function HubSidebar({
  locale,
  view,
  category,
  liveCategories,
  hiddenCategories,
  installedCount,
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onSelectView,
  onSelectCategory,
  onOpenFilterOptions,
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
            <Compass className={`h-4 w-4 shrink-0 ${active ? 'text-[#EAE6DD]' : 'text-[#6F6C66]'}`} />
          ),
        },
        {
          id: 'official',
          label: { en: 'Verified by Axoz', ar: 'موثّق من Axoz' },
          renderIcon: (active) => (
            <ShieldCheck className={`h-4 w-4 shrink-0 ${active ? 'text-[#5C9E82]' : 'text-[#6F6C66]'}`} />
          ),
        },
      ],
    },
    {
      title: { en: 'ClawHub', ar: 'ClawHub' },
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
          label: { en: 'MCP Connectors', ar: 'أدوات الربط (MCP)' },
          renderIcon: (active) => (
            <Server className={`h-4 w-4 shrink-0 ${active ? 'text-[#C84B31]' : 'text-[#6F6C66]'}`} />
          ),
        },
        {
          id: 'plugins',
          label: { en: 'Plugins', ar: 'الإضافات' },
          renderIcon: (active) => (
            <Blocks className={`h-4 w-4 shrink-0 ${active ? 'text-[#C84B31]' : 'text-[#6F6C66]'}`} />
          ),
        },
        {
          id: 'docs',
          label: { en: 'Docs', ar: 'التوثيق (Docs)' },
          renderIcon: (active) => (
            <BookOpen className={`h-4 w-4 shrink-0 ${active ? 'text-[#EAE6DD]' : 'text-[#6F6C66]'}`} />
          ),
        },
      ],
    },
    {
      title: { en: 'My Add-ons', ar: 'إضافاتي' },
      items: [
        {
          id: 'apps',
          label: { en: 'System Apps', ar: 'تطبيقات النظام' },
          renderIcon: (active) => (
            <Smartphone className={`h-4 w-4 shrink-0 ${active ? 'text-[#5C9E82]' : 'text-[#6F6C66]'}`} />
          ),
        },
        {
          id: 'installed',
          label: { en: 'Active Library', ar: 'المفعّلة لدي' },
          renderIcon: (active) => (
            <PackageCheck className={`h-4 w-4 shrink-0 ${active ? 'text-[#EAE6DD]' : 'text-[#6F6C66]'}`} />
          ),
          count: installedCount,
        },
        {
          id: 'settings',
          label: { en: 'Settings & Access', ar: 'الإعدادات والصلاحيات' },
          renderIcon: (active) => (
            <Settings2 className={`h-4 w-4 shrink-0 ${active ? 'text-[#EAE6DD]' : 'text-[#6F6C66]'}`} />
          ),
        },
      ],
    },
  ];

  const visibleCategories = liveCategories.filter((c) => !hiddenCategories.includes(c.id));
  const totalLiveItems = liveCategories.reduce((sum, c) => sum + c.total, 0);

  const renderInner = (isCompact: boolean) => (
    <div className="flex h-full flex-col bg-[#101012]">
      {/* Brand Header + Collapse Toggle */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-[#EAE6DD]/[0.075] ${
          isCompact ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {!isCompact && (
          <button
            type="button"
            onClick={() => {
              onSelectView('explore');
              onCloseMobile();
            }}
            className="flex min-w-0 items-center gap-2.5 text-start"
          >
            <AxozLogoAnimated size={26} />
            <span
              className={`truncate text-[15px] font-bold text-[#EAE6DD] ${
                locale === 'ar' ? 'tracking-normal' : 'tracking-[-0.02em]'
              }`}
            >
              Axoz Hub
            </span>
          </button>
        )}

        {/* Desktop Collapse / Expand Button */}
        <button
          type="button"
          onClick={onToggleCollapse}
          title={
            isCompact
              ? locale === 'ar' ? 'توسيع القائمة الجانبية' : 'Expand sidebar'
              : locale === 'ar' ? 'طي القائمة الجانبية' : 'Collapse sidebar'
          }
          aria-label={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EAE6DD]/[0.09] bg-[#161618] text-[#9E9A92] transition-colors hover:border-[#EAE6DD]/[0.24] hover:text-[#EAE6DD] lg:inline-flex"
        >
          {isCompact ? (
            <PanelLeftOpen className={`h-4 w-4 ${locale === 'ar' ? 'rotate-180' : ''}`} />
          ) : (
            <PanelLeftClose className={`h-4 w-4 ${locale === 'ar' ? 'rotate-180' : ''}`} />
          )}
        </button>

        {/* Mobile Close Button */}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label={locale === 'ar' ? 'إغلاق القائمة' : 'Close sidebar'}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6F6C66] hover:bg-[#EAE6DD]/[0.05] hover:text-[#EAE6DD] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Navigation with smooth sliding active indicator */}
      <div className={`axoz-hub-scroll flex-1 overflow-y-auto py-4 ${isCompact ? 'px-2' : 'px-3'}`}>
        <nav aria-label={locale === 'ar' ? 'التنقل الرئيسي' : 'Primary navigation'} className="space-y-4">
          {navGroups.map((group, gIdx) => (
            <div key={gIdx} className={gIdx > 0 ? 'border-t border-[#EAE6DD]/[0.06] pt-3.5' : ''}>
              {group.title && !isCompact && (
                <div className="mb-1.5 px-3 text-[11px] font-medium text-[#6F6C66]">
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
                      title={isCompact ? item.label[locale] : undefined}
                      onClick={() => {
                        onSelectView(item.id);
                        onCloseMobile();
                      }}
                      className={`relative flex w-full items-center rounded-lg transition-colors duration-150 ${
                        isCompact ? 'justify-center px-2 py-2.5' : 'justify-between gap-2 px-3 py-2'
                      } text-[13px] font-medium ${
                        active ? 'text-[#EAE6DD]' : 'text-[#9E9A92] hover:text-[#EAE6DD]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId={isCompact ? 'axoz-nav-compact' : 'axoz-nav-active'}
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-lg border border-[#EAE6DD]/[0.1] bg-[#EAE6DD]/[0.075] shadow-[inset_0_1px_0_rgba(234,230,221,0.06)]"
                        />
                      )}
                      <span className={`relative z-10 flex min-w-0 items-center ${isCompact ? '' : 'gap-2.5'}`}>
                        {item.renderIcon(active)}
                        {!isCompact && <span className="truncate">{item.label[locale]}</span>}
                      </span>
                      {!isCompact && typeof item.count === 'number' && (
                        <span
                          className={`relative z-10 font-mono text-[11px] tabular-nums ${
                            active ? 'text-[#EAE6DD]' : 'text-[#6F6C66]'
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

        {/* Live Categories */}
        {!isCompact && (
          <div className="mt-5 border-t border-[#EAE6DD]/[0.07] pt-4">
            <div className="mb-2 flex items-center justify-between px-3 text-[11px] font-medium text-[#6F6C66]">
              <span className="flex items-center gap-1.5">
                <span>{locale === 'ar' ? 'التصنيفات' : 'Categories'}</span>
                {totalLiveItems > 0 && (
                  <span className="font-mono tabular-nums text-[#5A5752]">{totalLiveItems}</span>
                )}
              </span>
              <button
                type="button"
                onClick={onOpenFilterOptions}
                title={locale === 'ar' ? 'خيارات إظهار وإخفاء التصنيفات' : 'Customize visible filters'}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#6F6C66] transition-colors hover:bg-[#EAE6DD]/[0.06] hover:text-[#EAE6DD]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>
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
                    ? 'bg-[#EAE6DD]/[0.07] text-[#EAE6DD]'
                    : 'text-[#6F6C66] hover:bg-[#EAE6DD]/[0.03] hover:text-[#CFCBC2]'
                }`}
              >
                <span>{locale === 'ar' ? 'جميع التصنيفات' : 'All categories'}</span>
              </button>
              {visibleCategories.slice(0, 12).map((cat) => {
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
                        ? 'bg-[#EAE6DD]/[0.07] text-[#EAE6DD]'
                        : 'text-[#6F6C66] hover:bg-[#EAE6DD]/[0.03] hover:text-[#CFCBC2]'
                    }`}
                  >
                    <span className="truncate">{getCategoryLabel(cat.id, locale)}</span>
                    <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-[#5A5752]">
                      {cat.total}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Import Action */}
      <div className={`shrink-0 border-t border-[#EAE6DD]/[0.075] ${isCompact ? 'p-2' : 'p-3'}`}>
        <button
          type="button"
          title={isCompact ? (locale === 'ar' ? 'استيراد أداة خارجية' : 'Import external tool') : undefined}
          onClick={() => {
            onOpenImport();
            onCloseMobile();
          }}
          className={`inline-flex h-10 w-full items-center justify-center rounded-lg border border-[#EAE6DD]/[0.12] bg-[#161619] text-xs font-semibold text-[#EAE6DD] transition-colors hover:border-[#EAE6DD]/[0.26] hover:bg-[#1C1C20] ${
            isCompact ? 'px-0' : 'gap-2 px-3'
          }`}
        >
          <Plus className="h-4 w-4 text-[#C84B31]" />
          {!isCompact && <span>{locale === 'ar' ? 'استيراد أداة خارجية' : 'Import external tool'}</span>}
        </button>

        {!isCompact && (
          <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-[#6F6C66]">
            <OpenClawMark className="h-3.5 w-3.5" monochrome />
            <span>{locale === 'ar' ? 'متوافق مع ClawHub' : 'Compatible with ClawHub'}</span>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden h-full shrink-0 border-e border-[#EAE6DD]/[0.075] transition-[width] duration-200 ease-out lg:block ${
          collapsed ? 'w-[68px]' : 'w-[256px]'
        }`}
      >
        {renderInner(collapsed)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={onCloseMobile} />
          <aside className="relative z-10 h-full w-[268px] border-e border-[#EAE6DD]/[0.1] shadow-2xl">
            {renderInner(false)}
          </aside>
        </div>
      )}
    </>
  );
}
