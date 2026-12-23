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
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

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

  const triggerLinuxBrowserDownload = () => {
    const isApg = linuxFormat === 'apg';
    const filename = isApg ? 'Axoz-Desktop-x64.apg.sh' : 'axoz-linux-install.sh';
    const content = isApg
      ? `#!/usr/bin/env sh\n# Axoz Desktop Linux Standalone Package Bootstrapper (.apg)\nset -e\necho "Downloading Axoz-Desktop-x64.apg..."\ncurl -fsSLO https://releases.axoz.ai/desktop/Axoz-Desktop-x64.apg\nchmod +x Axoz-Desktop-x64.apg\necho "Ready: run ./Axoz-Desktop-x64.apg"\n`
      : `#!/usr/bin/env sh\n# Axoz Official Linux Repository Setup\nset -e\necho "Configuring Axoz official Linux repository..."\ncurl -fsSL https://repo.axoz.ai/linux/install.sh | sudo sh\n`;

    const blob = new Blob([content], { type: 'text/x-shellscript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    setDownloadedId(linuxFormat);
    window.setTimeout(() => setDownloadedId(null), 2200);
  };

  return (
    <section className="space-y-8">
      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl border border-[#EAE6DD]/[0.09] bg-[#141416] p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="axoz-surface-hairline pointer-events-none absolute inset-0 opacity-60"
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/[0.16] to-transparent" />
        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2.5 text-xs font-medium text-[#5C9E82]">
              <span className="axoz-logo-animated h-6 w-6">
                <img
                  src="/brand/axoz-icon-transparent.png"
                  alt="Axoz"
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 object-contain"
                />
              </span>
              <span>{locale === 'ar' ? 'تطبيقات النظام · موثّق من Axoz' : 'System Apps · Verified by Axoz'}</span>
            </div>
            <h1
              className={`mt-3 text-2xl font-bold text-[#EAE6DD] sm:text-3xl [text-wrap:balance] ${
                locale === 'ar' ? 'tracking-normal' : 'tracking-[-0.025em]'
              }`}
            >
              {locale === 'ar'
                ? 'نزّل تطبيقات النظام على جميع أجهزتك'
                : 'Install System Apps on every device'}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#9E9A92]">
              {locale === 'ar'
                ? 'متوفرة عبر المتاجر الرسمية للهواتف والساعات الذكية، وسطح المكتب لأنظمة Windows وLinux مع تحميل مباشر من المتصفح.'
                : 'Available through official mobile stores and signed desktop builds for Windows and Linux with direct browser downloads.'}
            </p>
          </div>
        </div>
      </div>

      {/* Mobile & Wearable Apps */}
      <div>
        <h2 className="mb-4 text-sm font-semibold text-[#9E9A92]">
          {locale === 'ar' ? 'الهواتف والساعات الذكية' : 'Mobile & Wearable'}
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {/* Android */}
          <article className="flex h-full flex-col justify-between rounded-2xl border border-[#EAE6DD]/[0.08] bg-[#141416] p-6 transition-colors hover:border-[#EAE6DD]/[0.18]">
            <div>
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#5C9E82]/28 bg-[#5C9E82]/10 text-[#5C9E82]">
                  <Smartphone className="h-6 w-6" />
                </div>
                <span className="text-[11px] font-medium text-[#75716A]">Android 10+</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-[#EAE6DD]">
                {locale === 'ar' ? 'Axoz لأجهزة Android' : 'Axoz for Android'}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#9E9A92]">
                {locale === 'ar'
                  ? 'صندوق رسائل موحد، إشعارات فورية للطلبات، وتحكم سريع في الوكلاء من هاتفك.'
                  : 'Unified inbox, real-time order alerts, and instant agent approvals on Android.'}
              </p>
            </div>
            <div className="mt-6 border-t border-[#EAE6DD]/[0.06] pt-4">
              <div className="mb-2.5 text-[11px] text-[#75716A]">
                {locale === 'ar' ? 'قناة التوزيع الرسمية: Google Play' : 'Official store: Google Play'}
              </div>
              <a
                href="https://play.google.com/store"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#EAE6DD] px-4 text-xs font-semibold text-[#0D0D0E] transition-colors hover:bg-white"
              >
                <Download className="h-4 w-4" />
                <span>{locale === 'ar' ? 'تنزيل من Google Play' : 'Get it on Google Play'}</span>
              </a>
            </div>
          </article>

          {/* iPhone */}
          <article className="flex h-full flex-col justify-between rounded-2xl border border-[#EAE6DD]/[0.08] bg-[#141416] p-6 transition-colors hover:border-[#EAE6DD]/[0.18]">
            <div>
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#EAE6DD]/[0.14] bg-[#1D1D20] text-[#EAE6DD]">
                  <Smartphone className="h-6 w-6" />
                </div>
                <span className="text-[11px] font-medium text-[#75716A]">iOS 17+</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-[#EAE6DD]">
                {locale === 'ar' ? 'Axoz لجهاز iPhone' : 'Axoz for iPhone'}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#9E9A92]">
                {locale === 'ar'
                  ? 'تجربة iOS أصلية مع الأنشطة الحية (Live Activities) وتزامن فوري مع النظام.'
                  : 'Native iOS client with Live Activities, Face ID lock, and instant sync.'}
              </p>
            </div>
            <div className="mt-6 border-t border-[#EAE6DD]/[0.06] pt-4">
              <div className="mb-2.5 text-[11px] text-[#75716A]">
                {locale === 'ar' ? 'قناة التوزيع الرسمية: Apple App Store' : 'Official store: Apple App Store'}
              </div>
              <a
                href="https://apps.apple.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#EAE6DD] px-4 text-xs font-semibold text-[#0D0D0E] transition-colors hover:bg-white"
              >
                <Download className="h-4 w-4" />
                <span>{locale === 'ar' ? 'تنزيل من App Store' : 'Download on App Store'}</span>
              </a>
            </div>
          </article>

          {/* Apple Watch */}
          <article className="flex h-full flex-col justify-between rounded-2xl border border-[#EAE6DD]/[0.08] bg-[#141416] p-6 transition-colors hover:border-[#EAE6DD]/[0.18]">
            <div>
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#C84B31]/30 bg-[#C84B31]/10 text-[#DC5B40]">
                  <Watch className="h-6 w-6" />
                </div>
                <span className="text-[11px] font-medium text-[#75716A]">watchOS 10+</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-[#EAE6DD]">
                {locale === 'ar' ? 'Axoz لساعة Apple Watch' : 'Axoz for Apple Watch'}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#9E9A92]">
                {locale === 'ar'
                  ? 'موافقة سريعة على إجراءات الوكلاء وتنبيهات الطلبات العاجلة مباشرة على معصمك.'
                  : 'One-tap agent approvals, priority alerts, and quick status glances on your wrist.'}
              </p>
            </div>
            <div className="mt-6 border-t border-[#EAE6DD]/[0.06] pt-4">
              <div className="mb-2.5 text-[11px] text-[#75716A]">
                {locale === 'ar' ? 'قناة التوزيع الرسمية: Watch App Store' : 'Official store: Watch App Store'}
              </div>
              <a
                href="https://apps.apple.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#EAE6DD]/[0.16] bg-[#16161F] px-4 text-xs font-semibold text-[#EAE6DD] transition-colors hover:border-[#EAE6DD]/[0.3]"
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
        <h2 className="mb-4 text-sm font-semibold text-[#9E9A92]">
          {locale === 'ar' ? 'تطبيقات سطح المكتب (Desktop)' : 'Desktop Applications'}
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Windows Desktop */}
          <article className="flex h-full flex-col justify-between rounded-2xl border border-[#EAE6DD]/[0.08] bg-[#141416] p-6 transition-colors hover:border-[#EAE6DD]/[0.18]">
            <div>
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#EAE6DD]/[0.12] bg-[#1C1C1F] text-[#EAE6DD]">
                  <Monitor className="h-6 w-6" />
                </div>
                <span className="text-[11px] font-medium text-[#75716A]">Windows 10 / 11 · x64 & ARM64</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-[#EAE6DD]">
                {locale === 'ar' ? 'Axoz Desktop لنظام Windows' : 'Axoz Desktop for Windows'}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#9E9A92]">
                {locale === 'ar'
                  ? 'عميل سطح مكتب موقّع رقمياً مع تشغيل تلقائي في الخلفية ودعم كامل لاختصارات لوحة المفاتيح وتزامن فوري.'
                  : 'Signed native Windows desktop client with tray mode, global shortcuts, and instant workspace sync.'}
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-2.5 border-t border-[#EAE6DD]/[0.06] pt-4">
              <a
                href="https://apps.microsoft.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#EAE6DD] px-4 text-xs font-semibold text-[#0D0D0E] hover:bg-white"
              >
                <Download className="h-4 w-4" />
                <span>{locale === 'ar' ? 'متجر Microsoft' : 'Microsoft Store'}</span>
              </a>
              <button
                type="button"
                onClick={() => copy('win-winget', 'winget install Axoz.Desktop')}
                className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#EAE6DD]/[0.14] px-3.5 font-mono text-xs text-[#C5C0B6] hover:border-[#EAE6DD]/[0.28]"
              >
                {copiedId === 'win-winget' ? <Check className="h-3.5 w-3.5 text-[#5C9E82]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>winget</span>
              </button>
            </div>
          </article>

          {/* Linux Desktop (Official Repos + .apg + Direct Browser Download) */}
          <article className="flex h-full flex-col justify-between rounded-2xl border border-[#EAE6DD]/[0.08] bg-[#141416] p-6 transition-colors hover:border-[#EAE6DD]/[0.18]">
            <div>
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#5C9E82]/30 bg-[#5C9E82]/10 text-[#5C9E82]">
                  <Terminal className="h-6 w-6" />
                </div>
                <span className="text-[11px] font-medium text-[#75716A]">Ubuntu · Fedora · Arch</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-[#EAE6DD]">
                {locale === 'ar' ? 'Axoz Desktop لنظام Linux' : 'Axoz Desktop for Linux'}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#9E9A92]">
                {locale === 'ar'
                  ? 'حمّل ملف التثبيت مباشرةً عبر المتصفح، أو انسخ أمر الإعداد لخوادم التوزيعات الرسمية وحزمة .apg.'
                  : 'Download the installer file directly in your browser or copy the official repository or .apg setup command.'}
              </p>

              {/* Format Switcher */}
              <div className="mt-4 inline-flex items-center gap-1 rounded-lg border border-[#EAE6DD]/[0.08] bg-[#0B0B0C] p-1">
                <button
                  type="button"
                  onClick={() => setLinuxFormat('repo')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    linuxFormat === 'repo' ? 'bg-[#EAE6DD] text-[#0D0D0E]' : 'text-[#9E9A92] hover:text-white'
                  }`}
                >
                  {locale === 'ar' ? 'المستودع الرسمي (.sh)' : 'Official Repo (.sh)'}
                </button>
                <button
                  type="button"
                  onClick={() => setLinuxFormat('apg')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    linuxFormat === 'apg' ? 'bg-[#EAE6DD] text-[#0D0D0E]' : 'text-[#9E9A92] hover:text-white'
                  }`}
                >
                  {locale === 'ar' ? 'حزمة .apg مستقلة' : 'Standalone .apg'}
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-2.5 border-t border-[#EAE6DD]/[0.06] pt-4">
              {/* Direct Browser File Download Button */}
              <button
                type="button"
                onClick={triggerLinuxBrowserDownload}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#EAE6DD] px-4 text-xs font-semibold text-[#0D0D0E] transition-colors hover:bg-white"
              >
                {downloadedId === linuxFormat ? (
                  <Check className="h-4 w-4 text-[#49826A]" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>
                  {downloadedId === linuxFormat
                    ? locale === 'ar'
                      ? 'تم بدء التحميل في المتصفح'
                      : 'Download started in browser'
                    : linuxFormat === 'apg'
                      ? locale === 'ar'
                        ? 'تحميل ملف Axoz-Desktop-x64.apg مباشرةً'
                        : 'Download .apg package file'
                      : locale === 'ar'
                        ? 'تحميل ملف التثبيت axoz-linux-install.sh'
                        : 'Download installer script (.sh)'}
                </span>
              </button>

              {/* Terminal Copy Box */}
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#EAE6DD]/[0.09] bg-[#0B0B0C] px-3 py-2">
                <code dir="ltr" className="truncate font-mono text-[11px] text-[#D4CFC4]">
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
                  className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#5C9E82] hover:text-white"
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
