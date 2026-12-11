import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { FileText, Folder, LayoutGrid, List, Pin } from "lucide-react";
import { useEffect, useState } from "react";
import { mapInvokeError, readDataFile } from "../../lib/invoke";
import { strings } from "../../strings";
import { useSettingsStore } from "../../stores/settings-store";
import { useUiStore } from "../../stores/ui-store";
import { useVaultStore, findTreeNode } from "../../stores/vault-store";
import type { TreeNode } from "../../lib/types";
import { Button } from "../ui/button";

type Props = {
  onOpenNode: (node: TreeNode) => void;
  onNewPage: (parentPath?: string | null) => void;
};

export function HomeView({ onOpenNode, onNewPage }: Props) {
  const tree = useVaultStore((s) => s.tree);
  const favorites = useVaultStore((s) => s.favorites);
  const lastOpenedPath = useSettingsStore((s) => s.settings.last_opened_path);
  const recent = lastOpenedPath ? findTreeNode(tree, lastOpenedPath) : null;

  return (
    <div className="w-full" style={{ padding: 48 }}>
      <h1 className="text-[32px] font-semibold">{strings.workspace}</h1>

      {recent ? (
        <div className="mt-[var(--space-6)]">
          <h2 className="mb-[var(--space-3)] text-[14px] font-medium text-[var(--text-muted)]">
            {strings.recentlyVisited}
          </h2>
          <button
            type="button"
            onClick={() => onOpenNode(recent)}
            className="w-56 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] p-[var(--space-3)] text-left shadow-[var(--shadow-menu)] transition-transform duration-[var(--duration-hover)] hover:-translate-y-0.5"
          >
            <span className="mb-[var(--space-2)] block h-24 rounded-[var(--radius-sm)] bg-[var(--bg-hover)]" />
            <span className="block truncate text-[14px] font-medium">
              {recent.name.replace(/\.(md|txt)$/i, "")}
            </span>
            <span className="mt-[var(--space-1)] block truncate text-[12px] text-[var(--text-muted)]">
              {recent.path}
            </span>
          </button>
        </div>
      ) : null}

      {favorites.length > 0 ? (
        <div className="mt-[var(--space-6)]">
          <h2 className="mb-[var(--space-2)] text-[14px] font-medium text-[var(--text-muted)]">
            {strings.favorites}
          </h2>
          <div className="flex flex-col">
            {favorites.map((node) => (
              <button
                key={node.path}
                type="button"
                onClick={() => onOpenNode(node)}
                className="flex h-7 items-center gap-[var(--space-2)] rounded-[var(--radius-sm)] px-[var(--space-2)] text-left text-[14px] hover:bg-[var(--bg-hover)]"
              >
                <Pin size={14} className="shrink-0 text-[var(--accent)]" />
                <span className="min-w-0 flex-1 truncate">
                  {node.name.replace(/\.(md|txt)$/i, "")}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {tree.length === 0 ? (
        <div className="mt-[var(--space-6)] flex items-center gap-[var(--space-3)]">
          <p className="text-[14px] text-[var(--text-muted)]">{strings.createPageHint}</p>
          <Button size="sm" onClick={() => onNewPage(null)}>
            {strings.newPage}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

type FolderViewProps = {
  folder: TreeNode;
  onOpenNode: (node: TreeNode) => void;
  onNewPage: (parentPath: string) => void;
  onNewSubfolder: (parentPath: string) => void;
};

export function FolderView({ folder, onOpenNode, onNewPage, onNewSubfolder }: FolderViewProps) {
  const tree = useVaultStore((s) => s.tree);
  const listFolderChildren = useVaultStore((s) => s.listFolderChildren);
  const setFolderView = useVaultStore((s) => s.setFolderView);
  const renameNode = useVaultStore((s) => s.renameNode);
  const writeOrder = useVaultStore((s) => s.writeOrder);
  const pushToast = useUiStore((s) => s.pushToast);
  const [children, setChildren] = useState<TreeNode[]>([]);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [titleDraft, setTitleDraft] = useState(folder.name);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  useEffect(() => {
    setTitleDraft(folder.name);
  }, [folder.path, folder.name]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const loaded = await listFolderChildren(folder.path);
        let loadedView: "grid" | "list" = "grid";
        try {
          const raw = await readDataFile(`${folder.path}/_meta.json`);
          const parsed = JSON.parse(raw) as { view?: string };
          if (parsed.view === "list" || parsed.view === "grid") {
            loadedView = parsed.view;
          }
        } catch {
        }
        if (!cancelled) {
          setChildren(loaded);
          setView(loadedView);
        }
      } catch (err) {
        if (!cancelled) {
          pushToast(mapInvokeError(err), "danger");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [folder.path, tree, listFolderChildren, pushToast]);

  const commitTitle = async () => {
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === folder.name) {
      setTitleDraft(folder.name);
      return;
    }
    try {
      const renamed = await renameNode(folder.path, trimmed);
      onOpenNode(renamed);
    } catch (err) {
      pushToast(mapInvokeError(err), "danger");
      setTitleDraft(folder.name);
    }
  };

  const changeView = (next: "grid" | "list") => {
    setView(next);
    void setFolderView(folder.path, next).catch((err) =>
      pushToast(mapInvokeError(err), "danger"),
    );
  };

  const handleDragEnd = (event: DragEndEvent) => {
    if (!event.over) {
      return;
    }
    const activeIndex = children.findIndex((child) => child.path === String(event.active.id));
    const overIndex = children.findIndex((child) => child.path === String(event.over?.id));
    if (activeIndex === -1 || overIndex === -1 || activeIndex === overIndex) {
      return;
    }
    const reordered = arrayMove(children, activeIndex, overIndex);
    setChildren(reordered);
    void writeOrder(folder.path, reordered.map((child) => child.name)).catch((err) =>
      pushToast(mapInvokeError(err), "danger"),
    );
  };

  return (
    <div
      className="w-full"
      style={{ paddingLeft: 48, paddingRight: 48, paddingTop: 48, paddingBottom: "25vh" }}
    >
      <div className="flex items-start gap-[var(--space-3)]">
        <input
          value={titleDraft}
          onChange={(event) => setTitleDraft(event.target.value)}
          onBlur={() => void commitTitle()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void commitTitle();
            }
            if (event.key === "Escape") {
              setTitleDraft(folder.name);
              event.currentTarget.blur();
            }
          }}
          placeholder={strings.untitled}
          style={{ fontSize: 40, fontWeight: 700 }}
          className="min-w-0 flex-1 border-none bg-transparent text-[40px] font-bold leading-[48px] text-[var(--text)] outline-none placeholder:text-[var(--text-faint)]"
        />
        <div className="flex shrink-0 gap-[var(--space-1)] pt-[var(--space-2)]">
          <Button
            size="icon"
            variant="ghost"
            aria-label={strings.pages}
            aria-pressed={view === "grid"}
            className={view === "grid" ? "bg-[var(--bg-hover)]" : ""}
            onClick={() => changeView("grid")}
          >
            <LayoutGrid size={18} />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={strings.pages}
            aria-pressed={view === "list"}
            className={view === "list" ? "bg-[var(--bg-hover)]" : ""}
            onClick={() => changeView("list")}
          >
            <List size={18} />
          </Button>
        </div>
      </div>

      <p className="mt-[var(--space-2)] text-[13px] text-[var(--text-muted)]">
        {children.length} {strings.pagesCount}
      </p>

      <div className="mt-[var(--space-4)] flex gap-[var(--space-2)]">
        <Button size="sm" onClick={() => onNewPage(folder.path)}>
          {strings.newPage}
        </Button>
        <Button size="sm" variant="outline" onClick={() => onNewSubfolder(folder.path)}>
          {strings.newFolder}
        </Button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={children.map((child) => child.path)}
          strategy={view === "grid" ? rectSortingStrategy : verticalListSortingStrategy}
        >
          {view === "grid" ? (
            <div className="mt-[var(--space-6)] grid grid-cols-2 gap-[var(--space-3)]">
              {children.map((child) => (
                <FolderCard key={child.path} node={child} onOpen={onOpenNode} />
              ))}
            </div>
          ) : (
            <div className="mt-[var(--space-6)] flex flex-col">
              {children.map((child) => (
                <FolderRow key={child.path} node={child} onOpen={onOpenNode} />
              ))}
            </div>
          )}
        </SortableContext>
      </DndContext>
    </div>
  );
}

function FolderCard({ node, onOpen }: { node: TreeNode; onOpen: (node: TreeNode) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: node.path,
  });
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      onClick={() => onOpen(node)}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0.9 : undefined,
        touchAction: "none",
      }}
      className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] text-left shadow-[var(--shadow-menu)] transition-transform duration-[var(--duration-hover)] hover:-translate-y-0.5"
    >
      <span className="flex aspect-video items-center justify-center bg-[var(--bg-hover)]">
        {node.is_dir ? (
          <Folder size={22} className="text-[var(--text-muted)]" />
        ) : (
          <FileText size={22} className="text-[var(--text-muted)]" />
        )}
      </span>
      <span className="flex items-center gap-[var(--space-2)] px-[var(--space-3)] py-[var(--space-2)]">
        {node.is_dir ? (
          <Folder size={16} className="shrink-0 text-[var(--text-muted)]" />
        ) : (
          <FileText size={16} className="shrink-0 text-[var(--text-muted)]" />
        )}
        <span className="min-w-0 flex-1 truncate text-[14px] font-medium leading-[20px]">
          {node.name.replace(/\.(md|txt)$/i, "")}
        </span>
      </span>
    </button>
  );
}

function FolderRow({ node, onOpen }: { node: TreeNode; onOpen: (node: TreeNode) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: node.path,
  });
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      onClick={() => onOpen(node)}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0.9 : undefined,
        touchAction: "none",
      }}
      className="flex h-[36px] items-center gap-[var(--space-3)] rounded-[var(--radius-sm)] px-[var(--space-2)] text-left hover:bg-[var(--bg-hover)]"
    >
      {node.is_dir ? (
        <Folder size={18} className="shrink-0 text-[var(--text-muted)]" />
      ) : (
        <FileText size={18} className="shrink-0 text-[var(--text-muted)]" />
      )}
      <span className="min-w-0 flex-1 truncate text-[14px] leading-[20px]">
        {node.name.replace(/\.(md|txt)$/i, "")}
      </span>
      <span className="shrink-0 text-[12px] text-[var(--text-muted)]">
        {node.modified > 0
          ? new Date(node.modified).toLocaleString("id-ID", {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })
          : ""}
      </span>
    </button>
  );
}
