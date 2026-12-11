import { invoke } from "@tauri-apps/api/core";
import { strings } from "../strings";
import type { AppSettings, TrashItem, TreeNode } from "./types";

export function mapInvokeError(err: unknown): string {
  const code = err instanceof Error ? err.message : String(err);
  switch (code) {
    case "invalid_folder":
      return strings.invalidFolder;
    case "vault_not_found":
    case "file_not_found":
      return strings.fileNotFound;
    default:
      return strings.ioError;
  }
}

export async function getSettings(): Promise<AppSettings> {
  return invoke<AppSettings>("get_settings");
}

export async function saveSettings(settings: AppSettings): Promise<AppSettings> {
  return invoke<AppSettings>("save_settings", { settings });
}

export async function getDataDir(): Promise<string> {
  return invoke<string>("get_data_dir");
}

export async function listDataTree(): Promise<TreeNode[]> {
  return invoke<TreeNode[]>("list_data_tree");
}

export async function listFolderChildren(relativePath: string): Promise<TreeNode[]> {
  return invoke<TreeNode[]>("list_folder_children", { relativePath });
}

export async function setFolderView(
  relativePath: string,
  view: "grid" | "list",
): Promise<void> {
  return invoke<void>("set_folder_view", { relativePath, view });
}

export async function openDataFolder(): Promise<void> {
  return invoke<void>("open_data_folder");
}

export async function createDataFolder(
  name: string,
  parentPath: string | null,
): Promise<string> {
  return invoke<string>("create_data_folder", { name, parentPath });
}

export async function createDataPage(
  title: string,
  parentPath: string | null,
): Promise<string> {
  return invoke<string>("create_data_page", { title, format: "md", parentPath });
}

export async function renameDataNode(
  relativePath: string,
  newName: string,
): Promise<string> {
  return invoke<string>("rename_data_node", { relativePath, newName });
}

export async function duplicateDataNode(relativePath: string): Promise<string> {
  return invoke<string>("duplicate_data_node", { relativePath });
}

export async function moveDataNode(
  relativePath: string,
  destParent: string | null,
): Promise<string> {
  return invoke<string>("move_data_node", { relativePath, destParent });
}

export async function writeOrder(
  parentPath: string | null,
  orderedNames: string[],
): Promise<void> {
  return invoke<void>("write_order", { parentPath, orderedNames });
}

export async function trashDataNode(relativePath: string): Promise<string> {
  return invoke<string>("trash_data_node", { relativePath });
}

export async function listTrash(): Promise<TrashItem[]> {
  return invoke<TrashItem[]>("list_trash");
}

export async function deleteTrashItem(trashId: string): Promise<void> {
  return invoke<void>("delete_trash_item", { trashId });
}

export async function emptyTrash(): Promise<void> {
  return invoke<void>("empty_trash");
}

export async function restoreDataNode(trashId: string): Promise<string> {
  return invoke<string>("restore_data_node", { trashId });
}

export async function setDataFavorite(
  relativePath: string,
  favorite: boolean,
): Promise<void> {
  return invoke<void>("set_data_favorite", { relativePath, favorite });
}

export async function deleteDataNode(relativePath: string): Promise<string> {
  return invoke<string>("delete_data_node", { relativePath });
}

export async function readDataFile(relativePath: string): Promise<string> {
  return invoke<string>("read_data_file", { relativePath });
}

export async function writeDataFile(
  relativePath: string,
  contents: string,
): Promise<void> {
  return invoke<void>("write_data_file", { relativePath, contents });
}
