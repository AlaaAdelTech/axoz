import React, { useEffect, useRef } from 'react';
import { SYNAPTIC_FIELD_ID, useSynapticFieldEnabled } from './motionSettings';
import { resolveIsoPalette, rgba } from './palette';
import { renderAxozCircuit } from './renderer';
import { AxozCircuitSimulation } from './simulation';
import type { ComposerOverlayRect, IsoPalette, PointerState } from './types';

export interface AxozNeuralComposerFieldProps {
  /** When true (focused, typing, streaming, menu open), frost lens melts and neural circuit pauses cleanly. */
  suppressed: boolean;
  /** Gentle softening on hover so placeholder/controls stay effortlessly legible while glass reacts subtly. */
  hovered?: boolean;
  /** Ref to the composer card element so frost & circuit align pixel-perfectly to it. */
  composerRef: React.RefObject<HTMLDivElement | null>;
  /** Optional screen ID (e.g. "inbox", "copilot") so global Axoz Settings can toggle this screen's animation. */
  screenId?: string;
  /** Optional explicit override controlled by a parent component. */
  enabled?: boolean;
}

const RISE_ABOVE_PX = 34;
const INITIAL_IDLE_DELAY_MS = 650;
const BLUR_IDLE_DELAY_MS = 1400;

/**
 * Axoz Synaptic Field (`axoz-synaptic-field`)
 * ---------------------------------------------------------------------------
 * Precision optical neural-circuit & living synapse visualization layered
 * directly ON frosted Axoz composers, with delicate bypass axons and apex
 * nodes arching subtly above the top bezel.
 *
 * Strictly `pointer-events-none`, zero layout impact, and wired to global &
 * per-screen motion settings (`axoz.motion.settings.v1`).
 */
export const AxozNeuralComposerField: React.FC<AxozNeuralComposerFieldProps> = ({
  suppressed,
  hovered = false,
  composerRef,
  screenId,
  enabled = true,
}) => {
  const settingsEnabled = useSynapticFieldEnabled(screenId);
  const activeField = enabled && settingsEnabled;
  const containerRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const simRef = useRef<AxozCircuitSimulation | null>(null);
  if (!simRef.current) {
    simRef.current = new AxozCircuitSimulation();
  }

  const paletteRef = useRef<IsoPalette>(resolveIsoPalette(null));
  const pointerRef = useRef<PointerState>({
    active: false,
    x: 0,
    y: 0,
    nx: 0,
    ny: 0,
    lastMoveAt: -100,
  });

  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const idleTimerRef = useRef<number | null>(null);
  const hasActivatedOnceRef = useRef<boolean>(false);
  const suppressedRef = useRef<boolean>(suppressed);
  suppressedRef.current = suppressed;
  const hoveredRef = useRef<boolean>(hovered);
  hoveredRef.current = hovered;

  const syncSizeRef = useRef<() => void>(() => {});
  const startLoopRef = useRef<() => void>(() => {});

  const applyVeilStyle = (alpha: number, pal: IsoPalette) => {
    const el = veilRef.current;
    if (!el) return;
    const hoverFactor = hoveredRef.current && !suppressedRef.current ? 0.54 : 1.0;
    const eff = Math.max(0, Math.min(1, alpha * hoverFactor));
    if (eff <= 0.01) {
      el.style.opacity = '0';
      el.style.backdropFilter = 'blur(0px)';
      el.style.setProperty('-webkit-backdrop-filter', 'blur(0px)');
      return;
    }
    const blurPx = (eff * (pal.isLight ? 2.4 : 3.2)).toFixed(2);
    el.style.opacity = eff.toFixed(3);
    el.style.backdropFilter = `blur(${blurPx}px) saturate(1.14)`;
    el.style.setProperty('-webkit-backdrop-filter', `blur(${blurPx}px) saturate(1.14)`);
    el.style.background = pal.isLight
      ? `linear-gradient(180deg, ${rgba(pal.frostTintRgb, 0.34)} 0%, ${rgba(pal.frostTintRgb, 0.52)} 100%)`
      : `linear-gradient(180deg, ${rgba(pal.frostTintRgb, 0.3)} 0%, ${rgba(pal.frostTintRgb, 0.48)} 100%)`;
    el.style.boxShadow = `inset 0 0 22px ${rgba(pal.frostRimRgb, pal.isLight ? 0.22 : 0.24)}, 0 0 14px ${rgba(pal.frostRimRgb, pal.isLight ? 0.1 : 0.14)}`;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    const sim = simRef.current;
    if (!canvas || !container || !sim) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const refreshPalette = () => {
      paletteRef.current = resolveIsoPalette(container);
    };

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      let composerRect: ComposerOverlayRect = {
        x: 0,
        y: RISE_ABOVE_PX,
        w: rect.width,
        h: Math.max(82, rect.height - RISE_ABOVE_PX),
        radius: 16,
      };
      if (composerRef.current) {
        const cr = composerRef.current.getBoundingClientRect();
        composerRect = {
          x: cr.left - rect.left,
          y: cr.top - rect.top,
          w: cr.width,
          h: cr.height,
          radius: 16,
        };
      }
      sim.setDimensions(rect.width, rect.height, composerRect);
    };

    const drawStaticReduced = () => {
      sim.setActive(!suppressedRef.current);
      if (suppressedRef.current) {
        ctx.clearRect(0, 0, container.clientWidth, container.clientHeight);
        applyVeilStyle(0, paletteRef.current);
        return;
      }
      for (let i = 0; i < 95; i += 1) {
        sim.step(0.05, pointerRef.current);
      }
      const snap = sim.getSnapshot(pointerRef.current);
      renderAxozCircuit(ctx, snap, paletteRef.current);
      applyVeilStyle(snap.globalAlpha, paletteRef.current);
    };

    const tick = (now: number) => {
      const dt = lastFrameRef.current
        ? Math.min(0.05, (now - lastFrameRef.current) / 1000)
        : 0.016;
      lastFrameRef.current = now;

      sim.step(dt, pointerRef.current);
      const snap = sim.getSnapshot(pointerRef.current);
      renderAxozCircuit(ctx, snap, paletteRef.current);
      applyVeilStyle(snap.globalAlpha, paletteRef.current);

      if (sim.isSettledHidden()) {
        ctx.clearRect(0, 0, container.clientWidth, container.clientHeight);
        applyVeilStyle(0, paletteRef.current);
        rafRef.current = null;
        lastFrameRef.current = 0;
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (prefersReducedMotion) {
        drawStaticReduced();
        return;
      }
      if (rafRef.current === null) {
        lastFrameRef.current = 0;
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    syncSizeRef.current = syncSize;
    startLoopRef.current = startLoop;

    refreshPalette();
    syncSize();
    applyVeilStyle(0, paletteRef.current);

    const resizeObs = new ResizeObserver(() => {
      syncSize();
      if (prefersReducedMotion && !suppressedRef.current) {
        drawStaticReduced();
      }
    });
    resizeObs.observe(container);
    if (composerRef.current) {
      resizeObs.observe(composerRef.current);
    }

    const themeRoot = container.closest('.oc-auto-root');
    const themeObs = new MutationObserver(() => {
      refreshPalette();
      if (prefersReducedMotion && !suppressedRef.current) {
        drawStaticReduced();
      }
    });
    if (themeRoot) {
      themeObs.observe(themeRoot, { attributes: true, attributeFilter: ['data-oc-theme'] });
    }

    const hostEl = composerRef.current ?? container.parentElement;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const inside = px >= -12 && px <= rect.width + 12 && py >= -24 && py <= rect.height + 12;
      pointerRef.current.active = inside;
      if (inside) {
        pointerRef.current.x = px;
        pointerRef.current.y = py;
        pointerRef.current.nx = Math.max(-1, Math.min(1, (px / Math.max(1, rect.width) - 0.5) * 2));
        pointerRef.current.ny = Math.max(-1, Math.min(1, (py / Math.max(1, rect.height) - 0.5) * 2));
        pointerRef.current.lastMoveAt = sim.getSnapshot(pointerRef.current).time;
      }
    };
    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    hostEl?.addEventListener('pointermove', onPointerMove, { passive: true });
    hostEl?.addEventListener('pointerleave', onPointerLeave, { passive: true });

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      resizeObs.disconnect();
      themeObs.disconnect();
      hostEl?.removeEventListener('pointermove', onPointerMove);
      hostEl?.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [composerRef, activeField]);

  useEffect(() => {
    const sim = simRef.current;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!sim || !canvas || !container) return;

    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }

    if (!activeField || suppressed) {
      sim.setActive(false);
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (prefersReducedMotion) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, container.clientWidth, container.clientHeight);
        applyVeilStyle(0, paletteRef.current);
      }
      return;
    }

    const delay = hasActivatedOnceRef.current ? BLUR_IDLE_DELAY_MS : INITIAL_IDLE_DELAY_MS;
    idleTimerRef.current = window.setTimeout(() => {
      if (suppressedRef.current) return;
      hasActivatedOnceRef.current = true;
      syncSizeRef.current();
      sim.setActive(true);
      startLoopRef.current();
    }, delay);

    return () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };
  }, [suppressed, activeField]);

  if (!activeField) {
    return null;
  }

  return (
    <>
      {/* Frosted smoked-glass lens directly ON the Composer box */}
      <div
        ref={veilRef}
        aria-hidden="true"
        data-axoz-component={SYNAPTIC_FIELD_ID}
        data-testid="axoz-composer-frost"
        className="pointer-events-none absolute inset-0 z-[25] rounded-2xl opacity-0 transition-opacity duration-200"
      />

      {/* Precision Axoz Synaptic Field viewport (rises slightly above top bezel) */}
      <div
        ref={containerRef}
        aria-hidden="true"
        data-axoz-component={SYNAPTIC_FIELD_ID}
        data-screen-id={screenId || 'global'}
        data-testid="axoz-neural-field"
        className="pointer-events-none absolute inset-x-0 -bottom-[2px] -top-[34px] z-[30] overflow-hidden rounded-b-2xl"
      >
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>
    </>
  );
};

/** Standard platform alias for Axoz Synaptic Field. */
export const AxozSynapticField = AxozNeuralComposerField;
