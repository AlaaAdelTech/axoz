import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Blocks,
  Bot,
  BookOpen,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import heroPoster from '../../../assets/images/axoz_crt_lobster_hero_1798016112181.jpg';
import type { ClawHubItem, Locale } from '../types';
import { SparkCounter } from './SparkCounter';

/**
 * Transparent Axoz ribbon mark with subtle calm sheen.
 */
export function AxozLogoAnimated({
  size = 28,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`axoz-logo-animated shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src="/brand/axoz-icon-transparent.png"
        alt="Axoz"
        referrerPolicy="no-referrer"
        className="h-full w-full object-contain"
      />
    </span>
  );
}

/**
 * Geometric OpenClaw emblem — precision vector mark tuned to print vermilion.
 */
export function OpenClawMark({
  className = 'h-5 w-5',
  monochrome = false,
}: {
  className?: string;
  monochrome?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {!monochrome && (
        <defs>
          <linearGradient id="ax-oc-grad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DC5B40" />
            <stop offset="100%" stopColor="#A93822" />
          </linearGradient>
        </defs>
      )}
      <path
        d="M16 28.5C9.2 28.5 4.5 23.8 4.5 17.5C4.5 11.4 8.3 6.2 13.7 4C11.9 7.8 11.6 11.8 13.3 15.2C14.1 16.8 15.2 17.9 16 18.4C16.8 17.9 17.9 16.8 18.7 15.2C20.4 11.8 20.1 7.8 18.3 4C23.7 6.2 27.5 11.4 27.5 17.5C27.5 23.8 22.8 28.5 16 28.5Z"
        fill={monochrome ? 'currentColor' : 'url(#ax-oc-grad)'}
      />
      <path
        d="M11.8 21.8C13.2 23.1 14.6 23.6 16 23.6C17.4 23.6 18.8 23.1 20.2 21.8"
        stroke="#0D0D0E"
        strokeWidth="1.9"
        strokeLinecap="round"
        opacity={monochrome ? 0.45 : 0.85}
      />
      <path
        d="M15.99 5.5L13.5 12.2"
        stroke={monochrome ? 'currentColor' : '#F3D0C5'}
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
}

/**
 * Darkroom-framed registry icon tile so upstream PNG icons blend naturally
 * with the archival charcoal and warm ivory palette.
 */
function RegistryIconTile({
  item,
  onClick,
}: {
  item: ClawHubItem;
  onClick: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const Icon = item.kind === 'mcp-server' ? Server : item.kind === 'plugin' ? Blocks : Bot;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
      title={`${item.displayName} · @${item.ownerHandle}`}
      className="group relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#EAE6DD]/[0.1] bg-[#161618] p-1 transition-colors duration-150 hover:border-[#EAE6DD]/[0.28]"
    >
      {item.iconUrl && !failed ? (
        <div className="relative h-full w-full overflow-hidden rounded-[5px] bg-[#0D0D0E]">
          <img
            src={item.iconUrl}
            alt={item.displayName}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover opacity-80 grayscale-[28%] contrast-[1.04] transition-all duration-200 group-hover:opacity-100 group-hover:grayscale-0"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[5px] ring-1 ring-inset ring-black/25"
          />
        </div>
      ) : (
        <Icon className="h-4 w-4 text-[#9E9A92] transition-colors group-hover:text-[#EAE6DD]" />
      )}
    </motion.button>
  );
}

/**
 * Balanced 2-Column Editorial Hero Poster:
 * - Prevents ultra-wide horizontal slicing so 100% of the CRT-head man, glowing eyes,
 *   steel transmission towers, and both colossal vermilion lobster claws stay clearly visible.
 * - Eliminates empty dead black space behind copy and around the counter.
 * - Subtle mouse-tracked parallax safely contained inside overflow-hidden frame.
 */
export function MarketplaceSpotlight({
  locale,
  totalAvailable,
  mcpCount,
  skillsCount,
  pluginsCount,
  liveItems,
  onOpenOfficial,
  onOpenClawHub,
  onOpenMcp,
  onOpenPlugins,
  onOpenDocs,
  onInspectSkill,
}: {
  locale: Locale;
  totalAvailable: number;
  mcpCount: number;
  skillsCount: number;
  pluginsCount: number;
  liveItems: ClawHubItem[];
  onOpenOfficial: () => void;
  onOpenClawHub: () => void;
  onOpenMcp: () => void;
  onOpenPlugins: () => void;
  onOpenDocs: () => void;
  onInspectSkill: (item: ClawHubItem) => void;
}) {
  const previewIcons = liveItems.slice(0, 8);
  const frameRef = useRef<HTMLDivElement>(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 110, damping: 24, mass: 0.6 });
  const smoothY = useSpring(pointerY, { stiffness: 110, damping: 24, mass: 0.6 });
  const parallaxX = useTransform(smoothX, [-0.5, 0.5], [7, -7]);
  const parallaxY = useTransform(smoothY, [-0.5, 0.5], [5, -5]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  const isRtl = locale === 'ar';

  return (
    <section className="space-y-2.5">
      <div
        ref={frameRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className="relative grid overflow-hidden rounded-2xl border border-[#EAE6DD]/[0.1] bg-[#0D0D0E] shadow-[inset_0_1px_0_rgba(234,230,221,0.06),0_26px_60px_rgba(0,0,0,0.48)] lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]"
      >
        {/* ── COPY & INTEGRATIONS SUMMARY COLUMN (Right in RTL / Left in LTR) ── */}
        <div className="relative z-10 flex flex-col justify-between p-6 sm:p-8 lg:p-9">
          <div>
            {/* Eyebrow */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="inline-flex items-center gap-2.5 text-xs"
            >
              <AxozLogoAnimated size={22} />
              <span className="font-semibold tracking-[-0.01em] text-[#EAE6DD]">Axoz Hub</span>
              <span aria-hidden="true" className="h-3 w-px bg-[#EAE6DD]/[0.2]" />
              <span className="inline-flex items-center gap-1.5 font-medium text-[#C2BDB4]">
                <OpenClawMark className="h-3.5 w-3.5" />
                <span>{isRtl ? 'متوافق مع ClawHub' : 'ClawHub Compatible'}</span>
              </span>
            </motion.div>

            {/* Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              className={`mt-4 text-[28px] font-bold leading-[1.16] text-[#EAE6DD] sm:text-[36px] xl:text-[40px] [text-wrap:balance] ${
                isRtl ? 'tracking-normal' : 'tracking-[-0.035em]'
              }`}
            >
              {isRtl
                ? 'منظومة الأدوات والربط في مكان واحد'
                : 'One governed hub for every tool & connector'}
            </motion.h1>

            {/* Subcopy */}
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="mt-3 max-w-lg text-[13.5px] leading-[1.7] text-[#B0ABA2]"
            >
              {isRtl
                ? 'اكتشف الأدوات الموثّقة من Axoz، واستورد المهارات والإضافات وأدوات الربط (MCP) مباشرةً من ClawHub ضمن بيئة عزل وصلاحيات دقيقة.'
                : 'Deploy Verified by Axoz connectors alongside live MCP tools, skills, and plugins from ClawHub under granular sandbox policies.'}
            </motion.p>

            {/* Primary Actions */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="mt-6 flex flex-wrap items-center gap-2.5"
            >
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.985 }}
                onClick={onOpenClawHub}
                className="inline-flex h-9.5 items-center gap-2 whitespace-nowrap rounded-lg bg-[#EAE6DD] px-4.5 text-xs font-semibold text-[#0D0D0E] transition-colors hover:bg-[#F5F2EC]"
              >
                <OpenClawMark className="h-3.5 w-3.5" monochrome />
                <span>{isRtl ? 'تصفّح ClawHub' : 'Browse ClawHub'}</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.985 }}
                onClick={onOpenOfficial}
                className="inline-flex h-9.5 items-center gap-2 whitespace-nowrap rounded-lg border border-[#EAE6DD]/[0.16] bg-[#141416] px-4 text-xs font-semibold text-[#EAE6DD] transition-colors hover:border-[#5C9E82]/55"
              >
                <ShieldCheck className="h-4 w-4 text-[#5C9E82]" />
                <span>{isRtl ? 'موثّق من Axoz' : 'Verified by Axoz'}</span>
              </motion.button>

              <button
                type="button"
                onClick={onOpenDocs}
                className="inline-flex h-9.5 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-[#9E9A92] transition-colors hover:text-[#EAE6DD]"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>{isRtl ? 'التوثيق' : 'Docs'}</span>
                <ArrowRight className={`h-3.5 w-3.5 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            </motion.div>
          </div>

          {/* Compact Integrated Counter Datum Strip */}
          <SparkCounter
            locale={locale}
            totalAvailable={totalAvailable}
            mcpCount={mcpCount}
            skillsCount={skillsCount}
            pluginsCount={pluginsCount}
            onOpenMcp={onOpenMcp}
            onOpenSkills={onOpenClawHub}
            onOpenPlugins={onOpenPlugins}
          />
        </div>

        {/* ── DEDICATED FULL-FRAME ARTWORK COLUMN (Uncropped CRT-Head & Colossal Lobster) ── */}
        <div className="relative min-h-[260px] overflow-hidden bg-[#0D0D0E] sm:min-h-[340px] lg:min-h-[420px]">
          <motion.div
            initial={{ opacity: 0, scale: 1.07 }}
            animate={{ opacity: 1, scale: 1.04 }}
            transition={{ duration: 1.0, ease: [0.16, 1, 0.3, 1] }}
            style={{ x: parallaxX, y: parallaxY }}
            className="absolute inset-0"
          >
            {/* Flip wrapper guarantees identical subject framing on both RTL & LTR */}
            <div className={`h-full w-full ${isRtl ? '-scale-x-100' : ''}`}>
              <img
                src={heroPoster}
                alt={isRtl ? 'رجل برأس شاشة CRT وبجانبه استكوزا ضخمة تمثل OpenClaw' : 'CRT-head figure alongside colossal OpenClaw lobster under steel transmission towers'}
                className="h-full w-full object-cover object-[90%_56%]"
              />
            </div>
          </motion.div>

          {/* Soft seam feather blending ONLY the edge that meets the copy column */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 hidden w-44 lg:block ${
              isRtl
                ? 'right-0 bg-gradient-to-l from-[#0D0D0E] via-[#0D0D0E]/65 to-transparent'
                : 'left-0 bg-gradient-to-r from-[#0D0D0E] via-[#0D0D0E]/65 to-transparent'
            }`}
          />
          {/* Mobile top feather */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#0D0D0E] to-transparent lg:hidden"
          />
          {/* Very subtle film finish */}
          <div aria-hidden="true" className="axoz-crt-scanlines pointer-events-none absolute inset-0 opacity-[0.14]" />
        </div>
      </div>

      {/* Subdued Harmonized Live Dock Below Poster */}
      {previewIcons.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAE6DD]/[0.075] bg-[#121214] px-3.5 py-2.5"
        >
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {previewIcons.map((skill) => (
              <RegistryIconTile
                key={skill.id}
                item={skill}
                onClick={() => onInspectSkill(skill)}
              />
            ))}
          </div>
          <div className="flex items-center gap-2 text-[11.5px] text-[#8E8A82]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#5C9E82]" />
            <span>
              {isRtl
                ? 'كل أداة خارجية تبدأ تلقائياً في وضع العزل (Sandbox)'
                : 'All external tools default to isolated Sandbox mode'}
            </span>
          </div>
        </motion.div>
      )}
    </section>
  );
}
