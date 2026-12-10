#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::Mutex;
use tauri::Manager;

mod board;
mod storage;
#[cfg(windows)]
mod win_snap;

use storage::{
    add_layer, app_data_dir, clear_recovery, create_board, delete_board, duplicate_board,
    export_board_file, export_file, import_board_file, list_boards, load_board, read_recovery,
    save_board, write_recovery, AppState,
};

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let app_state = AppState::init()
                .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;
            app.manage(Mutex::new(app_state));

            // Windows 11 Snap Layouts sobre la barra de título HTML.
            #[cfg(windows)]
            {
                if let Some(window) = app.get_webview_window("main") {
                    if let Ok(hwnd) = window.hwnd() {
                        win_snap::install(hwnd.0 as isize);
                    }
                }
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            create_board,
            list_boards,
            save_board,
            delete_board,
            load_board,
            add_layer,
            write_recovery,
            read_recovery,
            clear_recovery,
            app_data_dir,
            export_file,
            import_board_file,
            duplicate_board,
            export_board_file,
        ])
        .run(tauri::generate_context!())
        .expect("error al iniciar la aplicación Tauri");
}
