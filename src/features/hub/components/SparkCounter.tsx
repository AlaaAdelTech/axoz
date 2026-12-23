import React, { useEffect, useState } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import type { Locale } from '../types';

/**
 * Editorial Integrations Datum Strip:
 * - Clean architectural inline layout built right into the hero poster baseline.
 * - Calm single-run precision count-up animation (no '+', no 'LIVE' badge, no flashes).
 * - Interactive breakdown for MCP, Skills, and Plugins using archival ivory/vermilion/sage cues.
 */
export function SparkCounter({
  locale,
  totalAvailable,
  mcpCount,
  skillsCount,
  pluginsCount,
  onOpenMcp,
  onOpenSkills,
  onOpenPlugins,
}: {
  locale: Locale;
  totalAvailable: number;
  mcpCount: number;
  skillsCount: number;
  pluginsCount: number;
  onOpenMcp: () => void;
  onOpenSkills: () => void;
  onOpenPlugins: () => void;
}) {
  const safeTotal = Math.max(0, Math.round(totalAvailable));
  const mv = useMotionValue(0);
  const rounded = useTransform(mv, (v) => Math.round(v));
  const [displayVal, setDisplayVal] = useState<number>(safeTotal);

  useEffect(() => {
    const controls = animate(mv, safeTotal, {
      duration: 0.95,
      ease: [0.16, 1, 0.3, 1],
    });
    const unsub = rounded.on('change', (v) => setDisplayVal(v));
    return () => {
      controls.stop();
      unsub();
    };
  }, [safeTotal, mv, rounded]);

  const breakdownSum = Math.max(1, mcpCount + skillsCount + pluginsCount);
  const mcpPct = (mcpCount / breakdownSum) * 100;
  const skillsPct = (skillsCount / breakdownSum) * 100;
  const pluginsPct = (pluginsCount / breakdownSum) * 100;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
      role="region"
      aria-label={locale === 'ar' ? 'إجمالي التكاملات المتاحة' : 'Total available integrations'}
      className="relative z-10 mt-6 border-t border-[#EAE6DD]/[0.1] pt-4"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        {/* Primary Total Datum */}
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-[#9E9A92]">
            {locale === 'ar' ? 'إجمالي التكاملات المتاحة' : 'Available Integrations'}
          </div>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span
              dir="ltr"
              className="font-mono text-[38px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-[#EAE6DD] sm:text-[44px]"
            >
              {displayVal.toLocaleString('en-US')}
            </span>
            <span className="text-xs text-[#6F6C66]">
              {locale === 'ar' ? 'أداة وتكامل' : 'integrations'}
            </span>
          </div>
        </div>

        {/* Clean Interactive Breakdown */}
        <div className="grid grid-cols-3 gap-4 sm:gap-7">
          <button
            type="button"
            onClick={onOpenMcp}
            className="group text-start transition-opacity hover:opacity-100"
          >
            <div className="flex items-center gap-1.5 text-[11px] text-[#9E9A92] transition-colors group-hover:text-[#EAE6DD]">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#EAE6DD]" />
              <span>{locale === 'ar' ? 'أدوات MCP' : 'MCP'}</span>
            </div>
            <div dir="ltr" className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#EAE6DD]">
              {mcpCount.toLocaleString('en-US')}
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenSkills}
            className="group text-start transition-opacity hover:opacity-100"
          >
            <div className="flex items-center gap-1.5 text-[11px] text-[#9E9A92] transition-colors group-hover:text-[#EAE6DD]">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C84B31]" />
              <span>{locale === 'ar' ? 'المهارات' : 'Skills'}</span>
            </div>
            <div dir="ltr" className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#EAE6DD]">
              {skillsCount.toLocaleString('en-US')}
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenPlugins}
            className="group text-start transition-opacity hover:opacity-100"
          >
            <div className="flex items-center gap-1.5 text-[11px] text-[#9E9A92] transition-colors group-hover:text-[#EAE6DD]">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#5C9E82]" />
              <span>{locale === 'ar' ? 'الإضافات' : 'Plugins'}</span>
            </div>
            <div dir="ltr" className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#EAE6DD]">
              {pluginsCount.toLocaleString('en-US')}
            </div>
          </button>
        </div>
      </div>

      {/* Subtle Proportional Film Strip Bar */}
      <div
        aria-hidden="true"
        className="mt-4 flex h-[3px] w-full gap-[3px] overflow-hidden rounded-full bg-[#EAE6DD]/[0.06]"
      >
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.75, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          style={{ width: `${mcpPct}%`, transformOrigin: locale === 'ar' ? 'right' : 'left' }}
          className="h-full rounded-full bg-[#EAE6DD]"
        />
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.75, delay: 0.38, ease: [0.16, 1, 0.3, 1] }}
          style={{ width: `${skillsPct}%`, transformOrigin: locale === 'ar' ? 'right' : 'left' }}
          className="h-full rounded-full bg-[#C84B31]"
        />
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.75, delay: 0.46, ease: [0.16, 1, 0.3, 1] }}
          style={{ width: `${pluginsPct}%`, transformOrigin: locale === 'ar' ? 'right' : 'left' }}
          className="h-full rounded-full bg-[#5C9E82]"
        />
      </div>
    </motion.div>
  );
}
