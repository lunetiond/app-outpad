import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { FolderView, HomeView } from "../components/home/home-view";
import { PageEditor, PageEditorBoundary } from "../components/page/page-editor";
import { SearchPalette } from "../components/search/search-palette";
import type { SearchAnchor } from "../components/search/search-palette";
import { Sidebar } from "../components/sidebar/sidebar";
import { TrashView } from "../components/trash/trash-view";
import { ConfirmDialog } from "../components/ui/dialog";
import { mapInvokeError } from "../lib/invoke";
import { SettingsPanel } from "../components/settings/settings-panel";
import { Topbar } from "../components/topbar/topbar";
import { resolveTheme } from "../lib/theme";
import { SIDEBAR_WIDTH_MAX, SIDEBAR_WIDTH_MIN } from "../lib/types";
import type { TreeNode } from "../lib/types";
import { strings } from "../strings";
import { useNavStore } from "../stores/nav-store";
import { usePageStore } from "../stores/page-store";
import { useSettingsStore } from "../stores/settings-store";
import { useUiStore } from "../stores/ui-store";
import { useVaultStore, findTreeNode } from "../stores/vault-store";

export function AppShell() {
  const settings = useSettingsStore((s) => s.settings);
  const patch = useSettingsStore((s) => s.patch);
  const loaded = useSettingsStore((s) => s.loaded);
  const peeking = useUiStore((s) => s.peeking);
  const setPeeking = useUiStore((s) => s.setPeeking);
  const refresh = useVaultStore((s) => s.refresh);
  const tree = useVaultStore((s) => s.tree);
  const createPage = useVaultStore((s) => s.createPage);
  const createFolder = useVaultStore((s) => s.createFolder);
  const trashNodeAction = useVaultStore((s) => s.trashNode);
  const restoreTrash = useVaultStore((s) => s.restoreTrash);
  const markFocusTitle = usePageStore((s) => s.markFocusTitle);
  const [active, setActive] = useState<TreeNode | null>(null);
  const [resizing, setResizing] = useState(false);
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchAnchor, setSearchAnchor] = useState<SearchAnchor | null>(null);
  const [pendingTrash, setPendingTrash] = useState<TreeNode | null>(null);
  const restoredLastOpenedRef = useRef(false);

  const collapsed = settings.sidebar_collapsed;
  const width = dragWidth ?? settings.sidebar_width;
  const sidebarVisible = !collapsed || peeking;
  const activeNode = active ? (findTreeNode(tree, active.path) ?? active) : null;

  const navPush = useNavStore((s) => s.push);
  const navStack = useNavStore((s) => s.stack);
  const navIndex = useNavStore((s) => s.index);

  const openAncestors = (node: TreeNode) => {
    if (node.path === "home" || node.path === "trash") {
      return;
    }
    const segments = node.path.split("/").filter(Boolean);
    const ancestors: string[] = [];
    for (let index = 1; index < segments.length; index += 1) {
      ancestors.push(segments.slice(0, index).join("/"));
    }
    if (ancestors.length === 0) {
      return;
    }
    const current = useSettingsStore.getState().settings.open_folders;
    void patch({ open_folders: Array.from(new Set([...current, ...ancestors])) });
  };

  const selectNode = (node: TreeNode) => {
    setActive(node);
    navPush(node.path);
    openAncestors(node);
    if (!node.is_dir && node.path !== "home" && node.path !== "trash") {
      void patch({ last_opened_path: node.path });
    }
  };

  const goHistory = (delta: number) => {
    const nav = useNavStore.getState();
    let candidate = nav.index + delta;
    while (candidate >= 0 && candidate < nav.stack.length) {
      const path = nav.stack[candidate]!;
      const node =
        path === "home"
          ? { name: strings.home, path: "home", is_dir: false, children: [], modified: 0 }
          : path === "trash"
            ? { name: strings.trash, path: "trash", is_dir: false, children: [], modified: 0 }
            : findTreeNode(useVaultStore.getState().tree, path);
      if (node) {
        nav.goToIndex(candidate);
        setActive(node);
        openAncestors(node);
        if (!node.is_dir && path !== "home" && path !== "trash") {
          void patch({ last_opened_path: node.path });
        }
        return;
      }
      candidate += delta;
    }
  };

  const createPageAt = async (parentPath?: string | null) => {
    try {
      const node = await createPage(parentPath ? parentPath : null);
      markFocusTitle();
      setActive(node);
      navPush(node.path);
      void patch({ last_opened_path: node.path });
    } catch (err) {
      useUiStore.getState().pushToast(mapInvokeError(err), "danger");
    }
  };

  const createFolderAt = async (parentPath?: string | null): Promise<TreeNode | null> => {
    try {
      const node = await createFolder(strings.newFolder, parentPath ? parentPath : null);
      return node;
    } catch (err) {
      useUiStore.getState().pushToast(mapInvokeError(err), "danger");
      return null;
    }
  };

  const createSubfolder = async (parentPath: string) => {
    const node = await createFolderAt(parentPath);
    if (!node) {
      return;
    }
    const current = useSettingsStore.getState().settings.open_folders;
    void patch({ open_folders: Array.from(new Set([...current, parentPath])) });
    useUiStore.getState().setRenamingPath(node.path);
  };

  const trashNow = async (node: TreeNode) => {
    try {
      const trashId = await trashNodeAction(node.path);
      const normalized = node.path.replace(/\\/g, "/");
      if (
        active &&
        (active.path === node.path || active.path.replace(/\\/g, "/").startsWith(`${normalized}/`))
      ) {
        setActive(null);
      }
      useUiStore.getState().pushToast(strings.deletedToTrash, "info", {
        label: strings.undo,
        onAction: () => {
          void (async () => {
            try {
              const restored = await restoreTrash(trashId);
              const restoredNode = findTreeNode(useVaultStore.getState().tree, restored);
              if (restoredNode) {
                selectNode(restoredNode);
              }
              useUiStore.getState().pushToast(strings.restored);
            } catch (err) {
              useUiStore.getState().pushToast(mapInvokeError(err), "danger");
            }
          })();
        },
      });
    } catch (err) {
      useUiStore.getState().pushToast(mapInvokeError(err), "danger");
    }
  };

  const requestTrash = (node: TreeNode) => {
    if (node.is_dir && node.children.length > 0) {
      setPendingTrash(node);
    } else {
      void trashNow(node);
    }
  };

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (restoredLastOpenedRef.current || !loaded) {
      return;
    }
    const lastPath = useSettingsStore.getState().settings.last_opened_path;
    if (!lastPath) {
      restoredLastOpenedRef.current = true;
      return;
    }
    const node = findTreeNode(tree, lastPath);
    if (node && !node.is_dir) {
      restoredLastOpenedRef.current = true;
      selectNode(node);
    } else if (tree.length > 0) {
      restoredLastOpenedRef.current = true;
    }
  }, [loaded, tree]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.key === "ArrowLeft") {
        event.preventDefault();
        goHistory(-1);
        return;
      }
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.key === "ArrowRight") {
        event.preventDefault();
        goHistory(1);
        return;
      }
      const modifier = event.ctrlKey || event.metaKey;
      if (modifier && !event.altKey && event.code === "Backslash") {
        event.preventDefault();
        void patch({ sidebar_collapsed: !useSettingsStore.getState().settings.sidebar_collapsed });
        setPeeking(false);
        return;
      }
      if (modifier && !event.altKey && event.code === "KeyN") {
        event.preventDefault();
        void createPageAt(null);
        return;
      }
      if (modifier && !event.altKey && event.code === "KeyP") {
        event.preventDefault();
        setSearchAnchor({ left: 8, top: 92, width: 240, height: 28 });
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [patch, setPeeking]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Delete" || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!activeNode || useUiStore.getState().settingsOpen) {
        return;
      }
      event.preventDefault();
      requestTrash(activeNode);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeNode]);

  useEffect(() => {
    const onMouseDown = (event: MouseEvent) => {
      if (event.button === 8) {
        event.preventDefault();
        goHistory(-1);
      } else if (event.button === 9) {
        event.preventDefault();
        goHistory(1);
      }
    };
    window.addEventListener("mousedown", onMouseDown);
    return () => window.removeEventListener("mousedown", onMouseDown);
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const current = useSettingsStore.getState().settings;
      if (current.theme === "system") {
        document.documentElement.setAttribute("data-theme", resolveTheme("system"));
      }
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const onResizeStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    setResizing(true);
    const startX = event.clientX;
    const startWidth = width;
    const move = (ev: PointerEvent) => {
      const next = Math.min(SIDEBAR_WIDTH_MAX, Math.max(SIDEBAR_WIDTH_MIN, startWidth + (ev.clientX - startX)));
      setDragWidth(Math.round(next));
    };
    const up = (ev: PointerEvent) => {
      const next = Math.min(SIDEBAR_WIDTH_MAX, Math.max(SIDEBAR_WIDTH_MIN, startWidth + (ev.clientX - startX)));
      setResizing(false);
      setDragWidth(null);
      void patch({ sidebar_width: Math.round(next) });
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const breadcrumb = useMemo(() => {
    if (!activeNode || activeNode.path === "home") {
      return [{ label: strings.home, path: null }];
    }
    if (activeNode.path === "trash") {
      return [{ label: strings.trash, path: null }];
    }
    const segments = activeNode.path.split("/").filter(Boolean);
    const items: Array<{ label: string; path: string | null }> = [];
    let cumulative = "";
    segments.forEach((segment, index) => {
      cumulative = cumulative ? `${cumulative}/${segment}` : segment;
      const found = findTreeNode(tree, cumulative);
      const label = (found?.name ?? segment).replace(/\.(md|txt)$/i, "");
      const isLast = index === segments.length - 1;
      items.push({ label, path: isLast ? null : cumulative });
    });
    return items;
  }, [activeNode, tree]);

  if (!loaded) {
    return <div className="h-full bg-[var(--bg)]" />;
  }

  return (
    <div className="relative h-full overflow-hidden bg-[var(--bg)]">
      <div
        className={`absolute top-0 left-0 z-20 h-full ${resizing ? "" : "transition-transform duration-[var(--duration-panel)] ease-out"}`}
        style={{
          width,
          transform: sidebarVisible ? "translateX(0)" : "translateX(-100%)",
          willChange: "transform",
          boxShadow: collapsed && peeking ? "var(--shadow-menu)" : undefined,
        }}
        onMouseLeave={() => {
          if (collapsed) {
            setPeeking(false);
          }
        }}
      >
        <Sidebar
          width={width}
          floating={collapsed && peeking}
          activePath={activeNode?.path ?? null}
          onSelect={selectNode}
          onCreateInFolder={(parentPath) => void createPageAt(parentPath)}
          onCreateFolder={createFolderAt}
          onTrashRequest={requestTrash}
          onOpenSearch={(anchor) => {
            setSearchAnchor(anchor);
            setSearchOpen(true);
          }}
          onResizeStart={onResizeStart}
        />
      </div>
      {collapsed ? (
        <div
          className="absolute top-0 left-0 z-30 h-full w-2"
          onMouseEnter={() => setPeeking(true)}
        />
      ) : null}
      <div
        className="flex h-full min-w-0 flex-col"
        style={{ marginLeft: collapsed ? 0 : width }}
      >
        <Topbar
          breadcrumb={breadcrumb}
          canBack={navIndex > 0}
          canForward={navIndex >= 0 && navIndex < navStack.length - 1}
          onBack={() => goHistory(-1)}
          onForward={() => goHistory(1)}
          onNavigate={(path) => {
            const node = findTreeNode(tree, path);
            if (node) {
              selectNode(node);
            }
          }}
          onToggleSidebar={() => {
            void patch({ sidebar_collapsed: !collapsed });
            setPeeking(false);
          }}
        />
        <main
          className={`min-w-0 flex-1 overflow-auto ${!activeNode || activeNode.path === "home" ? "pb-[25vh]" : ""}`}
        >
          {!activeNode || activeNode.path === "home" ? (
            <HomeView onOpenNode={selectNode} onNewPage={(parentPath) => void createPageAt(parentPath ?? null)} />
          ) : activeNode.path === "trash" ? (
            <TrashView />
          ) : activeNode.is_dir ? (
            <FolderView
              folder={activeNode}
              onOpenNode={selectNode}
              onNewPage={(parentPath) => void createPageAt(parentPath)}
              onNewSubfolder={(parentPath) => void createSubfolder(parentPath)}
            />
          ) : (
            <PageEditorBoundary>
              <PageEditor key={activeNode.path} active={activeNode} onPathChanged={selectNode} />
            </PageEditorBoundary>
          )}
        </main>
      </div>
      <SettingsPanel />
      <SearchPalette
        open={searchOpen}
        anchor={searchAnchor}
        onClose={() => setSearchOpen(false)}
        onOpenNode={selectNode}
      />
      <ConfirmDialog
        open={pendingTrash !== null}
        onOpenChange={(value) => {
          if (!value) {
            setPendingTrash(null);
          }
        }}
        onConfirm={() => {
          const node = pendingTrash;
          setPendingTrash(null);
          if (node) {
            void trashNow(node);
          }
        }}
      />
    </div>
  );
}
