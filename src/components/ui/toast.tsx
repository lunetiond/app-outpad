import { useUiStore } from "../../stores/ui-store";

export function ToastViewport() {
  const toasts = useUiStore((s) => s.toasts);
  const dismissToast = useUiStore((s) => s.dismissToast);

  return (
    <div className="pointer-events-none fixed bottom-[var(--space-4)] right-[var(--space-4)] z-[60] flex w-80 flex-col gap-[var(--space-2)]">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-center gap-[var(--space-3)] rounded-[var(--radius-md)] bg-[var(--bg-elevated)] px-[var(--space-3)] py-[var(--space-2)] shadow-[var(--shadow-menu)]"
          style={{
            color: toast.tone === "danger" ? "var(--danger)" : "var(--text)",
          }}
        >
          <button
            type="button"
            className="min-w-0 flex-1 text-left text-[14px]"
            onClick={() => dismissToast(toast.id)}
          >
            {toast.message}
          </button>
          {toast.actionLabel ? (
            <button
              type="button"
              className="shrink-0 text-[14px] font-medium text-[var(--accent)] hover:underline"
              onClick={() => {
                toast.onAction?.();
                dismissToast(toast.id);
              }}
            >
              {toast.actionLabel}
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
