import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { getClawHubSkillDetail } from '../api';
import {
  KIND_LABEL,
  type ClawHubItem,
  type ClawHubSkillDetail,
  type InstalledHubItem,
  type Locale,
  type OfficialIntegration,
} from '../types';
import { OpenClawMark } from './BrandMarks';

export type DrawerSelection =
  | { type: 'official'; item: OfficialIntegration }
  | { type: 'clawhub'; item: ClawHubItem }
  | null;

interface DetailDrawerProps {
  selection: DrawerSelection;
  locale: Locale;
  installed?: InstalledHubItem | null;
  onClose: () => void;
  onInstallOfficial: (item: OfficialIntegration) => void;
  onImportClawHub: (item: ClawHubItem) => void;
  onConfigurePermissions: (installed: InstalledHubItem) => void;
  onRemoveInstalled: (id: string) => void;
}

export function DetailDrawer({
  selection,
  locale,
  installed,
  onClose,
  onInstallOfficial,
  onImportClawHub,
  onConfigurePermissions,
  onRemoveInstalled,
}: DetailDrawerProps) {
  const [skillDetail, setSkillDetail] = useState<ClawHubSkillDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setSkillDetail(null);
    setCopied(false);
    if (!selection || selection.type !== 'clawhub') return;
    if (selection.item.kind !== 'skill') return;

    let cancelled = false;
    setLoadingDetail(true);
    getClawHubSkillDetail(selection.item.slug)
      .then((d) => {
        if (!cancelled) setSkillDetail(d);
      })
      .catch(() => {
        // Fallback gracefully to loaded summary metadata
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selection]);

  useEffect(() => {
    if (!selection) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selection, onClose]);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be restricted inside iframes
    }
  };

  return (
    <AnimatePresence>
      {selection && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[70] flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#09090B]/76 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: locale === 'ar' ? -440 : 440 }}
            animate={{ x: 0 }}
            exit={{ x: locale === 'ar' ? -440 : 440 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            dir={locale === 'ar' ? 'rtl' : 'ltr'}
            className="relative z-10 flex h-full w-full max-w-lg flex-col border-s border-white/[0.1] bg-[#111114] shadow-2xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-white/[0.08] px-6 py-5">
              <div className="min-w-0">
                {selection.type === 'official' ? (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#10B981]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>{locale === 'ar' ? 'تكامل Axoz رسمي' : 'Axoz Official Integration'}</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#FB923C]">
                    <OpenClawMark className="h-3.5 w-3.5" />
                    <span>{locale === 'ar' ? 'سجل OpenClaw ClawHub' : 'OpenClaw ClawHub Registry'}</span>
                  </div>
                )}

                <h2 className="mt-1.5 truncate text-xl font-bold text-[#F4F4F5]">
                  {selection.type === 'official'
                    ? selection.item.displayName[locale]
                    : selection.item.displayName}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#71717A]">
                  <span dir="ltr">
                    {selection.type === 'official'
                      ? selection.item.publisher
                      : `@${selection.item.ownerHandle}`}
                  </span>
                  <span>·</span>
                  <span>{KIND_LABEL[selection.item.kind][locale]}</span>
                  <span>·</span>
                  <span dir="ltr" className="font-mono">v{selection.item.version}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={locale === 'ar' ? 'إغلاق' : 'Close'}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] text-[#A1A1AA] hover:bg-white/[0.05] hover:text-[#F4F4F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="axoz-hub-scroll flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {selection.type === 'official' ? (
                <>
                  <p className="text-sm leading-relaxed text-[#D4D4D8]">
                    {selection.item.description[locale]}
                  </p>

                  <div>
                    <h3 className="text-xs font-semibold text-[#71717A]">
                      {locale === 'ar' ? 'أبرز المزايا' : 'Highlights'}
                    </h3>
                    <ul className="mt-3 space-y-2 text-sm text-[#F4F4F5]">
                      {selection.item.highlights[locale].map((h) => (
                        <li key={h} className="flex items-start gap-2.5">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-[#71717A]">
                      {locale === 'ar' ? 'الصلاحيات الافتراضية' : 'Default Scopes'}
                    </h3>
                    <div className="mt-2.5 flex flex-wrap gap-2" dir="ltr">
                      {selection.item.scopes.map((scope) => (
                        <code
                          key={scope}
                          className="rounded-md border border-white/[0.09] bg-[#0C0C0F] px-2.5 py-1 font-mono text-[11px] text-[#E4E4E7]"
                        >
                          {scope}
                        </code>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-3 border-b border-white/[0.07] pb-5">
                    <div>
                      <div dir="ltr" className="flex items-center gap-1.5 font-mono text-base font-semibold tabular-nums text-[#F4F4F5]">
                        <Download className="h-3.5 w-3.5 text-[#71717A]" />
                        {selection.item.stats.downloads.toLocaleString('en-US')}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#71717A]">
                        {locale === 'ar' ? 'التنزيلات' : 'Downloads'}
                      </div>
                    </div>
                    <div>
                      <div dir="ltr" className="flex items-center gap-1.5 font-mono text-base font-semibold tabular-nums text-[#F4F4F5]">
                        <Star className="h-3.5 w-3.5 text-[#F59E0B]" />
                        {selection.item.stats.stars.toLocaleString('en-US')}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#71717A]">
                        {locale === 'ar' ? 'النجوم' : 'Stars'}
                      </div>
                    </div>
                    <div>
                      <div dir="ltr" className="font-mono text-base font-semibold tabular-nums text-[#F4F4F5]">
                        {selection.item.stats.versions}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#71717A]">
                        {locale === 'ar' ? 'الإصدارات' : 'Versions'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-xl border border-[#F59E0B]/24 bg-[#F59E0B]/[0.06] p-3.5 text-xs leading-relaxed text-[#FDE68A]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                    <span>
                      {locale === 'ar'
                        ? 'إضافة مجتمعية من سجل OpenClaw ClawHub. تبدأ في وضع معزول (Sandbox) وتقع مسؤولية مراجعتها على المستخدم.'
                        : 'Community package from OpenClaw ClawHub. It installs in sandbox mode by default; reviewing its code and permissions is your responsibility.'}
                    </span>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between text-xs text-[#71717A]">
                      <span className="inline-flex items-center gap-1.5">
                        <Terminal className="h-3.5 w-3.5" />
                        {locale === 'ar' ? 'أمر التثبيت القياسي' : 'OpenClaw CLI command'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(selection.item.cliCommand)}
                        className="inline-flex items-center gap-1 text-[#FB923C] hover:text-white"
                      >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copied ? (locale === 'ar' ? 'تم النسخ' : 'Copied') : (locale === 'ar' ? 'نسخ' : 'Copy')}</span>
                      </button>
                    </div>
                    <pre
                      dir="ltr"
                      className="overflow-x-auto rounded-lg border border-white/[0.09] bg-[#0C0C0F] px-3.5 py-2.5 font-mono text-xs text-[#F4F4F5]"
                    >
                      {selection.item.cliCommand}
                    </pre>
                  </div>

                  <div>
                    <h3 className="mb-2 text-xs font-semibold text-[#71717A]">
                      {locale === 'ar' ? 'الوصف والتوثيق' : 'Overview & Documentation'}
                    </h3>
                    {loadingDetail ? (
                      <div className="space-y-2">
                        <div className="h-3 w-4/5 animate-pulse rounded bg-white/[0.06]" />
                        <div className="h-3 w-3/5 animate-pulse rounded bg-white/[0.05]" />
                        <div className="h-3 w-full animate-pulse rounded bg-white/[0.05]" />
                      </div>
                    ) : skillDetail?.description ? (
                      <pre
                        dir="ltr"
                        className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-white/[0.08] bg-[#0C0C0F] p-3.5 font-mono text-[11px] leading-relaxed text-[#D4D4D8]"
                      >
                        {skillDetail.description}
                      </pre>
                    ) : (
                      <p className="text-sm leading-relaxed text-[#D4D4D8]">
                        {selection.item.summary || (locale === 'ar' ? 'لا يوجد وصف إضافي.' : 'No extended description provided.')}
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            <div className="flex shrink-0 items-center justify-between gap-2.5 border-t border-white/[0.08] px-6 py-4">
              {installed ? (
                <>
                  <button
                    type="button"
                    onClick={() => onRemoveInstalled(installed.id)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/[0.12] px-3 text-xs font-medium text-[#A1A1AA] hover:border-red-400/40 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{locale === 'ar' ? 'إزالة' : 'Remove'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onConfigurePermissions(installed)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#18181D] px-3.5 text-xs font-medium text-[#F4F4F5] hover:border-white/[0.24]"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[#10B981]" />
                    <span>{locale === 'ar' ? 'الصلاحيات' : 'Permissions'}</span>
                  </button>
                  {selection.type === 'official' && (
                    <button
                      type="button"
                      onClick={() => onInstallOfficial(selection.item)}
                      className="inline-flex h-10 flex-1 items-center justify-center rounded-lg bg-[#F4F4F5] px-4 text-xs font-semibold text-[#09090B] hover:bg-white"
                    >
                      {locale === 'ar' ? 'الإعدادات' : 'Configure'}
                    </button>
                  )}
                </>
              ) : selection.type === 'official' ? (
                <button
                  type="button"
                  disabled={selection.item.status === 'phase2'}
                  onClick={() => onInstallOfficial(selection.item)}
                  className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-[#F4F4F5] px-4 text-sm font-semibold text-[#09090B] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:bg-white/[0.08] disabled:text-[#71717A]"
                >
                  {selection.item.status === 'phase2'
                    ? locale === 'ar' ? 'متاح في المرحلة الثانية (2027)' : 'Available in Phase 2 (2027)'
                    : locale === 'ar' ? 'تثبيت وتفعيل التكامل' : 'Install official integration'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onImportClawHub(selection.item)}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#F97316] px-4 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#FB923C]"
                >
                  <OpenClawMark className="h-4 w-4" monochrome />
                  <span>{locale === 'ar' ? 'استيراد من ClawHub' : 'Import from ClawHub'}</span>
                </button>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
