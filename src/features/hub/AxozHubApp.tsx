import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Blocks,
  LayoutGrid,
  List,
  Menu,
  PackageCheck,
  PauseCircle,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  clearAuditLog,
  downloadWorkspaceBundle,
  getAuditLog,
  getClawHubMcpServers,
  getClawHubPackages,
  getClawHubSkills,
  getInstalledItems,
  getLiveCategories,
  getOfficialIntegrations,
  getWorkspaceSettings,
  installHubItem,
  pauseAllCommunity,
  searchClawHub,
  toggleInstalledItem,
  uninstallHubItem,
  updateInstalledConfig,
  updateInstalledPermissions,
  updateWorkspaceSettings,
} from './api';
import {
  ACCESS_MODE_LABEL,
  KIND_LABEL,
  getCategoryLabel,
  type ClawHubItem,
  type HubAuditEntry,
  type HubCategory,
  type HubView,
  type HubWorkspaceSettings,
  type InstalledHubItem,
  type IntegrationPermissions,
  type LayoutMode,
  type LiveCategoryEntry,
  type Locale,
  type OfficialIntegration,
  type PackageFamily,
  type SkillSort,
} from './types';
import { HubSidebar } from './components/HubSidebar';
import { ClawHubItemCard, OfficialItemCard } from './components/HubItemCard';
import { DetailDrawer, type DrawerSelection } from './components/DetailDrawer';
import { CommunityWarningModal } from './components/CommunityWarningModal';
import { OfficialConfigModal } from './components/OfficialConfigModal';
import { ImportManifestModal } from './components/ImportManifestModal';
import { PermissionsModal } from './components/PermissionsModal';
import { SettingsCenterView } from './components/SettingsCenterView';
import { MarketplaceSpotlight, OpenClawMark } from './components/BrandMarks';
import { AxozAppsView } from './components/AxozAppsView';
import { DocsView } from './components/DocsView';
import { AddCustomMcpModal } from './components/AddCustomMcpModal';

const LOCALE_STORAGE_KEY = 'axoz-hub-locale';
const LAYOUT_STORAGE_KEY = 'axoz-hub-layout';
const SIDEBAR_COLLAPSED_KEY = 'axoz-hub-sidebar-collapsed';
const FILTER_PREFS_KEY = 'axoz-hub-filter-prefs';

function loadSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

function loadHiddenCategories(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FILTER_PREFS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { hiddenCategories?: unknown };
    return Array.isArray(parsed.hiddenCategories)
      ? parsed.hiddenCategories.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

/**
 * Resolve locale automatically from the host OpenClaw environment:
 * 1) ?lang=ar|en query param  2) window.__OPENCLAW_LOCALE__
 * 3) host <html lang>         4) saved workspace preference  5) browser language
 */
function detectLocale(): Locale {
  if (typeof window === 'undefined') return 'en';
  try {
    const param = new URLSearchParams(window.location.search).get('lang')?.toLowerCase();
    if (param?.startsWith('ar')) return 'ar';
    if (param?.startsWith('en')) return 'en';

    const hostGlobal = (window as unknown as { __OPENCLAW_LOCALE__?: string }).__OPENCLAW_LOCALE__;
    if (typeof hostGlobal === 'string') {
      if (hostGlobal.toLowerCase().startsWith('ar')) return 'ar';
      if (hostGlobal.toLowerCase().startsWith('en')) return 'en';
    }

    const htmlLang = document.documentElement.lang?.toLowerCase();
    if (htmlLang?.startsWith('ar')) return 'ar';

    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'en' || saved === 'ar') return saved;
  } catch {
    // ignore storage errors
  }
  const first = (navigator.languages?.[0] || navigator.language || 'en').toLowerCase();
  return first.startsWith('ar') ? 'ar' : 'en';
}

function detectLayout(): LayoutMode {
  if (typeof window === 'undefined') return 'grid';
  try {
    const saved = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (saved === 'grid' || saved === 'list') return saved;
  } catch {
    // ignore storage errors
  }
  return 'grid';
}

function CardSkeletonGrid({ count = 6, layout = 'grid' }: { count?: number; layout?: LayoutMode }) {
  if (layout === 'list') {
    return (
      <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-[#EAE6DD]/[0.08] bg-[#141416]">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="flex h-[72px] animate-pulse items-center gap-3.5 px-4">
            <div className="h-11 w-11 rounded-xl bg-[#EAE6DD]/[0.06]" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-1/3 rounded bg-[#EAE6DD]/[0.06]" />
              <div className="h-3 w-3/5 rounded bg-[#EAE6DD]/[0.04]" />
            </div>
            <div className="h-8 w-16 rounded-lg bg-[#EAE6DD]/[0.06]" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-[230px] animate-pulse rounded-xl border border-[#EAE6DD]/[0.07] bg-[#141416] p-5"
        >
          <div className="flex items-start justify-between">
            <div className="h-12 w-12 rounded-xl bg-[#EAE6DD]/[0.06]" />
            <div className="h-3 w-16 rounded bg-[#EAE6DD]/[0.05]" />
          </div>
          <div className="mt-4 h-4 w-3/5 rounded bg-[#EAE6DD]/[0.06]" />
          <div className="mt-2 h-3 w-2/5 rounded bg-[#EAE6DD]/[0.04]" />
          <div className="mt-4 h-3 w-full rounded bg-[#EAE6DD]/[0.04]" />
          <div className="mt-2 h-3 w-4/5 rounded bg-[#EAE6DD]/[0.04]" />
        </div>
      ))}
    </div>
  );
}

export function AxozHubApp() {
  const searchRef = useRef<HTMLInputElement>(null);
  const [locale] = useState<Locale>(detectLocale);
  const [layout, setLayoutState] = useState<LayoutMode>(detectLayout);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(loadSidebarCollapsed);
  const [view, setView] = useState<HubView>('explore');
  const [category, setCategory] = useState<HubCategory>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'official' | 'clawhub'>('all');
  const [installedSourceFilter, setInstalledSourceFilter] = useState<'all' | 'official' | 'clawhub' | 'custom'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [skillSort, setSkillSort] = useState<SkillSort>('downloads');
  const [packageFamily, setPackageFamily] = useState<PackageFamily>('code-plugin');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const [officialItems, setOfficialItems] = useState<OfficialIntegration[]>([]);
  const [liveCategories, setLiveCategories] = useState<LiveCategoryEntry[]>([]);
  const [installedItems, setInstalledItems] = useState<InstalledHubItem[]>([]);
  const [workspaceSettings, setWorkspaceSettings] = useState<HubWorkspaceSettings | null>(null);
  const [auditEntries, setAuditEntries] = useState<HubAuditEntry[]>([]);
  const [skills, setSkills] = useState<ClawHubItem[]>([]);
  const [skillsCursor, setSkillsCursor] = useState<string | null>(null);
  const [plugins, setPlugins] = useState<ClawHubItem[]>([]);
  const [pluginsCursor, setPluginsCursor] = useState<string | null>(null);
  const [mcpServers, setMcpServers] = useState<ClawHubItem[]>([]);
  const [searchResults, setSearchResults] = useState<ClawHubItem[]>([]);

  const [loadingOfficial, setLoadingOfficial] = useState(true);
  const [loadingSkills, setLoadingSkills] = useState(true);
  const [loadingMoreSkills, setLoadingMoreSkills] = useState(false);
  const [loadingPlugins, setLoadingPlugins] = useState(false);
  const [loadingMorePlugins, setLoadingMorePlugins] = useState(false);
  const [loadingMcp, setLoadingMcp] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [skillsError, setSkillsError] = useState('');
  const [pluginsError, setPluginsError] = useState('');
  const [mcpError, setMcpError] = useState('');

  const [drawer, setDrawer] = useState<DrawerSelection>(null);
  const [warningTarget, setWarningTarget] = useState<ClawHubItem | null>(null);
  const [configTarget, setConfigTarget] = useState<OfficialIntegration | null>(null);
  const [permissionsTarget, setPermissionsTarget] = useState<InstalledHubItem | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [addMcpOpen, setAddMcpOpen] = useState(false);
  const [filterOptionsOpen, setFilterOptionsOpen] = useState(false);
  const [hiddenCategories, setHiddenCategories] = useState<string[]>(loadHiddenCategories);
  const [showOfficialSource, setShowOfficialSource] = useState(true);
  const [showClawHubSource, setShowClawHubSource] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'emerald' | 'amber' } | null>(null);

  const toggleHiddenCategory = (id: string) => {
    setHiddenCategories((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem(FILTER_PREFS_KEY, JSON.stringify({ hiddenCategories: next }));
      } catch {
        // ignore storage errors
      }
      if (category === id && next.includes(id)) setCategory('all');
      return next;
    });
  };

  const resetFilterVisibility = () => {
    setHiddenCategories([]);
    setShowOfficialSource(true);
    setShowClawHubSource(true);
    setCategory('all');
    try {
      window.localStorage.removeItem(FILTER_PREFS_KEY);
    } catch {
      // ignore
    }
  };

  const showToast = useCallback((message: string, tone: 'emerald' | 'amber' = 'emerald') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  }, []);

  const refreshAudit = useCallback(async () => {
    try {
      const entries = await getAuditLog();
      setAuditEntries(entries);
    } catch {
      // ignore transient errors
    }
  }, []);

  const setLayout = (next: LayoutMode) => {
    setLayoutState(next);
    try {
      window.localStorage.setItem(LAYOUT_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    document.title =
      locale === 'ar'
        ? 'Axoz Hub — موثّق من Axoz و ClawHub'
        : 'Axoz Hub — Verified by Axoz & ClawHub';
  }, [locale]);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(searchQuery.trim()), 300);
    return () => window.clearTimeout(t);
  }, [searchQuery]);

  // Initial parallel bootstrap including dynamic live categories
  useEffect(() => {
    Promise.all([
      getOfficialIntegrations(),
      getInstalledItems(),
      getWorkspaceSettings(),
      getAuditLog(),
      getLiveCategories().catch(() => [] as LiveCategoryEntry[]),
    ])
      .then(([official, installed, settings, audit, cats]) => {
        setOfficialItems(official);
        setInstalledItems(installed);
        setWorkspaceSettings(settings);
        setAuditEntries(audit);
        setLiveCategories(cats);
      })
      .catch(() => {
        showToast(locale === 'ar' ? 'تعذر تحميل البيانات الأولية.' : 'Failed to load catalog data.', 'amber');
      })
      .finally(() => setLoadingOfficial(false));
  }, []);

  const loadSkills = useCallback(async (sort: SkillSort, cursor?: string | null, append = false) => {
    if (append) setLoadingMoreSkills(true);
    else {
      setLoadingSkills(true);
      setSkillsError('');
    }
    try {
      const res = await getClawHubSkills({ sort, limit: 15, cursor });
      setSkills((prev) => (append ? [...prev, ...res.items] : res.items));
      setSkillsCursor(res.nextCursor);
    } catch (err) {
      if (!append) setSkillsError(err instanceof Error ? err.message : 'Unable to reach ClawHub.');
    } finally {
      setLoadingSkills(false);
      setLoadingMoreSkills(false);
    }
  }, []);

  useEffect(() => {
    loadSkills(skillSort, null, false);
  }, [skillSort, loadSkills]);

  const loadPlugins = useCallback(async (family: PackageFamily, cursor?: string | null, append = false) => {
    if (append) setLoadingMorePlugins(true);
    else {
      setLoadingPlugins(true);
      setPluginsError('');
    }
    try {
      const res = await getClawHubPackages({ family, limit: 15, cursor });
      setPlugins((prev) => (append ? [...prev, ...res.items] : res.items));
      setPluginsCursor(res.nextCursor);
    } catch (err) {
      if (!append) setPluginsError(err instanceof Error ? err.message : 'Unable to reach ClawHub plugins.');
    } finally {
      setLoadingPlugins(false);
      setLoadingMorePlugins(false);
    }
  }, []);

  useEffect(() => {
    if (view === 'plugins' || view === 'explore') {
      loadPlugins(packageFamily, null, false);
    }
  }, [view, packageFamily, loadPlugins]);

  const loadMcp = useCallback(async () => {
    setLoadingMcp(true);
    setMcpError('');
    try {
      const res = await getClawHubMcpServers();
      setMcpServers(res.items);
    } catch (err) {
      setMcpError(err instanceof Error ? err.message : 'Unable to reach MCP server listings.');
    } finally {
      setLoadingMcp(false);
    }
  }, []);

  useEffect(() => {
    if (view === 'mcp-servers' || view === 'explore') {
      loadMcp();
    }
  }, [view, loadMcp]);

  useEffect(() => {
    if (!debouncedQuery) {
      setSearchResults([]);
      setLoadingSearch(false);
      return;
    }
    let cancelled = false;
    setLoadingSearch(true);
    searchClawHub(debouncedQuery, 18)
      .then((items) => {
        if (!cancelled) setSearchResults(items);
      })
      .catch(() => {
        if (!cancelled) setSearchResults([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSearch(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  const installedById = useMemo(() => {
    const map = new Map<string, InstalledHubItem>();
    for (const item of installedItems) map.set(item.id, item);
    return map;
  }, [installedItems]);

  const matchesCategory = useCallback(
    (itemCats: string[]) =>
      category === 'all' || itemCats.some((c) => c.toLowerCase() === category.toLowerCase()),
    [category]
  );

  const filteredOfficial = useMemo(() => {
    const q = debouncedQuery.toLowerCase();
    return officialItems.filter((item) => {
      if (category !== 'all' && item.category.toLowerCase() !== category.toLowerCase()) return false;
      if (!q) return true;
      return (
        item.displayName.en.toLowerCase().includes(q) ||
        item.displayName.ar.toLowerCase().includes(q) ||
        item.summary.en.toLowerCase().includes(q) ||
        item.summary.ar.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q)
      );
    });
  }, [officialItems, category, debouncedQuery]);

  const filteredSkills = useMemo(
    () => skills.filter((item) => matchesCategory(item.categories)),
    [skills, matchesCategory]
  );

  const filteredPlugins = useMemo(
    () => plugins.filter((item) => matchesCategory(item.categories)),
    [plugins, matchesCategory]
  );

  const filteredMcpOfficial = useMemo(
    () => officialItems.filter((item) => item.kind === 'mcp-server' && (category === 'all' || item.category === category)),
    [officialItems, category]
  );

  const filteredMcpClawHub = useMemo(
    () => mcpServers.filter((item) => matchesCategory(item.categories)),
    [mcpServers, matchesCategory]
  );

  const filteredInstalled = useMemo(() => {
    const q = debouncedQuery.toLowerCase();
    return installedItems.filter((item) => {
      if (installedSourceFilter !== 'all' && item.source !== installedSourceFilter) return false;
      if (category !== 'all' && item.category.toLowerCase() !== category.toLowerCase()) return false;
      if (!q) return true;
      return (
        item.displayName.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q)
      );
    });
  }, [installedItems, installedSourceFilter, category, debouncedQuery]);

  const spotlightLiveIcons = useMemo(() => {
    // Prefer items that carry real upstream icons/avatars for the promotional showcase dock
    const combined = [...plugins, ...mcpServers, ...skills];
    const withIcons = combined.filter((i) => Boolean(i.iconUrl));
    const unique = new Map<string, ClawHubItem>();
    for (const item of [...withIcons, ...combined]) {
      if (!unique.has(item.id)) unique.set(item.id, item);
      if (unique.size >= 6) break;
    }
    return [...unique.values()];
  }, [plugins, mcpServers, skills]);

  const activeCommunityCount = useMemo(
    () => installedItems.filter((i) => i.source !== 'official' && i.enabled).length,
    [installedItems]
  );

  const handleSaveOfficial = async (item: OfficialIntegration, config: Record<string, string>) => {
    setSubmitting(true);
    try {
      const existing = installedById.get(item.id);
      const saved = existing
        ? await updateInstalledConfig(item.id, config)
        : await installHubItem({
            id: item.id,
            slug: item.slug,
            displayName: item.displayName[locale],
            summary: item.summary[locale],
            source: 'official',
            kind: item.kind,
            category: item.category,
            version: item.version,
            ownerHandle: item.publisher,
            scopes: item.scopes,
            config,
          });
      setInstalledItems((prev) => [saved, ...prev.filter((i) => i.id !== saved.id)]);
      setConfigTarget(null);
      await refreshAudit();
      showToast(
        locale === 'ar' ? `تم حفظ وتفعيل ${item.displayName.ar}` : `${item.displayName.en} is now active`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save.', 'amber');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmClawHubImport = async (item: ClawHubItem) => {
    setSubmitting(true);
    try {
      const saved = await installHubItem({
        id: item.id,
        slug: item.slug,
        displayName: item.displayName,
        summary: item.summary,
        source: 'clawhub',
        kind: item.kind,
        category: item.categories[0] || 'other',
        version: item.version,
        ownerHandle: item.ownerHandle,
        referenceUrl: item.referenceUrl,
        cliCommand: item.cliCommand,
        acceptedCommunityRisk: true,
      });
      setInstalledItems((prev) => [saved, ...prev.filter((i) => i.id !== saved.id)]);
      setWarningTarget(null);
      await refreshAudit();
      showToast(
        locale === 'ar'
          ? `تم استيراد ${item.displayName} (وضع معزول)`
          : `Imported ${item.displayName} in sandbox mode`,
        'amber'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Import failed.', 'amber');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSavePermissions = async (id: string, permissions: IntegrationPermissions) => {
    setSubmitting(true);
    try {
      const updated = await updateInstalledPermissions(id, permissions);
      setInstalledItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      setPermissionsTarget(null);
      await refreshAudit();
      showToast(locale === 'ar' ? 'تم تحديث الصلاحيات بنجاح.' : 'Permissions updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update permissions.', 'amber');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleEnabled = async (item: InstalledHubItem) => {
    try {
      const updated = await toggleInstalledItem(item.id, !item.enabled);
      setInstalledItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      await refreshAudit();
    } catch {
      showToast(locale === 'ar' ? 'تعذر تحديث الحالة.' : 'Failed to update status.', 'amber');
    }
  };

  const handleRemoveInstalled = async (id: string) => {
    try {
      await uninstallHubItem(id);
      setInstalledItems((prev) => prev.filter((i) => i.id !== id));
      setDrawer(null);
      await refreshAudit();
      showToast(locale === 'ar' ? 'تمت إزالة التكامل.' : 'Removed from library.');
    } catch {
      showToast(locale === 'ar' ? 'تعذر حذف التكامل.' : 'Failed to remove item.', 'amber');
    }
  };

  const handlePauseAllCommunity = async () => {
    try {
      const res = await pauseAllCommunity();
      setInstalledItems(res.items);
      await refreshAudit();
      showToast(
        locale === 'ar'
          ? `تم إيقاف ${res.pausedCount} تكامل مجتمعي.`
          : `Paused ${res.pausedCount} community integration(s).`,
        'amber'
      );
    } catch {
      showToast(locale === 'ar' ? 'تعذر إيقاف التكاملات.' : 'Failed to pause community items.', 'amber');
    }
  };

  const handleUpdateSettings = async (patch: Partial<HubWorkspaceSettings>) => {
    setSavingSettings(true);
    try {
      const next = await updateWorkspaceSettings(patch);
      setWorkspaceSettings(next);
      await refreshAudit();
      showToast(locale === 'ar' ? 'تم تحديث سياسات مساحة العمل.' : 'Workspace policies updated.');
    } catch {
      showToast(locale === 'ar' ? 'تعذر حفظ السياسة.' : 'Failed to save policy.', 'amber');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleExportBundle = async () => {
    try {
      await downloadWorkspaceBundle();
      showToast(locale === 'ar' ? 'تم تنزيل ملف الإعدادات JSON.' : 'Configuration bundle downloaded.');
    } catch {
      showToast(locale === 'ar' ? 'تعذر تصدير الإعدادات.' : 'Export failed.', 'amber');
    }
  };

  const handleClearAudit = async () => {
    try {
      await clearAuditLog();
      setAuditEntries([]);
      showToast(locale === 'ar' ? 'تم مسح سجل النشاط.' : 'Audit log cleared.');
    } catch {
      showToast(locale === 'ar' ? 'تعذر مسح السجل.' : 'Failed to clear audit log.', 'amber');
    }
  };

  const viewTitle: Record<HubView, { en: string; ar: string }> = {
    explore: { en: 'Explore', ar: 'استكشاف' },
    official: { en: 'Verified by Axoz', ar: 'موثّق من Axoz' },
    'clawhub-skills': { en: 'Skills', ar: 'المهارات' },
    'mcp-servers': { en: 'MCP Connectors', ar: 'أدوات الربط (MCP)' },
    plugins: { en: 'Plugins', ar: 'الإضافات' },
    docs: { en: 'Docs', ar: 'التوثيق (Docs)' },
    apps: { en: 'System Apps', ar: 'تطبيقات النظام' },
    installed: { en: 'Active Library', ar: 'المفعّلة لدي' },
    settings: { en: 'Settings & Access', ar: 'الإعدادات والصلاحيات' },
  };

  const renderLayoutSwitch = () => (
    <div className="inline-flex items-center gap-0.5 rounded-lg border border-[#EAE6DD]/[0.09] bg-[#0C0C0F] p-0.5">
      <button
        type="button"
        onClick={() => setLayout('grid')}
        aria-label={locale === 'ar' ? 'عرض شبكي' : 'Grid view'}
        className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
          layout === 'grid' ? 'bg-[#212125] text-[#EAE6DD]' : 'text-[#75716A] hover:text-[#EAE6DD]'
        }`}
      >
        <LayoutGrid className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => setLayout('list')}
        aria-label={locale === 'ar' ? 'عرض قائمة' : 'List view'}
        className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
          layout === 'list' ? 'bg-[#212125] text-[#EAE6DD]' : 'text-[#75716A] hover:text-[#EAE6DD]'
        }`}
      >
        <List className="h-3.5 w-3.5" />
      </button>
    </div>
  );

  const renderCollection = <T extends { id: string }>(
    items: T[],
    renderItem: (item: T) => React.ReactNode
  ) =>
    layout === 'list' ? (
      <div className="overflow-hidden rounded-xl border border-[#EAE6DD]/[0.08] bg-[#141416]">
        {items.map((item) => (
          <React.Fragment key={item.id}>{renderItem(item)}</React.Fragment>
        ))}
      </div>
    ) : (
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {items.map((item) => (
          <React.Fragment key={item.id}>{renderItem(item)}</React.Fragment>
        ))}
      </div>
    );

  // Horizontal live filter strip synced with Official + ClawHub categories & user visibility settings
  const visibleLiveCategories = useMemo(
    () => liveCategories.filter((c) => !hiddenCategories.includes(c.id)),
    [liveCategories, hiddenCategories]
  );

  const customMcpInstalled = useMemo(
    () => installedItems.filter((i) => i.source === 'custom' && i.kind === 'mcp-server'),
    [installedItems]
  );

  const renderLiveFilterBar = () => (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE6DD]/[0.07] pb-3.5">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={`relative whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
            category === 'all' ? 'text-[#0D0D0E]' : 'text-[#75716A] hover:text-[#EAE6DD]'
          }`}
        >
          {category === 'all' && (
            <motion.span
              layoutId="axoz-cat-pill"
              transition={{ type: 'spring', stiffness: 460, damping: 36 }}
              className="absolute inset-0 rounded-lg bg-[#EAE6DD]"
            />
          )}
          <span className="relative z-10">{locale === 'ar' ? 'الكل' : 'All'}</span>
        </button>
        {visibleLiveCategories.slice(0, 8).map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              category === cat.id ? 'text-[#0D0D0E]' : 'text-[#75716A] hover:text-[#EAE6DD]'
            }`}
          >
            {category === cat.id && (
              <motion.span
                layoutId="axoz-cat-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 rounded-lg bg-[#EAE6DD]"
              />
            )}
            <span className="relative z-10">{getCategoryLabel(cat.id, locale)}</span>
            <span className={`relative z-10 font-mono text-[10.5px] tabular-nums ${category === cat.id ? 'text-[#595650]' : 'text-[#595650]'}`}>{cat.total}</span>
          </button>
        ))}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {category !== 'all' && (
          <button
            type="button"
            onClick={() => setCategory('all')}
            className="whitespace-nowrap text-xs font-medium text-[#9E9A92] hover:text-white"
          >
            {locale === 'ar' ? 'مسح' : 'Reset'}
          </button>
        )}
        <button
          type="button"
          onClick={() => setFilterOptionsOpen(true)}
          className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#EAE6DD]/[0.11] bg-[#19191C] px-3 text-xs font-medium text-[#D4CFC4] transition-colors hover:border-[#EAE6DD]/[0.24] hover:text-white"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#9E9A92]" />
          <span>{locale === 'ar' ? 'خيارات التصفية' : 'Filters'}</span>
          {hiddenCategories.length > 0 && (
            <span className="font-mono text-[10.5px] text-[#9E9A92]">({hiddenCategories.length})</span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div dir={locale === 'ar' ? 'rtl' : 'ltr'} className="axoz-hub-root flex overflow-hidden">
        <HubSidebar
          locale={locale}
          view={view}
          category={category}
          liveCategories={liveCategories}
          hiddenCategories={hiddenCategories}
          installedCount={installedItems.length}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileMenuOpen}
          onToggleCollapse={toggleSidebarCollapsed}
          onSelectView={setView}
          onSelectCategory={setCategory}
          onOpenFilterOptions={() => setFilterOptionsOpen(true)}
          onOpenImport={() => setImportOpen(true)}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col bg-[#0D0D0E]">
          {/* Clean Top Bar (no manual language switcher — inherits OpenClaw host language) */}
          <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#EAE6DD]/[0.07] bg-[#0D0D0E]/92 px-4 backdrop-blur-md sm:px-7">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label={locale === 'ar' ? 'فتح القائمة' : 'Open menu'}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#EAE6DD]/[0.1] text-[#EAE6DD] lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="hidden items-center gap-2 text-[13px] sm:flex">
                <span className="text-[#75716A]">Axoz Hub</span>
                <span className="text-[#3F3F46]">/</span>
                <span className="font-semibold text-[#EAE6DD] whitespace-nowrap">
                  {viewTitle[view][locale]}
                </span>
              </div>
            </div>

            <div className="relative flex-1 max-w-lg">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#75716A]" />
              <input
                ref={searchRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  locale === 'ar'
                    ? 'ابحث في المهارات وأدوات الربط (MCP) والإضافات...'
                    : 'Search skills, MCP connectors, plugins...'
                }
                className="h-9 w-full rounded-lg border border-[#EAE6DD]/[0.09] bg-[#141416] ps-9 pe-16 text-xs text-[#EAE6DD] placeholder:text-[#75716A] transition-colors focus:border-[#EAE6DD]/[0.28] focus:outline-none sm:text-[13px]"
              />
              {searchQuery ? (
                <button
                  type="button"
                  aria-label={locale === 'ar' ? 'مسح البحث' : 'Clear search'}
                  onClick={() => setSearchQuery('')}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[#75716A] hover:text-[#EAE6DD]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd
                  dir="ltr"
                  className="pointer-events-none absolute end-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[#EAE6DD]/[0.1] bg-[#1D1D20] px-1.5 py-0.5 font-mono text-[10px] text-[#75716A] sm:inline-block"
                >
                  ⌘K
                </kbd>
              )}
            </div>

            {/* Balanced empty trailing spacer on desktop so search sits centered cleanly */}
            <div className="hidden w-16 shrink-0 sm:block" aria-hidden="true" />
          </header>

          {/* Main scrollable catalog viewport (edge-to-edge 2-pane mode when viewing Docs) */}
          <main
            className={
              view === 'docs' && !debouncedQuery
                ? 'flex min-h-0 flex-1 flex-col overflow-hidden p-0'
                : 'axoz-hub-scroll axoz-stage-backdrop flex-1 overflow-y-auto px-4 pt-3 pb-5 sm:px-5 sm:pt-3.5 sm:pb-6'
            }
          >
            <div
              className={
                view === 'docs' && !debouncedQuery
                  ? 'h-full min-h-0 w-full'
                  : 'w-full space-y-5'
              }
            >
              {/* GLOBAL LIVE SEARCH */}
              {debouncedQuery ? (
                <section className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-xl font-bold text-[#EAE6DD]">
                      {locale === 'ar'
                        ? `نتائج البحث عن «${debouncedQuery}»`
                        : `Search results for “${debouncedQuery}”`}
                    </h1>
                    <div className="flex items-center gap-3">
                      {renderLayoutSwitch()}
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="text-xs font-medium text-[#9E9A92] hover:text-[#EAE6DD]"
                      >
                        {locale === 'ar' ? 'إلغاء' : 'Clear'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#5C9E82]">
                      <ShieldCheck className="h-4 w-4" />
                      <span className="tabular-nums">
                        {locale === 'ar'
                          ? `موثّق من Axoz (${filteredOfficial.length})`
                          : `Verified by Axoz (${filteredOfficial.length})`}
                      </span>
                    </div>
                    {filteredOfficial.length > 0 ? (
                      renderCollection(filteredOfficial, (item) => (
                        <OfficialItemCard
                          item={item}
                          locale={locale}
                          layout={layout}
                          installed={installedById.has(item.id)}
                          onInspect={() => setDrawer({ type: 'official', item })}
                          onInstall={() => setConfigTarget(item)}
                        />
                      ))
                    ) : (
                      <p className="text-xs text-[#75716A]">
                        {locale === 'ar' ? 'لا توجد مطابقة ضمن العناصر الموثّقة.' : 'No matching verified connectors.'}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#DC5B40]">
                      <OpenClawMark className="h-4 w-4" />
                      <span className="tabular-nums">
                        {locale === 'ar'
                          ? `ClawHub (${searchResults.length})`
                          : `ClawHub (${searchResults.length})`}
                      </span>
                    </div>
                    {loadingSearch ? (
                      <CardSkeletonGrid count={3} layout={layout} />
                    ) : searchResults.length > 0 ? (
                      renderCollection(searchResults, (item) => (
                        <ClawHubItemCard
                          item={item}
                          locale={locale}
                          layout={layout}
                          installed={installedById.has(item.id)}
                          onInspect={() => setDrawer({ type: 'clawhub', item })}
                          onImport={() => setWarningTarget(item)}
                        />
                      ))
                    ) : (
                      <p className="text-xs text-[#75716A]">
                        {locale === 'ar'
                          ? 'لم يتم العثور على نتائج في سجل ClawHub.'
                          : 'No matching skills or servers found on ClawHub.'}
                      </p>
                    )}
                  </div>
                </section>
              ) : (
                <>
                  {/* ── EXPLORE VIEW ────────────────────────────────────────────── */}
                  {view === 'explore' && (
                    <>
                      <MarketplaceSpotlight
                        locale={locale}
                        totalAvailable={
                          Math.max(
                            liveCategories.reduce((sum, c) => sum + c.total, 0),
                            officialItems.length + skills.length + mcpServers.length + plugins.length
                          )
                        }
                        mcpCount={
                          officialItems.filter((i) => i.kind === 'mcp-server').length +
                          mcpServers.length +
                          customMcpInstalled.length
                        }
                        skillsCount={skills.length}
                        pluginsCount={plugins.length}
                        liveItems={spotlightLiveIcons}
                        onOpenOfficial={() => setView('official')}
                        onOpenClawHub={() => setView('clawhub-skills')}
                        onOpenMcp={() => setView('mcp-servers')}
                        onOpenPlugins={() => setView('plugins')}
                        onOpenDocs={() => setView('docs')}
                        onInspectSkill={(item) => setDrawer({ type: 'clawhub', item })}
                      />

                      {renderLiveFilterBar()}

                      {/* Official Axoz Section */}
                      {showOfficialSource && (
                      <section>
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h2 className="flex items-center gap-2 text-[17px] font-semibold text-[#EAE6DD]">
                              <ShieldCheck className="h-4 w-4 text-[#5C9E82]" />
                              <span>{locale === 'ar' ? 'موثّق من Axoz' : 'Verified by Axoz'}</span>
                            </h2>
                            <p className="mt-0.5 text-xs text-[#75716A]">
                              {category === 'all'
                                ? locale === 'ar'
                                  ? 'موصلات معتمدة ومدقّقة بعزل مستقل وصلاحيات محددة'
                                  : 'First-party connectors audited for tenant isolation and least privilege'
                                : `${getCategoryLabel(category, locale)} · ${filteredOfficial.length}`}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            {renderLayoutSwitch()}
                            <button
                              type="button"
                              onClick={() => setView('official')}
                              className="text-xs font-medium text-[#5C9E82] hover:text-white"
                            >
                              {locale === 'ar' ? 'عرض الكل' : 'View all'}
                            </button>
                          </div>
                        </div>

                        {loadingOfficial ? (
                          <CardSkeletonGrid count={6} layout={layout} />
                        ) : filteredOfficial.length > 0 ? (
                          renderCollection(
                            category === 'all' ? filteredOfficial.slice(0, 6) : filteredOfficial,
                            (item) => (
                              <OfficialItemCard
                                item={item}
                                locale={locale}
                                layout={layout}
                                installed={installedById.has(item.id)}
                                onInspect={() => setDrawer({ type: 'official', item })}
                                onInstall={() => setConfigTarget(item)}
                              />
                            )
                          )
                        ) : (
                          <div className="rounded-xl border border-[#EAE6DD]/[0.08] bg-[#141416] p-7 text-center text-xs text-[#75716A]">
                            {locale === 'ar' ? 'لا توجد تكاملات رسمية ضمن هذا التصنيف.' : 'No official integrations match this category.'}
                          </div>
                        )}
                      </section>
                      )}

                      {/* MCP Servers Preview */}
                      {showClawHubSource && filteredMcpClawHub.length > 0 && (
                        <section>
                          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h2 className="flex items-center gap-2 text-[17px] font-semibold text-[#EAE6DD]">
                                <Server className="h-4 w-4 text-[#DC5B40]" />
                                <span>{locale === 'ar' ? 'خوادم MCP المميزة' : 'Featured MCP Servers'}</span>
                              </h2>
                              <p className="mt-0.5 text-xs text-[#75716A]">
                                {locale === 'ar'
                                  ? 'بروتوكول Model Context Protocol لتوصيل الأدوات والبيانات مباشرةً'
                                  : 'Connect external data and tools over Model Context Protocol'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setView('mcp-servers')}
                              className="text-xs font-medium text-[#DC5B40] hover:text-white"
                            >
                              {locale === 'ar' ? 'قسم MCP الكامل' : 'View all MCP'}
                            </button>
                          </div>
                          {renderCollection(filteredMcpClawHub.slice(0, 3), (item) => (
                            <ClawHubItemCard
                              item={item}
                              locale={locale}
                              layout={layout}
                              installed={installedById.has(item.id)}
                              onInspect={() => setDrawer({ type: 'clawhub', item })}
                              onImport={() => setWarningTarget(item)}
                            />
                          ))}
                        </section>
                      )}

                      {/* Popular Skills Preview */}
                      <section>
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h2 className="flex items-center gap-2 text-[17px] font-semibold text-[#EAE6DD]">
                              <OpenClawMark className="h-4 w-4" />
                              <span>{locale === 'ar' ? 'الأكثر تحميلاً من OpenClaw ClawHub' : 'Popular on OpenClaw ClawHub'}</span>
                            </h2>
                            <p className="mt-0.5 text-xs text-[#75716A]">
                              {locale === 'ar'
                                ? 'مباشرةً من clawhub.ai · تُستورد في الوضع المعزول وعلى مسؤوليتك'
                                : 'Live from clawhub.ai · imported into sandbox mode under your responsibility'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setView('clawhub-skills')}
                            className="text-xs font-medium text-[#DC5B40] hover:text-white"
                          >
                            {locale === 'ar' ? 'كل المهارات' : 'All skills'}
                          </button>
                        </div>

                        {loadingSkills ? (
                          <CardSkeletonGrid count={6} layout={layout} />
                        ) : skillsError ? (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C98F3A]/25 bg-[#141416] p-5 text-xs text-[#E5C585]">
                            <span>{skillsError}</span>
                            <button
                              type="button"
                              onClick={() => loadSkills(skillSort, null, false)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C98F3A]/35 px-3 py-1.5 font-medium"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              <span>{locale === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
                            </button>
                          </div>
                        ) : (
                          renderCollection(filteredSkills.slice(0, 6), (item) => (
                            <ClawHubItemCard
                              item={item}
                              locale={locale}
                              layout={layout}
                              installed={installedById.has(item.id)}
                              onInspect={() => setDrawer({ type: 'clawhub', item })}
                              onImport={() => setWarningTarget(item)}
                            />
                          ))
                        )}
                      </section>
                    </>
                  )}

                  {/* ── OFFICIAL VIEW ───────────────────────────────────────────── */}
                  {view === 'official' && (
                    <section className="space-y-5">
                      <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-[#EAE6DD]">
                            <ShieldCheck className="h-5 w-5 text-[#5C9E82]" />
                            <span>{locale === 'ar' ? 'موثّق من Axoz' : 'Verified by Axoz'}</span>
                          </h1>
                          <p className="mt-1 text-sm text-[#9E9A92]">
                            {locale === 'ar'
                              ? 'موصلات وقنوات وأدوات ربط (MCP) معتمدة ومدقّقة من فريق Axoz.'
                              : 'Verified connectors, channels, and scoped MCP connectors maintained by Axoz.'}
                          </p>
                        </div>
                        {renderLayoutSwitch()}
                      </div>
                      {renderLiveFilterBar()}
                      {loadingOfficial ? (
                        <CardSkeletonGrid count={6} layout={layout} />
                      ) : (
                        renderCollection(filteredOfficial, (item) => (
                          <OfficialItemCard
                            item={item}
                            locale={locale}
                            layout={layout}
                            installed={installedById.has(item.id)}
                            onInspect={() => setDrawer({ type: 'official', item })}
                            onInstall={() => setConfigTarget(item)}
                          />
                        ))
                      )}
                    </section>
                  )}

                  {/* ── DEDICATED SKILLS VIEW ───────────────────────────────────── */}
                  {view === 'clawhub-skills' && (
                    <section className="space-y-5">
                      <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-[#EAE6DD]">
                            <OpenClawMark className="h-6 w-6" />
                            <span>{locale === 'ar' ? 'مهارات OpenClaw ClawHub' : 'OpenClaw ClawHub Skills'}</span>
                          </h1>
                          <p className="mt-1 text-sm text-[#9E9A92]">
                            {locale === 'ar'
                              ? 'تصفّح واستورد المهارات مباشرةً من السجل الرسمي clawhub.ai.'
                              : 'Browse and import skills live from clawhub.ai directly inside Axoz Hub.'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <div className="flex items-center gap-1 rounded-lg border border-[#EAE6DD]/[0.08] bg-[#0C0C0F] p-1">
                            {(
                              [
                                { id: 'downloads', en: 'Downloads', ar: 'الأكثر تحميلاً' },
                                { id: 'stars', en: 'Stars', ar: 'الأعلى تقييماً' },
                                { id: 'updated', en: 'Updated', ar: 'الأحدث' },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setSkillSort(opt.id)}
                                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                                  skillSort === opt.id
                                    ? 'bg-[#212125] text-[#EAE6DD]'
                                    : 'text-[#75716A] hover:text-[#EAE6DD]'
                                }`}
                              >
                                {opt[locale]}
                              </button>
                            ))}
                          </div>
                          {renderLayoutSwitch()}
                        </div>
                      </div>

                      {renderLiveFilterBar()}

                      <div className="rounded-xl border border-[#C98F3A]/20 bg-[#C98F3A]/[0.05] px-4 py-2.5 text-xs leading-relaxed text-[#E5C585]">
                        {locale === 'ar'
                          ? 'تُبث هذه المهارات من سوق OpenClaw ClawHub العام وتُستورد في الوضع المعزول (Sandbox) على مسؤولية المستخدم.'
                          : 'Streamed live from the public OpenClaw ClawHub registry. Community imports start in sandbox mode under your responsibility.'}
                      </div>

                      {loadingSkills ? (
                        <CardSkeletonGrid count={9} layout={layout} />
                      ) : skillsError ? (
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#C98F3A]/25 bg-[#141416] p-6 text-sm text-[#E5C585]">
                          <span>{skillsError}</span>
                          <button
                            type="button"
                            onClick={() => loadSkills(skillSort, null, false)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C98F3A]/35 px-3 py-1.5 text-xs font-semibold"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>{locale === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
                          </button>
                        </div>
                      ) : (
                        <>
                          {renderCollection(filteredSkills, (item) => (
                            <ClawHubItemCard
                              item={item}
                              locale={locale}
                              layout={layout}
                              installed={installedById.has(item.id)}
                              onInspect={() => setDrawer({ type: 'clawhub', item })}
                              onImport={() => setWarningTarget(item)}
                            />
                          ))}
                          {skillsCursor && category === 'all' && (
                            <div className="flex justify-center pt-2">
                              <button
                                type="button"
                                disabled={loadingMoreSkills}
                                onClick={() => loadSkills(skillSort, skillsCursor, true)}
                                className="h-10 rounded-lg border border-[#EAE6DD]/[0.12] bg-[#141416] px-6 text-xs font-semibold text-[#EAE6DD] transition-colors hover:border-[#EAE6DD]/[0.24] disabled:opacity-50"
                              >
                                {loadingMoreSkills
                                  ? locale === 'ar' ? 'جاري التحميل...' : 'Loading...'
                                  : locale === 'ar' ? 'عرض المزيد من المهارات' : 'Load more skills'}
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </section>
                  )}

                  {/* ── DEDICATED MCP CONNECTORS VIEW ───────────────────────────── */}
                  {view === 'mcp-servers' && (
                    <section className="space-y-6">
                      <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-[#EAE6DD]">
                            <Server className="h-5 w-5 text-[#DC5B40]" />
                            <span>{locale === 'ar' ? 'أدوات الربط (MCP)' : 'MCP Connectors'}</span>
                          </h1>
                          <p className="mt-1 text-sm text-[#9E9A92]">
                            {locale === 'ar'
                              ? 'أدوات Model Context Protocol الموثّقة من Axoz، وأدوات ClawHub، مع إمكانية إضافة خادم خام مخصص.'
                              : 'Verified Axoz MCP connectors, ClawHub listings, and direct raw MCP server registration.'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setAddMcpOpen(true)}
                            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#EAE6DD] px-3.5 text-xs font-semibold text-[#0D0D0E] transition-colors hover:bg-white"
                          >
                            <Plus className="h-4 w-4" />
                            <span>{locale === 'ar' ? 'إضافة أداة ربط خام' : 'Add Raw MCP'}</span>
                          </button>
                          <div className="flex items-center gap-1 rounded-lg border border-[#EAE6DD]/[0.08] bg-[#0C0C0F] p-1">
                            {(
                              [
                                { id: 'all', en: 'All', ar: 'الكل' },
                                { id: 'official', en: 'Verified', ar: 'موثّق' },
                                { id: 'clawhub', en: 'ClawHub', ar: 'ClawHub' },
                              ] as const
                            ).map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => setSourceFilter(f.id)}
                                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                                  sourceFilter === f.id
                                    ? 'bg-[#212125] text-[#EAE6DD]'
                                    : 'text-[#75716A] hover:text-[#EAE6DD]'
                                }`}
                              >
                                {f[locale]}
                              </button>
                            ))}
                          </div>
                          {renderLayoutSwitch()}
                        </div>
                      </div>

                      {renderLiveFilterBar()}

                      {customMcpInstalled.length > 0 && (
                        <div>
                          <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#EAE6DD]">
                            <Server className="h-4 w-4 text-[#C84B31]" />
                            <span>
                              {locale === 'ar'
                                ? `أدوات الربط الخام المضافة (${customMcpInstalled.length})`
                                : `Custom Registered MCP (${customMcpInstalled.length})`}
                            </span>
                          </h2>
                          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                            {customMcpInstalled.map((item) => (
                              <div
                                key={item.id}
                                className="axoz-card-surface flex flex-col justify-between rounded-xl p-4"
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="truncate text-sm font-semibold text-[#EAE6DD]">
                                      {item.displayName}
                                    </span>
                                    <span className="font-mono text-[10.5px] uppercase text-[#9E9A92]">
                                      {item.config.transport || 'http'}
                                    </span>
                                  </div>
                                  <p className="mt-1 line-clamp-2 text-xs text-[#9E9A92]">
                                    {item.summary}
                                  </p>
                                  {(item.referenceUrl || item.cliCommand) && (
                                    <code
                                      dir="ltr"
                                      className="mt-2.5 block truncate rounded-md border border-[#EAE6DD]/[0.08] bg-[#0D0D0E] px-2.5 py-1.5 font-mono text-[10.5px] text-[#C5C0B6]"
                                    >
                                      {item.referenceUrl || item.cliCommand}
                                    </code>
                                  )}
                                </div>
                                <div className="mt-3 flex items-center justify-between border-t border-[#EAE6DD]/[0.07] pt-2.5">
                                  <button
                                    type="button"
                                    onClick={() => setPermissionsTarget(item)}
                                    className="text-xs font-medium text-[#D4CFC4] hover:text-white"
                                  >
                                    {locale === 'ar' ? 'الصلاحيات' : 'Permissions'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleEnabled(item)}
                                    className={`text-[11px] font-semibold ${
                                      item.enabled ? 'text-[#5C9E82]' : 'text-[#75716A]'
                                    }`}
                                  >
                                    {item.enabled
                                      ? locale === 'ar' ? 'مفعّل' : 'Active'
                                      : locale === 'ar' ? 'متوقف' : 'Paused'}
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {(sourceFilter === 'all' || sourceFilter === 'official') && filteredMcpOfficial.length > 0 && (
                        <div>
                          <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#5C9E82]">
                            <ShieldCheck className="h-4 w-4" />
                            <span>{locale === 'ar' ? 'أدوات الربط الموثّقة من Axoz' : 'Verified by Axoz MCP'}</span>
                          </h2>
                          {renderCollection(filteredMcpOfficial, (item) => (
                            <OfficialItemCard
                              item={item}
                              locale={locale}
                              layout={layout}
                              installed={installedById.has(item.id)}
                              onInspect={() => setDrawer({ type: 'official', item })}
                              onInstall={() => setConfigTarget(item)}
                            />
                          ))}
                        </div>
                      )}

                      {(sourceFilter === 'all' || sourceFilter === 'clawhub') && (
                        <div>
                          <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#DC5B40]">
                            <OpenClawMark className="h-4 w-4" />
                            <span>{locale === 'ar' ? 'خوادم MCP من OpenClaw ClawHub' : 'OpenClaw ClawHub MCP Servers'}</span>
                          </h2>
                          {loadingMcp ? (
                            <CardSkeletonGrid count={6} layout={layout} />
                          ) : mcpError ? (
                            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#C98F3A]/25 bg-[#141416] p-5 text-xs text-[#E5C585]">
                              <span>{mcpError}</span>
                              <button
                                type="button"
                                onClick={loadMcp}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#C98F3A]/35 px-3 py-1.5 font-semibold"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                <span>{locale === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
                              </button>
                            </div>
                          ) : filteredMcpClawHub.length > 0 ? (
                            renderCollection(filteredMcpClawHub, (item) => (
                              <ClawHubItemCard
                                item={item}
                                locale={locale}
                                layout={layout}
                                installed={installedById.has(item.id)}
                                onInspect={() => setDrawer({ type: 'clawhub', item })}
                                onImport={() => setWarningTarget(item)}
                              />
                            ))
                          ) : (
                            <div className="rounded-xl border border-[#EAE6DD]/[0.08] bg-[#141416] p-7 text-center text-xs text-[#75716A]">
                              {locale === 'ar' ? 'لا توجد خوادم MCP مطابقة لهذا التصنيف.' : 'No MCP servers match this category.'}
                            </div>
                          )}
                        </div>
                      )}
                    </section>
                  )}

                  {/* ── DEDICATED PLUGINS VIEW ──────────────────────────────────── */}
                  {view === 'plugins' && (
                    <section className="space-y-5">
                      <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-[#EAE6DD]">
                            <Blocks className="h-5 w-5 text-[#DC5B40]" />
                            <span>{locale === 'ar' ? 'إضافات OpenClaw' : 'OpenClaw Plugins'}</span>
                          </h1>
                          <p className="mt-1 text-sm text-[#9E9A92]">
                            {locale === 'ar'
                              ? 'إضافات برمجية وحزم توسعة رسمية ومجتمعية من سجل ClawHub.'
                              : 'Code plugins and bundle extensions streamed live from OpenClaw ClawHub.'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <div className="flex items-center gap-1 rounded-lg border border-[#EAE6DD]/[0.08] bg-[#0C0C0F] p-1">
                            {(
                              [
                                { id: 'code-plugin', en: 'Code Plugins', ar: 'إضافات برمجية' },
                                { id: 'bundle-plugin', en: 'Bundle Plugins', ar: 'حزم إضافات' },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setPackageFamily(opt.id)}
                                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                                  packageFamily === opt.id
                                    ? 'bg-[#212125] text-[#EAE6DD]'
                                    : 'text-[#75716A] hover:text-[#EAE6DD]'
                                }`}
                              >
                                {opt[locale]}
                              </button>
                            ))}
                          </div>
                          {renderLayoutSwitch()}
                        </div>
                      </div>

                      {renderLiveFilterBar()}

                      <div className="rounded-xl border border-[#C98F3A]/20 bg-[#C98F3A]/[0.05] px-4 py-2.5 text-xs leading-relaxed text-[#E5C585]">
                        {locale === 'ar'
                          ? 'تعمل الإضافات الخارجية بصلاحياتها الخاصة — راجع النطاقات والشبكة من قسم الإعدادات والصلاحيات.'
                          : 'External plugins execute third-party logic. Review scopes and network access in Settings & Access.'}
                      </div>

                      {loadingPlugins ? (
                        <CardSkeletonGrid count={9} layout={layout} />
                      ) : pluginsError ? (
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#C98F3A]/25 bg-[#141416] p-6 text-sm text-[#E5C585]">
                          <span>{pluginsError}</span>
                          <button
                            type="button"
                            onClick={() => loadPlugins(packageFamily, null, false)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C98F3A]/35 px-3 py-1.5 text-xs font-semibold"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>{locale === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
                          </button>
                        </div>
                      ) : (
                        <>
                          {renderCollection(filteredPlugins, (item) => (
                            <ClawHubItemCard
                              item={item}
                              locale={locale}
                              layout={layout}
                              installed={installedById.has(item.id)}
                              onInspect={() => setDrawer({ type: 'clawhub', item })}
                              onImport={() => setWarningTarget(item)}
                            />
                          ))}
                          {pluginsCursor && category === 'all' && (
                            <div className="flex justify-center pt-2">
                              <button
                                type="button"
                                disabled={loadingMorePlugins}
                                onClick={() => loadPlugins(packageFamily, pluginsCursor, true)}
                                className="h-10 rounded-lg border border-[#EAE6DD]/[0.12] bg-[#141416] px-6 text-xs font-semibold text-[#EAE6DD] transition-colors hover:border-[#EAE6DD]/[0.24] disabled:opacity-50"
                              >
                                {loadingMorePlugins
                                  ? locale === 'ar' ? 'جاري التحميل...' : 'Loading...'
                                  : locale === 'ar' ? 'عرض المزيد من الإضافات' : 'Load more plugins'}
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </section>
                  )}

                  {/* ── DEVELOPER DOCS & MCP DOCS SERVER ───────────────────────── */}
                  {view === 'docs' && <DocsView locale={locale} />}

                  {/* ── SYSTEM APPS DOWNLOAD HUB ────────────────────────────────── */}
                  {view === 'apps' && <AxozAppsView locale={locale} />}

                  {/* ── ACTIVE LIBRARY VIEW ─────────────────────────────────────── */}
                  {view === 'installed' && (
                    <section className="space-y-5">
                      <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <h1 className="text-2xl font-bold text-[#EAE6DD]">
                            {locale === 'ar' ? 'المكتبة المثبتة' : 'Installed Integrations'}
                          </h1>
                          <p className="mt-1 text-sm text-[#9E9A92]">
                            {locale === 'ar'
                              ? 'إدارة التشغيل والصلاحيات للتكاملات الرسمية والمستوردة.'
                              : 'Control runtime status and permissions for official and community integrations.'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {activeCommunityCount > 0 && (
                            <button
                              type="button"
                              onClick={handlePauseAllCommunity}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#C98F3A]/35 bg-[#C98F3A]/10 px-3 text-xs font-semibold text-[#D4A04A] hover:bg-[#C98F3A]/20"
                            >
                              <PauseCircle className="h-3.5 w-3.5" />
                              <span>{locale === 'ar' ? 'إيقاف المجتمعية' : 'Pause community'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setImportOpen(true)}
                            className="h-9 rounded-lg bg-[#EAE6DD] px-4 text-xs font-semibold text-[#09090B] hover:bg-white"
                          >
                            {locale === 'ar' ? 'استيراد جديد' : 'Import custom'}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#EAE6DD]/[0.08] bg-[#0C0C0F] p-1 w-fit">
                        {(
                          [
                            { id: 'all', en: 'All', ar: 'الكل' },
                            { id: 'official', en: 'Official', ar: 'رسمية' },
                            { id: 'clawhub', en: 'OpenClaw', ar: 'OpenClaw' },
                            { id: 'custom', en: 'Custom', ar: 'مخصصة' },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setInstalledSourceFilter(f.id)}
                            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                              installedSourceFilter === f.id
                                ? 'bg-[#212125] text-[#EAE6DD]'
                                : 'text-[#75716A] hover:text-[#EAE6DD]'
                            }`}
                          >
                            {f[locale]}
                          </button>
                        ))}
                      </div>

                      {filteredInstalled.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#EAE6DD]/[0.08] bg-[#141416] px-6 py-16 text-center">
                          <PackageCheck className="h-10 w-10 text-[#595650]" />
                          <h2 className="mt-4 text-base font-semibold text-[#EAE6DD]">
                            {locale === 'ar' ? 'لا توجد تكاملات مطابقة' : 'No matching integrations installed'}
                          </h2>
                          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#75716A]">
                            {locale === 'ar'
                              ? 'ابدأ بتفعيل إحدى أدوات «موثّق من Axoz» أو استورد مهارة من ClawHub.'
                              : 'Enable a Verified by Axoz connector or import a tool from ClawHub.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => setView('official')}
                            className="mt-5 h-9 rounded-lg bg-[#EAE6DD] px-4 text-xs font-semibold text-[#0D0D0E] hover:bg-white"
                          >
                            {locale === 'ar' ? 'تصفّح موثّق من Axoz' : 'Browse Verified'}
                          </button>
                        </div>
                      ) : (
                        <div className="overflow-hidden rounded-xl border border-[#EAE6DD]/[0.08] bg-[#141416]">
                          <div className="divide-y divide-white/[0.06]">
                            {filteredInstalled.map((item) => {
                              const isOfficial = item.source === 'official';
                              return (
                                <div
                                  key={item.id}
                                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#EAE6DD]/[0.02]"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-sm font-semibold text-[#EAE6DD]">{item.displayName}</span>
                                      <span className={`text-[11px] font-medium ${isOfficial ? 'text-[#5C9E82]' : 'text-[#DC5B40]'}`}>
                                        {isOfficial
                                          ? locale === 'ar' ? 'رسمي' : 'Official'
                                          : item.source === 'clawhub'
                                            ? 'OpenClaw'
                                            : locale === 'ar' ? 'مخصص' : 'Custom'}
                                      </span>
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#75716A]">
                                      <span>{KIND_LABEL[item.kind]?.[locale] || item.kind}</span>
                                      <span>·</span>
                                      <span dir="ltr" className="font-mono">v{item.version}</span>
                                      <span>·</span>
                                      <span>{ACCESS_MODE_LABEL[item.permissions.accessMode][locale]}</span>
                                      <span>·</span>
                                      <span className="font-mono tabular-nums">
                                        {item.permissions.allowedScopes.length} {locale === 'ar' ? 'صلاحية' : 'scopes'}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setPermissionsTarget(item)}
                                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#EAE6DD]/[0.12] px-3 text-xs font-medium text-[#C5C0B6] hover:border-[#EAE6DD]/[0.24] hover:text-[#EAE6DD]"
                                    >
                                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#5C9E82]" />
                                      <span>{locale === 'ar' ? 'الصلاحيات' : 'Permissions'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleEnabled(item)}
                                      className={`h-8 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                                        item.enabled
                                          ? 'border-[#5C9E82]/35 bg-[#5C9E82]/10 text-[#5C9E82]'
                                          : 'border-[#EAE6DD]/[0.12] bg-[#0C0C0F] text-[#75716A]'
                                      }`}
                                    >
                                      {item.enabled
                                        ? locale === 'ar' ? 'مفعّل' : 'Enabled'
                                        : locale === 'ar' ? 'متوقف' : 'Paused'}
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={locale === 'ar' ? 'إزالة' : 'Remove'}
                                      onClick={() => handleRemoveInstalled(item.id)}
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE6DD]/[0.1] text-[#75716A] hover:border-red-400/35 hover:text-red-300"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </section>
                  )}

                  {/* ── SETTINGS & PERMISSIONS CENTER ───────────────────────────── */}
                  {view === 'settings' && (
                    <SettingsCenterView
                      locale={locale}
                      settings={workspaceSettings}
                      installedItems={installedItems}
                      auditEntries={auditEntries}
                      savingSettings={savingSettings}
                      onUpdateSettings={handleUpdateSettings}
                      onOpenItemPermissions={(item) => setPermissionsTarget(item)}
                      onPauseAllCommunity={handlePauseAllCommunity}
                      onExportBundle={handleExportBundle}
                      onClearAudit={handleClearAudit}
                    />
                  )}
                </>
              )}
            </div>
          </main>
        </div>

        {/* Drawers & Modals */}
        <DetailDrawer
          selection={drawer}
          locale={locale}
          installed={drawer ? installedById.get(drawer.item.id) : null}
          onClose={() => setDrawer(null)}
          onInstallOfficial={(item) => setConfigTarget(item)}
          onImportClawHub={(item) => setWarningTarget(item)}
          onConfigurePermissions={(inst) => setPermissionsTarget(inst)}
          onRemoveInstalled={handleRemoveInstalled}
        />

        <PermissionsModal
          item={permissionsTarget}
          locale={locale}
          submitting={submitting}
          onClose={() => setPermissionsTarget(null)}
          onSave={handleSavePermissions}
        />

        <CommunityWarningModal
          item={warningTarget}
          locale={locale}
          submitting={submitting}
          onClose={() => setWarningTarget(null)}
          onConfirm={handleConfirmClawHubImport}
        />

        <OfficialConfigModal
          item={configTarget}
          existing={configTarget ? installedById.get(configTarget.id) : null}
          locale={locale}
          submitting={submitting}
          onClose={() => setConfigTarget(null)}
          onSave={handleSaveOfficial}
        />

        <ImportManifestModal
          open={importOpen}
          locale={locale}
          onClose={() => setImportOpen(false)}
          onImported={async (saved) => {
            setInstalledItems((prev) => [saved, ...prev.filter((i) => i.id !== saved.id)]);
            setView('installed');
            await refreshAudit();
            showToast(
              locale === 'ar'
                ? `تم استيراد ${saved.displayName} (وضع معزول)`
                : `Imported ${saved.displayName} in sandbox mode`,
              'amber'
            );
          }}
        />

        <AddCustomMcpModal
          open={addMcpOpen}
          locale={locale}
          onClose={() => setAddMcpOpen(false)}
          onAdded={async (saved) => {
            setInstalledItems((prev) => [saved, ...prev.filter((i) => i.id !== saved.id)]);
            await refreshAudit();
            showToast(
              locale === 'ar'
                ? `تم تسجيل أداة الربط ${saved.displayName} (وضع معزول)`
                : `Registered MCP connector ${saved.displayName}`
            );
          }}
        />

        {/* Filter Options & Visibility Control Modal */}
        <AnimatePresence>
          {filterOptionsOpen && (
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-[90] flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setFilterOptionsOpen(false)}
                className="absolute inset-0 bg-[#0D0D0E]/82 backdrop-blur-sm"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="axoz-hub-scroll relative z-10 max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#EAE6DD]/[0.12] bg-[#141416] p-6 shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#EAE6DD]">
                      {locale === 'ar' ? 'خيارات التصفية والظهور' : 'Filter & Visibility Options'}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#75716A]">
                      {locale === 'ar'
                        ? 'تحكم في الأقسام والتصنيفات التي تظهر في القائمة الجانبية وشريط التصفية.'
                        : 'Choose which sources and categories stay visible in your sidebar and filter bar.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFilterOptionsOpen(false)}
                    className="rounded-lg p-1 text-[#75716A] hover:bg-[#EAE6DD]/[0.06] hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Source Group Visibility */}
                <div className="mt-5 space-y-2 border-b border-[#EAE6DD]/[0.07] pb-4">
                  <div className="text-[11px] font-semibold text-[#9E9A92]">
                    {locale === 'ar' ? 'المصادر المعروضة' : 'Visible Sources'}
                  </div>
                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#EAE6DD]/[0.08] bg-[#14141C] px-3 py-2 text-xs text-[#EAE6DD]">
                    <span>{locale === 'ar' ? 'موثّق من Axoz' : 'Verified by Axoz'}</span>
                    <input
                      type="checkbox"
                      checked={showOfficialSource}
                      onChange={(e) => setShowOfficialSource(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#EAE6DD]"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#EAE6DD]/[0.08] bg-[#19191C] px-3 py-2 text-xs text-[#EAE6DD]">
                    <span>{locale === 'ar' ? 'ClawHub' : 'ClawHub'}</span>
                    <input
                      type="checkbox"
                      checked={showClawHubSource}
                      onChange={(e) => setShowClawHubSource(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#EAE6DD]"
                    />
                  </label>
                </div>

                {/* Category Visibility Matrix */}
                <div className="mt-4">
                  <div className="mb-2 text-[11px] font-semibold text-[#9E9A92]">
                    {locale === 'ar' ? 'التصنيفات الظاهرة في القائمة' : 'Visible Categories'}
                  </div>
                  <div className="space-y-1.5">
                    {liveCategories.map((cat) => {
                      const visible = !hiddenCategories.includes(cat.id);
                      return (
                        <label
                          key={cat.id}
                          className="flex cursor-pointer items-center justify-between rounded-lg border border-[#EAE6DD]/[0.07] bg-[#19191C] px-3 py-2 text-xs text-[#D4CFC4] hover:border-[#EAE6DD]/[0.14]"
                        >
                          <span className="flex items-center gap-2">
                            <span>{getCategoryLabel(cat.id, locale)}</span>
                            <span className="font-mono text-[10.5px] text-[#75716A]">{cat.total}</span>
                          </span>
                          <input
                            type="checkbox"
                            checked={visible}
                            onChange={() => toggleHiddenCategory(cat.id)}
                            className="h-4 w-4 rounded accent-[#EAE6DD]"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#EAE6DD]/[0.07] pt-4">
                  <button
                    type="button"
                    onClick={resetFilterVisibility}
                    className="text-xs font-medium text-[#9E9A92] hover:text-white"
                  >
                    {locale === 'ar' ? 'استعادة الافتراضي' : 'Reset defaults'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterOptionsOpen(false)}
                    className="h-8 rounded-lg bg-[#EAE6DD] px-4 text-xs font-semibold text-[#0D0D0E] hover:bg-white"
                  >
                    {locale === 'ar' ? 'تطبيق' : 'Done'}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className={`fixed bottom-5 end-5 z-[95] rounded-lg border px-4 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md ${
                toast.tone === 'amber'
                  ? 'border-[#C98F3A]/35 bg-[#17130A]/95 text-[#E5C585]'
                  : 'border-[#5C9E82]/35 bg-[#0A1713]/95 text-[#A7F3D0]'
              }`}
            >
              {toast.message}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

export default AxozHubApp;
