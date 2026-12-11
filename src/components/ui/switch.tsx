import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "../../lib/cn";

type Props = {
  checked: boolean;
  onCheckedChange: (value: boolean) => void;
  label?: string;
};

export function Switch({ checked, onCheckedChange, label }: Props) {
  return (
    <label className="flex items-center justify-between gap-[var(--space-3)] text-[14px]">
      {label ? <span>{label}</span> : null}
      <SwitchPrimitive.Root
        checked={checked}
        onCheckedChange={onCheckedChange}
        className={cn(
          "relative h-5 w-9 rounded-full bg-[var(--bg-active)] transition-colors duration-[var(--duration-hover)]",
          "data-[state=checked]:bg-[var(--accent)]",
        )}
      >
        <SwitchPrimitive.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-[var(--bg-elevated)] transition-transform duration-[var(--duration-hover)] data-[state=checked]:translate-x-[18px]" />
      </SwitchPrimitive.Root>
    </label>
  );
}
