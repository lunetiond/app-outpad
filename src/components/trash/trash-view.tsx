import { useState } from "react";
import { mapInvokeError } from "../../lib/invoke";
import { strings } from "../../strings";
import { useUiStore } from "../../stores/ui-store";
import { useVaultStore } from "../../stores/vault-store";
import { Button } from "../ui/button";
import { ConfirmDialog } from "../ui/dialog";

export function TrashView() {
  const trash = useVaultStore((s) => s.trash);
  const restoreTrash = useVaultStore((s) => s.restoreTrash);
  const deleteTrashItem = useVaultStore((s) => s.deleteTrashItem);
  const emptyTrash = useVaultStore((s) => s.emptyTrash);
  const pushToast = useUiStore((s) => s.pushToast);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmEmpty, setConfirmEmpty] = useState(false);

  const toggleSelected = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const runSelected = async (mode: "restore" | "delete") => {
    const ids = Array.from(selected);
    if (ids.length === 0) {
      return;
    }
    try {
      for (const id of ids) {
        if (mode === "restore") {
          await restoreTrash(id);
        } else {
          await deleteTrashItem(id);
        }
      }
      setSelected(new Set());
      pushToast(mode === "restore" ? strings.restored : strings.deleted);
    } catch (err) {
      pushToast(mapInvokeError(err), "danger");
    }
  };

  return (
    <div className="mx-auto w-full max-w-[708px] pt-16">
      <div className="flex items-center gap-[var(--space-3)]">
        <h1 className="min-w-0 flex-1 truncate text-[32px] font-semibold">{strings.trash}</h1>
        <Button
          size="sm"
          variant="outline"
          disabled={selected.size === 0}
          onClick={() => void runSelected("restore")}
        >
          {strings.restore}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={selected.size === 0}
          onClick={() => void runSelected("delete")}
        >
          {strings.deletePermanently}
        </Button>
        <Button
          size="sm"
          variant="danger"
          disabled={trash.length === 0}
          onClick={() => setConfirmEmpty(true)}
        >
          {strings.emptyTrash}
        </Button>
      </div>

      {trash.length === 0 ? (
        <p className="mt-[var(--space-4)] text-[14px] text-[var(--text-muted)]">
          {strings.trashEmpty}
        </p>
      ) : (
        <div className="mt-[var(--space-5)] flex flex-col">
          {trash.map((item) => (
            <div
              key={item.id}
              className="flex h-9 items-center gap-[var(--space-3)] border-b border-[var(--border)]"
            >
              <input
                type="checkbox"
                checked={selected.has(item.id)}
                onChange={() => toggleSelected(item.id)}
                aria-label={item.name}
                className="h-4 w-4 shrink-0"
                style={{ accentColor: "var(--accent)" }}
              />
              <span className="min-w-0 flex-1 truncate text-[14px]">{item.name}</span>
              <span className="min-w-0 truncate text-[12px] text-[var(--text-muted)]">
                {item.original_path}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  void (async () => {
                    try {
                      await restoreTrash(item.id);
                      pushToast(strings.restored);
                    } catch (err) {
                      pushToast(mapInvokeError(err), "danger");
                    }
                  })();
                }}
              >
                {strings.restore}
              </Button>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmEmpty}
        onOpenChange={(value) => {
          if (!value) {
            setConfirmEmpty(false);
          }
        }}
        onConfirm={() => {
          setConfirmEmpty(false);
          void (async () => {
            try {
              await emptyTrash();
              setSelected(new Set());
              pushToast(strings.deleted);
            } catch (err) {
              pushToast(mapInvokeError(err), "danger");
            }
          })();
        }}
      />
    </div>
  );
}
