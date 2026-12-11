import { useState } from "react";
import { Button } from "../components/ui/button";
import { ConfirmDialog } from "../components/ui/dialog";
import { DropdownMenu } from "../components/ui/dropdown-menu";
import { Input } from "../components/ui/input";
import { Switch } from "../components/ui/switch";
import { Tooltip } from "../components/ui/tooltip";
import { strings } from "../strings";
import { useUiStore } from "../stores/ui-store";

export function KitPage() {
  const [on, setOn] = useState(true);
  const [confirm, setConfirm] = useState(false);
  const pushToast = useUiStore((s) => s.pushToast);

  return (
    <div className="h-full overflow-auto bg-[var(--bg)] p-[var(--space-6)] text-[var(--text)]">
      <h1 className="mb-[var(--space-4)] text-[24px] font-semibold">{strings.kitTitle}</h1>
      <div className="flex max-w-xl flex-col gap-[var(--space-4)]">
        <div className="flex gap-[var(--space-2)]">
          <Button>Solid</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
        </div>
        <Input placeholder="Input" />
        <Switch checked={on} onCheckedChange={setOn} label="Saklar" />
        <DropdownMenu
          trigger={<Button variant="outline">Menu</Button>}
          items={[{ label: "Satu", onSelect: () => undefined }]}
        />
        <Tooltip content="Tooltip">
          <Button variant="ghost">Hover tooltip</Button>
        </Tooltip>
        <Button onClick={() => pushToast(strings.toastSample)}>Toast</Button>
        <Button variant="outline" onClick={() => setConfirm(true)}>
          Dialog
        </Button>
        <ConfirmDialog open={confirm} onOpenChange={setConfirm} onConfirm={() => setConfirm(false)} />
      </div>
    </div>
  );
}
