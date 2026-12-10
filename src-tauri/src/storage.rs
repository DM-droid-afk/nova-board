use std::fs;
use std::io::{Read, Write};
use std::path::PathBuf;
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::{command, State};

use crate::board::{Board, Layer};
use crate::board::uuid_like;

/// Estado compartido de la aplicación (rutas de directorio Windows).
pub struct AppState {
    pub app_dir: PathBuf,
    pub boards_dir: PathBuf,
    pub recovery_dir: PathBuf,
}

impl AppState {
    pub fn init() -> Result<Self, String> {
        // %APPDATA%\Nova Board\
        let app_dir = dirs::data_dir()
            .ok_or_else(|| "No se pudo obtener el directorio de datos de la aplicación".to_string())?
            .join("Nova Board");

        let boards_dir = app_dir.join("boards");
        let recovery_dir = app_dir.join("recovery");

        fs::create_dir_all(&boards_dir)
            .map_err(|e| format!("No se pudo crear carpeta de pizarras: {}", e))?;
        fs::create_dir_all(&recovery_dir)
            .map_err(|e| format!("No se pudo crear carpeta de recuperación: {}", e))?;

        Ok(Self { app_dir, boards_dir, recovery_dir })
    }

    pub fn board_path(&self, id: &str) -> PathBuf {
        self.boards_dir.join(format!("{}.board", id))
    }

    pub fn recovery_path(&self, id: &str) -> PathBuf {
        self.recovery_dir.join(format!("{}.json", id))
    }
}

/// Serializa y comprime con gzip el modelo de Board.
fn compress_board(board: &Board) -> Result<Vec<u8>, String> {
    let json = serde_json::to_string(board).map_err(|e| e.to_string())?;
    let mut encoder = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::default());
    encoder.write_all(json.as_bytes()).map_err(|e| e.to_string())?;
    encoder.finish().map_err(|e| e.to_string())
}

/// Descomprime y deserializa un Board.
fn decompress_board(data: &[u8]) -> Result<Board, String> {
    let mut decoder = flate2::read::GzDecoder::new(data);
    let mut decompressed = String::new();
    decoder.read_to_string(&mut decompressed).map_err(|e| e.to_string())?;
    serde_json::from_str(&decompressed).map_err(|e| e.to_string())
}

/// Crea una pizarra nueva con valores por defecto y la persiste.
#[command]
pub fn create_board(state: State<'_, Mutex<AppState>>, name: String) -> Result<Board, String> {
    let board = Board::new(if name.trim().is_empty() {
        "Pizarra sin título".to_string()
    } else {
        name
    });
    let state = state.lock().map_err(|e| e.to_string())?;
    let data = compress_board(&board)?;
    fs::write(state.board_path(&board.id), data).map_err(|e| e.to_string())?;
    Ok(board)
}

/// Lista todas las pizarras guardadas (sin el JSON pesado del lienzo).
#[command]
pub fn list_boards(state: State<'_, Mutex<AppState>>) -> Result<Vec<BoardListItem>, String> {
    let state = state.lock().map_err(|e| e.to_string())?;
    let mut items: Vec<BoardListItem> = Vec::new();

    if let Ok(entries) = fs::read_dir(&state.boards_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|s| s.to_str()) != Some("board") {
                continue;
            }
            let data = match fs::read(&path) {
                Ok(d) => d,
                Err(_) => continue,
            };
            let board: Board = match decompress_board(&data) {
                Ok(b) => b,
                Err(_) => continue,
            };
            items.push(BoardListItem {
                id: board.id,
                name: board.name,
                created_at: board.created_at,
                updated_at: board.updated_at,
                settings: board.settings,
            });
        }
    }

    items.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
    Ok(items)
}

/// Guarda (sobrescribe) una pizarra completa en formato nativo .board (gzip + JSON).
#[command]
pub fn save_board(state: State<'_, Mutex<AppState>>, board: Board) -> Result<(), String> {
    let state = state.lock().map_err(|e| e.to_string())?;
    let data = compress_board(&board)?;
    fs::write(state.board_path(&board.id), data).map_err(|e| e.to_string())
}

/// Elimina una pizarra y su archivo de recuperación asociado.
#[command]
pub fn delete_board(state: State<'_, Mutex<AppState>>, id: String) -> Result<(), String> {
    let state = state.lock().map_err(|e| e.to_string())?;
    let board_path = state.board_path(&id);
    let recovery_path = state.recovery_path(&id);
    if board_path.exists() {
        fs::remove_file(&board_path).map_err(|e| e.to_string())?;
    }
    if recovery_path.exists() {
        let _ = fs::remove_file(&recovery_path);
    }
    Ok(())
}

/// Carga una pizarra completa por ID.
#[command]
pub fn load_board(state: State<'_, Mutex<AppState>>, id: String) -> Result<Board, String> {
    let state = state.lock().map_err(|e| e.to_string())?;
    let path = state.board_path(&id);
    if !path.exists() {
        return Err(format!("Pizarra no encontrada: {}", id));
    }
    let data = fs::read(&path).map_err(|e| e.to_string())?;
    decompress_board(&data)
}

/// Añade una capa nueva a una pizarra ya guardada.
#[command]
pub fn add_layer(state: State<'_, Mutex<AppState>>, id: String, name: String) -> Result<Layer, String> {
    let state = state.lock().map_err(|e| e.to_string())?;
    let path = state.board_path(&id);
    let mut board = decompress_board(&fs::read(&path).map_err(|e| e.to_string())?)?;
    let layer = Layer {
        id: format!("layer-{}", board.layers.len() + 1),
        name,
        locked: false,
        visible: true,
    };
    board.layers.push(layer.clone());
    board.updated_at = now_millis();
    fs::write(&path, compress_board(&board)?).map_err(|e| e.to_string())?;
    Ok(layer)
}

/// Escribe el archivo de auto-recuperación (cada 30s desde el frontend).
#[command]
pub fn write_recovery(state: State<'_, Mutex<AppState>>, id: String, json: String) -> Result<(), String> {
    let state = state.lock().map_err(|e| e.to_string())?;
    fs::write(state.recovery_path(&id), json).map_err(|e| e.to_string())
}

/// Lee el archivo de auto-recuperación si existe.
#[command]
pub fn read_recovery(state: State<'_, Mutex<AppState>>, id: String) -> Result<Option<String>, String> {
    let state = state.lock().map_err(|e| e.to_string())?;
    let path = state.recovery_path(&id);
    if !path.exists() {
        return Ok(None);
    }
    let data = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    Ok(Some(data))
}

/// Borra el archivo de recuperación tras una restauración exitosa o guardado manual.
#[command]
pub fn clear_recovery(state: State<'_, Mutex<AppState>>, id: String) -> Result<(), String> {
    let state = state.lock().map_err(|e| e.to_string())?;
    let path = state.recovery_path(&id);
    if path.exists() {
        fs::remove_file(&path).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Ruta del directorio de datos (útil para abrir en el Explorador de Windows).
#[command]
pub fn app_data_dir(state: State<'_, Mutex<AppState>>) -> Result<String, String> {
    let state = state.lock().map_err(|e| e.to_string())?;
    Ok(state.app_dir.to_string_lossy().to_string())
}

/// Importa un archivo .board elegido en el diálogo nativo y lo registra
/// como pizarra nueva (nuevo id: nunca pisa una pizarra existente).
#[command]
pub async fn import_board_file(
    app: tauri::AppHandle,
    state: State<'_, Mutex<AppState>>,
) -> Result<Option<BoardListItem>, String> {
    let boards_dir = {
        let s = state.lock().map_err(|e| e.to_string())?;
        s.boards_dir.clone()
    };
    tauri::async_runtime::spawn_blocking(move || -> Result<Option<BoardListItem>, String> {
        use tauri_plugin_dialog::DialogExt;

        let Some(file_path) = app
            .dialog()
            .file()
            .add_filter("Pizarra Nova Board", &["board"])
            .blocking_pick_file()
        else {
            return Ok(None);
        };
        let path = file_path.into_path().map_err(|e| e.to_string())?;
        let bytes = fs::read(&path)
            .map_err(|e| format!("No se pudo leer el archivo: {}", e))?;
        let mut board = decompress_board(&bytes)
            .map_err(|_| "El archivo no es una pizarra .board válida".to_string())?;
        board.id = uuid_like();
        board.updated_at = now_millis();
        if board.name.trim().is_empty() {
            board.name = "Pizarra importada".to_string();
        }
        fs::write(
            boards_dir.join(format!("{}.board", board.id)),
            compress_board(&board)?,
        )
        .map_err(|e| e.to_string())?;
        Ok(Some(BoardListItem {
            id: board.id,
            name: board.name,
            created_at: board.created_at,
            updated_at: board.updated_at,
            settings: board.settings,
        }))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Duplica una pizarra existente. `suffix` se añade al nombre (p. ej. " (copia)").
#[command]
pub fn duplicate_board(
    state: State<'_, Mutex<AppState>>,
    id: String,
    suffix: String,
) -> Result<BoardListItem, String> {
    let state = state.lock().map_err(|e| e.to_string())?;
    let data = fs::read(state.board_path(&id)).map_err(|e| e.to_string())?;
    let mut board = decompress_board(&data)?;
    board.id = uuid_like();
    board.name = format!("{}{}", board.name.trim(), suffix);
    board.created_at = now_millis();
    board.updated_at = now_millis();
    fs::write(state.board_path(&board.id), compress_board(&board)?).map_err(|e| e.to_string())?;
    Ok(BoardListItem {
        id: board.id,
        name: board.name,
        created_at: board.created_at,
        updated_at: board.updated_at,
        settings: board.settings,
    })
}

/// Exporta una copia del archivo .board nativo usando el diálogo nativo.
#[command]
pub async fn export_board_file(
    app: tauri::AppHandle,
    state: State<'_, Mutex<AppState>>,
    id: String,
    default_name: String,
) -> Result<Option<String>, String> {
    let src = {
        let s = state.lock().map_err(|e| e.to_string())?;
        s.board_path(&id)
    };
    tauri::async_runtime::spawn_blocking(move || -> Result<Option<String>, String> {
        use tauri_plugin_dialog::DialogExt;

        let bytes = fs::read(&src).map_err(|e| e.to_string())?;
        let Some(file_path) = app
            .dialog()
            .file()
            .set_file_name(&default_name)
            .add_filter("Pizarra Nova Board", &["board"])
            .blocking_save_file()
        else {
            return Ok(None);
        };
        let path = file_path.into_path().map_err(|e| e.to_string())?;
        fs::write(&path, bytes).map_err(|e| e.to_string())?;
        Ok(Some(path.to_string_lossy().to_string()))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Guarda un archivo exportado usando el diálogo nativo de Windows.
/// `contents` puede ser texto (SVG) o base64 (PNG/JPG/PDF).
#[command]
pub async fn export_file(
    app: tauri::AppHandle,
    default_name: String,
    contents: String,
    base64_encoded: bool,
    filter_name: String,
    extensions: Vec<String>,
) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<Option<String>, String> {
        use tauri_plugin_dialog::DialogExt;

        let exts: Vec<&str> = extensions.iter().map(|s| s.as_str()).collect();
        let Some(file_path) = app
            .dialog()
            .file()
            .set_file_name(&default_name)
            .add_filter(&filter_name, &exts)
            .blocking_save_file()
        else {
            return Ok(None);
        };

        let path = file_path.into_path().map_err(|e| e.to_string())?;
        let bytes = if base64_encoded {
            use base64::Engine;
            base64::engine::general_purpose::STANDARD
                .decode(contents.as_bytes())
                .map_err(|e| e.to_string())?
        } else {
            contents.into_bytes()
        };
        fs::write(&path, bytes).map_err(|e| e.to_string())?;
        Ok(Some(path.to_string_lossy().to_string()))
    })
    .await
    .map_err(|e| e.to_string())?
}

fn now_millis() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// Ítem ligero para el listado del dashboard (sin el JSON del lienzo).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BoardListItem {
    pub id: String,
    pub name: String,
    pub created_at: u64,
    pub updated_at: u64,
    pub settings: crate::board::BoardSettings,
}
