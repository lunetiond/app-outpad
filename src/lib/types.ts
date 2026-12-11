export type ThemePreference = "light" | "dark" | "oled" | "system";
export type Language = "id" | "en";
export type SpellcheckLanguage = "off" | "english" | "indonesian" | "both";
export type TextSize = "small" | "medium" | "large";
export type LineSpacing = "tight" | "normal" | "loose";
export type AccentId =
  | "blue"
  | "green"
  | "orange"
  | "yellow"
  | "purple"
  | "pink"
  | "red"
  | "brown"
  | "white";

export type AppSettings = {
  theme: ThemePreference;
  accent: AccentId;
  text_size: TextSize;
  line_spacing: LineSpacing;
  sidebar_width: number;
  sidebar_collapsed: boolean;
  spellcheck_language: SpellcheckLanguage;
  open_folders: string[];
  last_opened_path: string | null;
  language: Language;
};

export const SIDEBAR_WIDTH_MIN = 200;
export const SIDEBAR_WIDTH_MAX = 400;
export const SIDEBAR_WIDTH_DEFAULT = 240;

export type TrashItem = {
  id: string;
  name: string;
  original_path: string;
  trashed_at: number;
};

export type TreeNode = {
  name: string;
  path: string;
  is_dir: boolean;
  children: TreeNode[];
  modified: number;
};

export const ACCENT_PRESETS: AccentId[] = [
  "blue",
  "green",
  "orange",
  "yellow",
  "purple",
  "pink",
  "red",
  "brown",
  "white",
];
