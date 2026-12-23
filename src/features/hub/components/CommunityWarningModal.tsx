import React, { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ClawHubItem, Locale } from '../types';
import { OpenClawMark } from './BrandMarks';

interface CommunityWarningModalProps {
  item: ClawHubItem | null;
  locale: Locale;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (item: ClawHubItem) => void;
}

export function CommunityWarningModal({
  item,
  locale,
  submitting,
  onClose,
  onConfirm,
}: CommunityWarningModalProps) {
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    setAcknowledged(false);
  }, [item?.id]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  return (
    <AnimatePresence>
      {item && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="community-warn-title"
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#09090B]/82 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            dir={locale === 'ar' ? 'rtl' : 'ltr'}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#C98F3A]/28 bg-[#141416] p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={locale === 'ar' ? 'إغلاق' : 'Close'}
              className="absolute end-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#75716A] hover:bg-[#EAE6DD]/[0.05] hover:text-[#EAE6DD]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C84B31]/30 bg-[#C84B31]/12">
              <OpenClawMark className="h-5 w-5" />
            </div>

            <h3 id="community-warn-title" className="mt-4 text-lg font-bold text-[#EAE6DD]">
              {locale === 'ar' ? 'استيراد تكامل من مجتمع OpenClaw' : 'Import from OpenClaw ClawHub'}
            </h3>
            <p className="mt-1.5 text-xs text-[#75716A]">
              <span className="font-medium text-[#EAE6DD]">{item.displayName}</span>
              <span className="mx-1.5">·</span>
              <span dir="ltr">@{item.ownerHandle}</span>
              <span className="mx-1.5">·</span>
              <span dir="ltr" className="font-mono">v{item.version}</span>
            </p>

            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#C98F3A]/22 bg-[#C98F3A]/[0.06] p-3.5 text-xs leading-relaxed text-[#E5C585]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C98F3A]" />
              <span>
                {locale === 'ar'
                  ? 'هذه الأداة قادمة من ClawHub وليست موثّقة من Axoz. تُفعّل افتراضياً في الوضع المعزول (Sandbox) وتتحمل كامل مسؤولية مراجعة صلاحياتها.'
                  : 'This tool comes from ClawHub and is not verified by Axoz. It starts in sandbox mode under your responsibility.'}
              </span>
            </div>

            <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-[#C5C0B6]">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#C84B31]"
              />
              <span>
                {locale === 'ar'
                  ? 'أفهم أن هذه الإضافة خارجية، وأتحمل مسؤولية استيرادها ومراجعة صلاحياتها.'
                  : 'I understand this is a community integration and I accept responsibility for importing it.'}
              </span>
            </label>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-lg border border-[#EAE6DD]/[0.12] px-4 text-xs font-medium text-[#9E9A92] transition-colors hover:text-[#EAE6DD]"
              >
                {locale === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={!acknowledged || submitting}
                onClick={() => onConfirm(item)}
                className="h-9 rounded-lg bg-[#C84B31] px-4 text-xs font-semibold text-[#09090B] transition-colors hover:bg-[#DC5B40] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {submitting
                  ? locale === 'ar' ? 'جاري الاستيراد...' : 'Importing...'
                  : locale === 'ar' ? 'تأكيد والاستيراد' : 'Confirm & Import'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
