import { ACCENT_PRESETS } from "./types";
import type { AccentId, AppSettings, Language, ThemePreference } from "./types";
import { setLanguage } from "../strings/index";

const THEME_MIRROR = "outpad-theme-mirror";
const ACCENT_MIRROR = "outpad-accent-mirror";
const LANGUAGE_MIRROR = "outpad-language-mirror";

export function readLanguageMirror(): Language {
  try {
    return localStorage.getItem(LANGUAGE_MIRROR) === "en" ? "en" : "id";
  } catch {
    return "id";
  }
}

export function resolveTheme(preference: ThemePreference): "light" | "dark" | "oled" {
  if (preference === "oled") {
    return "oled";
  }
  if (preference === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return preference;
}

export function readSettingsMirror(): {
  theme: ThemePreference;
  accent: AccentId;
} {
  let theme: ThemePreference = "system";
  let accent: AccentId = "white";
  try {
    const rawTheme = localStorage.getItem(THEME_MIRROR);
    if (
      rawTheme === "light" ||
      rawTheme === "dark" ||
      rawTheme === "oled" ||
      rawTheme === "system"
    ) {
      theme = rawTheme;
    }
    const rawAccent = localStorage.getItem(ACCENT_MIRROR);
    if (rawAccent && (ACCENT_PRESETS as readonly string[]).includes(rawAccent)) {
      accent = rawAccent as AccentId;
    }
  } catch {
  }
  return { theme, accent };
}

export function applySettingsToDom(settings: AppSettings): void {
  const theme = resolveTheme(settings.theme);
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.setAttribute("data-accent", settings.accent);
  root.setAttribute("data-text-size", settings.text_size);
  root.setAttribute("data-line-spacing", settings.line_spacing);
  root.lang = settings.language;
  setLanguage(settings.language);
  try {
    localStorage.setItem(THEME_MIRROR, settings.theme);
    localStorage.setItem(ACCENT_MIRROR, settings.accent);
    localStorage.setItem(LANGUAGE_MIRROR, settings.language);
  } catch {
  }
}
