import * as Menu from "@radix-ui/react-dropdown-menu";
import type { ReactNode } from "react";

export function DropdownMenu({
  trigger,
  items,
}: {
  trigger: ReactNode;
  items: Array<{ label: string; onSelect: () => void; icon?: ReactNode }>;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger asChild>{trigger}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          forceMount
          className="z-50 min-w-40 origin-center rounded-[var(--radius-md)] bg-[var(--bg-elevated)] p-[var(--space-1)] shadow-[var(--shadow-menu)] data-[state=open]:animate-[popover-in_120ms_ease-out] data-[state=closed]:animate-[popover-out_100ms_ease-in_forwards] data-[state=closed]:pointer-events-none"
          sideOffset={4}
        >
          {items.map((item) => (
            <Menu.Item
              key={item.label}
              className="flex cursor-pointer items-center gap-[var(--space-2)] rounded-[var(--radius-sm)] px-[var(--space-2)] py-[var(--space-1)] text-[14px] outline-none data-[highlighted]:bg-[var(--bg-hover)]"
              onSelect={item.onSelect}
            >
              {item.icon}
              {item.label}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
