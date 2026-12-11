import { create } from "zustand";
import { mapInvokeError, readDataFile, writeDataFile } from "../lib/invoke";
import { composeFrontmatter, parseFrontmatter } from "../lib/markdown/frontmatter";
import type { FrontmatterValues } from "../lib/markdown/frontmatter";
import { downloadTextAsPdf } from "../lib/pdf";

export type PageFont = "default" | "serif" | "mono";

export type PageMeta = {
  id: string;
  title: string;
  icon: string;
  cover: string;
  full_width: boolean;
  small_text: boolean;
  font: PageFont;
  favorite: boolean;
  created: number;
  updated: number;
};

export type SaveState = "saved" | "saving" | "error";

type PageState = {
  path: string | null;
  meta: PageMeta | null;
  body: string;
  saveState: SaveState;
  focusTitle: boolean;
  loadPage: (path: string, titleFallback: string) => Promise<void>;
  setBody: (body: string) => void;
  patchMeta: (partial: Partial<PageMeta>) => void;
  renameTitle: (newPath: string) => Promise<void>;
  markFocusTitle: () => void;
  clearFocusTitle: () => void;
  exportPdf: () => void;
  clear: () => void;
};

let saveTimer: ReturnType<typeof setTimeout> | null = null;

function toPageMeta(raw: FrontmatterValues, fallbackTitle: string): PageMeta {
  const fontValue = raw.font;
  return {
    id: typeof raw.id === "string" ? raw.id : "",
    title: typeof raw.title === "string" && raw.title ? raw.title : fallbackTitle,
    icon: typeof raw.icon === "string" ? raw.icon : "",
    cover: typeof raw.cover === "string" ? raw.cover : "",
    full_width: raw.full_width !== false,
    small_text: raw.small_text === true,
    font: fontValue === "serif" || fontValue === "mono" ? fontValue : "default",
    favorite: raw.favorite === true,
    created: typeof raw.created === "number" ? raw.created : 0,
    updated: typeof raw.updated === "number" ? raw.updated : 0,
  };
}

function metaToFrontmatter(meta: PageMeta): FrontmatterValues {
  const values: FrontmatterValues = {
    id: meta.id,
    title: meta.title,
    full_width: meta.full_width,
    small_text: meta.small_text,
    font: meta.font,
    favorite: meta.favorite,
    created: meta.created,
    updated: meta.updated,
  };
  if (meta.icon) {
    values.icon = meta.icon;
  }
  if (meta.cover) {
    values.cover = meta.cover;
  }
  return values;
}

export const usePageStore = create<PageState>((set, get) => {
  const scheduleSave = () => {
    const state = get();
    if (!state.path || !state.meta) {
      return;
    }
    set({ saveState: "saving" });
    if (saveTimer) {
      clearTimeout(saveTimer);
    }
    const path = state.path;
    const meta = state.meta;
    const body = state.body;
    saveTimer = setTimeout(() => {
      void (async () => {
        try {
          const updatedMeta = { ...meta, updated: Date.now() };
          const contents = composeFrontmatter(metaToFrontmatter(updatedMeta), body);
          await writeDataFile(path, contents);
          const current = get();
          if (current.path === path) {
            set({ meta: updatedMeta, saveState: "saved" });
          }
        } catch (err) {
          void mapInvokeError(err);
          if (get().path === path) {
            set({ saveState: "error" });
          }
        }
      })();
    }, 500);
  };

  return {
    path: null,
    meta: null,
    body: "",
    saveState: "saved",
    focusTitle: false,

    loadPage: async (path, titleFallback) => {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      const shouldFocusTitle = get().focusTitle;
      const raw = await readDataFile(path);
      const { meta, body } = parseFrontmatter(raw);
      set({
        path,
        meta: toPageMeta(meta, titleFallback),
        body,
        saveState: "saved",
        focusTitle: shouldFocusTitle,
      });
    },

    setBody: (body) => {
      if (get().body === body) {
        return;
      }
      set({ body });
      scheduleSave();
    },

    patchMeta: (partial) => {
      const state = get();
      if (!state.meta) {
        return;
      }
      set({ meta: { ...state.meta, ...partial } });
      scheduleSave();
    },

    renameTitle: async (newPath) => {
      const state = get();
      if (!state.path) {
        return;
      }
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      const raw = await readDataFile(newPath);
      const { meta, body } = parseFrontmatter(raw);
      const fallback = newPath.split("/").pop()?.replace(/\.md$/i, "") ?? "";
      set({
        path: newPath,
        meta: toPageMeta(meta, fallback),
        body,
        saveState: "saved",
      });
    },

    markFocusTitle: () => set({ focusTitle: true }),
    clearFocusTitle: () => set({ focusTitle: false }),

    exportPdf: () => {
      const state = get();
      if (!state.meta) {
        return;
      }
      downloadTextAsPdf(state.meta.title, state.body);
    },

    clear: () => {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      set({ path: null, meta: null, body: "", saveState: "saved", focusTitle: false });
    },
  };
});
