import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { InstalledHubItem, Locale, OfficialIntegration } from '../types';

interface OfficialConfigModalProps {
  item: OfficialIntegration | null;
  existing?: InstalledHubItem | null;
  locale: Locale;
  submitting: boolean;
  onClose: () => void;
  onSave: (item: OfficialIntegration, config: Record<string, string>) => void;
}

export function OfficialConfigModal({
  item,
  existing,
  locale,
  submitting,
  onClose,
  onSave,
}: OfficialConfigModalProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    if (!item) return;
    const next: Record<string, string> = {};
    for (const field of item.configFields) {
      next[field.key] = existing?.config?.[field.key] || '';
    }
    setValues(next);
    setError('');
  }, [item, existing]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    for (const field of item.configFields) {
      if (field.required && !(values[field.key] || '').trim()) {
        setError(
          locale === 'ar'
            ? `فضلاً أدخل ${field.label.ar}.`
            : `Please fill in ${field.label.en}.`
        );
        return;
      }
    }
    setError('');
    onSave(item, values);
  };

  return (
    <AnimatePresence>
      {item && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="official-cfg-title"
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
            onSubmit={handleSubmit}
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            dir={locale === 'ar' ? 'rtl' : 'ltr'}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#EAE6DD]/[0.12] bg-[#141416] p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={locale === 'ar' ? 'إغلاق' : 'Close'}
              className="absolute end-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#75716A] hover:bg-[#EAE6DD]/[0.05] hover:text-[#EAE6DD]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2 text-xs font-medium text-[#5C9E82]">
              <ShieldCheck className="h-4 w-4" />
              <span>{locale === 'ar' ? 'تكامل Axoz رسمي وموثّق' : 'Official Axoz Integration'}</span>
            </div>

            <h3 id="official-cfg-title" className="mt-2.5 text-lg font-bold text-[#EAE6DD]">
              {item.displayName[locale]}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#9E9A92]">
              {locale === 'ar'
                ? 'أدخل بيانات التعريف الأساسية لتهيئة التكامل (لا تُخزن مفاتيح سرية داخل المتصفح).'
                : 'Enter basic metadata to enable this integration (private credentials are never stored in the browser).'}
            </p>

            <div className="mt-5 space-y-3.5">
              {item.configFields.map((field) => (
                <div key={field.key}>
                  <label className="mb-1.5 block text-xs font-medium text-[#9E9A92]">
                    {field.label[locale]}
                    {field.required && <span className="ms-1 text-[#5C9E82]">*</span>}
                  </label>
                  <input
                    type="text"
                    value={values[field.key] || ''}
                    onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    placeholder={field.placeholder}
                    className="h-10 w-full rounded-lg border border-[#EAE6DD]/[0.12] bg-[#0C0C0F] px-3 text-sm text-[#EAE6DD] placeholder:text-[#595650] focus:border-[#5C9E82]/60 focus:outline-none"
                  />
                </div>
              ))}
            </div>

            {error && <p className="mt-3 text-xs font-medium text-[#C98F3A]">{error}</p>}

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-lg border border-[#EAE6DD]/[0.12] px-4 text-xs font-medium text-[#9E9A92] hover:text-[#EAE6DD]"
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
                  : existing
                    ? locale === 'ar' ? 'حفظ التعديلات' : 'Save changes'
                    : locale === 'ar' ? 'تثبيت وتفعيل' : 'Install & enable'}
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );
}
