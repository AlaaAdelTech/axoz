import React, { useEffect, useState } from 'react';
import {
  Download,
  History,
  PauseCircle,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  ACCESS_MODE_LABEL,
  type AccessMode,
  type HubAuditEntry,
  type HubWorkspaceSettings,
  type InstalledHubItem,
  type Locale,
} from '../types';

interface SettingsCenterViewProps {
  locale: Locale;
  settings: HubWorkspaceSettings | null;
  installedItems: InstalledHubItem[];
  auditEntries: HubAuditEntry[];
  savingSettings: boolean;
  onUpdateSettings: (patch: Partial<HubWorkspaceSettings>) => void;
  onOpenItemPermissions: (item: InstalledHubItem) => void;
  onPauseAllCommunity: () => void;
  onExportBundle: () => void;
  onClearAudit: () => void;
}

const AUDIT_ACTION_LABEL: Record<HubAuditEntry['action'], { en: string; ar: string }> = {
  install: { en: 'Installed', ar: 'تثبيت' },
  toggle: { en: 'Status changed', ar: 'تغيير حالة' },
  update_config: { en: 'Configured', ar: 'تحديث إعدادات' },
  update_permissions: { en: 'Permissions updated', ar: 'تحديث صلاحيات' },
  pause_community: { en: 'Emergency pause', ar: 'إيقاف طوارئ' },
  update_settings: { en: 'Policy updated', ar: 'تحديث سياسة' },
  remove: { en: 'Removed', ar: 'إزالة' },
};

function formatTime(iso: string, locale: Locale): string {
  try {
    return new Date(iso).toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function SettingsCenterView({
  locale,
  settings,
  installedItems,
  auditEntries,
  savingSettings,
  onUpdateSettings,
  onOpenItemPermissions,
  onPauseAllCommunity,
  onExportBundle,
  onClearAudit,
}: SettingsCenterViewProps) {
  const [tab, setTab] = useState<'policies' | 'permissions' | 'audit'>('policies');
  const [timeoutInput, setTimeoutInput] = useState(30);
  const [rateInput, setRateInput] = useState(60);

  useEffect(() => {
    if (!settings) return;
    setTimeoutInput(settings.defaultTimeoutSeconds);
    setRateInput(settings.defaultRateLimitPerMinute);
  }, [settings]);

  const activeCommunityCount = installedItems.filter(
    (i) => i.source !== 'official' && i.enabled
  ).length;
  const officialInstalledCount = installedItems.filter((i) => i.source === 'official').length;

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#EAE6DD]/[0.08] pb-5">
        <div>
          <h1
            className={`text-2xl font-bold text-[#EAE6DD] ${
              locale === 'ar' ? 'tracking-normal' : 'tracking-[-0.02em]'
            }`}
          >
            {locale === 'ar' ? 'الإعدادات والصلاحيات' : 'Settings & Permissions'}
          </h1>
          <p className="mt-1 text-sm text-[#9E9A92]">
            {locale === 'ar'
              ? 'تحكم في سياسات استيراد الإضافات، وصلاحيات كل تكامل، وسجل المراجعة الأمنية.'
              : 'Configure workspace import policies, per-integration permissions, and the activity audit log.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportBundle}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#EAE6DD]/[0.12] bg-[#141416] px-3.5 text-xs font-medium text-[#EAE6DD] transition-colors hover:border-[#EAE6DD]/[0.24]"
          >
            <Download className="h-3.5 w-3.5 text-[#9E9A92]" />
            <span>{locale === 'ar' ? 'تصدير الإعدادات JSON' : 'Export config JSON'}</span>
          </button>
          <button
            type="button"
            onClick={onPauseAllCommunity}
            disabled={activeCommunityCount === 0}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C98F3A]/35 bg-[#C98F3A]/10 px-3.5 text-xs font-semibold text-[#D4A04A] transition-colors hover:bg-[#C98F3A]/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <PauseCircle className="h-3.5 w-3.5" />
            <span>
              {locale === 'ar'
                ? `إيقاف المجتمعية (${activeCommunityCount})`
                : `Pause community (${activeCommunityCount})`}
            </span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#EAE6DD]/[0.08] bg-[#0C0C0F] p-1 w-fit">
        {(
          [
            {
              id: 'policies',
              icon: ShieldCheck,
              en: 'Workspace Policies',
              ar: 'سياسات مساحة العمل',
            },
            {
              id: 'permissions',
              icon: SlidersHorizontal,
              en: `Permissions (${installedItems.length})`,
              ar: `صلاحيات التكاملات (${installedItems.length})`,
            },
            {
              id: 'audit',
              icon: History,
              en: `Audit Log (${auditEntries.length})`,
              ar: `سجل النشاط (${auditEntries.length})`,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-[#1A1A20] text-[#EAE6DD]'
                  : 'text-[#9E9A92] hover:text-[#EAE6DD]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item[locale]}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: WORKSPACE POLICIES */}
      {tab === 'policies' && settings && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-[#EAE6DD]/[0.08] bg-[#141416]">
              {/* ClawHub toggle */}
              <div className="flex items-center justify-between gap-4 px-5 py-4">
                <div>
                  <div className="text-sm font-medium text-[#EAE6DD]">
                    {locale === 'ar'
                      ? 'السماح بالاستيراد من ClawHub'
                      : 'Allow imports from ClawHub'}
                  </div>
                  <div className="mt-0.5 text-xs text-[#75716A]">
                    {locale === 'ar'
                      ? 'يمكن إيقاف هذا الخيار لقصر السوق على أدوات «موثّق من Axoz» فقط.'
                      : 'Disable to lock this workspace exclusively to Verified by Axoz connectors.'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={savingSettings}
                  checked={settings.allowClawHubImports}
                  onChange={(e) => onUpdateSettings({ allowClawHubImports: e.target.checked })}
                  className="h-4 w-4 shrink-0 cursor-pointer accent-[#5C9E82]"
                />
              </div>

              {/* Custom Manifest toggle */}
              <div className="flex items-center justify-between gap-4 px-5 py-4">
                <div>
                  <div className="text-sm font-medium text-[#EAE6DD]">
                    {locale === 'ar'
                      ? 'السماح باستيراد ملفات Manifest المخصصة'
                      : 'Allow custom JSON & HTTPS manifest imports'}
                  </div>
                  <div className="mt-0.5 text-xs text-[#75716A]">
                    {locale === 'ar'
                      ? 'يتحكم في زر استيراد ملفات التعريف الخارجية عبر JSON أو روابط HTTPS.'
                      : 'Controls whether team members can add unverified custom manifests.'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={savingSettings}
                  checked={settings.allowCustomManifests}
                  onChange={(e) => onUpdateSettings({ allowCustomManifests: e.target.checked })}
                  className="h-4 w-4 shrink-0 cursor-pointer accent-[#5C9E82]"
                />
              </div>

              {/* Human-in-the-loop toggle */}
              <div className="flex items-center justify-between gap-4 px-5 py-4">
                <div>
                  <div className="text-sm font-medium text-[#EAE6DD]">
                    {locale === 'ar'
                      ? 'طلب موافقة بشرية قبل عمليات الكتابة والإرسال'
                      : 'Require human approval for write/send actions'}
                  </div>
                  <div className="mt-0.5 text-xs text-[#75716A]">
                    {locale === 'ar'
                      ? 'يُفعّل تلقائيًا على جميع التكاملات الجديدة قبل تنفيذ أي إجراء مؤثر.'
                      : 'Applied by default to newly installed integrations before destructive writes.'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={savingSettings}
                  checked={settings.globalRequireApprovalForWrites}
                  onChange={(e) =>
                    onUpdateSettings({ globalRequireApprovalForWrites: e.target.checked })
                  }
                  className="h-4 w-4 shrink-0 cursor-pointer accent-[#5C9E82]"
                />
              </div>

              {/* Block external network toggle */}
              <div className="flex items-center justify-between gap-4 px-5 py-4">
                <div>
                  <div className="text-sm font-medium text-[#EAE6DD]">
                    {locale === 'ar'
                      ? 'حظر الشبكة الخارجية افتراضيًا للإضافات المجتمعية'
                      : 'Block outbound network by default for community imports'}
                  </div>
                  <div className="mt-0.5 text-xs text-[#75716A]">
                    {locale === 'ar'
                      ? 'يمنع المهارات والإضافات غير الرسمية من إجراء اتصالات خارجية حتى تسمح بذلك.'
                      : 'Keeps newly imported community items offline until explicitly permitted.'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={savingSettings}
                  checked={settings.blockUnverifiedExternalNetwork}
                  onChange={(e) =>
                    onUpdateSettings({ blockUnverifiedExternalNetwork: e.target.checked })
                  }
                  className="h-4 w-4 shrink-0 cursor-pointer accent-[#5C9E82]"
                />
              </div>

              {/* Default community mode */}
              <div className="px-5 py-4">
                <div className="text-sm font-medium text-[#EAE6DD]">
                  {locale === 'ar'
                    ? 'الوضع الافتراضي للتكاملات المجتمعية الجديدة'
                    : 'Default mode for new community imports'}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {(['sandbox', 'restricted', 'workspace'] as AccessMode[]).map((mode) => {
                    const active = settings.defaultCommunityAccessMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        disabled={savingSettings}
                        onClick={() => onUpdateSettings({ defaultCommunityAccessMode: mode })}
                        className={`rounded-xl border px-3.5 py-2.5 text-start transition-colors ${
                          active
                            ? 'border-[#5C9E82]/45 bg-[#5C9E82]/10 text-[#EAE6DD]'
                            : 'border-[#EAE6DD]/[0.08] bg-[#0C0C0F] text-[#9E9A92] hover:border-[#EAE6DD]/[0.16]'
                        }`}
                      >
                        <div className="text-xs font-semibold">{ACCESS_MODE_LABEL[mode][locale]}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Default runtime limits */}
              <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#9E9A92]">
                    {locale === 'ar' ? 'المهلة الافتراضية (ثانية)' : 'Default timeout (seconds)'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={5}
                      max={120}
                      value={timeoutInput}
                      onChange={(e) => setTimeoutInput(Number(e.target.value))}
                      className="h-9 flex-1 rounded-lg border border-[#EAE6DD]/[0.1] bg-[#0C0C0F] px-3 font-mono text-xs tabular-nums text-[#EAE6DD]"
                    />
                    <button
                      type="button"
                      disabled={savingSettings}
                      onClick={() => onUpdateSettings({ defaultTimeoutSeconds: timeoutInput })}
                      className="h-9 rounded-lg border border-[#EAE6DD]/[0.12] px-3 text-xs font-medium text-[#EAE6DD] hover:bg-[#EAE6DD]/[0.06]"
                    >
                      {locale === 'ar' ? 'تطبيق' : 'Apply'}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#9E9A92]">
                    {locale === 'ar' ? 'حد الطلبات الافتراضي (طلب/دقيقة)' : 'Default rate limit (req/min)'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={10}
                      max={600}
                      value={rateInput}
                      onChange={(e) => setRateInput(Number(e.target.value))}
                      className="h-9 flex-1 rounded-lg border border-[#EAE6DD]/[0.1] bg-[#0C0C0F] px-3 font-mono text-xs tabular-nums text-[#EAE6DD]"
                    />
                    <button
                      type="button"
                      disabled={savingSettings}
                      onClick={() => onUpdateSettings({ defaultRateLimitPerMinute: rateInput })}
                      className="h-9 rounded-lg border border-[#EAE6DD]/[0.12] px-3 text-xs font-medium text-[#EAE6DD] hover:bg-[#EAE6DD]/[0.06]"
                    >
                      {locale === 'ar' ? 'تطبيق' : 'Apply'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Summary Rail */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-[#EAE6DD]/[0.08] bg-[#141416] p-5">
              <div className="text-xs font-semibold text-[#EAE6DD]">
                {locale === 'ar' ? 'ملخص الأمان الحالي' : 'Governance Overview'}
              </div>
              <dl className="mt-4 divide-y divide-white/[0.06] text-xs">
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-[#9E9A92]">
                    {locale === 'ar' ? 'التكاملات الرسمية المثبتة' : 'Official installed'}
                  </dt>
                  <dd className="font-mono font-semibold tabular-nums text-[#5C9E82]">
                    {officialInstalledCount}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-[#9E9A92]">
                    {locale === 'ar' ? 'المجتمعية النشطة' : 'Active community'}
                  </dt>
                  <dd className="font-mono font-semibold tabular-nums text-[#DC5B40]">
                    {activeCommunityCount}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-[#9E9A92]">
                    {locale === 'ar' ? 'أحداث سجل النشاط' : 'Audit events'}
                  </dt>
                  <dd className="font-mono font-semibold tabular-nums text-[#EAE6DD]">
                    {auditEntries.length}
                  </dd>
                </div>
              </dl>
              <p className="mt-4 text-[11px] leading-relaxed text-[#75716A]">
                {locale === 'ar'
                  ? 'لا يتم تخزين أي مفاتيح API أو رموز سرية في المتصفح أو داخل ملف التصدير.'
                  : 'Private API tokens and secrets are never persisted in the browser or exported JSON bundle.'}
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* TAB 2: PER-INTEGRATION PERMISSIONS MATRIX */}
      {tab === 'permissions' && (
        <div className="overflow-hidden rounded-2xl border border-[#EAE6DD]/[0.08] bg-[#141416]">
          {installedItems.length === 0 ? (
            <div className="px-6 py-14 text-center text-xs text-[#75716A]">
              {locale === 'ar'
                ? 'لا توجد تكاملات مثبتة حالياً لضبط صلاحياتها.'
                : 'Install an integration first to configure its permissions and limits.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-start text-xs">
                <thead className="border-b border-[#EAE6DD]/[0.07] bg-[#0C0C0F] text-[#75716A]">
                  <tr>
                    <th className="px-5 py-3 text-start font-medium">
                      {locale === 'ar' ? 'التكامل' : 'Integration'}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">
                      {locale === 'ar' ? 'المصدر' : 'Source'}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">
                      {locale === 'ar' ? 'الوضع' : 'Access mode'}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">
                      {locale === 'ar' ? 'الصلاحيات' : 'Scopes'}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">
                      {locale === 'ar' ? 'الشبكة الخارجية' : 'Outbound net'}
                    </th>
                    <th className="px-5 py-3 text-end font-medium">
                      {locale === 'ar' ? 'إدارة' : 'Action'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {installedItems.map((item) => {
                    const isOfficial = item.source === 'official';
                    return (
                      <tr key={item.id} className="transition-colors hover:bg-[#EAE6DD]/[0.02]">
                        <td className="px-5 py-3.5 font-medium text-[#EAE6DD]">
                          {item.displayName}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={isOfficial ? 'text-[#5C9E82]' : 'text-[#DC5B40]'}>
                            {isOfficial
                              ? locale === 'ar' ? 'Axoz رسمي' : 'Official'
                              : item.source === 'clawhub'
                                ? 'OpenClaw'
                                : locale === 'ar' ? 'مخصص' : 'Custom'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-[#9E9A92]">
                          {ACCESS_MODE_LABEL[item.permissions.accessMode][locale]}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-[#EAE6DD]">
                          {item.permissions.allowedScopes.length}
                        </td>
                        <td className="px-4 py-3.5 text-[#9E9A92]">
                          {item.permissions.allowExternalNetwork
                            ? locale === 'ar' ? 'مسموح' : 'Allowed'
                            : locale === 'ar' ? 'معزول' : 'Blocked'}
                        </td>
                        <td className="px-5 py-3.5 text-end">
                          <button
                            type="button"
                            onClick={() => onOpenItemPermissions(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAE6DD]/[0.12] px-3 py-1.5 text-xs font-medium text-[#EAE6DD] hover:border-[#EAE6DD]/[0.24]"
                          >
                            <Settings2 className="h-3.5 w-3.5 text-[#9E9A92]" />
                            <span>{locale === 'ar' ? 'تعديل' : 'Configure'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: AUDIT LOG */}
      {tab === 'audit' && (
        <div className="space-y-3">
          {auditEntries.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClearAudit}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAE6DD]/[0.1] px-3 py-1.5 text-xs text-[#9E9A92] hover:border-red-400/35 hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{locale === 'ar' ? 'مسح السجل' : 'Clear log'}</span>
              </button>
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-[#EAE6DD]/[0.08] bg-[#141416]">
            {auditEntries.length === 0 ? (
              <div className="px-6 py-14 text-center text-xs text-[#75716A]">
                {locale === 'ar'
                  ? 'لا توجد تغييرات مسجلة بعد. سيظهر هنا كل تثبيت أو تعديل صلاحيات أو إيقاف.'
                  : 'No activity recorded yet. Installs, permission edits, and pauses will appear here.'}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {auditEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-[#EAE6DD]">{entry.targetName}</span>
                        <span aria-hidden="true" className="text-[#595650]">·</span>
                        <span className="text-[#5C9E82]">
                          {AUDIT_ACTION_LABEL[entry.action]?.[locale] || entry.action}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[#9E9A92]">{entry.summary}</p>
                    </div>
                    <span dir="ltr" className="shrink-0 font-mono text-[11px] tabular-nums text-[#75716A]">
                      {formatTime(entry.timestamp, locale)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
