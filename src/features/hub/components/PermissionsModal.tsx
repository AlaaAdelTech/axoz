import React, { useEffect, useState } from 'react';
import { Lock, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ACCESS_MODE_LABEL,
  KNOWN_SCOPES_META,
  type AccessMode,
  type InstalledHubItem,
  type IntegrationPermissions,
  type Locale,
} from '../types';

interface PermissionsModalProps {
  item: InstalledHubItem | null;
  locale: Locale;
  submitting: boolean;
  onClose: () => void;
  onSave: (id: string, permissions: IntegrationPermissions) => void;
}

export function PermissionsModal({
  item,
  locale,
  submitting,
  onClose,
  onSave,
}: PermissionsModalProps) {
  const [accessMode, setAccessMode] = useState<AccessMode>('sandbox');
  const [allowedScopes, setAllowedScopes] = useState<string[]>([]);
  const [allowExternalNetwork, setAllowExternalNetwork] = useState(false);
  const [requireApprovalForWrites, setRequireApprovalForWrites] = useState(true);
  const [timeoutSeconds, setTimeoutSeconds] = useState(30);
  const [rateLimitPerMinute, setRateLimitPerMinute] = useState(60);
  const [hostsText, setHostsText] = useState('');

  useEffect(() => {
    if (!item) return;
    setAccessMode(item.permissions.accessMode);
    setAllowedScopes(item.permissions.allowedScopes);
    setAllowExternalNetwork(item.permissions.allowExternalNetwork);
    setRequireApprovalForWrites(item.permissions.requireApprovalForWrites);
    setTimeoutSeconds(item.permissions.timeoutSeconds);
    setRateLimitPerMinute(item.permissions.rateLimitPerMinute);
    setHostsText(item.permissions.allowedHosts.join(', '));
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  const toggleScope = (scope: string) => {
    setAllowedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    const allowedHosts = hostsText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => Boolean(s) && /^[a-z0-9.-]+$/i.test(s));

    onSave(item.id, {
      accessMode,
      allowedScopes,
      allowExternalNetwork,
      requireApprovalForWrites,
      timeoutSeconds: Math.max(5, Math.min(120, Number(timeoutSeconds) || 30)),
      rateLimitPerMinute: Math.max(10, Math.min(600, Number(rateLimitPerMinute) || 60)),
      allowedHosts,
    });
  };

  const isOfficial = item?.source === 'official';
  const mergedScopes = item
    ? Array.from(
        new Set([...item.scopes, ...KNOWN_SCOPES_META.map((m) => m.scope)])
      )
    : [];

  return (
    <AnimatePresence>
      {item && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="perm-modal-title"
          className="fixed inset-0 z-[85] flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#09090B]/82 backdrop-blur-sm"
          />

          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            dir={locale === 'ar' ? 'rtl' : 'ltr'}
            className="relative z-10 flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#EAE6DD]/[0.12] bg-[#141416] shadow-2xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#EAE6DD]/[0.08] px-6 py-4">
              <div className="min-w-0">
                <div
                  className={`flex items-center gap-1.5 text-xs font-medium ${
                    isOfficial ? 'text-[#5C9E82]' : 'text-[#C98F3A]'
                  }`}
                >
                  {isOfficial ? (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {locale === 'ar' ? 'الصلاحيات وسياسة التشغيل' : 'Permissions & Runtime Policy'}
                  </span>
                </div>
                <h3 id="perm-modal-title" className="mt-1 truncate text-base font-semibold text-[#EAE6DD]">
                  {item.displayName}
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={locale === 'ar' ? 'إغلاق' : 'Close'}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#9E9A92] hover:bg-[#EAE6DD]/[0.06] hover:text-[#EAE6DD]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="axoz-hub-scroll flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {/* Access Mode */}
              <div>
                <label className="text-xs font-semibold text-[#EAE6DD]">
                  {locale === 'ar' ? 'نطاق الوصول والتشغيل' : 'Execution Access Mode'}
                </label>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                  {(['sandbox', 'restricted', 'workspace'] as const).map((mode) => {
                    const active = accessMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setAccessMode(mode)}
                        className={`rounded-xl border p-3 text-start transition-colors ${
                          active
                            ? 'border-[#5C9E82]/50 bg-[#5C9E82]/10 text-[#EAE6DD]'
                            : 'border-[#EAE6DD]/[0.08] bg-[#0C0C0F] text-[#9E9A92] hover:border-[#EAE6DD]/[0.16]'
                        }`}
                      >
                        <div className="text-xs font-semibold">{ACCESS_MODE_LABEL[mode][locale]}</div>
                        <div className="mt-1 text-[11px] leading-snug text-[#75716A]">
                          {locale === 'ar'
                            ? ACCESS_MODE_LABEL[mode].descAr
                            : ACCESS_MODE_LABEL[mode].descEn}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Guardrails */}
              <div className="space-y-2.5 border-t border-[#EAE6DD]/[0.07] pt-5">
                <div className="text-xs font-semibold text-[#EAE6DD]">
                  {locale === 'ar' ? 'قيود الأمان والموافقة' : 'Safety Guardrails'}
                </div>

                <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#EAE6DD]/[0.07] bg-[#0C0C0F] px-4 py-3">
                  <div>
                    <div className="text-xs font-medium text-[#EAE6DD]">
                      {locale === 'ar'
                        ? 'طلب موافقة بشرية قبل الإجراءات الحساسة'
                        : 'Require human approval for write/send actions'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#75716A]">
                      {locale === 'ar'
                        ? 'يوقف إرسال الرسائل أو تعديل الطلبات حتى يوافق المشرف.'
                        : 'Pause outbound sends and record updates until confirmed.'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={requireApprovalForWrites}
                    onChange={(e) => setRequireApprovalForWrites(e.target.checked)}
                    className="h-4 w-4 shrink-0 rounded accent-[#5C9E82]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#EAE6DD]/[0.07] bg-[#0C0C0F] px-4 py-3">
                  <div>
                    <div className="text-xs font-medium text-[#EAE6DD]">
                      {locale === 'ar'
                        ? 'السماح بالاتصال الخارجي بالإنترنت'
                        : 'Allow outbound external network requests'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#75716A]">
                      {locale === 'ar'
                        ? 'عطّل هذا الخيار لعزل التكامل داخل النظام فقط.'
                        : 'Disable to prevent external HTTP calls to third-party hosts.'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={allowExternalNetwork}
                    onChange={(e) => setAllowExternalNetwork(e.target.checked)}
                    className="h-4 w-4 shrink-0 rounded accent-[#5C9E82]"
                  />
                </label>
              </div>

              {/* Granular Scopes Matrix */}
              <div className="border-t border-[#EAE6DD]/[0.07] pt-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#EAE6DD]">
                    {locale === 'ar' ? 'الصلاحيات الممنوحة (Scopes)' : 'Granted Scopes'}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#75716A]">
                    {allowedScopes.length} / {mergedScopes.length}
                  </span>
                </div>
                <div className="mt-3 divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-[#EAE6DD]/[0.08] bg-[#0C0C0F]">
                  {mergedScopes.map((scope) => {
                    const meta = KNOWN_SCOPES_META.find((m) => m.scope === scope);
                    const checked = allowedScopes.includes(scope);
                    const riskLabel =
                      meta?.risk === 'high'
                        ? locale === 'ar' ? 'مرتفعة' : 'High'
                        : meta?.risk === 'medium'
                          ? locale === 'ar' ? 'متوسطة' : 'Medium'
                          : locale === 'ar' ? 'منخفضة' : 'Low';
                    const riskColor =
                      meta?.risk === 'high'
                        ? 'text-[#C98F3A]'
                        : meta?.risk === 'medium'
                          ? 'text-[#9E9A92]'
                          : 'text-[#5C9E82]';
                    return (
                      <label
                        key={scope}
                        className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-[#EAE6DD]/[0.02]"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleScope(scope)}
                            className="h-3.5 w-3.5 shrink-0 rounded accent-[#5C9E82]"
                          />
                          <div className="min-w-0">
                            <div dir="ltr" className="font-mono text-[11px] text-[#EAE6DD]">
                              {scope}
                            </div>
                            {meta && (
                              <div className="text-[11px] text-[#75716A]">{meta[locale]}</div>
                            )}
                          </div>
                        </div>
                        <span className={`shrink-0 text-[11px] font-medium ${riskColor}`}>
                          {riskLabel}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Timeout, Rate Limit & Host Allowlist */}
              <div className="grid gap-4 border-t border-[#EAE6DD]/[0.07] pt-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#9E9A92]">
                    {locale === 'ar' ? 'مهلة التنفيذ (ثانية)' : 'Timeout (seconds)'}
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={timeoutSeconds}
                    onChange={(e) => setTimeoutSeconds(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-[#EAE6DD]/[0.1] bg-[#0C0C0F] px-3 font-mono text-xs tabular-nums text-[#EAE6DD]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#9E9A92]">
                    {locale === 'ar' ? 'الحد الأقصى (طلب/دقيقة)' : 'Rate limit (req/min)'}
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={600}
                    value={rateLimitPerMinute}
                    onChange={(e) => setRateLimitPerMinute(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-[#EAE6DD]/[0.1] bg-[#0C0C0F] px-3 font-mono text-xs tabular-nums text-[#EAE6DD]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#9E9A92]">
                    <Lock className="h-3.5 w-3.5 text-[#75716A]" />
                    <span>
                      {locale === 'ar'
                        ? 'النطاقات المسموح بالاتصال بها (اختياري)'
                        : 'Allowed outbound hostnames (optional)'}
                    </span>
                  </label>
                  <input
                    dir="ltr"
                    type="text"
                    value={hostsText}
                    onChange={(e) => setHostsText(e.target.value)}
                    placeholder="api.example.com, hooks.slack.com"
                    className="h-9 w-full rounded-lg border border-[#EAE6DD]/[0.1] bg-[#0C0C0F] px-3 font-mono text-xs text-[#EAE6DD] placeholder:text-[#595650]"
                  />
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#EAE6DD]/[0.08] px-6 py-4">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-lg border border-[#EAE6DD]/[0.1] px-4 text-xs font-medium text-[#9E9A92] hover:text-[#EAE6DD]"
              >
                {locale === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-9 rounded-lg bg-[#EAE6DD] px-4 text-xs font-semibold text-[#09090B] hover:bg-white disabled:opacity-50"
              >
                {submitting
                  ? locale === 'ar' ? 'جاري الحفظ...' : 'Saving...'
                  : locale === 'ar' ? 'حفظ الصلاحيات' : 'Save permissions'}
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );
}
