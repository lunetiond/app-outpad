import { create } from "zustand";
import { getSettings, saveSettings } from "../lib/invoke";
import { applySettingsToDom, readSettingsMirror } from "../lib/theme";
import { SIDEBAR_WIDTH_DEFAULT, SIDEBAR_WIDTH_MAX, SIDEBAR_WIDTH_MIN } from "../lib/types";
import type { AppSettings } from "../lib/types";

type SettingsState = {
  settings: AppSettings;
  loaded: boolean;
  load: () => Promise<void>;
  patch: (partial: Partial<AppSettings>) => Promise<void>;
};

const fallback: AppSettings = {
  theme: "system",
  accent: "white",
  text_size: "medium",
  line_spacing: "normal",
  sidebar_width: SIDEBAR_WIDTH_DEFAULT,
  sidebar_collapsed: false,
  spellcheck_language: "both",
  open_folders: [],
  last_opened_path: null,
  language: "en",
};

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: fallback,
  loaded: false,
  load: async () => {
    try {
      const settings = await getSettings();
      applySettingsToDom(settings);
      set({ settings, loaded: true });
    } catch {
      const mirror = readSettingsMirror();
      const mirroredFallback: AppSettings = {
        ...fallback,
        theme: mirror.theme,
        accent: mirror.accent,
      };
      applySettingsToDom(mirroredFallback);
      set({ settings: mirroredFallback, loaded: true });
    }
  },
  patch: async (partial) => {
    const merged = { ...get().settings, ...partial };
    merged.sidebar_width = Math.min(
      SIDEBAR_WIDTH_MAX,
      Math.max(SIDEBAR_WIDTH_MIN, Math.round(merged.sidebar_width)),
    );
    applySettingsToDom(merged);
    set({ settings: merged });
    try {
      const saved = await saveSettings(merged);
      applySettingsToDom(saved);
      set({ settings: saved });
    } catch {
    }
  },
}));
