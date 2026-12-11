import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import { strings } from "../../strings";
import { Button } from "./button";

export function Dialog({
  open,
  onOpenChange,
  title,
  children,
  className,
  side = "center",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  className?: string;
  side?: "center" | "right";
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/30 data-[state=open]:animate-[fade-in_200ms_ease-out] data-[state=closed]:animate-[fade-out_100ms_ease-in]" />
        <DialogPrimitive.Content
          className={
            side === "right"
              ? `fixed right-0 top-0 z-50 h-full w-[min(640px,92vw)] overflow-hidden border-l border-[var(--border)] bg-[var(--bg-elevated)] shadow-[var(--shadow-menu)] outline-none data-[state=open]:animate-[slide-in-right_200ms_ease-out] data-[state=closed]:animate-[slide-out-right_100ms_ease-in] ${className ?? ""}`
              : `fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[min(720px,92vw)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[var(--radius-lg)] bg-[var(--bg-elevated)] shadow-[var(--shadow-menu)] outline-none data-[state=open]:animate-[pop-in_200ms_ease-out] data-[state=closed]:animate-[pop-out_100ms_ease-in] ${className ?? ""}`
          }
        >
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={strings.confirmTitle}>
      <div className="p-[var(--space-5)]">
        <h2 className="mb-[var(--space-2)] text-[16px] font-semibold">{strings.confirmTitle}</h2>
        <p className="mb-[var(--space-5)] text-[var(--text-muted)]">{strings.confirmBody}</p>
        <div className="flex justify-end gap-[var(--space-2)]">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {strings.cancel}
          </Button>
          <Button onClick={onConfirm}>{strings.confirm}</Button>
        </div>
      </div>
    </Dialog>
  );
}
