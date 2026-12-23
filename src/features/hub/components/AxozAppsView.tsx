import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Monitor,
  Smartphone,
  Terminal,
  Watch,
} from 'lucide-react';
import type { Locale } from '../types';

type LinuxFormat = 'repo' | 'apg';

export function AxozAppsView({ locale }: { locale: Locale }) {
  const [linuxFormat, setLinuxFormat] = useState<LinuxFormat>('repo');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  const linuxRepoCmd = 'curl -fsSL https://repo.axoz.ai/linux/install.sh | sudo sh';
  const linuxApgCmd = 'curl -fsSLO https://releases.axoz.ai/desktop/Axoz-Desktop-x64.apg && chmod +x Axoz-Desktop-x64.apg';

  return (
    <section className="space-y-8">
      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#111114] p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="axoz-surface-hairline pointer-events-none absolute inset-0 opacity-60"
        />
        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2.5 text-xs font-medium text-[#10B981]">
              <span className="axoz-logo-animated h-6 w-6">
                <img
                  src="/brand/axoz-icon-transparent.png"
                  alt="Axoz"
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 object-contain"
                />
              </span>
              <span>{locale === 'ar' ? 'تطبيقات Axoz الرسمية' : 'Official Axoz Applications'}</span>
            </div>
            <h1
              className={`mt-3 text-2xl font-bold text-[#F4F4F5] sm:text-3xl [text-wrap:balance] ${
                locale === 'ar' ? 'tracking-normal' : 'tracking-[-0.025em]'
              }`}
            >
              {locale === 'ar'
                ? 'نزّل Axoz على كل أجهزتك عبر القنوات الرسمية'
                : 'Get Axoz on every device from official channels'}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#A1A1AA]">
              {locale === 'ar'
                ? 'متوفرة على متجر Google Play لأجهزة أندرويد، وApp Store للآيفون وساعة Apple Watch، وسطح المكتب لأنظمة Windows وLinux.'
                : 'Distributed through Google Play for Android, the App Store for iPhone and Apple Watch, and signed desktop builds for Windows and Linux.'}
            </p>
          </div>
        </div>
      </div>

      {/* Mobile & Wearable Apps */}
      <div>
        <h2 className="mb-4 text-sm font-semibold text-[#A1A1AA]">
          {locale === 'ar' ? 'الهواتف والساعات الذكية' : 'Mobile & Wearable'}
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {/* Android */}
          <article className="flex h-full flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#111114] p-6 transition-colors hover:border-white/[0.18]">
            <div>
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#10B981]/28 bg-[#10B981]/10 text-[#10B981]">
                  <Smartphone className="h-6 w-6" />
                </div>
                <span className="text-[11px] font-medium text-[#71717A]">Android 10+</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-[#F4F4F5]">
                {locale === 'ar' ? 'Axoz لأجهزة Android' : 'Axoz for Android'}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                {locale === 'ar'
                  ? 'صندوق رسائل موحد، إشعارات فورية للطلبات، وتحكم سريع في الوكلاء من هاتفك.'
                  : 'Unified inbox, real-time order alerts, and instant agent approvals on Android.'}
              </p>
            </div>
            <div className="mt-6 border-t border-white/[0.06] pt-4">
              <div className="mb-2.5 text-[11px] text-[#71717A]">
                {locale === 'ar' ? 'قناة التوزيع الرسمية: Google Play' : 'Official store: Google Play'}
              </div>
              <a
                href="https://play.google.com/store"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#F4F4F5] px-4 text-xs font-semibold text-[#09090B] transition-colors hover:bg-white"
              >
                <Download className="h-4 w-4" />
                <span>{locale === 'ar' ? 'تنزيل من Google Play' : 'Get it on Google Play'}</span>
              </a>
            </div>
          </article>

          {/* iPhone */}
          <article className="flex h-full flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#111114] p-6 transition-colors hover:border-white/[0.18]">
            <div>
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.14] bg-[#18181D] text-[#F4F4F5]">
                  <Smartphone className="h-6 w-6" />
                </div>
                <span className="text-[11px] font-medium text-[#71717A]">iOS 17+</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-[#F4F4F5]">
                {locale === 'ar' ? 'Axoz لجهاز iPhone' : 'Axoz for iPhone'}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                {locale === 'ar'
                  ? 'تجربة iOS أصلية مع الأنشطة الحية (Live Activities) وتزامن فوري مع مساحة العمل.'
                  : 'Native iOS client with Live Activities, Face ID lock, and instant workspace sync.'}
              </p>
            </div>
            <div className="mt-6 border-t border-white/[0.06] pt-4">
              <div className="mb-2.5 text-[11px] text-[#71717A]">
                {locale === 'ar' ? 'قناة التوزيع الرسمية: Apple App Store' : 'Official store: Apple App Store'}
              </div>
              <a
                href="https://apps.apple.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#F4F4F5] px-4 text-xs font-semibold text-[#09090B] transition-colors hover:bg-white"
              >
                <Download className="h-4 w-4" />
                <span>{locale === 'ar' ? 'تنزيل من App Store' : 'Download on App Store'}</span>
              </a>
            </div>
          </article>

          {/* Apple Watch */}
          <article className="flex h-full flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#111114] p-6 transition-colors hover:border-white/[0.18]">
            <div>
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#F97316]/30 bg-[#F97316]/10 text-[#FB923C]">
                  <Watch className="h-6 w-6" />
                </div>
                <span className="text-[11px] font-medium text-[#71717A]">watchOS 10+</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-[#F4F4F5]">
                {locale === 'ar' ? 'Axoz لساعة Apple Watch' : 'Axoz for Apple Watch'}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                {locale === 'ar'
                  ? 'موافقة سريعة على إجراءات الوكلاء وتنبيهات الطلبات العاجلة مباشرة على معصمك.'
                  : 'One-tap agent approvals, priority alerts, and quick status glances on your wrist.'}
              </p>
            </div>
            <div className="mt-6 border-t border-white/[0.06] pt-4">
              <div className="mb-2.5 text-[11px] text-[#71717A]">
                {locale === 'ar' ? 'قناة التوزيع الرسمية: Watch App Store' : 'Official store: Watch App Store'}
              </div>
              <a
                href="https://apps.apple.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/[0.16] bg-[#18181D] px-4 text-xs font-semibold text-[#F4F4F5] transition-colors hover:border-white/[0.3]"
              >
                <Download className="h-4 w-4" />
                <span>{locale === 'ar' ? 'فتح متجر Apple Watch' : 'Open Watch App Store'}</span>
              </a>
            </div>
          </article>
        </div>
      </div>

      {/* Desktop Applications */}
      <div>
        <h2 className="mb-4 text-sm font-semibold text-[#A1A1AA]">
          {locale === 'ar' ? 'تطبيقات سطح المكتب (Desktop)' : 'Desktop Applications'}
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Windows Desktop */}
          <article className="flex h-full flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#111114] p-6 transition-colors hover:border-white/[0.18]">
            <div>
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#3B82F6]/30 bg-[#3B82F6]/10 text-[#60A5FA]">
                  <Monitor className="h-6 w-6" />
                </div>
                <span className="text-[11px] font-medium text-[#71717A]">Windows 10 / 11 · x64 & ARM64</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-[#F4F4F5]">
                {locale === 'ar' ? 'Axoz Desktop لنظام Windows' : 'Axoz Desktop for Windows'}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                {locale === 'ar'
                  ? 'عميل سطح مكتب موقّع رقمياً مع تشغيل تلقائي في الخلفية ودعم كامل لاختصارات لوحة المفاتيح ووكلاء الطرفية.'
                  : 'Signed native Windows desktop client with tray mode, global shortcuts, and local ACP bridge integration.'}
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-2.5 border-t border-white/[0.06] pt-4">
              <a
                href="https://apps.microsoft.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#F4F4F5] px-4 text-xs font-semibold text-[#09090B] hover:bg-white"
              >
                <Download className="h-4 w-4" />
                <span>{locale === 'ar' ? 'متجر Microsoft' : 'Microsoft Store'}</span>
              </a>
              <button
                type="button"
                onClick={() => copy('win-winget', 'winget install Axoz.Desktop')}
                className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.14] px-3.5 font-mono text-xs text-[#D4D4D8] hover:border-white/[0.28]"
              >
                {copiedId === 'win-winget' ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>winget</span>
              </button>
            </div>
          </article>

          {/* Linux Desktop (Official Repos + .apg) */}
          <article className="flex h-full flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#111114] p-6 transition-colors hover:border-white/[0.18]">
            <div>
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]">
                  <Terminal className="h-6 w-6" />
                </div>
                <span className="text-[11px] font-medium text-[#71717A]">Ubuntu · Fedora · Arch</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-[#F4F4F5]">
                {locale === 'ar' ? 'Axoz Desktop لنظام Linux' : 'Axoz Desktop for Linux'}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                {locale === 'ar'
                  ? 'اختر التثبيت القياسي عبر خوادم Axoz الرسمية للتوزيعات، أو تنزيل حزمة .apg المستقلة مباشرةً.'
                  : 'Install via official Axoz distribution repositories or download the standalone .apg package.'}
              </p>

              {/* Format Switcher */}
              <div className="mt-4 inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0C0C0F] p-1">
                <button
                  type="button"
                  onClick={() => setLinuxFormat('repo')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    linuxFormat === 'repo' ? 'bg-[#1D1D23] text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#F4F4F5]'
                  }`}
                >
                  {locale === 'ar' ? 'خوادم التوزيعات الرسمية' : 'Official Repo'}
                </button>
                <button
                  type="button"
                  onClick={() => setLinuxFormat('apg')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    linuxFormat === 'apg' ? 'bg-[#1D1D23] text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#F4F4F5]'
                  }`}
                >
                  {locale === 'ar' ? 'ملف .apg المستقل' : 'Standalone .apg'}
                </button>
              </div>
            </div>

            <div className="mt-4 border-t border-white/[0.06] pt-4">
              <div className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.09] bg-[#0C0C0F] px-3 py-2.5">
                <code dir="ltr" className="truncate font-mono text-[11.5px] text-[#F4F4F5]">
                  {linuxFormat === 'repo' ? linuxRepoCmd : linuxApgCmd}
                </code>
                <button
                  type="button"
                  onClick={() =>
                    copy(
                      'linux-cmd',
                      linuxFormat === 'repo' ? linuxRepoCmd : linuxApgCmd
                    )
                  }
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#10B981] hover:text-white"
                >
                  {copiedId === 'linux-cmd' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedId === 'linux-cmd' ? (locale === 'ar' ? 'نُسخ' : 'Copied') : (locale === 'ar' ? 'نسخ' : 'Copy')}</span>
                </button>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
