import { create } from "zustand";

export type ToastItem = {
  id: string;
  message: string;
  tone: "info" | "danger";
  actionLabel?: string;
  onAction?: () => void;
};

export type ToastAction = {
  label: string;
  onAction: () => void;
};

type UiState = {
  settingsOpen: boolean;
  settingsSection: "appearance" | "storage";
  peeking: boolean;
  toasts: ToastItem[];
  renamingPath: string | null;
  setRenamingPath: (path: string | null) => void;
  openSettings: (section?: UiState["settingsSection"]) => void;
  closeSettings: () => void;
  setPeeking: (value: boolean) => void;
  pushToast: (message: string, tone?: ToastItem["tone"], action?: ToastAction) => void;
  dismissToast: (id: string) => void;
};

export const useUiStore = create<UiState>((set) => ({
  settingsOpen: false,
  settingsSection: "appearance",
  peeking: false,
  toasts: [],
  renamingPath: null,
  setRenamingPath: (path) => set({ renamingPath: path }),
  openSettings: (section) =>
    set({
      settingsOpen: true,
      settingsSection: section ?? "appearance",
    }),
  closeSettings: () => set({ settingsOpen: false }),
  setPeeking: (value) => set({ peeking: value }),
  pushToast: (message, tone = "info", action) => {
    const id = crypto.randomUUID();
    set((state) => ({
      toasts: [
        ...state.toasts,
        { id, message, tone, actionLabel: action?.label, onAction: action?.onAction },
      ],
    }));
    window.setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) }));
    }, action ? 6000 : 4000);
  },
  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) })),
}));
