import type { Locale, ThemeMode, TimeFormat } from './types';
import { isRtlLocale, normalizeLocale } from './i18n';

/**
 * Host platform settings integration.
 *
 * Reads theme, locale, time format (12h / 24h), and active operator name from
 * the parent Axoz platform so this module NEVER shows duplicate local theme or
 * language controls.
 *
 * Compatibility note:
 *   Fallback keys `openclaw.control.settings.v1` and `openclaw.i18n.locale`
 *   are read for compatibility with the underlying OpenClaw base platform.
 */
export const AXOZ_PLATFORM_SETTINGS_KEY = 'axoz.platform.settings.v1';
export const OPENCLAW_SETTINGS_KEY = 'openclaw.control.settings.v1';
export const OPENCLAW_LOCALE_KEY = 'openclaw.i18n.locale';
export const PLATFORM_SETTINGS_EVENT = 'axoz:platform-settings-changed';

export interface HostPlatformSettings {
  themeMode: ThemeMode;
  locale: Locale;
  timeFormat: TimeFormat;
  operatorName: string;
}

const VALID_THEMES: readonly ThemeMode[] = [
  'openclaw',
  'obsidian',
  'slate',
  'midnight',
  'nord',
  'light',
];

function normalizeTheme(value: unknown): ThemeMode | null {
  if (typeof value !== 'string') return null;
  const lowered = value.trim().toLowerCase();
  if (VALID_THEMES.includes(lowered as ThemeMode)) return lowered as ThemeMode;
  if (lowered === 'dark') return 'obsidian';
  return null;
}

function normalizeTimeFormat(value: unknown): TimeFormat | null {
  if (value === '12h' || value === '12' || value === 12 || value === true) return '12h';
  if (value === '24h' || value === '24' || value === 24 || value === false) return '24h';
  return null;
}

function safeParseJson(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function readStorageFromHost(key: string): string | null {
  try {
    const local = globalThis.localStorage?.getItem(key);
    if (local !== null && local !== undefined) return local;
  } catch {
    // Ignore storage access errors
  }
  try {
    const win = typeof window !== 'undefined' ? window : null;
    if (win && win.parent && win.parent !== win) {
      const fromParent = win.parent.localStorage?.getItem(key);
      if (fromParent !== null && fromParent !== undefined) return fromParent;
    }
  } catch {
    // Cross-origin parent frame — ignore safely
  }
  return null;
}

export function resolveHostPlatformSettings(): HostPlatformSettings {
  const axozObj = safeParseJson(readStorageFromHost(AXOZ_PLATFORM_SETTINGS_KEY));
  // OpenClaw compatibility fallback
  const openclawObj = safeParseJson(readStorageFromHost(OPENCLAW_SETTINGS_KEY));
  const openclawLocaleRaw = readStorageFromHost(OPENCLAW_LOCALE_KEY);
  const win = typeof window !== 'undefined' ? window : null;
  const hasSameOriginParent = Boolean(win && win.parent && win.parent !== win);

  // Theme resolution
  let docTheme: ThemeMode | null = null;
  try {
    docTheme =
      normalizeTheme(document.documentElement?.getAttribute('data-oc-theme')) ||
      normalizeTheme(
        hasSameOriginParent
          ? win?.parent.document?.documentElement?.getAttribute('data-oc-theme')
          : null
      );
  } catch {
    docTheme = null;
  }
  const themeMode: ThemeMode =
    normalizeTheme(axozObj?.theme ?? axozObj?.themeMode) ||
    normalizeTheme(openclawObj?.theme ?? openclawObj?.themeMode) ||
    docTheme ||
    'obsidian';

  // Locale resolution (supports all OpenClaw locales)
  let docLang: string | null = null;
  try {
    docLang = hasSameOriginParent
      ? win?.parent.document?.documentElement?.lang || document.documentElement?.lang
      : document.documentElement?.lang;
  } catch {
    docLang = null;
  }
  const locale: Locale =
    normalizeLocale(axozObj?.locale ?? axozObj?.language) ||
    normalizeLocale(openclawLocaleRaw) ||
    normalizeLocale(openclawObj?.locale) ||
    normalizeLocale(docLang) ||
    normalizeLocale(globalThis.navigator?.language) ||
    'ar';

  // Time format (12h / 24h)
  let docTimeFormat: TimeFormat | null = null;
  try {
    docTimeFormat = normalizeTimeFormat(
      document.documentElement?.getAttribute('data-time-format')
    );
  } catch {
    docTimeFormat = null;
  }
  const timeFormat: TimeFormat =
    normalizeTimeFormat(axozObj?.timeFormat ?? axozObj?.hourFormat ?? axozObj?.clockFormat) ||
    normalizeTimeFormat(openclawObj?.timeFormat ?? openclawObj?.hourFormat ?? openclawObj?.use12Hour) ||
    docTimeFormat ||
    '12h';

  // Active operator name (shown on internal notes next to timestamp)
  const rawOperator =
    axozObj?.operatorName ??
    axozObj?.userName ??
    axozObj?.displayName ??
    openclawObj?.operatorName ??
    openclawObj?.userName ??
    openclawObj?.displayName;
  const operatorName =
    typeof rawOperator === 'string' && rawOperator.trim()
      ? rawOperator.trim().slice(0, 80)
      : isRtlLocale(locale)
        ? 'المشرف'
        : 'Operator';

  return { themeMode, locale, timeFormat, operatorName };
}

export function subscribeHostPlatformSettings(
  listener: (settings: HostPlatformSettings) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const emit = () => listener(resolveHostPlatformSettings());

  const onStorage = (event: StorageEvent) => {
    if (
      event.key === AXOZ_PLATFORM_SETTINGS_KEY ||
      event.key === OPENCLAW_SETTINGS_KEY ||
      event.key === OPENCLAW_LOCALE_KEY
    ) {
      emit();
    }
  };

  window.addEventListener('storage', onStorage);
  window.addEventListener(PLATFORM_SETTINGS_EVENT, emit);

  let observer: MutationObserver | null = null;
  if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
    observer = new MutationObserver(emit);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['lang', 'dir', 'data-oc-theme', 'data-time-format'],
    });
  }

  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(PLATFORM_SETTINGS_EVENT, emit);
    observer?.disconnect();
  };
}

/**
 * Formats an ISO timestamp or legacy "HH:mm" string respecting the host
 * platform locale and 12h / 24h clock preference.
 */
export function formatDisplayTime(
  raw: string | undefined | null,
  locale: Locale,
  timeFormat: TimeFormat
): string {
  if (!raw) return '—';
  const trimmed = String(raw).trim();
  if (!trimmed) return '—';

  const hour12 = timeFormat === '12h';

  // Legacy HH:mm format
  const hhmm = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (hhmm) {
    const date = new Date();
    date.setHours(Number(hhmm[1]), Number(hhmm[2]), 0, 0);
    try {
      return new Intl.DateTimeFormat(locale, {
        hour: '2-digit',
        minute: '2-digit',
        hour12,
      }).format(date);
    } catch {
      return trimmed;
    }
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;

  try {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12,
    }).format(parsed);
  } catch {
    return trimmed.slice(11, 16) || trimmed;
  }
}

export function formatDisplayDateTime(
  raw: string | undefined | null,
  locale: Locale,
  timeFormat: TimeFormat
): string {
  if (!raw) return '—';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return formatDisplayTime(raw, locale, timeFormat);
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: timeFormat === '12h',
    }).format(parsed);
  } catch {
    return String(raw).slice(0, 16).replace('T', ' ');
  }
}

export interface HostTeamSeed {
  id: string;
  name: string;
  role: string;
  handle: string;
  email?: string;
  color?: string;
}

export interface HostAgentSeed {
  id: string;
  name: string;
  role: string;
  internalName?: string;
  model?: string;
}

/**
 * Reads optional team members configured in the parent Axoz platform.
 * OpenClaw compatibility: falls back to `openclaw.control.settings.v1`.
 */
export function readHostTeamMembers(): HostTeamSeed[] {
  const axozObj = safeParseJson(readStorageFromHost(AXOZ_PLATFORM_SETTINGS_KEY));
  const openclawObj = safeParseJson(readStorageFromHost(OPENCLAW_SETTINGS_KEY));
  const rawList =
    (Array.isArray(axozObj?.teamMembers) ? axozObj.teamMembers : null) ??
    (Array.isArray(axozObj?.team) ? axozObj.team : null) ??
    (Array.isArray(openclawObj?.teamMembers) ? openclawObj.teamMembers : null) ??
    (Array.isArray(openclawObj?.team) ? openclawObj.team : null) ??
    [];

  return rawList
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((item, idx) => {
      const name = String(item.name || item.displayName || '').trim().slice(0, 80);
      if (!name) return null;
      const id = String(item.id || `host-tm-${idx}`).trim().slice(0, 64);
      const handle =
        String(item.handle || item.username || name)
          .trim()
          .replace(/^@/, '')
          .toLowerCase()
          .replace(/\s+/g, '_')
          .slice(0, 48) || id;
      return {
        id,
        name,
        role: String(item.role || 'Support').trim().slice(0, 64),
        handle,
        ...(typeof item.email === 'string' && item.email.trim()
          ? { email: item.email.trim().slice(0, 160) }
          : {}),
        ...(typeof item.color === 'string' && item.color.trim()
          ? { color: item.color.trim().slice(0, 20) }
          : {}),
      };
    })
    .filter((x): x is HostTeamSeed => x !== null);
}

/**
 * Reads optional agents configured in the parent Axoz platform.
 * OpenClaw compatibility: falls back to `openclaw.control.settings.v1`.
 */
export function readHostAgents(): HostAgentSeed[] {
  const axozObj = safeParseJson(readStorageFromHost(AXOZ_PLATFORM_SETTINGS_KEY));
  const openclawObj = safeParseJson(readStorageFromHost(OPENCLAW_SETTINGS_KEY));
  const rawList =
    (Array.isArray(axozObj?.agents) ? axozObj.agents : null) ??
    (Array.isArray(openclawObj?.agents) ? openclawObj.agents : null) ??
    [];

  return rawList
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((item, idx) => {
      const name = String(item.name || item.displayName || '').trim().slice(0, 80);
      if (!name) return null;
      return {
        id: String(item.id || `host-ag-${idx}`).trim().slice(0, 64),
        name,
        role: String(item.role || 'Customer Service').trim().slice(0, 80),
        ...(typeof item.internalName === 'string' && item.internalName.trim()
          ? { internalName: item.internalName.trim().slice(0, 80) }
          : {}),
        ...(typeof item.model === 'string' && item.model.trim()
          ? { model: item.model.trim().slice(0, 80) }
          : {}),
      };
    })
    .filter((x): x is HostAgentSeed => x !== null);
}

