/**
 * OpenClaw host integration for theme and appearance.
 *
 * توثيق عربي:
 * - نقرأ هوية OpenClaw من إعدادات الواجهة الأصلية (`openclaw.control.settings.v1`)
 *   أو من سمات `<html>` إذا كانت الإضافة مدمجة داخل Control UI.
 * - لا نحتفظ بمفتاح ثيم أو لغة خاص بهذه الإضافة؛ الأولوية دائماً لمضيف OpenClaw.
 * - الصور الخلفية والخطوط هي أصول منسوخة من OpenClaw لتعمل الإضافة وحدها دون
 *   استيراد أي كود أو CSS من المشروع الأصلي.
 *
 * English documentation:
 * - Theme mode is inherited from OpenClaw Control UI settings
 *   (`openclaw.control.settings.v1`) or `<html>` attributes when embedded.
 * - The add-on keeps no theme or language preference of its own.
 * - Background artwork and the Instrument Sans font are copied assets, not runtime
 *   imports from the host application, so the add-on remains standalone.
 */

const SETTINGS_PREFIX = "openclaw.control.settings.v1";
const SETTINGS_KEY_PATTERN = /^openclaw\.control\.settings\.v1(?::|$)/;
const BACKGROUND_THEMES = new Set([
  "claw",
  "openknot",
  "dash",
  "absolutely",
  "tide",
  "beacon",
  "phosphor",
  "crt",
  "manuscript",
  "rose",
  "miami",
  "custom",
]);
const BACKGROUND_PREFIX = { openknot: "knot", knot: "knot" };

function safeStorage(win) {
  try {
    return win?.localStorage || null;
  } catch {
    return null;
  }
}

function readSettingsRecord(storage) {
  if (!storage) return null;
  let fallback = null;
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (!key || !SETTINGS_KEY_PATTERN.test(key)) continue;
      const raw = storage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") continue;
      if (!fallback) fallback = parsed;
      if (parsed.theme || parsed.themeMode || parsed.accent) return parsed;
    }
    if (fallback) return fallback;
    const legacy = storage.getItem(SETTINGS_PREFIX);
    return legacy ? JSON.parse(legacy) : null;
  } catch {
    return null;
  }
}

function readHostRecord() {
  const own = readSettingsRecord(safeStorage(globalThis));
  if (own) return { record: own, root: document.documentElement };
  try {
    const parentWin = globalThis.parent;
    if (parentWin && parentWin !== globalThis) {
      const parentRecord = readSettingsRecord(safeStorage(parentWin));
      const parentRoot = parentWin.document?.documentElement || null;
      if (parentRecord || parentRoot?.dataset?.themeMode) {
        return { record: parentRecord, root: parentRoot };
      }
    }
  } catch {
    // Cross-origin embedding: fall back to the local document only.
  }
  return { record: null, root: null };
}

function normalizeMode(value) {
  return value === "light" || value === "dark" ? value : null;
}

function resolveRequestedMode(record, root) {
  const candidate = record?.themeMode || root?.dataset?.themeMode || document.documentElement?.dataset?.themeMode;
  if (candidate === "system" || !candidate) {
    return globalThis.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  return normalizeMode(candidate) || "dark";
}

export function resolveHostTheme() {
  const { record, root } = readHostRecord();
  const docRoot = document.documentElement;
  const mode = resolveRequestedMode(record, root);
  const themeId =
    (typeof record?.theme === "string" && record.theme) ||
    root?.dataset?.themeId ||
    docRoot?.dataset?.themeId ||
    "claw";
  const accent =
    typeof record?.accent === "string" && /^#[0-9a-f]{3,8}$/i.test(record.accent)
      ? record.accent
      : null;
  return { mode, themeId, accent };
}

function setRootAttribute(root, name, value) {
  if (root.dataset[name] !== value) root.dataset[name] = value;
}

function setRootStyle(root, property, value) {
  if (root.style.getPropertyValue(property) !== value) {
    root.style.setProperty(property, value);
  }
}

export function applyHostTheme() {
  if (typeof document === "undefined") return resolveHostTheme();
  const root = document.documentElement;
  const theme = resolveHostTheme();
  // Only mutate when the value actually changes; this prevents the
  // MutationObserver from re-triggering itself in a loop.
  // الكتابة فقط عند تغيّر القيمة لمنع حلقة مراقبة لا نهائية.
  setRootAttribute(root, "themeId", theme.themeId);
  setRootAttribute(
    root,
    "theme",
    theme.themeId === "claw" ? theme.mode : `${theme.themeId}-${theme.mode}`,
  );
  setRootAttribute(root, "themeMode", theme.mode);
  if (root.style.colorScheme !== theme.mode) root.style.colorScheme = theme.mode;
  const artworkKey = theme.themeId === "knot" ? "openknot" : theme.themeId;
  const artworkTheme = BACKGROUND_THEMES.has(artworkKey) ? artworkKey : "claw";
  const artworkPrefix = BACKGROUND_PREFIX[artworkTheme] || artworkTheme;
  // Resolve against the document base because the variable is consumed in base.css.
  // يُحل الرابط مقابل عنوان الصفحة لأن المتغير يُستخدم داخل base.css.
  const artworkUrl = new URL(
    `./src/assets/themes/${artworkPrefix}-${theme.mode}.webp`,
    document.baseURI,
  ).href;
  setRootStyle(root, "--app-background-image", `url("${artworkUrl}")`);
  // Keep the add-on's calm accent palette while still following host theme mode/artwork.
  // نحافظ على لوحة الألوان الهادئة للإضافة مع متابعة وضع الثيم وخلفيته من OpenClaw.
  return theme;
}

/**
 * Watch OpenClaw locale/theme sources and re-render the add-on when they change.
 * مراقبة تغييرات إعدادات OpenClaw (الثيم واللغة) وإعادة الرسم تلقائياً.
 */
export function observeHost(onChange) {
  applyHostTheme();
  if (typeof window === "undefined") return () => {};
  const onStorage = (event) => {
    if (!event.key) return;
    if (event.key.startsWith("openclaw.control.settings") || event.key === "openclaw.i18n.locale") {
      applyHostTheme();
      onChange?.();
    }
  };
  window.addEventListener("storage", onStorage);

  let mediaCleanup = null;
  const bindMedia = () => {
    mediaCleanup?.();
    const query = globalThis.matchMedia?.("(prefers-color-scheme: light)");
    if (!query) return;
    const handler = () => {
      const { record, root } = readHostRecord();
      const requested = record?.themeMode || document.documentElement.dataset.themeMode || "system";
      if (requested === "system" || root?.dataset?.themeMode === "system") {
        applyHostTheme();
        onChange?.();
      }
    };
    query.addEventListener?.("change", handler);
    mediaCleanup = () => query.removeEventListener?.("change", handler);
  };
  bindMedia();

  let observer = null;
  if (typeof MutationObserver !== "undefined") {
    observer = new MutationObserver(() => {
      const before = `${document.documentElement.dataset.themeMode}:${document.documentElement.dataset.themeId}`;
      const theme = applyHostTheme();
      if (`${theme.mode}:${theme.themeId}` !== before) onChange?.();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-theme-mode", "data-theme-id", "lang", "dir"],
    });
  }

  return () => {
    window.removeEventListener("storage", onStorage);
    mediaCleanup?.();
    observer?.disconnect();
  };
}
