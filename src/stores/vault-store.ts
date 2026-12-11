import { create } from "zustand";
import {
  createDataFolder,
  createDataPage,
  deleteTrashItem,
  duplicateDataNode,
  emptyTrash,
  getDataDir,
  listDataTree,
  listFolderChildren,
  listTrash,
  mapInvokeError,
  moveDataNode,
  readDataFile,
  renameDataNode,
  restoreDataNode,
  setDataFavorite,
  setFolderView,
  trashDataNode,
  writeOrder,
} from "../lib/invoke";
import { parseFrontmatter } from "../lib/markdown/frontmatter";
import { strings } from "../strings";
import type { TrashItem, TreeNode } from "../lib/types";

type VaultState = {
  tree: TreeNode[];
  favorites: TreeNode[];
  trash: TrashItem[];
  loading: boolean;
  error: string | null;
  dataDir: string | null;
  refresh: () => Promise<void>;
  createFolder: (name: string, parentPath?: string | null) => Promise<TreeNode>;
  createPage: (parentPath?: string | null) => Promise<TreeNode>;
  renameNode: (path: string, newName: string) => Promise<TreeNode>;
  duplicateNode: (node: TreeNode) => Promise<TreeNode>;
  trashNode: (path: string) => Promise<string>;
  restoreTrash: (id: string) => Promise<string>;
  deleteTrashItem: (id: string) => Promise<void>;
  emptyTrash: () => Promise<void>;
  setFavorite: (path: string, favorite: boolean) => Promise<void>;
  moveNode: (sourcePath: string, destParent: string | null) => Promise<string>;
  writeOrder: (parentPath: string | null, names: string[]) => Promise<void>;
  listFolderChildren: (path: string) => Promise<TreeNode[]>;
  setFolderView: (path: string, view: "grid" | "list") => Promise<void>;
};

export function findTreeNode(tree: TreeNode[], path: string): TreeNode | null {
  for (const node of tree) {
    if (node.path === path) {
      return node;
    }
    const nested = findTreeNode(node.children, path);
    if (nested) {
      return nested;
    }
  }
  return null;
}

function lastSegment(path: string): string {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? path;
}

async function collectFavorites(tree: TreeNode[]): Promise<TreeNode[]> {
  const favorites: TreeNode[] = [];
  const visit = async (nodes: TreeNode[]): Promise<void> => {
    for (const node of nodes) {
      if (node.is_dir) {
        try {
          const raw = await readDataFile(`${node.path}/_meta.json`);
          const parsed = JSON.parse(raw) as { favorite?: boolean };
          if (parsed.favorite) {
            favorites.push(node);
          }
        } catch {
        }
        await visit(node.children);
      } else {
        try {
          const raw = await readDataFile(node.path);
          const { meta } = parseFrontmatter(raw);
          if (meta.favorite === true) {
            favorites.push(node);
          }
        } catch {
        }
      }
    }
  };
  await visit(tree);
  return favorites;
}

export const useVaultStore = create<VaultState>((set, get) => ({
  tree: [],
  favorites: [],
  trash: [],
  loading: false,
  error: null,
  dataDir: null,

  refresh: async () => {
    set({ loading: true, error: null });
    try {
      const dataDir = await getDataDir();
      const tree = await listDataTree();
      const trash = await listTrash();
      const favorites = await collectFavorites(tree);
      set({ tree, favorites, trash, loading: false, dataDir });
    } catch (err) {
      set({ tree: [], favorites: [], trash: [], loading: false, error: mapInvokeError(err) });
    }
  },

  createFolder: async (name, parentPath = null) => {
    const relative = await createDataFolder(name, parentPath);
    await get().refresh();
    return {
      name: lastSegment(relative),
      path: relative,
      is_dir: true,
      children: [],
      modified: Date.now(),
    };
  },

  createPage: async (parentPath = null) => {
    const relative = await createDataPage(strings.untitled, parentPath);
    await get().refresh();
    return {
      name: lastSegment(relative),
      path: relative,
      is_dir: false,
      children: [],
      modified: Date.now(),
    };
  },

  renameNode: async (path, newName) => {
    const relative = await renameDataNode(path, newName);
    await get().refresh();
    const found = findTreeNode(get().tree, relative);
    return (
      found ?? {
        name: lastSegment(relative),
        path: relative,
        is_dir: false,
        children: [],
        modified: Date.now(),
      }
    );
  },

  duplicateNode: async (node) => {
    const relative = await duplicateDataNode(node.path);
    await get().refresh();
    const found = findTreeNode(get().tree, relative);
    return (
      found ?? {
        name: lastSegment(relative),
        path: relative,
        is_dir: node.is_dir,
        children: [],
        modified: Date.now(),
      }
    );
  },

  trashNode: async (path) => {
    const trashId = await trashDataNode(path);
    await get().refresh();
    return trashId;
  },

  restoreTrash: async (id) => {
    const relative = await restoreDataNode(id);
    await get().refresh();
    return relative;
  },

  deleteTrashItem: async (id) => {
    await deleteTrashItem(id);
    await get().refresh();
  },

  emptyTrash: async () => {
    await emptyTrash();
    await get().refresh();
  },

  setFavorite: async (path, favorite) => {
    await setDataFavorite(path, favorite);
    if (!favorite) {
      set((state) => ({
        favorites: state.favorites.filter((node) => node.path !== path),
      }));
    }
    await get().refresh();
  },

  moveNode: async (sourcePath, destParent) => {
    const relative = await moveDataNode(sourcePath, destParent);
    await get().refresh();
    return relative;
  },

  writeOrder: async (parentPath, names) => {
    await writeOrder(parentPath, names);
  },

  listFolderChildren: async (path) => {
    return listFolderChildren(path);
  },

  setFolderView: async (path, view) => {
    await setFolderView(path, view);
  },
}));
