import type { InputHTMLAttributes, Ref } from "react";
import { cn } from "../../lib/cn";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  ref?: Ref<HTMLInputElement>;
};

export function Input({ className, ref, ...props }: Props) {
  return (
    <input
      ref={ref}
      className={cn(
        "h-8 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] px-[var(--space-3)] text-[14px] text-[var(--text)]",
        "placeholder:text-[var(--text-faint)]",
        className,
      )}
      {...props}
    />
  );
}
