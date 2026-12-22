import { useEffect, useState } from 'react';

/**
 * Official component ID for the living optical neural-circuit effect layered
 * above Axoz composers and hero input surfaces: **Axoz Synaptic Field**.
 */
export const SYNAPTIC_FIELD_ID = 'axoz-synaptic-field' as const;

/**
 * Persistent storage key read by both Axoz platform settings and any module
 * embedding `<AxozSynapticField screenId="..." />`.
 */
export const MOTION_SETTINGS_STORAGE_KEY = 'axoz.motion.settings.v1' as const;

/**
 * Custom DOM event dispatched whenever the main Axoz Settings panel updates
 * global or per-screen animation preferences.
 */
export const MOTION_SETTINGS_EVENT = 'axoz:motion-settings-changed' as const;

export interface AxozMotionSettings {
  /** Global master switch for Axoz Synaptic Field across the entire platform. */
  enabled: boolean;
  /** Screen identifiers where Axoz Synaptic Field is explicitly disabled (e.g. "inbox", "copilot"). */
  disabledScreens: string[];
}

declare global {
  interface Window {
    __AXOZ_MOTION_CONFIG__?: Partial<AxozMotionSettings>;
  }
}

const DEFAULT_SETTINGS: AxozMotionSettings = {
  enabled: true,
  disabledScreens: [],
};

function normalizeSettings(raw: unknown): AxozMotionSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  const obj = raw as Record<string, unknown>;
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : true;
  const disabledScreens = Array.isArray(obj.disabledScreens)
    ? Array.from(
        new Set(
          obj.disabledScreens
            .filter((item): item is string => typeof item === 'string')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean)
        )
      )
    : [];
  return { enabled, disabledScreens };
}

export function readMotionSettings(): AxozMotionSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  if (window.__AXOZ_MOTION_CONFIG__) {
    return normalizeSettings(window.__AXOZ_MOTION_CONFIG__);
  }
  try {
    const raw = window.localStorage.getItem(MOTION_SETTINGS_STORAGE_KEY);
    if (raw) {
      return normalizeSettings(JSON.parse(raw));
    }
  } catch {
    // Ignore storage read failures
  }
  return { ...DEFAULT_SETTINGS };
}

export function writeMotionSettings(patch: Partial<AxozMotionSettings>): AxozMotionSettings {
  const current = readMotionSettings();
  const next = normalizeSettings({
    enabled: patch.enabled ?? current.enabled,
    disabledScreens: patch.disabledScreens ?? current.disabledScreens,
  });
  if (typeof window !== 'undefined') {
    window.__AXOZ_MOTION_CONFIG__ = next;
    try {
      window.localStorage.setItem(MOTION_SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota failures
    }
    window.dispatchEvent(new CustomEvent<AxozMotionSettings>(MOTION_SETTINGS_EVENT, { detail: next }));
  }
  return next;
}

export function setGlobalSynapticFieldEnabled(enabled: boolean): AxozMotionSettings {
  return writeMotionSettings({ enabled });
}

export function setScreenSynapticFieldEnabled(
  screenId: string,
  enabled: boolean
): AxozMotionSettings {
  const id = screenId.trim().toLowerCase();
  const current = readMotionSettings();
  const set = new Set(current.disabledScreens);
  if (enabled) {
    set.delete(id);
  } else {
    set.add(id);
  }
  return writeMotionSettings({ disabledScreens: Array.from(set) });
}

export function isSynapticFieldEnabled(
  screenId?: string,
  settings: AxozMotionSettings = readMotionSettings()
): boolean {
  if (!settings.enabled) return false;
  if (!screenId) return true;
  return !settings.disabledScreens.includes(screenId.trim().toLowerCase());
}

export function subscribeMotionSettings(
  listener: (settings: AxozMotionSettings) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === MOTION_SETTINGS_STORAGE_KEY) {
      listener(readMotionSettings());
    }
  };
  const onCustom = () => {
    listener(readMotionSettings());
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(MOTION_SETTINGS_EVENT, onCustom);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(MOTION_SETTINGS_EVENT, onCustom);
  };
}

export function useSynapticFieldEnabled(screenId?: string): boolean {
  const [enabled, setEnabled] = useState<boolean>(() => isSynapticFieldEnabled(screenId));

  useEffect(() => {
    setEnabled(isSynapticFieldEnabled(screenId));
    return subscribeMotionSettings((settings) => {
      setEnabled(isSynapticFieldEnabled(screenId, settings));
    });
  }, [screenId]);

  return enabled;
}
