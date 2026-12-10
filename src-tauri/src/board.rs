use serde::{Deserialize, Serialize};

/// Dimensiones del lienzo: finito (ancho x alto) o infinito.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "mode", content = "dims", rename_all = "lowercase")]
pub enum BoardSize {
    Finite { width: f64, height: f64 },
    Infinite,
}

impl Default for BoardSize {
    fn default() -> Self {
        BoardSize::Finite { width: 1920.0, height: 1080.0 }
    }
}

/// Ajustes por pizarra.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BoardSettings {
    pub size: BoardSize,
    pub background_color: String,
    pub grid_enabled: bool,
    pub grid_type: String, // "grid" | "dots" | "none"
    pub grid_size: f64,
}

impl Default for BoardSettings {
    fn default() -> Self {
        BoardSettings {
            size: BoardSize::default(),
            background_color: "#ffffff".to_string(),
            grid_enabled: false,
            grid_type: "none".to_string(),
            grid_size: 20.0,
        }
    }
}

/// Capa de la pizarra.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Layer {
    pub id: String,
    pub name: String,
    pub locked: bool,
    pub visible: bool,
}

/// Modelo completo de pizarra (formato nativo .board comprimido con gzip).
/// Los `serde(default)` permiten compatibilidad con archivos antiguos/parciales.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Board {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub created_at: u64,
    #[serde(default)]
    pub updated_at: u64,
    #[serde(default)]
    pub settings: BoardSettings,
    #[serde(default)]
    pub layers: Vec<Layer>,
    #[serde(default)]
    pub json: String,
}

impl Board {
    pub fn new(name: String) -> Self {
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);
        Self {
            id: uuid_like(),
            name,
            created_at: now,
            updated_at: now,
            settings: BoardSettings::default(),
            layers: vec![Layer {
                id: uuid_like(),
                name: "Capa 1".to_string(),
                locked: false,
                visible: true,
            }],
            json: String::new(),
        }
    }
}

/// Identificador simple basado en tiempo de alta resolución para evitar
/// agregar una dependencia extra (uuid) al binario.
pub(crate) fn uuid_like() -> String {
    use std::fmt::Write;
    let mut s = String::with_capacity(32);
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let _ = write!(&mut s, "{:x}-{}", now, now % 100_000);
    s
}
