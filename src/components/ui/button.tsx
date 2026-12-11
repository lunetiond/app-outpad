import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "solid" | "ghost" | "outline" | "danger";
  size?: "sm" | "md" | "icon";
};

export function Button({
  className,
  variant = "solid",
  size = "md",
  type = "button",
  ...props
}: Props) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-[var(--space-2)] whitespace-nowrap rounded-[var(--radius-md)] font-medium transition-opacity duration-[var(--duration-hover)] disabled:opacity-40",
        variant === "solid" && "bg-[var(--accent-hover)] text-[var(--accent-contrast)]",
        variant === "ghost" && "bg-transparent text-[var(--text)] hover:bg-[var(--bg-hover)]",
        variant === "outline" &&
          "border border-[var(--border)] bg-transparent text-[var(--text)] hover:bg-[var(--bg-hover)]",
        variant === "danger" && "bg-[var(--danger)] text-white",
        size === "sm" && "h-7 px-[var(--space-2)] text-[13px]",
        size === "md" && "h-8 px-[var(--space-3)] text-[14px]",
        size === "icon" && "h-7 w-7 p-0",
        className,
      )}
      {...props}
    />
  );
}
