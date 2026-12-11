use std::fs;
use std::path::{Component, Path, PathBuf};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};

use tauri::{AppHandle, Manager};

use crate::io::atomic_write;
use crate::models::settings::AppSettings;

fn appdata_base(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|err| err.to_string())?;
    Ok(dir.parent().map(|path| path.to_path_buf()).unwrap_or(dir))
}

fn settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(appdata_base(app)?.join("outpad").join("settings.json"))
}

pub(crate) fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(appdata_base(app)?.join("app-outpad").join("data"))
}

pub(crate) fn ensure_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = data_dir(app)?;
    fs::create_dir_all(&dir).map_err(|err| err.to_string())?;
    ensure_outpad(&dir)?;
    Ok(dir)
}

pub fn ensure_outpad(root: &Path) -> Result<(), String> {
    let dir = root.join(".outpad");
    fs::create_dir_all(dir.join("assets")).map_err(|err| err.to_string())?;
    fs::create_dir_all(dir.join("trash")).map_err(|err| err.to_string())?;
    let theme_path = dir.join("theme.json");
    if !theme_path.exists() {
        let body = serde_json::to_string_pretty(&serde_json::json!({
            "font_global": "sans",
            "font_code": "mono",
            "content_width": "normal"
        }))
        .map_err(|err| err.to_string())?;
        atomic_write(&theme_path, &body)?;
    }
    Ok(())
}

fn read_settings_inner(app: &AppHandle) -> Result<AppSettings, String> {
    let path = settings_path(app)?;
    if !path.exists() {
        let defaults = AppSettings::default();
        write_settings_inner(app, &defaults)?;
        return Ok(defaults);
    }
    let raw = fs::read_to_string(&path).map_err(|err| err.to_string())?;
    let parsed: AppSettings = serde_json::from_str(&raw).unwrap_or_default();
    Ok(parsed.sanitized())
}

fn write_settings_inner(app: &AppHandle, settings: &AppSettings) -> Result<(), String> {
    let path = settings_path(app)?;
    let body = serde_json::to_string_pretty(settings).map_err(|err| err.to_string())?;
    atomic_write(&path, &body)
}

#[tauri::command]
pub fn get_settings(app: AppHandle) -> Result<AppSettings, String> {
    read_settings_inner(&app)
}

#[tauri::command]
pub fn save_settings(app: AppHandle, settings: AppSettings) -> Result<AppSettings, String> {
    let clean = settings.sanitized();
    write_settings_inner(&app, &clean)?;
    Ok(clean)
}

#[tauri::command]
pub fn get_data_dir(app: AppHandle) -> Result<String, String> {
    let dir = ensure_data_dir(&app)?;
    Ok(dir.to_string_lossy().to_string())
}

#[tauri::command]
pub fn open_data_folder(app: AppHandle) -> Result<(), String> {
    let dir = ensure_data_dir(&app)?;
    Command::new("explorer.exe")
        .arg(&dir)
        .spawn()
        .map_err(|err| err.to_string())?;
    Ok(())
}

pub(crate) fn resolve_data_path(app: &AppHandle, relative: &str) -> Result<PathBuf, String> {
    let root = ensure_data_dir(app)?;
    if relative.trim().is_empty() {
        return Err("invalid_path".into());
    }
    let mut target = root.clone();
    let mut first = true;
    for component in Path::new(relative).components() {
        match component {
            Component::Normal(part) => {
                if first && part == ".outpad" {
                    return Err("invalid_path".into());
                }
                first = false;
                target.push(part);
            }
            Component::CurDir => {}
            _ => return Err("invalid_path".into()),
        }
    }
    if target == root {
        return Err("invalid_path".into());
    }
    Ok(target)
}

fn resolve_parent(app: &AppHandle, parent_path: Option<&str>) -> Result<PathBuf, String> {
    let root = ensure_data_dir(app)?;
    let parent = match parent_path {
        Some(raw) if !raw.trim().is_empty() => resolve_data_path(app, raw)?,
        _ => root.clone(),
    };
    fs::create_dir_all(&parent).map_err(|err| err.to_string())?;
    Ok(parent)
}

fn relative_string(root: &Path, target: &Path) -> String {
    target
        .strip_prefix(root)
        .map(|path| path.to_string_lossy().replace('\\', "/"))
        .unwrap_or_default()
}

fn sanitize_name(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("invalid_name".into());
    }
    let mut cleaned = String::with_capacity(trimmed.len());
    for ch in trimmed.chars() {
        if ch.is_control() || "<>:\"/\\|?*".contains(ch) {
            cleaned.push('-');
        } else {
            cleaned.push(ch);
        }
    }
    let cleaned = cleaned.trim().trim_matches('.').trim().to_string();
    if cleaned.is_empty() || cleaned == "." || cleaned == ".." {
        return Err("invalid_name".into());
    }
    Ok(cleaned)
}

fn unique_child_path(parent: &Path, stem: &str, extension: &str) -> PathBuf {
    let candidate = parent.join(format!("{stem}{extension}"));
    if !candidate.exists() {
        return candidate;
    }
    for index in 2.. {
        let candidate = parent.join(format!("{stem} {index}{extension}"));
        if !candidate.exists() {
            return candidate;
        }
    }
    candidate
}

fn epoch_millis() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or_default()
}

fn pseudo_uuid() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_nanos())
        .unwrap_or_default();
    format!(
        "{:08x}-{:04x}-4{:03x}-a{:03x}-{:012x}",
        (nanos & 0xffff_ffff) as u32,
        ((nanos >> 32) & 0xffff) as u16,
        ((nanos >> 48) & 0xfff) as u16,
        ((nanos >> 60) & 0xfff) as u16,
        (nanos >> 68) & 0xffff_ffff_ffff
    )
}

#[tauri::command]
pub fn create_data_folder(
    app: AppHandle,
    name: String,
    parent_path: Option<String>,
) -> Result<String, String> {
    let root = ensure_data_dir(&app)?;
    let parent = resolve_parent(&app, parent_path.as_deref())?;
    let stem = sanitize_name(&name)?;
    let target = unique_child_path(&parent, &stem, "");
    fs::create_dir(&target).map_err(|err| err.to_string())?;
    Ok(relative_string(&root, &target))
}

#[tauri::command]
pub fn create_data_page(
    app: AppHandle,
    title: String,
    format: String,
    parent_path: Option<String>,
) -> Result<String, String> {
    let root = ensure_data_dir(&app)?;
    let parent = resolve_parent(&app, parent_path.as_deref())?;
    let format = format.to_lowercase();
    if format != "md" {
        return Err("invalid_format".into());
    }
    let without_extension = title
        .trim()
        .strip_suffix(".md")
        .or_else(|| title.trim().strip_suffix(".txt"))
        .unwrap_or(title.trim());
    let stem = sanitize_name(without_extension).unwrap_or_else(|_| "untitled".to_string());
    let extension = format!("{stem}.{format}");
    let (file_stem, _) = extension
        .rsplit_once('.')
        .map(|(stem_part, _)| (stem_part.to_string(), ()))
        .unwrap_or_else(|| (stem.clone(), ()));
    let target = unique_child_path(&parent, &file_stem, &format!(".{format}"));
    let now = epoch_millis();
    let body = format!(
        "---\nid : {}\ntitle : {}\nfull_width : true\nsmall_text : false\nfont : default\nfavorite : false\ncreated : {}\nupdated : {}\n---\n\n",
        pseudo_uuid(),
        stem,
        now,
        now
    );
    atomic_write(&target, &body)?;
    Ok(relative_string(&root, &target))
}

#[tauri::command]
pub fn delete_data_node(app: AppHandle, relative_path: String) -> Result<String, String> {
    let root = ensure_data_dir(&app)?;
    let target = resolve_data_path(&app, &relative_path)?;
    if target.is_dir() {
        fs::remove_dir_all(&target).map_err(|err| err.to_string())?;
    } else if target.is_file() {
        fs::remove_file(&target).map_err(|err| err.to_string())?;
    } else {
        return Err("file_not_found".into());
    }
    Ok(relative_string(&root, &target))
}

#[tauri::command]
pub fn read_data_file(app: AppHandle, relative_path: String) -> Result<String, String> {
    let target = resolve_data_path(&app, &relative_path)?;
    if !target.is_file() {
        return Err("file_not_found".into());
    }
    fs::read_to_string(&target).map_err(|err| err.to_string())
}

#[tauri::command]
pub fn write_data_file(
    app: AppHandle,
    relative_path: String,
    contents: String,
) -> Result<(), String> {
    let target = resolve_data_path(&app, &relative_path)?;
    let extension = target
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or_default()
        .to_lowercase();
    if extension != "md" {
        return Err("invalid_format".into());
    }
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|err| err.to_string())?;
    }
    atomic_write(&target, &contents)
}

fn upsert_frontmatter_field(text: &str, key: &str, value: &str) -> String {
    let normalized = text.replace("\r\n", "\n");
    let line = format!("{key} : {value}");
    if let Some(rest) = normalized.strip_prefix("---\n") {
        if let Some(closing) = rest.find("\n---\n") {
            let meta = &rest[..closing];
            let body = &rest[closing + 5..];
            let mut lines: Vec<String> = meta.lines().map(|item| item.to_string()).collect();
            let mut replaced = false;
            for existing in lines.iter_mut() {
                let trimmed = existing.trim_start();
                if trimmed.starts_with(&format!("{key} :"))
                    || trimmed.starts_with(&format!("{key}:"))
                {
                    *existing = line.clone();
                    replaced = true;
                    break;
                }
            }
            if !replaced {
                lines.push(line);
            }
            return format!("---\n{}\n---\n{}", lines.join("\n"), body);
        }
        if let Some(meta) = rest.strip_suffix("\n---") {
            let mut lines: Vec<String> = meta.lines().map(|item| item.to_string()).collect();
            lines.push(line);
            return format!("---\n{}\n---\n", lines.join("\n"));
        }
    }
    format!("---\n{line}\n---\n\n{normalized}")
}

fn copy_node(source: &Path, target: &Path) -> Result<(), String> {
    if source.is_dir() {
        fs::create_dir_all(target).map_err(|err| err.to_string())?;
        for entry in fs::read_dir(source).map_err(|err| err.to_string())? {
            let entry = entry.map_err(|err| err.to_string())?;
            let name = entry.file_name();
            if name.to_string_lossy().starts_with('.') {
                continue;
            }
            copy_node(&entry.path(), &target.join(name))?;
        }
        Ok(())
    } else {
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent).map_err(|err| err.to_string())?;
        }
        fs::copy(source, target).map_err(|err| err.to_string())?;
        Ok(())
    }
}

#[tauri::command]
pub fn rename_data_node(
    app: AppHandle,
    relative_path: String,
    new_name: String,
) -> Result<String, String> {
    let root = ensure_data_dir(&app)?;
    let source = resolve_data_path(&app, &relative_path)?;
    if !source.exists() {
        return Err("file_not_found".into());
    }
    let parent = source.parent().ok_or("invalid_path")?.to_path_buf();
    let is_dir = source.is_dir();
    let without_extension = new_name
        .trim()
        .strip_suffix(".md")
        .unwrap_or(new_name.trim());
    let stem = sanitize_name(without_extension)?;
    let target = if is_dir {
        unique_child_path(&parent, &stem, "")
    } else {
        unique_child_path(&parent, &stem, ".md")
    };
    if target != source {
        fs::rename(&source, &target).map_err(|err| err.to_string())?;
    }
    if !is_dir {
        let text = fs::read_to_string(&target).map_err(|err| err.to_string())?;
        let now = epoch_millis().to_string();
        let updated = upsert_frontmatter_field(&text, "title", &stem);
        let updated = upsert_frontmatter_field(&updated, "updated", &now);
        atomic_write(&target, &updated)?;
    }
    Ok(relative_string(&root, &target))
}

#[tauri::command]
pub fn duplicate_data_node(app: AppHandle, relative_path: String) -> Result<String, String> {
    let root = ensure_data_dir(&app)?;
    let source = resolve_data_path(&app, &relative_path)?;
    if !source.exists() {
        return Err("file_not_found".into());
    }
    let parent = source.parent().ok_or("invalid_path")?.to_path_buf();
    let file_name = source
        .file_name()
        .and_then(|value| value.to_str())
        .ok_or("invalid_path")?
        .to_string();
    let (stem, extension) = if source.is_dir() {
        (file_name.clone(), String::new())
    } else {
        match file_name.rsplit_once('.') {
            Some((stem_part, ext)) => (stem_part.to_string(), format!(".{ext}")),
            None => (file_name.clone(), String::new()),
        }
    };
    let target = unique_child_path(&parent, &format!("{stem} copy"), &extension);
    copy_node(&source, &target)?;
    if !source.is_dir()
        && let Ok(text) = fs::read_to_string(&target)
    {
        let now = epoch_millis().to_string();
        let updated = upsert_frontmatter_field(&text, "id", &pseudo_uuid());
        let updated = upsert_frontmatter_field(&updated, "created", &now);
        let updated = upsert_frontmatter_field(&updated, "updated", &now);
        atomic_write(&target, &updated)?;
    }
    Ok(relative_string(&root, &target))
}

#[tauri::command]
pub fn move_data_node(
    app: AppHandle,
    relative_path: String,
    dest_parent: Option<String>,
) -> Result<String, String> {
    let root = ensure_data_dir(&app)?;
    let source = resolve_data_path(&app, &relative_path)?;
    if !source.exists() {
        return Err("file_not_found".into());
    }
    let dest = resolve_parent(&app, dest_parent.as_deref())?;
    if source.is_dir() && (dest == source || dest.starts_with(&source)) {
        return Err("invalid_path".into());
    }
    if source.parent() == Some(dest.as_path()) {
        return Ok(relative_string(&root, &source));
    }
    let file_name = source
        .file_name()
        .and_then(|value| value.to_str())
        .ok_or("invalid_path")?
        .to_string();
    let (stem, extension) = match file_name.rsplit_once('.') {
        Some((stem_part, ext)) if !source.is_dir() => (stem_part.to_string(), format!(".{ext}")),
        _ => (file_name.clone(), String::new()),
    };
    let target = unique_child_path(&dest, &stem, &extension);
    fs::rename(&source, &target).map_err(|err| err.to_string())?;
    Ok(relative_string(&root, &target))
}

#[tauri::command]
pub fn write_order(
    app: AppHandle,
    parent_path: Option<String>,
    ordered_names: Vec<String>,
) -> Result<(), String> {
    let parent = resolve_parent(&app, parent_path.as_deref())?;
    let names: Vec<String> = ordered_names
        .into_iter()
        .map(|name| name.trim().to_string())
        .filter(|name| !name.is_empty() && !name.contains('/') && !name.contains('\\'))
        .collect();
    let body = serde_json::to_string_pretty(&serde_json::json!({ "order": names }))
        .map_err(|err| err.to_string())?;
    atomic_write(&parent.join("_order.json"), &body)
}

#[derive(serde::Serialize)]
pub struct TrashItem {
    pub id: String,
    pub name: String,
    pub original_path: String,
    pub trashed_at: u128,
}

#[tauri::command]
pub fn trash_data_node(app: AppHandle, relative_path: String) -> Result<String, String> {
    let root = ensure_data_dir(&app)?;
    let source = resolve_data_path(&app, &relative_path)?;
    if !source.exists() {
        return Err("file_not_found".into());
    }
    let name = source
        .file_name()
        .and_then(|value| value.to_str())
        .ok_or("invalid_path")?
        .to_string();
    let original_path = relative_string(&root, &source);
    let trash_dir = root.join(".outpad").join("trash");
    fs::create_dir_all(&trash_dir).map_err(|err| err.to_string())?;
    let now = epoch_millis();
    let base = format!("{now}-{name}");
    let mut target = trash_dir.join(&base);
    let mut counter = 2;
    while target.exists() {
        target = trash_dir.join(format!("{base} {counter}"));
        counter += 1;
    }
    let trash_id = target
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or_default()
        .to_string();
    fs::rename(&source, &target).map_err(|err| err.to_string())?;
    let meta = serde_json::json!({
        "original_path": original_path,
        "trashed_at": now,
        "name": name,
    });
    let meta_body = serde_json::to_string_pretty(&meta).map_err(|err| err.to_string())?;
    atomic_write(
        &trash_dir.join(format!("{trash_id}.meta.json")),
        &meta_body,
    )?;
    Ok(trash_id)
}

#[tauri::command]
pub fn list_trash(app: AppHandle) -> Result<Vec<TrashItem>, String> {
    let root = ensure_data_dir(&app)?;
    let trash_dir = root.join(".outpad").join("trash");
    fs::create_dir_all(&trash_dir).map_err(|err| err.to_string())?;
    let mut items: Vec<TrashItem> = Vec::new();
    for entry in fs::read_dir(&trash_dir).map_err(|err| err.to_string())? {
        let entry = entry.map_err(|err| err.to_string())?;
        let name = entry.file_name().to_string_lossy().to_string();
        if name.ends_with(".meta.json") {
            continue;
        }
        let meta_path = trash_dir.join(format!("{name}.meta.json"));
        let mut original_path = String::new();
        let mut trashed_at: u128 = 0;
        if let Ok(raw) = fs::read_to_string(&meta_path)
            && let Ok(value) = serde_json::from_str::<serde_json::Value>(&raw)
        {
            original_path = value
                .get("original_path")
                .and_then(|item| item.as_str())
                .unwrap_or_default()
                .to_string();
            trashed_at = value
                .get("trashed_at")
                .and_then(|item| item.as_u64())
                .unwrap_or_default() as u128;
        }
        items.push(TrashItem {
            id: name.clone(),
            name,
            original_path,
            trashed_at,
        });
    }
    items.sort_by_key(|item| std::cmp::Reverse(item.trashed_at));
    Ok(items)
}

#[tauri::command]
pub fn delete_trash_item(app: AppHandle, trash_id: String) -> Result<(), String> {
    let root = ensure_data_dir(&app)?;
    if trash_id.trim().is_empty() || trash_id.contains('/') || trash_id.contains('\\') {
        return Err("invalid_path".into());
    }
    let trash_dir = root.join(".outpad").join("trash");
    let target = trash_dir.join(&trash_id);
    if !target.exists() {
        return Err("file_not_found".into());
    }
    if target.is_dir() {
        fs::remove_dir_all(&target).map_err(|err| err.to_string())?;
    } else {
        fs::remove_file(&target).map_err(|err| err.to_string())?;
    }
    let _ = fs::remove_file(trash_dir.join(format!("{trash_id}.meta.json")));
    Ok(())
}

#[tauri::command]
pub fn empty_trash(app: AppHandle) -> Result<(), String> {
    let root = ensure_data_dir(&app)?;
    let trash_dir = root.join(".outpad").join("trash");
    fs::create_dir_all(&trash_dir).map_err(|err| err.to_string())?;
    for entry in fs::read_dir(&trash_dir).map_err(|err| err.to_string())? {
        let entry = entry.map_err(|err| err.to_string())?;
        let path = entry.path();
        if path.is_dir() {
            fs::remove_dir_all(&path).map_err(|err| err.to_string())?;
        } else {
            fs::remove_file(&path).map_err(|err| err.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
pub fn restore_data_node(app: AppHandle, trash_id: String) -> Result<String, String> {
    let root = ensure_data_dir(&app)?;
    if trash_id.trim().is_empty() || trash_id.contains('/') || trash_id.contains('\\') {
        return Err("invalid_path".into());
    }
    let trash_dir = root.join(".outpad").join("trash");
    let source = trash_dir.join(&trash_id);
    if !source.exists() {
        return Err("file_not_found".into());
    }
    let meta_path = trash_dir.join(format!("{trash_id}.meta.json"));
    let raw = fs::read_to_string(&meta_path).map_err(|err| err.to_string())?;
    let value: serde_json::Value =
        serde_json::from_str(&raw).map_err(|err| err.to_string())?;
    let original_path = value
        .get("original_path")
        .and_then(|item| item.as_str())
        .unwrap_or_default()
        .to_string();
    if original_path.is_empty() {
        return Err("invalid_path".into());
    }
    let dest = resolve_data_path(&app, &original_path)?;
    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent).map_err(|err| err.to_string())?;
    }
    let file_name = source
        .file_name()
        .and_then(|item| item.to_str())
        .unwrap_or_default()
        .to_string();
    let (stem, extension) = match file_name.rsplit_once('.') {
        Some((stem_part, ext)) if source.is_file() => (stem_part.to_string(), format!(".{ext}")),
        _ => {
            let desired = dest
                .file_name()
                .and_then(|item| item.to_str())
                .unwrap_or_default()
                .to_string();
            match desired.rsplit_once('.') {
                Some((stem_part, ext)) if dest.extension().is_some() => {
                    (stem_part.to_string(), format!(".{ext}"))
                }
                _ => (desired, String::new()),
            }
        }
    };
    let parent = dest.parent().ok_or("invalid_path")?.to_path_buf();
    let target = unique_child_path(&parent, &stem, &extension);
    fs::rename(&source, &target).map_err(|err| err.to_string())?;
    let _ = fs::remove_file(&meta_path);
    Ok(relative_string(&root, &target))
}

#[tauri::command]
pub fn set_folder_view(
    app: AppHandle,
    relative_path: String,
    view: String,
) -> Result<(), String> {
    if view != "grid" && view != "list" {
        return Err("invalid_format".into());
    }
    let target = resolve_data_path(&app, &relative_path)?;
    if !target.is_dir() {
        return Err("file_not_found".into());
    }
    let meta_path = target.join("_meta.json");
    let mut value = fs::read_to_string(&meta_path)
        .ok()
        .and_then(|raw| serde_json::from_str::<serde_json::Value>(&raw).ok())
        .unwrap_or_else(|| serde_json::json!({}));
    if let Some(object) = value.as_object_mut() {
        object.insert("view".to_string(), serde_json::Value::String(view));
    }
    let body = serde_json::to_string_pretty(&value).map_err(|err| err.to_string())?;
    atomic_write(&meta_path, &body)
}

#[tauri::command]
pub fn set_data_favorite(
    app: AppHandle,
    relative_path: String,
    favorite: bool,
) -> Result<(), String> {
    let target = resolve_data_path(&app, &relative_path)?;
    if !target.exists() {
        return Err("file_not_found".into());
    }
    if target.is_dir() {
        let meta_path = target.join("_meta.json");
        if favorite {
            let body = serde_json::to_string_pretty(&serde_json::json!({ "favorite": true }))
                .map_err(|err| err.to_string())?;
            atomic_write(&meta_path, &body)
        } else {
            match fs::remove_file(&meta_path) {
                Ok(()) => Ok(()),
                Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(()),
                Err(err) => Err(err.to_string()),
            }
        }
    } else {
        let text = fs::read_to_string(&target).map_err(|err| err.to_string())?;
        let now = epoch_millis().to_string();
        let updated = upsert_frontmatter_field(&text, "favorite", if favorite { "true" } else { "false" });
        let updated = upsert_frontmatter_field(&updated, "updated", &now);
        atomic_write(&target, &updated)
    }
}
