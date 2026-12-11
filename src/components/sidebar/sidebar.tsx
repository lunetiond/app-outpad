import {
  DndContext,
  DragOverlay,
  useDndContext,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { FileText, Folder, Home, Pin, Plus, Search, Settings, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { mapInvokeError } from "../../lib/invoke";
import { strings } from "../../strings";
import { useSettingsStore } from "../../stores/settings-store";
import { useUiStore } from "../../stores/ui-store";
import { useVaultStore, findTreeNode } from "../../stores/vault-store";
import type { TreeNode } from "../../lib/types";
import { Button } from "../ui/button";
import { DropdownMenu } from "../ui/dropdown-menu";
import { SidebarItem } from "./sidebar-item";

type Props = {
  width: number;
  floating?: boolean;
  activePath: string | null;
  onSelect: (node: TreeNode) => void;
  onCreateInFolder: (parentPath: string) => void;
  onCreateFolder: (parentPath: string) => Promise<TreeNode | null>;
  onTrashRequest: (node: TreeNode) => void;
  onOpenSearch: (anchor: { left: number; top: number; width: number; height: number }) => void;
  onResizeStart: (event: ReactPointerEvent<HTMLDivElement>) => void;
};

type FlatItem = {
  node: TreeNode;
  parentPath: string | null;
};

function flattenVisible(
  nodes: TreeNode[],
  openFolders: Set<string>,
  parentPath: string | null = null,
): FlatItem[] {
  const result: FlatItem[] = [];
  for (const node of nodes) {
    result.push({ node, parentPath });
    if (node.is_dir && openFolders.has(node.path)) {
      result.push(...flattenVisible(node.children, openFolders, node.path));
    }
  }
  return result;
}

function parentPathOf(nodes: TreeNode[], targetPath: string, parent: string | null = null): string | null {
  for (const node of nodes) {
    if (node.path === targetPath) {
      return parent;
    }
    const nested = parentPathOf(node.children, targetPath, node.path);
    if (nested !== null || findTreeNode(node.children, targetPath)) {
      return nested;
    }
  }
  return null;
}

function childNames(nodes: TreeNode[], parentPath: string | null): string[] {
  if (!parentPath) {
    return nodes.map((node) => node.name);
  }
  const parent = findTreeNode(nodes, parentPath);
  return parent ? parent.children.map((child) => child.name) : [];
}

function lastSegment(path: string): string {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? path;
}

const collisionDetection: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  const rootHit = hits.find((hit) => String(hit.id).startsWith("__root__"));
  if (rootHit) {
    return [rootHit];
  }
  return hits.length > 0 ? hits : rectIntersection(args);
};

function RootDropZone({
  id,
  className,
  children,
  highlightDisabled = false,
}: {
  id: string;
  className?: string;
  children?: React.ReactNode;
  highlightDisabled?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`${className ?? ""} ${isOver && !highlightDisabled ? "bg-[var(--accent-soft)]" : ""}`}
    >
      {children}
    </div>
  );
}

function DragEscapeWatcher() {
  const { active } = useDndContext();
  useEffect(() => {
    if (!active) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        window.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);
  return null;
}

export function Sidebar({
  width,
  floating,
  activePath,
  onSelect,
  onCreateInFolder,
  onCreateFolder,
  onTrashRequest,
  onOpenSearch,
  onResizeStart,
}: Props) {
  const openSettings = useUiStore((s) => s.openSettings);
  const pushToast = useUiStore((s) => s.pushToast);
  const tree = useVaultStore((s) => s.tree);
  const favorites = useVaultStore((s) => s.favorites);
  const moveNode = useVaultStore((s) => s.moveNode);
  const writeOrder = useVaultStore((s) => s.writeOrder);
  const refresh = useVaultStore((s) => s.refresh);
  const openFoldersList = useSettingsStore((s) => s.settings.open_folders);
  const patch = useSettingsStore((s) => s.patch);
  const renamingPath = useUiStore((s) => s.renamingPath);
  const setRenamingPath = useUiStore((s) => s.setRenamingPath);
  const [dragNode, setDragNode] = useState<TreeNode | null>(null);
  const [dragInvalid, setDragInvalid] = useState(false);
  const autoOpenedRef = useRef<TreeNode | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const hoverFolderRef = useRef<{ id: string; since: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const openFolders = useMemo(() => new Set(openFoldersList), [openFoldersList]);
  const favoritePaths = useMemo(() => new Set(favorites.map((node) => node.path)), [favorites]);
  const flatItems = useMemo(() => flattenVisible(tree, openFolders), [tree, openFolders]);

  useEffect(() => {
    if (!activePath) {
      return;
    }
    const element = scrollRef.current?.querySelector(
      `[data-sidebar-path="${CSS.escape(activePath)}"]`,
    );
    element?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [activePath, tree, openFoldersList]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const createFolderAndEdit = async (parentPath: string | null, parentNode?: TreeNode) => {
    const node = await onCreateFolder(parentPath ?? "");
    if (node) {
      if (parentNode) {
        setFolderOpen(parentNode, true);
      }
      setRenamingPath(node.path);
    }
  };

  const setFolderOpen = useCallback(
    (node: TreeNode, nextOpen: boolean) => {
      const current = useSettingsStore.getState().settings.open_folders;
      const next = nextOpen
        ? Array.from(new Set([...current, node.path]))
        : current.filter((path) => path !== node.path);
      void patch({ open_folders: next });
    },
    [patch],
  );

  const pointerPosition = (event: DragMoveEvent) => {
    const start = pointerStartRef.current;
    if (!start) {
      return null;
    }
    return { x: start.x + event.delta.x, y: start.y + event.delta.y };
  };

  const handleDragStart = (event: DragStartEvent) => {
    const activator = event.activatorEvent as PointerEvent;
    pointerStartRef.current = { x: activator.clientX, y: activator.clientY };
    hoverFolderRef.current = null;
    const node = findTreeNode(useVaultStore.getState().tree, String(event.active.id));
    setDragNode(node);
  };

  const handleDragMove = (event: DragMoveEvent) => {
    const pointer = pointerPosition(event);
    const container = scrollRef.current;
    if (!pointer || !container) {
      return;
    }
    const rect = container.getBoundingClientRect();
    if (pointer.y < rect.top + 40) {
      container.scrollBy(0, -12);
    } else if (pointer.y > rect.bottom - 40) {
      container.scrollBy(0, 12);
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const overId = event.over ? String(event.over.id) : null;
    const pointer = pointerPosition(event);
    if (!overId || !pointer || !event.over) {
      hoverFolderRef.current = null;
      setDragInvalid(false);
      return;
    }
    const node = findTreeNode(useVaultStore.getState().tree, overId);
    const invalid =
      dragNode?.is_dir === true &&
      dragNode !== null &&
      (overId === dragNode.path || overId.startsWith(`${dragNode.path}/`));
    setDragInvalid((previous) => (previous === invalid ? previous : invalid));
    if (!node?.is_dir) {
      hoverFolderRef.current = null;
      return;
    }
    const rect = event.over.rect;
    const fraction = (pointer.y - rect.top) / Math.max(1, rect.height);
    if (fraction < 0.25 || fraction > 0.75) {
      hoverFolderRef.current = null;
      return;
    }
    const now = Date.now();
    if (hoverFolderRef.current?.id !== overId) {
      hoverFolderRef.current = { id: overId, since: now };
      return;
    }
    if (now - hoverFolderRef.current.since >= 600 && !openFolders.has(overId)) {
      setFolderOpen(node, true);
      autoOpenedRef.current = node;
      hoverFolderRef.current = null;
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const sourcePath = String(event.active.id);
    const overId = event.over ? String(event.over.id) : null;
    const pointer = pointerPosition(event);
    pointerStartRef.current = null;
    hoverFolderRef.current = null;
    setDragNode(null);
    setDragInvalid(false);
    if (!overId || !pointer) {
      if (autoOpenedRef.current) {
        setFolderOpen(autoOpenedRef.current, false);
        autoOpenedRef.current = null;
      }
      return;
    }

    void (async () => {
      try {
        const currentTree = useVaultStore.getState().tree;
        const sourceNode = findTreeNode(currentTree, sourcePath);
        if (!sourceNode) {
          return;
        }
        const sourceParent = parentPathOf(currentTree, sourcePath);
        let destParent: string | null = sourceParent;
        let insertMode: "end" | "before" | "after" = "end";
        let targetName: string | null = null;

        if (overId.startsWith("__root__")) {
          destParent = null;
          insertMode = "end";
        } else {
          const overNode = findTreeNode(currentTree, overId);
          if (!overNode) {
            return;
          }
          const rect = event.over?.rect;
          const fraction = rect
            ? Math.min(1, Math.max(0, (pointer.y - rect.top) / Math.max(1, rect.height)))
            : 0.5;
          if (overNode.is_dir && fraction >= 0.25 && fraction <= 0.75) {
            destParent = overNode.path;
            insertMode = "end";
          } else {
            destParent = parentPathOf(currentTree, overId);
            targetName = overNode.name;
            insertMode = fraction < 0.5 ? "before" : "after";
          }
        }

        if (
          sourceNode.is_dir &&
          destParent &&
          (destParent === sourceNode.path || destParent.startsWith(`${sourceNode.path}/`))
        ) {
          return;
        }

        let movedName = sourceNode.name;
        let movedRelative = sourcePath;
        if (destParent !== sourceParent) {
          movedRelative = await moveNode(sourcePath, destParent);
          movedName = lastSegment(movedRelative);
          if (movedName !== sourceNode.name) {
            pushToast(strings.nameConflict);
          }
        }

        const destNames = childNames(currentTree, destParent).filter(
          (name) => name !== sourceNode.name,
        );
        if (insertMode === "end" || !targetName) {
          destNames.push(movedName);
        } else {
          const targetIndex = destNames.indexOf(targetName);
          if (targetIndex === -1) {
            destNames.push(movedName);
          } else {
            destNames.splice(insertMode === "before" ? targetIndex : targetIndex + 1, 0, movedName);
          }
        }
        await writeOrder(destParent, destNames);

        if (sourceParent !== destParent) {
          const sourceNames = childNames(currentTree, sourceParent).filter(
            (name) => name !== sourceNode.name,
          );
          await writeOrder(sourceParent, sourceNames);
        }
        autoOpenedRef.current = null;
        await refresh();
        if (
          activePath &&
          (activePath === sourcePath || activePath.startsWith(`${sourcePath}/`))
        ) {
          const nextActivePath = movedRelative + activePath.slice(sourcePath.length);
          const nextNode = findTreeNode(useVaultStore.getState().tree, nextActivePath);
          if (nextNode) {
            onSelect(nextNode);
          }
        }
      } catch (err) {
        pushToast(mapInvokeError(err), "danger");
        await refresh();
      }
    })();
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={() => {
        pointerStartRef.current = null;
        hoverFolderRef.current = null;
        setDragNode(null);
        setDragInvalid(false);
        if (autoOpenedRef.current) {
          setFolderOpen(autoOpenedRef.current, false);
          autoOpenedRef.current = null;
        }
      }}
    >
      <DragEscapeWatcher />
      <aside
        className="relative flex h-full flex-col bg-[var(--bg-sidebar)]"
        style={{ width, cursor: dragInvalid ? "not-allowed" : undefined }}
        aria-label="Sidebar"
      >
        <div className="flex h-[var(--topbar-height)] items-center gap-[var(--space-2)] px-[var(--space-3)]">
          <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">
            {strings.appName}
          </span>
          <DropdownMenu
            trigger={
              <Button size="icon" variant="ghost" aria-label={strings.newPage}>
                <Plus size={16} />
              </Button>
            }
            items={[
              {
                label: strings.newPage,
                icon: <FileText size={14} />,
                onSelect: () => onCreateInFolder(""),
              },
              {
                label: strings.newFolder,
                icon: <Folder size={14} />,
                onSelect: () => void createFolderAndEdit(null),
              },
            ]}
          />
        </div>

        <nav className="px-[var(--space-2)] pb-[var(--space-2)]">
          <QuickRow
            icon={Search}
            label={strings.search}
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              onOpenSearch({ left: rect.left, top: rect.top, width: rect.width, height: rect.height });
            }}
          />
          <QuickRow
            icon={Home}
            label={strings.home}
            onClick={() => onSelect({ name: strings.home, path: "home", is_dir: false, children: [], modified: 0 })}
          />
        </nav>

        {favorites.length > 0 ? (
          <div className="pb-[var(--space-2)]">
            <div className="px-[var(--space-3)] pb-[var(--space-1)] text-[12px] font-medium text-[var(--text-muted)]">
              {strings.favorites}
            </div>
            <div className="flex flex-col gap-[2px] px-[var(--space-1)]">
              {favorites.map((node) => (
                <button
                  key={node.path}
                  type="button"
                  onClick={() => onSelect(node)}
                  className={`flex h-[28px] items-center gap-[var(--space-2)] rounded-[6px] px-[var(--space-2)] text-left text-[14px] leading-none hover:bg-[var(--bg-hover)] ${
                    activePath === node.path ? "bg-[var(--bg-active)]" : ""
                  }`}
                >
                  {node.is_dir ? (
                    <Folder size={18} className="shrink-0 text-[var(--text-muted)]" />
                  ) : (
                    <FileText size={18} className="shrink-0 text-[var(--text-muted)]" />
                  )}
                  <span className="min-w-0 flex-1 truncate">
                    {node.name.replace(/\.(md|txt)$/i, "")}
                  </span>
                  <Pin size={14} className="shrink-0 text-[var(--accent)]" />
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <RootDropZone id="__root_header__" highlightDisabled={dragInvalid}>
          <div className="px-[var(--space-3)] pb-[var(--space-1)] pt-[var(--space-2)] text-[12px] font-medium text-[var(--text-muted)]">
            {strings.pages}
          </div>
        </RootDropZone>

        <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto px-[var(--space-1)]">
          <SortableContext
            items={flatItems.map((item) => item.node.path)}
            strategy={verticalListSortingStrategy}
          >
            <div role="tree" className="flex flex-col gap-[2px]">
              {tree.map((node) => (
                <SidebarItem
                  key={node.path}
                  node={node}
                  depth={0}
                  activePath={activePath}
                  onSelect={onSelect}
                  onSetOpen={setFolderOpen}
                  openFolders={openFolders}
                  favoritePaths={favoritePaths}
                  renamingPath={renamingPath}
                  onStartRename={setRenamingPath}
                  onCancelRename={() => setRenamingPath(null)}
                  onCreateInFolder={onCreateInFolder}
                  onCreateFolder={(parent) => void createFolderAndEdit(parent.path, parent)}
                  onTrashRequest={onTrashRequest}
                />
              ))}
            </div>
          </SortableContext>
          <RootDropZone id="__root__" className="min-h-[44px] flex-1 rounded-[6px]" highlightDisabled={dragInvalid} />
        </div>

        <div className="flex flex-col gap-[2px] border-t border-[var(--border)] px-[var(--space-2)] py-[var(--space-2)]">
          <QuickRow
            icon={Trash2}
            label={strings.trash}
            onClick={() => onSelect({ name: strings.trash, path: "trash", is_dir: false, children: [], modified: 0 })}
          />
          <QuickRow icon={Settings} label={strings.settings} onClick={() => openSettings("storage")} />
        </div>

        {!floating ? (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize sidebar"
            className="absolute right-0 top-0 z-10 h-full w-1 cursor-col-resize hover:bg-[var(--accent)]"
            onPointerDown={onResizeStart}
          />
        ) : null}
      </aside>
      <DragOverlay dropAnimation={null}>
        {dragNode ? (
          <div className="flex h-[28px] w-56 items-center gap-[var(--space-2)] rounded-[6px] bg-[var(--bg-elevated)] px-[var(--space-2)] text-[14px] opacity-90 shadow-[var(--shadow-menu)]">
            {dragNode.is_dir ? (
              <Folder size={18} className="shrink-0 text-[var(--text-muted)]" />
            ) : (
              <FileText size={18} className="shrink-0 text-[var(--text-muted)]" />
            )}
            <span className="min-w-0 flex-1 truncate">
              {dragNode.name.replace(/\.(md|txt)$/i, "")}
            </span>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function QuickRow({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof Home;
  label: string;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-[28px] w-full items-center gap-[var(--space-2)] rounded-[6px] px-[var(--space-2)] text-left text-[14px] leading-none hover:bg-[var(--bg-hover)]"
    >
      <Icon size={18} className="shrink-0 text-[var(--text-muted)]" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  );
}
