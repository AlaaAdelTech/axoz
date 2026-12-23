import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Blocks,
  Globe,
  LayoutGrid,
  List,
  Menu,
  PackageCheck,
  PauseCircle,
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
import {
  OPENCLAW_TERMINAL_AGENTS,
  TerminalAgentsView,
  type TerminalAgentSpec,
} from './components/TerminalAgentsView';
import { AxozAppsView } from './components/AxozAppsView';

const LOCALE_STORAGE_KEY = 'axoz-hub-locale';
const LAYOUT_STORAGE_KEY = 'axoz-hub-layout';

function detectLocale(): Locale {
  if (typeof window === 'undefined') return 'en';
  try {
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
      <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] bg-[#111114]">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="flex h-[72px] animate-pulse items-center gap-3.5 px-4">
            <div className="h-11 w-11 rounded-xl bg-white/[0.06]" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-1/3 rounded bg-white/[0.06]" />
              <div className="h-3 w-3/5 rounded bg-white/[0.04]" />
            </div>
            <div className="h-8 w-16 rounded-lg bg-white/[0.06]" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-[230px] animate-pulse rounded-xl border border-white/[0.07] bg-[#111114] p-5"
        >
          <div className="flex items-start justify-between">
            <div className="h-12 w-12 rounded-xl bg-white/[0.06]" />
            <div className="h-3 w-16 rounded bg-white/[0.05]" />
          </div>
          <div className="mt-4 h-4 w-3/5 rounded bg-white/[0.06]" />
          <div className="mt-2 h-3 w-2/5 rounded bg-white/[0.04]" />
          <div className="mt-4 h-3 w-full rounded bg-white/[0.04]" />
          <div className="mt-2 h-3 w-4/5 rounded bg-white/[0.04]" />
        </div>
      ))}
    </div>
  );
}

export function AxozHubApp() {
  const searchRef = useRef<HTMLInputElement>(null);
  const [locale, setLocaleState] = useState<Locale>(detectLocale);
  const [layout, setLayoutState] = useState<LayoutMode>(detectLayout);
  const [view, setView] = useState<HubView>('explore');
  const [category, setCategory] = useState<HubCategory>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'official' | 'clawhub'>('all');
  const [installedSourceFilter, setInstalledSourceFilter] = useState<'all' | 'official' | 'clawhub' | 'custom'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [skillSort, setSkillSort] = useState<SkillSort>('downloads');
  const [packageFamily, setPackageFamily] = useState<PackageFamily>('code-plugin');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'emerald' | 'amber' } | null>(null);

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

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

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
        ? 'Axoz Hub — سوق التكاملات الرسمي وسجل OpenClaw'
        : 'Axoz Hub — Official Integrations & OpenClaw Registry';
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

  const handleEnableTerminalAgent = async (agent: TerminalAgentSpec) => {
    try {
      const saved = await installHubItem({
        id: agent.id,
        slug: agent.harness,
        displayName: agent.name,
        summary: agent.summary[locale],
        source: 'official',
        kind: 'integration',
        category: 'agents',
        version: 'ACP',
        ownerHandle: agent.vendor,
        cliCommand: agent.spawnCmd,
        scopes: agent.scopes,
        config: { harness: agent.harness, protocol: agent.protocol },
      });
      setInstalledItems((prev) => [saved, ...prev.filter((i) => i.id !== saved.id)]);
      await refreshAudit();
      showToast(
        locale === 'ar'
          ? `تم ربط وكيل الطرفية ${agent.name}`
          : `Connected terminal agent ${agent.name}`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to connect agent.', 'amber');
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
    official: { en: 'Axoz Official', ar: 'تكاملات Axoz الرسمية' },
    'clawhub-skills': { en: 'Skills', ar: 'مهارات OpenClaw' },
    'mcp-servers': { en: 'MCP Servers', ar: 'خوادم MCP' },
    plugins: { en: 'Plugins', ar: 'الإضافات' },
    'terminal-agents': { en: 'Terminal Agents', ar: 'وكلاء الطرفية' },
    apps: { en: 'Axoz Apps', ar: 'تطبيقات Axoz' },
    installed: { en: 'Installed', ar: 'المثبتة لدي' },
    settings: { en: 'Settings & Access', ar: 'الإعدادات والصلاحيات' },
  };

  const renderLayoutSwitch = () => (
    <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/[0.09] bg-[#0C0C0F] p-0.5">
      <button
        type="button"
        onClick={() => setLayout('grid')}
        aria-label={locale === 'ar' ? 'عرض شبكي' : 'Grid view'}
        className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
          layout === 'grid' ? 'bg-[#1D1D23] text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#F4F4F5]'
        }`}
      >
        <LayoutGrid className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => setLayout('list')}
        aria-label={locale === 'ar' ? 'عرض قائمة' : 'List view'}
        className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
          layout === 'list' ? 'bg-[#1D1D23] text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#F4F4F5]'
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
      <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#111114]">
        {items.map((item) => (
          <React.Fragment key={item.id}>{renderItem(item)}</React.Fragment>
        ))}
      </div>
    ) : (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <React.Fragment key={item.id}>{renderItem(item)}</React.Fragment>
        ))}
      </div>
    );

  // Horizontal live filter strip synced with Official + ClawHub categories
  const renderLiveFilterBar = () => (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-3.5">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
            category === 'all' ? 'bg-[#2563EB] text-white' : 'text-[#71717F] hover:text-[#F4F4F6]'
          }`}
        >
          {locale === 'ar' ? 'الكل' : 'All'}
        </button>
        {liveCategories.slice(0, 8).map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
              category === cat.id ? 'bg-[#2563EB] text-white' : 'text-[#71717F] hover:text-[#F4F4F6]'
            }`}
          >
            <span>{getCategoryLabel(cat.id, locale)}</span>
            <span className={`font-mono text-[10.5px] tabular-nums ${category === cat.id ? 'text-blue-200' : 'text-[#525263]'}`}>{cat.total}</span>
          </button>
        ))}
      </div>

      {category !== 'all' && (
        <button
          type="button"
          onClick={() => setCategory('all')}
          className="whitespace-nowrap text-xs font-medium text-[#60A5FA] hover:text-white"
        >
          {locale === 'ar' ? 'مسح التصفية' : 'Reset filter'}
        </button>
      )}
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
          installedCount={installedItems.length}
          officialCount={officialItems.length}
          terminalAgentsCount={OPENCLAW_TERMINAL_AGENTS.length}
          mobileOpen={mobileMenuOpen}
          onSelectView={setView}
          onSelectCategory={setCategory}
          onOpenImport={() => setImportOpen(true)}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col bg-[#060609]">
          {/* Clean 3-Zone Top Bar */}
          <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-white/[0.08] bg-[#060609]/92 px-4 backdrop-blur-md sm:px-7">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label={locale === 'ar' ? 'فتح القائمة' : 'Open menu'}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] text-[#F4F4F5] lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="hidden items-center gap-2 text-[13px] sm:flex">
                <span className="text-[#71717A]">Axoz Hub</span>
                <span className="text-[#3F3F46]">/</span>
                <span className="font-semibold text-[#F4F4F5] whitespace-nowrap">
                  {viewTitle[view][locale]}
                </span>
              </div>
            </div>

            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
              <input
                ref={searchRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  locale === 'ar'
                    ? 'ابحث في المهارات وخوادم MCP والإضافات...'
                    : 'Search skills, MCP servers, plugins...'
                }
                className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#101015] ps-9 pe-16 text-xs text-[#F4F4F6] placeholder:text-[#71717F] transition-colors focus:border-[#3B82F6]/70 focus:outline-none sm:text-[13px]"
              />
              {searchQuery ? (
                <button
                  type="button"
                  aria-label={locale === 'ar' ? 'مسح البحث' : 'Clear search'}
                  onClick={() => setSearchQuery('')}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#F4F4F5]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd
                  dir="ltr"
                  className="pointer-events-none absolute end-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-white/[0.1] bg-[#18181D] px-1.5 py-0.5 font-mono text-[10px] text-[#71717A] sm:inline-block"
                >
                  ⌘K
                </kbd>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.1] bg-[#111114] px-3 text-xs font-medium text-[#D4D4D8] transition-colors hover:border-white/[0.22] hover:text-[#F4F4F5]"
            >
              <Globe className="h-3.5 w-3.5 text-[#A1A1AA]" />
              <span>{locale === 'ar' ? 'English' : 'العربية'}</span>
            </button>
          </header>

          {/* Main scrollable catalog viewport */}
          <main className="axoz-hub-scroll flex-1 overflow-y-auto px-4 py-6 sm:px-7 sm:py-7">
            <div className="mx-auto max-w-6xl space-y-8">
              {/* GLOBAL LIVE SEARCH */}
              {debouncedQuery ? (
                <section className="space-y-8">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-xl font-bold text-[#F4F4F5]">
                      {locale === 'ar'
                        ? `نتائج البحث عن «${debouncedQuery}»`
                        : `Search results for “${debouncedQuery}”`}
                    </h1>
                    <div className="flex items-center gap-3">
                      {renderLayoutSwitch()}
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
                      >
                        {locale === 'ar' ? 'إلغاء' : 'Clear'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#10B981]">
                      <ShieldCheck className="h-4 w-4" />
                      <span className="tabular-nums">
                        {locale === 'ar'
                          ? `تكاملات Axoz الرسمية (${filteredOfficial.length})`
                          : `Axoz Official (${filteredOfficial.length})`}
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
                      <p className="text-xs text-[#71717A]">
                        {locale === 'ar' ? 'لا توجد مطابقة في التكاملات الرسمية.' : 'No matching official integrations.'}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#FB923C]">
                      <OpenClawMark className="h-4 w-4" />
                      <span className="tabular-nums">
                        {locale === 'ar'
                          ? `سجل OpenClaw ClawHub (${searchResults.length})`
                          : `OpenClaw ClawHub (${searchResults.length})`}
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
                      <p className="text-xs text-[#71717A]">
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
                        officialCount={officialItems.length}
                        liveItems={spotlightLiveIcons}
                        onOpenOfficial={() => setView('official')}
                        onOpenClawHub={() => setView('clawhub-skills')}
                        onOpenTerminalAgents={() => setView('terminal-agents')}
                        onInspectSkill={(item) => setDrawer({ type: 'clawhub', item })}
                      />

                      {renderLiveFilterBar()}

                      {/* Official Axoz Section */}
                      <section>
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h2 className="flex items-center gap-2 text-[17px] font-semibold text-[#F4F4F5]">
                              <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                              <span>{locale === 'ar' ? 'تكاملات Axoz الرسمية' : 'Official Axoz Integrations'}</span>
                            </h2>
                            <p className="mt-0.5 text-xs text-[#71717A]">
                              {category === 'all'
                                ? locale === 'ar'
                                  ? 'موثّقة ومدقّقة بعزل مستقل لكل عميل وصلاحيات محددة'
                                  : 'First-party connectors audited for tenant isolation and least privilege'
                                : `${getCategoryLabel(category, locale)} · ${filteredOfficial.length}`}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            {renderLayoutSwitch()}
                            <button
                              type="button"
                              onClick={() => setView('official')}
                              className="text-xs font-medium text-[#10B981] hover:text-white"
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
                          <div className="rounded-xl border border-white/[0.08] bg-[#111114] p-7 text-center text-xs text-[#71717A]">
                            {locale === 'ar' ? 'لا توجد تكاملات رسمية ضمن هذا التصنيف.' : 'No official integrations match this category.'}
                          </div>
                        )}
                      </section>

                      {/* MCP Servers Preview */}
                      {filteredMcpClawHub.length > 0 && (
                        <section>
                          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h2 className="flex items-center gap-2 text-[17px] font-semibold text-[#F4F4F5]">
                                <Server className="h-4 w-4 text-[#FB923C]" />
                                <span>{locale === 'ar' ? 'خوادم MCP المميزة' : 'Featured MCP Servers'}</span>
                              </h2>
                              <p className="mt-0.5 text-xs text-[#71717A]">
                                {locale === 'ar'
                                  ? 'بروتوكول Model Context Protocol لتوصيل الأدوات والبيانات مباشرةً'
                                  : 'Connect external data and tools over Model Context Protocol'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setView('mcp-servers')}
                              className="text-xs font-medium text-[#FB923C] hover:text-white"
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
                            <h2 className="flex items-center gap-2 text-[17px] font-semibold text-[#F4F4F5]">
                              <OpenClawMark className="h-4 w-4" />
                              <span>{locale === 'ar' ? 'الأكثر تحميلاً من OpenClaw ClawHub' : 'Popular on OpenClaw ClawHub'}</span>
                            </h2>
                            <p className="mt-0.5 text-xs text-[#71717A]">
                              {locale === 'ar'
                                ? 'مباشرةً من clawhub.ai · تُستورد في الوضع المعزول وعلى مسؤوليتك'
                                : 'Live from clawhub.ai · imported into sandbox mode under your responsibility'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setView('clawhub-skills')}
                            className="text-xs font-medium text-[#FB923C] hover:text-white"
                          >
                            {locale === 'ar' ? 'كل المهارات' : 'All skills'}
                          </button>
                        </div>

                        {loadingSkills ? (
                          <CardSkeletonGrid count={6} layout={layout} />
                        ) : skillsError ? (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/25 bg-[#111114] p-5 text-xs text-[#FDE68A]">
                            <span>{skillsError}</span>
                            <button
                              type="button"
                              onClick={() => loadSkills(skillSort, null, false)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/35 px-3 py-1.5 font-medium"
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
                          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-[#F4F4F5]">
                            <ShieldCheck className="h-5 w-5 text-[#10B981]" />
                            <span>{locale === 'ar' ? 'تكاملات Axoz الرسمية' : 'Official Axoz Integrations'}</span>
                          </h1>
                          <p className="mt-1 text-sm text-[#A1A1AA]">
                            {locale === 'ar'
                              ? 'موصلات وقنوات وخوادم MCP معتمدة ومدققة من فريق Axoz.'
                              : 'Verified connectors, channels, and scoped MCP servers maintained by Axoz.'}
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
                          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-[#F4F4F5]">
                            <OpenClawMark className="h-6 w-6" />
                            <span>{locale === 'ar' ? 'مهارات OpenClaw ClawHub' : 'OpenClaw ClawHub Skills'}</span>
                          </h1>
                          <p className="mt-1 text-sm text-[#A1A1AA]">
                            {locale === 'ar'
                              ? 'تصفّح واستورد المهارات مباشرةً من السجل الرسمي clawhub.ai.'
                              : 'Browse and import skills live from clawhub.ai directly inside Axoz Hub.'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0C0C0F] p-1">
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
                                    ? 'bg-[#1D1D23] text-[#F4F4F5]'
                                    : 'text-[#71717A] hover:text-[#F4F4F5]'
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

                      <div className="rounded-xl border border-[#F59E0B]/20 bg-[#F59E0B]/[0.05] px-4 py-2.5 text-xs leading-relaxed text-[#FDE68A]">
                        {locale === 'ar'
                          ? 'تُبث هذه المهارات من سوق OpenClaw ClawHub العام وتُستورد في الوضع المعزول (Sandbox) على مسؤولية المستخدم.'
                          : 'Streamed live from the public OpenClaw ClawHub registry. Community imports start in sandbox mode under your responsibility.'}
                      </div>

                      {loadingSkills ? (
                        <CardSkeletonGrid count={9} layout={layout} />
                      ) : skillsError ? (
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/25 bg-[#111114] p-6 text-sm text-[#FDE68A]">
                          <span>{skillsError}</span>
                          <button
                            type="button"
                            onClick={() => loadSkills(skillSort, null, false)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/35 px-3 py-1.5 text-xs font-semibold"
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
                                className="h-10 rounded-lg border border-white/[0.12] bg-[#111114] px-6 text-xs font-semibold text-[#F4F4F5] transition-colors hover:border-white/[0.24] disabled:opacity-50"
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

                  {/* ── DEDICATED MCP SERVERS VIEW ──────────────────────────────── */}
                  {view === 'mcp-servers' && (
                    <section className="space-y-6">
                      <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-[#F4F4F5]">
                            <Server className="h-5 w-5 text-[#FB923C]" />
                            <span>{locale === 'ar' ? 'خوادم MCP' : 'MCP Servers'}</span>
                          </h1>
                          <p className="mt-1 text-sm text-[#A1A1AA]">
                            {locale === 'ar'
                              ? 'خوادم Model Context Protocol الرسمية من Axoz وخوادم المجتمع من سجل OpenClaw.'
                              : 'Official Axoz MCP gateways alongside live Model Context Protocol servers from OpenClaw.'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0C0C0F] p-1">
                            {(
                              [
                                { id: 'all', en: 'All', ar: 'الكل' },
                                { id: 'official', en: 'Axoz Official', ar: 'رسمية' },
                                { id: 'clawhub', en: 'OpenClaw', ar: 'OpenClaw' },
                              ] as const
                            ).map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => setSourceFilter(f.id)}
                                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                                  sourceFilter === f.id
                                    ? 'bg-[#1D1D23] text-[#F4F4F5]'
                                    : 'text-[#71717A] hover:text-[#F4F4F5]'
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

                      {(sourceFilter === 'all' || sourceFilter === 'official') && filteredMcpOfficial.length > 0 && (
                        <div>
                          <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#10B981]">
                            <ShieldCheck className="h-4 w-4" />
                            <span>{locale === 'ar' ? 'خوادم MCP الرسمية من Axoz' : 'Official Axoz MCP'}</span>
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
                          <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#FB923C]">
                            <OpenClawMark className="h-4 w-4" />
                            <span>{locale === 'ar' ? 'خوادم MCP من OpenClaw ClawHub' : 'OpenClaw ClawHub MCP Servers'}</span>
                          </h2>
                          {loadingMcp ? (
                            <CardSkeletonGrid count={6} layout={layout} />
                          ) : mcpError ? (
                            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/25 bg-[#111114] p-5 text-xs text-[#FDE68A]">
                              <span>{mcpError}</span>
                              <button
                                type="button"
                                onClick={loadMcp}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/35 px-3 py-1.5 font-semibold"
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
                            <div className="rounded-xl border border-white/[0.08] bg-[#111114] p-7 text-center text-xs text-[#71717A]">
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
                          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-[#F4F4F5]">
                            <Blocks className="h-5 w-5 text-[#FB923C]" />
                            <span>{locale === 'ar' ? 'إضافات OpenClaw' : 'OpenClaw Plugins'}</span>
                          </h1>
                          <p className="mt-1 text-sm text-[#A1A1AA]">
                            {locale === 'ar'
                              ? 'إضافات برمجية وحزم توسعة رسمية ومجتمعية من سجل ClawHub.'
                              : 'Code plugins and bundle extensions streamed live from OpenClaw ClawHub.'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0C0C0F] p-1">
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
                                    ? 'bg-[#1D1D23] text-[#F4F4F5]'
                                    : 'text-[#71717A] hover:text-[#F4F4F5]'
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

                      <div className="rounded-xl border border-[#F59E0B]/20 bg-[#F59E0B]/[0.05] px-4 py-2.5 text-xs leading-relaxed text-[#FDE68A]">
                        {locale === 'ar'
                          ? 'تعمل الإضافات الخارجية بصلاحياتها الخاصة — راجع النطاقات والشبكة من قسم الإعدادات والصلاحيات.'
                          : 'External plugins execute third-party logic. Review scopes and network access in Settings & Access.'}
                      </div>

                      {loadingPlugins ? (
                        <CardSkeletonGrid count={9} layout={layout} />
                      ) : pluginsError ? (
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/25 bg-[#111114] p-6 text-sm text-[#FDE68A]">
                          <span>{pluginsError}</span>
                          <button
                            type="button"
                            onClick={() => loadPlugins(packageFamily, null, false)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/35 px-3 py-1.5 text-xs font-semibold"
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
                                className="h-10 rounded-lg border border-white/[0.12] bg-[#111114] px-6 text-xs font-semibold text-[#F4F4F5] transition-colors hover:border-white/[0.24] disabled:opacity-50"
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

                  {/* ── TERMINAL CODING AGENTS VIEW ─────────────────────────────── */}
                  {view === 'terminal-agents' && (
                    <TerminalAgentsView
                      locale={locale}
                      installedById={installedById}
                      onEnableAgent={handleEnableTerminalAgent}
                      onConfigurePermissions={(inst) => setPermissionsTarget(inst)}
                    />
                  )}

                  {/* ── AXOZ APPS DOWNLOAD HUB ──────────────────────────────────── */}
                  {view === 'apps' && <AxozAppsView locale={locale} />}

                  {/* ── INSTALLED LIBRARY VIEW ──────────────────────────────────── */}
                  {view === 'installed' && (
                    <section className="space-y-5">
                      <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <h1 className="text-2xl font-bold text-[#F4F4F5]">
                            {locale === 'ar' ? 'المكتبة المثبتة' : 'Installed Integrations'}
                          </h1>
                          <p className="mt-1 text-sm text-[#A1A1AA]">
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
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3 text-xs font-semibold text-[#FBBF24] hover:bg-[#F59E0B]/20"
                            >
                              <PauseCircle className="h-3.5 w-3.5" />
                              <span>{locale === 'ar' ? 'إيقاف المجتمعية' : 'Pause community'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setImportOpen(true)}
                            className="h-9 rounded-lg bg-[#F4F4F5] px-4 text-xs font-semibold text-[#09090B] hover:bg-white"
                          >
                            {locale === 'ar' ? 'استيراد جديد' : 'Import custom'}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0C0C0F] p-1 w-fit">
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
                                ? 'bg-[#1D1D23] text-[#F4F4F5]'
                                : 'text-[#71717A] hover:text-[#F4F4F5]'
                            }`}
                          >
                            {f[locale]}
                          </button>
                        ))}
                      </div>

                      {filteredInstalled.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#111114] px-6 py-16 text-center">
                          <PackageCheck className="h-10 w-10 text-[#52525B]" />
                          <h2 className="mt-4 text-base font-semibold text-[#F4F4F5]">
                            {locale === 'ar' ? 'لا توجد تكاملات مطابقة' : 'No matching integrations installed'}
                          </h2>
                          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#71717A]">
                            {locale === 'ar'
                              ? 'ابدأ بتفعيل أحد تكاملات Axoz الرسمية أو استورد مهارة من سجل OpenClaw ClawHub.'
                              : 'Enable an official Axoz connector or import a community skill from OpenClaw ClawHub.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => setView('official')}
                            className="mt-5 h-9 rounded-lg bg-[#F4F4F5] px-4 text-xs font-semibold text-[#09090B]"
                          >
                            {locale === 'ar' ? 'تصفح الرسمية' : 'Browse official'}
                          </button>
                        </div>
                      ) : (
                        <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#111114]">
                          <div className="divide-y divide-white/[0.06]">
                            {filteredInstalled.map((item) => {
                              const isOfficial = item.source === 'official';
                              return (
                                <div
                                  key={item.id}
                                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-white/[0.02]"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-sm font-semibold text-[#F4F4F5]">{item.displayName}</span>
                                      <span className={`text-[11px] font-medium ${isOfficial ? 'text-[#10B981]' : 'text-[#FB923C]'}`}>
                                        {isOfficial
                                          ? locale === 'ar' ? 'رسمي' : 'Official'
                                          : item.source === 'clawhub'
                                            ? 'OpenClaw'
                                            : locale === 'ar' ? 'مخصص' : 'Custom'}
                                      </span>
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#71717A]">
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
                                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.12] px-3 text-xs font-medium text-[#D4D4D8] hover:border-white/[0.24] hover:text-[#F4F4F5]"
                                    >
                                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#10B981]" />
                                      <span>{locale === 'ar' ? 'الصلاحيات' : 'Permissions'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleEnabled(item)}
                                      className={`h-8 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                                        item.enabled
                                          ? 'border-[#10B981]/35 bg-[#10B981]/10 text-[#10B981]'
                                          : 'border-white/[0.12] bg-[#0C0C0F] text-[#71717A]'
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
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] text-[#71717A] hover:border-red-400/35 hover:text-red-300"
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

        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className={`fixed bottom-5 end-5 z-[95] rounded-lg border px-4 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md ${
                toast.tone === 'amber'
                  ? 'border-[#F59E0B]/35 bg-[#17130A]/95 text-[#FDE68A]'
                  : 'border-[#10B981]/35 bg-[#0A1713]/95 text-[#A7F3D0]'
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
