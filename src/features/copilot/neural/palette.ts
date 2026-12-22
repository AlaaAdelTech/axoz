import type { IsoPalette } from './types';

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function parseColorToRgb(input: string, fallback: [number, number, number]): [number, number, number] {
  const raw = input.trim();
  if (!raw) return fallback;

  if (raw.startsWith('#')) {
    const hex = raw.slice(1);
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      if ([r, g, b].every(Number.isFinite)) return [r, g, b];
    }
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if ([r, g, b].every(Number.isFinite)) return [r, g, b];
    }
  }

  const rgbMatch = raw.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (rgbMatch) {
    return [
      clampByte(Number(rgbMatch[1])),
      clampByte(Number(rgbMatch[2])),
      clampByte(Number(rgbMatch[3])),
    ];
  }
  return fallback;
}

function luminance([r, g, b]: [number, number, number]): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

export function rgba(rgb: [number, number, number], alpha: number): string {
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a.toFixed(3)})`;
}

export function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    clampByte(a[0] + (b[0] - a[0]) * k),
    clampByte(a[1] + (b[1] - a[1]) * k),
    clampByte(a[2] + (b[2] - a[2]) * k),
  ];
}

/**
 * Theme-adaptive Obsidian-Voronoi & Luminous Axon Conduit palette.
 * Echoes the dramatic dark cracked-obsidian monoliths & bright platinum-white
 * rods while adapting gracefully across all 6 Axoz themes (incl. Light).
 */
export function resolveIsoPalette(anchorEl?: Element | null): IsoPalette {
  const root =
    (anchorEl?.closest('.oc-auto-root') as HTMLElement | null) ??
    (typeof document !== 'undefined'
      ? (document.querySelector('.oc-auto-root') as HTMLElement | null)
      : null);

  if (!root || typeof window === 'undefined') {
    return {
      isLight: false,
      frostTintRgb: [22, 34, 42],
      frostRimRgb: [148, 210, 232],
      rodRgb: [238, 244, 248],
      rodBloomRgb: [255, 255, 255],
      accentRgb: [20, 134, 109],
      accentBrightRgb: [45, 212, 191],
      healRgb: [52, 211, 153],
      rogueRgb: [234, 88, 12],
      rogueBrightRgb: [251, 113, 133],
      faceTopBase: [38, 41, 46],
      faceLeftBase: [21, 23, 27],
      faceRightBase: [11, 12, 15],
      fissureRgb: [108, 118, 132],
      edgeHighlightRgb: [175, 192, 206],
      shadowRgb: [0, 0, 0],
    };
  }

  const cs = window.getComputedStyle(root);
  // Default selector 'openclaw' is preserved for underlying OpenClaw theme token compatibility.
  const themeAttr = root.getAttribute('data-oc-theme') ?? 'openclaw';
  const bgPanelRgb = parseColorToRgb(cs.getPropertyValue('--oc-bg-panel'), [37, 37, 37]);
  const isLight = themeAttr === 'light' || luminance(bgPanelRgb) > 0.65;
  const accentRgb = parseColorToRgb(cs.getPropertyValue('--oc-accent'), [20, 134, 109]);
  const accentBrightRgb = parseColorToRgb(cs.getPropertyValue('--oc-accent-bright'), [45, 212, 191]);

  if (isLight) {
    return {
      isLight: true,
      frostTintRgb: [234, 242, 245],
      frostRimRgb: mixRgb(accentBrightRgb, [90, 165, 185], 0.45),
      rodRgb: [255, 255, 255],
      rodBloomRgb: accentBrightRgb,
      accentRgb,
      accentBrightRgb,
      healRgb: [16, 185, 129],
      rogueRgb: [220, 68, 36],
      rogueBrightRgb: [244, 63, 94],
      faceTopBase: [66, 74, 84],
      faceLeftBase: [40, 46, 54],
      faceRightBase: [26, 30, 36],
      fissureRgb: [152, 168, 182],
      edgeHighlightRgb: [210, 224, 232],
      shadowRgb: [15, 23, 42],
    };
  }

  // Deep matte-gloss obsidian monoliths with subtle theme-aligned frost rim
  const frostTintRgb = mixRgb(bgPanelRgb, accentRgb, 0.24);
  const frostRimRgb = mixRgb(accentBrightRgb, [186, 228, 248], 0.46);

  return {
    isLight: false,
    frostTintRgb,
    frostRimRgb,
    rodRgb: [240, 244, 248],
    rodBloomRgb: [255, 255, 255],
    accentRgb,
    accentBrightRgb,
    healRgb: [52, 211, 153],
    rogueRgb: [249, 115, 22],
    rogueBrightRgb: [251, 113, 133],
    faceTopBase: themeAttr === 'midnight' ? [34, 42, 62] : themeAttr === 'nord' ? [48, 55, 68] : [40, 42, 46],
    faceLeftBase: themeAttr === 'midnight' ? [20, 25, 40] : themeAttr === 'nord' ? [31, 36, 46] : [22, 24, 27],
    faceRightBase: themeAttr === 'midnight' ? [10, 13, 24] : themeAttr === 'nord' ? [19, 22, 30] : [11, 12, 14],
    fissureRgb: themeAttr === 'midnight' ? [120, 142, 185] : [116, 124, 136],
    edgeHighlightRgb: mixRgb([205, 214, 224], accentBrightRgb, 0.22),
    shadowRgb: [0, 0, 0],
  };
}
