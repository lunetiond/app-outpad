import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronRight, Copy, FileText, Folder, PenLine, Pin, PinOff, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "../../lib/cn";
import type { TreeNode } from "../../lib/types";
import { strings } from "../../strings";
import { mapInvokeError } from "../../lib/invoke";
import { useUiStore } from "../../stores/ui-store";
import { useVaultStore } from "../../stores/vault-store";
import { Button } from "../ui/button";
import { ContextMenu } from "../ui/context-menu";
import { DropdownMenu } from "../ui/dropdown-menu";

type Props = {
  node: TreeNode;
  depth: number;
  activePath: string | null;
  onSelect: (node: TreeNode) => void;
  onSetOpen: (node: TreeNode, nextOpen: boolean) => void;
  openFolders: Set<string>;
  favoritePaths: Set<string>;
  renamingPath: string | null;
  onStartRename: (path: string) => void;
  onCancelRename: () => void;
  onCreateInFolder?: (parentPath: string) => void;
  onCreateFolder?: (parent: TreeNode) => void;
  onTrashRequest: (node: TreeNode) => void;
};

export function SidebarItem({
  node,
  depth,
  activePath,
  onSelect,
  onSetOpen,
  openFolders,
  favoritePaths,
  renamingPath,
  onStartRename,
  onCancelRename,
  onCreateInFolder,
  onCreateFolder,
  onTrashRequest,
}: Props) {
  const open = openFolders.has(node.path);
  const favorite = favoritePaths.has(node.path);
  const renaming = renamingPath === node.path;
  const pushToast = useUiStore((s) => s.pushToast);
  const duplicateNode = useVaultStore((s) => s.duplicateNode);
  const setFavorite = useVaultStore((s) => s.setFavorite);
  const renameNode = useVaultStore((s) => s.renameNode);
  const [draft, setDraft] = useState(node.name.replace(/\.(md|txt)$/i, ""));
  const cancelledRef = useRef(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: node.path,
    disabled: renaming,
  });

  const active = activePath === node.path;

  const reportError = (err: unknown) => {
    pushToast(mapInvokeError(err), "danger");
  };

  const toggleFavorite = () => {
    void setFavorite(node.path, !favorite).catch(reportError);
  };

  const duplicate = () => {
    void duplicateNode(node)
      .then((copy) => {
        pushToast(strings.duplicated);
        onSelect(copy);
      })
      .catch(reportError);
  };

  const commitRename = () => {
    if (cancelledRef.current) {
      return;
    }
    const name = draft.trim();
    onCancelRename();
    if (!name || name === node.name.replace(/\.(md|txt)$/i, "")) {
      setDraft(node.name.replace(/\.(md|txt)$/i, ""));
      return;
    }
    void renameNode(node.path, name)
      .then((renamed) => onSelect(renamed))
      .catch(reportError);
  };

  const focusSibling = (current: HTMLElement, direction: 1 | -1) => {
    const rows = Array.from(
      current.closest('[role="tree"]')?.querySelectorAll<HTMLElement>("[data-sidebar-row]") ?? [],
    );
    const index = rows.indexOf(current);
    const next = rows[index + direction];
    next?.focus();
  };

  const row = (
    <div
      ref={setNodeRef}
      data-sidebar-row
      data-sidebar-path={node.path}
      aria-expanded={node.is_dir ? open : undefined}
      {...attributes}
      {...(renaming ? {} : listeners)}
      onClick={() => {
        if (!renaming) {
          onSelect(node);
        }
      }}
      onKeyDown={(event) => {
        if (renaming) {
          return;
        }
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(node);
        } else if (event.key === "ArrowDown") {
          event.preventDefault();
          focusSibling(event.currentTarget, 1);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          focusSibling(event.currentTarget, -1);
        } else if (event.key === "ArrowRight" && node.is_dir) {
          event.preventDefault();
          onSetOpen(node, true);
        } else if (event.key === "ArrowLeft" && node.is_dir) {
          event.preventDefault();
          onSetOpen(node, false);
        } else if (event.key === "F2") {
          event.preventDefault();
          onStartRename(node.path);
        }
      }}
      className={cn(
        "group flex h-[28px] items-center rounded-[6px] px-[var(--space-1)] text-[14px] leading-none text-[var(--text)]",
        "hover:bg-[var(--bg-hover)]",
        active && "bg-[var(--bg-active)]",
      )}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : undefined,
        touchAction: renaming ? undefined : "none",
        paddingLeft: `calc(var(--space-2) + ${depth * 12}px)`,
      }}
    >
      {node.is_dir ? (
        <button
          type="button"
          className="mr-[var(--space-1)] flex h-5 w-5 shrink-0 items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--bg-hover)]"
          aria-label={open ? "Collapse" : "Expand"}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onSetOpen(node, !open);
          }}
        >
          <ChevronRight
            size={14}
            className={cn(
              "text-[var(--text-muted)] transition-transform duration-[var(--duration-hover)]",
              open && "rotate-90",
            )}
          />
        </button>
      ) : (
        <span className="mr-[var(--space-1)] w-5 shrink-0" />
      )}
      {node.is_dir ? (
        <Folder size={18} className="mr-[var(--space-2)] shrink-0 text-[var(--text-muted)]" />
      ) : (
        <FileText size={18} className="mr-[var(--space-2)] shrink-0 text-[var(--text-muted)]" />
      )}
      {renaming ? (
        <form
          className="min-w-0 flex-1"
          onSubmit={(event) => {
            event.preventDefault();
            commitRename();
          }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <input
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === "Escape") {
                cancelledRef.current = true;
                onCancelRename();
              }
            }}
            onBlur={() => commitRename()}
            onFocus={(event) => event.target.select()}
            className="w-full min-w-0 rounded-[6px] border-none bg-[var(--accent-soft)] px-[var(--space-1)] text-[14px] text-[var(--text)] outline-none"
          />
        </form>
      ) : (
        <span
          className={`min-w-0 flex-1 truncate ${
            node.is_dir
              ? activePath !== null && activePath.startsWith(`${node.path}/`)
                ? "font-medium text-[var(--text)]"
                : "text-[var(--text-muted)]"
              : ""
          }`}
        >
          {node.name.replace(/\.(md|txt)$/i, "")}
        </span>
      )}
      {favorite ? (
        <Pin size={14} className="mr-[var(--space-1)] shrink-0 text-[var(--accent)]" />
      ) : null}
      {node.is_dir && onCreateInFolder && !renaming ? (
        <span
          className="hidden shrink-0 group-hover:flex"
          onPointerDown={(event) => event.stopPropagation()}
        >
          <DropdownMenu
            trigger={
              <Button size="icon" variant="ghost" aria-label={strings.newPage}>
                <Plus size={14} />
              </Button>
            }
            items={[
              {
                label: strings.newPage,
                icon: <FileText size={14} />,
                onSelect: () => onCreateInFolder(node.path),
              },
              ...(onCreateFolder
                ? [
                    {
                      label: strings.newFolder,
                      icon: <Folder size={14} />,
                      onSelect: () => onCreateFolder(node),
                    },
                  ]
                : []),
            ]}
          />
        </span>
      ) : null}
    </div>
  );

  const menuItems = [
    ...(node.is_dir && onCreateInFolder
      ? [
          {
            label: strings.newPageInside,
            icon: <Plus size={14} />,
            onSelect: () => onCreateInFolder(node.path),
          },
        ]
      : []),
    {
      label: strings.rename,
      icon: <PenLine size={14} />,
      onSelect: () => onStartRename(node.path),
    },
    {
      label: favorite ? strings.unpin : strings.pin,
      icon: favorite ? <PinOff size={14} /> : <Pin size={14} />,
      onSelect: toggleFavorite,
    },
    {
      label: strings.duplicate,
      icon: <Copy size={14} />,
      onSelect: duplicate,
    },
    {
      label: strings.delete,
      icon: <Trash2 size={14} />,
      onSelect: () => onTrashRequest(node),
    },
  ];

  return (
    <div>
      <ContextMenu items={menuItems}>{row}</ContextMenu>
      {node.is_dir && open ? (
        <div className="animate-[fade-in_160ms_ease-out]">
          {node.children.map((child) => (
            <SidebarItem
              key={child.path}
              node={child}
              depth={depth + 1}
              activePath={activePath}
              onSelect={onSelect}
              onSetOpen={onSetOpen}
              openFolders={openFolders}
              favoritePaths={favoritePaths}
              renamingPath={renamingPath}
              onStartRename={onStartRename}
              onCancelRename={onCancelRename}
              onCreateInFolder={onCreateInFolder}
              onCreateFolder={onCreateFolder}
              onTrashRequest={onTrashRequest}
            />
          ))}
          {node.children.length === 0 ? (
            <div className="flex h-[28px] items-center gap-[var(--space-2)] px-[var(--space-2)]" style={{ paddingLeft: `calc(var(--space-2) + ${(depth + 1) * 12}px)` }}>
              <span className="min-w-0 flex-1 truncate text-[12px] text-[var(--text-faint)]">
                {strings.noPages}
              </span>
              {onCreateInFolder ? (
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={strings.newPage}
                  onClick={() => onCreateInFolder(node.path)}
                >
                  <Plus size={14} />
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
