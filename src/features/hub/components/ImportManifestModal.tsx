import React, { useState } from 'react';
import { AlertTriangle, FileJson, Link2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { previewOrImportManifest } from '../api';
import type { InstalledHubItem, Locale } from '../types';

interface ImportManifestModalProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
  onImported: (item: InstalledHubItem) => void;
}

const SAMPLE_MANIFEST = JSON.stringify(
  {
    name: 'custom-order-lookup-mcp',
    displayName: 'Custom Order Lookup MCP',
    version: '1.0.0',
    kind: 'mcp-server',
    category: 'developer',
    author: 'your-team',
    description: 'Read-only MCP tool returning order fulfillment timestamps.',
    scopes: ['orders:read'],
  },
  null,
  2
);

export function ImportManifestModal({
  open,
  locale,
  onClose,
  onImported,
}: ImportManifestModalProps) {
  const [mode, setMode] = useState<'json' | 'url'>('json');
  const [manifestText, setManifestText] = useState(SAMPLE_MANIFEST);
  const [urlText, setUrlText] = useState('');
  const [acceptedRisk, setAcceptedRisk] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedRisk) {
      setError(
        locale === 'ar'
          ? 'يرجى تأكيد الموافقة على تحمل مسؤولية الإضافة الخارجية.'
          : 'Please confirm responsibility for this external integration.'
      );
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await previewOrImportManifest({
        ...(mode === 'url' ? { url: urlText.trim() } : { manifest: manifestText }),
        acceptedCommunityRisk: true,
      });
      if (res.item) {
        onImported(res.item);
        setAcceptedRisk(false);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-manifest-title"
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#09090B]/82 backdrop-blur-sm"
          />

          <motion.form
            onSubmit={handleImport}
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            dir={locale === 'ar' ? 'rtl' : 'ltr'}
            className="relative z-10 w-full max-w-lg rounded-2xl border border-[#EAE6DD]/[0.12] bg-[#141416] p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={locale === 'ar' ? 'إغلاق' : 'Close'}
              className="absolute end-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#75716A] hover:bg-[#EAE6DD]/[0.05] hover:text-[#EAE6DD]"
            >
              <X className="h-4 w-4" />
            </button>

            <h3 id="import-manifest-title" className="text-lg font-bold text-[#EAE6DD]">
              {locale === 'ar' ? 'استيراد أداة خارجية' : 'Import external tool'}
            </h3>
            <p className="mt-1 text-xs text-[#9E9A92]">
              {locale === 'ar'
                ? 'أضف مهارة أو أداة ربط (MCP) أو إضافة متوافقة مع ClawHub عبر ملف JSON أو رابط HTTPS عام آمن.'
                : 'Add any ClawHub-compatible skill, MCP connector, or plugin via JSON manifest or public HTTPS URL.'}
            </p>

            <div className="mt-4 inline-flex gap-1 rounded-lg border border-[#EAE6DD]/[0.08] bg-[#0C0C0F] p-1">
              <button
                type="button"
                onClick={() => setMode('json')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === 'json' ? 'bg-[#212125] text-[#EAE6DD]' : 'text-[#75716A] hover:text-[#EAE6DD]'
                }`}
              >
                <FileJson className="h-3.5 w-3.5" />
                <span>{locale === 'ar' ? 'لصق JSON' : 'Paste JSON'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('url')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === 'url' ? 'bg-[#212125] text-[#EAE6DD]' : 'text-[#75716A] hover:text-[#EAE6DD]'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>{locale === 'ar' ? 'رابط HTTPS' : 'HTTPS URL'}</span>
              </button>
            </div>

            <div className="mt-4">
              {mode === 'json' ? (
                <textarea
                  dir="ltr"
                  rows={8}
                  value={manifestText}
                  onChange={(e) => setManifestText(e.target.value)}
                  className="w-full rounded-lg border border-[#EAE6DD]/[0.12] bg-[#0C0C0F] p-3 font-mono text-xs leading-relaxed text-[#EAE6DD] focus:border-[#5C9E82]/60 focus:outline-none"
                />
              ) : (
                <input
                  dir="ltr"
                  type="url"
                  value={urlText}
                  onChange={(e) => setUrlText(e.target.value)}
                  placeholder="https://example.com/openclaw.plugin.json"
                  className="h-10 w-full rounded-lg border border-[#EAE6DD]/[0.12] bg-[#0C0C0F] px-3.5 font-mono text-xs text-[#EAE6DD] placeholder:text-[#595650] focus:border-[#5C9E82]/60 focus:outline-none"
                />
              )}
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#C98F3A]/22 bg-[#C98F3A]/[0.06] p-3 text-[11px] leading-relaxed text-[#E5C585]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C98F3A]" />
              <span>
                {locale === 'ar'
                  ? 'التكاملات المخصصة لا تخضع لتدقيق Axoz الرسمي، وتبدأ في الوضع المعزول (Sandbox) على مسؤولية المستخدم.'
                  : 'Custom manifests are not audited by Axoz. They install in sandbox mode under your responsibility.'}
              </span>
            </div>

            <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 text-xs text-[#C5C0B6]">
              <input
                type="checkbox"
                checked={acceptedRisk}
                onChange={(e) => setAcceptedRisk(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#C84B31]"
              />
              <span>
                {locale === 'ar'
                  ? 'أتحمل مسؤولية استيراد وتشغيل هذا التكامل المخصص.'
                  : 'I accept responsibility for importing and running this custom integration.'}
              </span>
            </label>

            {error && <p className="mt-3 text-xs font-medium text-[#C98F3A]">{error}</p>}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-lg border border-[#EAE6DD]/[0.12] px-4 text-xs font-medium text-[#9E9A92] hover:text-[#EAE6DD]"
              >
                {locale === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={!acceptedRisk || loading}
                className="h-9 rounded-lg bg-[#EAE6DD] px-4 text-xs font-semibold text-[#09090B] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loading
                  ? locale === 'ar' ? 'جاري التحقق والاستيراد...' : 'Validating & importing...'
                  : locale === 'ar' ? 'استيراد إلى مكتبتي' : 'Import to library'}
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );
}
