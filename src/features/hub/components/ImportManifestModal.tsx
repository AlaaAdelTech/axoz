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
            className="relative z-10 w-full max-w-lg rounded-2xl border border-white/[0.12] bg-[#111114] p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={locale === 'ar' ? 'إغلاق' : 'Close'}
              className="absolute end-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#71717A] hover:bg-white/[0.05] hover:text-[#F4F4F5]"
            >
              <X className="h-4 w-4" />
            </button>

            <h3 id="import-manifest-title" className="text-lg font-bold text-[#F4F4F5]">
              {locale === 'ar' ? 'استيراد Manifest أو رابط HTTPS' : 'Import Manifest or HTTPS URL'}
            </h3>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              {locale === 'ar'
                ? 'أضف مهارة أو خادم MCP أو إضافة متوافقة مع OpenClaw عبر ملف JSON أو رابط عام آمن.'
                : 'Add any OpenClaw-compatible skill, MCP server, or plugin via JSON manifest or public HTTPS URL.'}
            </p>

            <div className="mt-4 inline-flex gap-1 rounded-lg border border-white/[0.08] bg-[#0C0C0F] p-1">
              <button
                type="button"
                onClick={() => setMode('json')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === 'json' ? 'bg-[#1D1D23] text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#F4F4F5]'
                }`}
              >
                <FileJson className="h-3.5 w-3.5" />
                <span>{locale === 'ar' ? 'لصق JSON' : 'Paste JSON'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('url')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === 'url' ? 'bg-[#1D1D23] text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#F4F4F5]'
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
                  className="w-full rounded-lg border border-white/[0.12] bg-[#0C0C0F] p-3 font-mono text-xs leading-relaxed text-[#F4F4F5] focus:border-[#10B981]/60 focus:outline-none"
                />
              ) : (
                <input
                  dir="ltr"
                  type="url"
                  value={urlText}
                  onChange={(e) => setUrlText(e.target.value)}
                  placeholder="https://example.com/openclaw.plugin.json"
                  className="h-10 w-full rounded-lg border border-white/[0.12] bg-[#0C0C0F] px-3.5 font-mono text-xs text-[#F4F4F5] placeholder:text-[#52525B] focus:border-[#10B981]/60 focus:outline-none"
                />
              )}
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#F59E0B]/22 bg-[#F59E0B]/[0.06] p-3 text-[11px] leading-relaxed text-[#FDE68A]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
              <span>
                {locale === 'ar'
                  ? 'التكاملات المخصصة لا تخضع لتدقيق Axoz الرسمي، وتبدأ في الوضع المعزول (Sandbox) على مسؤولية المستخدم.'
                  : 'Custom manifests are not audited by Axoz. They install in sandbox mode under your responsibility.'}
              </span>
            </div>

            <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 text-xs text-[#D4D4D8]">
              <input
                type="checkbox"
                checked={acceptedRisk}
                onChange={(e) => setAcceptedRisk(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#F97316]"
              />
              <span>
                {locale === 'ar'
                  ? 'أتحمل مسؤولية استيراد وتشغيل هذا التكامل المخصص.'
                  : 'I accept responsibility for importing and running this custom integration.'}
              </span>
            </label>

            {error && <p className="mt-3 text-xs font-medium text-[#F59E0B]">{error}</p>}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-lg border border-white/[0.12] px-4 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
              >
                {locale === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={!acceptedRisk || loading}
                className="h-9 rounded-lg bg-[#F4F4F5] px-4 text-xs font-semibold text-[#09090B] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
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
