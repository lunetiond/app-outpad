mod commands;
mod io;
mod models;

use commands::files::{list_data_tree, list_folder_children, list_vault_tree};
use commands::vault::{
    create_data_folder, create_data_page, delete_data_node, delete_trash_item,
    duplicate_data_node, empty_trash, get_data_dir, get_settings, list_trash, move_data_node,
    open_data_folder, read_data_file,
    rename_data_node, restore_data_node, save_settings, set_data_favorite, set_folder_view,
    trash_data_node,
    write_data_file, write_order,
};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            get_data_dir,
            list_data_tree,
            list_folder_children,
            set_folder_view,
            list_vault_tree,
            open_data_folder,
            create_data_folder,
            create_data_page,
            delete_data_node,
            rename_data_node,
            duplicate_data_node,
            move_data_node,
            write_order,
            trash_data_node,
            list_trash,
            delete_trash_item,
            empty_trash,
            restore_data_node,
            set_data_favorite,
            read_data_file,
            write_data_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
