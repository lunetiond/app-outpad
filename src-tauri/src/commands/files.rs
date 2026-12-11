use std::fs;
use std::path::{Path, PathBuf};

use tauri::AppHandle;

use crate::models::tree::TreeNode;

fn should_skip(name: &str) -> bool {
    name.starts_with('.')
}

fn modified_millis(path: &Path) -> u128 {
    fs::metadata(path)
        .and_then(|meta| meta.modified())
        .ok()
        .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|duration| duration.as_millis())
        .unwrap_or_default()
}

fn read_dir_tree(path: &PathBuf) -> Result<Vec<TreeNode>, String> {
    let mut entries: Vec<TreeNode> = Vec::new();
    let read = fs::read_dir(path).map_err(|err| err.to_string())?;
    for entry in read {
        let entry = entry.map_err(|err| err.to_string())?;
        let name = entry.file_name().to_string_lossy().to_string();
        if should_skip(&name) {
            continue;
        }
        let child_path = entry.path();
        let is_dir = child_path.is_dir();
        let children = if is_dir {
            read_dir_tree(&child_path)?
        } else {
            Vec::new()
        };
        let modified = modified_millis(&child_path);
        entries.push(TreeNode {
            name,
            path: child_path.to_string_lossy().to_string(),
            is_dir,
            children,
            modified,
        });
    }
    entries.sort_by(|a, b| match (a.is_dir, b.is_dir) {
        (true, false) => std::cmp::Ordering::Less,
        (false, true) => std::cmp::Ordering::Greater,
        _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
    });
    Ok(entries)
}

fn load_order_names(dir: &Path) -> Vec<String> {
    let path = dir.join("_order.json");
    let Ok(raw) = fs::read_to_string(&path) else {
        return Vec::new();
    };
    let Ok(value) = serde_json::from_str::<serde_json::Value>(&raw) else {
        return Vec::new();
    };
    let items = value
        .get("order")
        .and_then(|item| item.as_array())
        .cloned()
        .unwrap_or_default();
    items
        .iter()
        .filter_map(|item| item.as_str().map(|text| text.to_string()))
        .collect()
}

pub(crate) fn read_dir_tree_relative(
    root: &Path,
    current: &Path,
) -> Result<Vec<TreeNode>, String> {
    let mut entries: Vec<TreeNode> = Vec::new();
    let read = fs::read_dir(current).map_err(|err| err.to_string())?;
    for entry in read {
        let entry = entry.map_err(|err| err.to_string())?;
        let name = entry.file_name().to_string_lossy().to_string();
        if should_skip(&name) {
            continue;
        }
        let child_path = entry.path();
        let is_dir = child_path.is_dir();
        if !is_dir && !name.to_lowercase().ends_with(".md") {
            continue;
        }
        let children = if is_dir {
            read_dir_tree_relative(root, &child_path)?
        } else {
            Vec::new()
        };
        let relative = child_path
            .strip_prefix(root)
            .map(|path| path.to_string_lossy().replace('\\', "/"))
            .unwrap_or_default();
        let modified = modified_millis(&child_path);
        entries.push(TreeNode {
            name,
            path: relative,
            is_dir,
            children,
            modified,
        });
    }
    let order = load_order_names(current);
    entries.sort_by(|a, b| {
        let a_pos = order.iter().position(|name| name == &a.name).unwrap_or(usize::MAX);
        let b_pos = order.iter().position(|name| name == &b.name).unwrap_or(usize::MAX);
        if a_pos != b_pos {
            return a_pos.cmp(&b_pos);
        }
        match (a.is_dir, b.is_dir) {
            (true, false) => std::cmp::Ordering::Less,
            (false, true) => std::cmp::Ordering::Greater,
            _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
        }
    });
    Ok(entries)
}

#[tauri::command]
pub fn list_data_tree(app: AppHandle) -> Result<Vec<TreeNode>, String> {
    let root = crate::commands::vault::ensure_data_dir(&app)?;
    read_dir_tree_relative(&root, &root)
}

#[tauri::command]
pub fn list_folder_children(
    app: AppHandle,
    relative_path: String,
) -> Result<Vec<TreeNode>, String> {
    let root = crate::commands::vault::ensure_data_dir(&app)?;
    let target =
        crate::commands::vault::resolve_data_path(&app, &relative_path)?;
    if !target.is_dir() {
        return Err("file_not_found".into());
    }
    read_dir_tree_relative(&root, &target)
}

#[tauri::command]
pub fn list_vault_tree(path: String) -> Result<Vec<TreeNode>, String> {
    let root = PathBuf::from(&path);
    if !root.is_dir() {
        return Err("vault_not_found".into());
    }
    read_dir_tree(&root)
}
