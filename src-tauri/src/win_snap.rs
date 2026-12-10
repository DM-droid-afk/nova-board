//! Snap Layouts de Windows 11 para una barra de título personalizada.
//!
//! Windows solo muestra el panel de distribuciones (Snap Layouts) cuando el
//! hit-testing (`WM_NCHITTEST`) de la ventana devuelve `HTMAXBUTTON` sobre el
//! botón de maximizar. Como la barra de título es HTML (`decorations: false`),
//! se instala una subclase Win32 que responde a ese mensaje en la zona exacta
//! del botón y gestiona el clic de forma nativa.
//!
//! Se usa FFI directo contra `user32`/`comctl32` para no añadir dependencias.
#![cfg(windows)]

use std::sync::atomic::{AtomicBool, Ordering};

type Hwnd = isize;

// ---------------------------------------------------------------------------
// Constantes Win32
// ---------------------------------------------------------------------------
const WM_NCHITTEST: u32 = 0x0084;
const WM_NCLBUTTONDOWN: u32 = 0x00A1;
const WM_NCLBUTTONUP: u32 = 0x00A2;
const WM_NCLBUTTONDBLCLK: u32 = 0x00A3;
const WM_SYSCOMMAND: u32 = 0x0112;

const HTCLIENT: isize = 1;
const HTMAXBUTTON: isize = 9;

const SC_MAXIMIZE: usize = 0xF030;
const SC_RESTORE: usize = 0xF120;

/// Alto de la barra de título en píxeles CSS (`h-9` en TitleBar.tsx).
const TITLEBAR_HEIGHT_CSS: f64 = 36.0;
/// Ancho de cada botón de ventana en píxeles CSS (`w-12` en TitleBar.tsx).
const BUTTON_WIDTH_CSS: f64 = 48.0;

// ---------------------------------------------------------------------------
// Tipos y funciones importadas
// ---------------------------------------------------------------------------
#[repr(C)]
struct Rect {
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
}

#[repr(C)]
struct Point {
    x: i32,
    y: i32,
}

type SubclassProc =
    Option<unsafe extern "system" fn(Hwnd, u32, usize, isize, usize, usize) -> isize>;

#[link(name = "user32")]
extern "system" {
    fn GetClientRect(hwnd: Hwnd, rect: *mut Rect) -> i32;
    fn ScreenToClient(hwnd: Hwnd, point: *mut Point) -> i32;
    fn GetDpiForWindow(hwnd: Hwnd) -> u32;
    fn IsZoomed(hwnd: Hwnd) -> i32;
    fn SendMessageW(hwnd: Hwnd, msg: u32, wparam: usize, lparam: isize) -> isize;
}

#[link(name = "comctl32")]
extern "system" {
    fn SetWindowSubclass(hwnd: Hwnd, proc: SubclassProc, id: usize, data: usize) -> i32;
    fn RemoveWindowSubclass(hwnd: Hwnd, proc: SubclassProc, id: usize) -> i32;
    fn DefSubclassProc(hwnd: Hwnd, msg: u32, wparam: usize, lparam: isize) -> isize;
}

/// Identificador único de la subclase dentro de la ventana.
const SUBCLASS_ID: usize = 0x4C57_4231; // "LWB1"

/// Evita que el segundo `WM_NCLBUTTONUP` de un doble clic deshaga el cambio.
static SWALLOW_NEXT_UP: AtomicBool = AtomicBool::new(false);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
fn low_word(value: isize) -> i32 {
    (value as i32 & 0xFFFF) as i16 as i32
}

fn high_word(value: isize) -> i32 {
    (((value as i32) >> 16) & 0xFFFF) as i16 as i32
}

/// Escala actual de la ventana (1.0 = 96 DPI).
unsafe fn dpi_scale(hwnd: Hwnd) -> f64 {
    let dpi = GetDpiForWindow(hwnd);
    if dpi == 0 {
        1.0
    } else {
        dpi as f64 / 96.0
    }
}

/// `true` si el punto de pantalla `lparam` está sobre el botón maximizar.
unsafe fn is_over_maximize(hwnd: Hwnd, lparam: isize) -> bool {
    let mut rect = Rect { left: 0, top: 0, right: 0, bottom: 0 };
    if GetClientRect(hwnd, &mut rect) == 0 {
        return false;
    }
    let width = (rect.right - rect.left) as f64;
    if width <= 0.0 {
        return false;
    }

    let mut point = Point { x: low_word(lparam), y: high_word(lparam) };
    if ScreenToClient(hwnd, &mut point) == 0 {
        return false;
    }

    let scale = dpi_scale(hwnd);
    let button = BUTTON_WIDTH_CSS * scale;
    let titlebar = TITLEBAR_HEIGHT_CSS * scale;

    let x = point.x as f64;
    let y = point.y as f64;

    // De derecha a izquierda: cerrar (0), maximizar (1), minimizar (2).
    x >= width - button * 2.0
        && x < width - button
        && y >= 0.0
        && y < titlebar
}

unsafe fn toggle_maximize(hwnd: Hwnd) {
    let zoomed = IsZoomed(hwnd) != 0;
    let command = if zoomed { SC_RESTORE } else { SC_MAXIMIZE };
    SendMessageW(hwnd, WM_SYSCOMMAND, command, 0);
}

// ---------------------------------------------------------------------------
// Procedimiento de subclase
// ---------------------------------------------------------------------------
unsafe extern "system" fn subclass_proc(
    hwnd: Hwnd,
    msg: u32,
    wparam: usize,
    lparam: isize,
    _id: usize,
    _data: usize,
) -> isize {
    match msg {
        WM_NCHITTEST => {
            let base = DefSubclassProc(hwnd, msg, wparam, lparam);
            if base == HTCLIENT && is_over_maximize(hwnd, lparam) {
                HTMAXBUTTON
            } else {
                base
            }
        }
        WM_NCLBUTTONDOWN => {
            if wparam as isize == HTMAXBUTTON {
                0
            } else {
                DefSubclassProc(hwnd, msg, wparam, lparam)
            }
        }
        WM_NCLBUTTONDBLCLK => {
            if wparam as isize == HTMAXBUTTON {
                SWALLOW_NEXT_UP.store(true, Ordering::SeqCst);
                0
            } else {
                DefSubclassProc(hwnd, msg, wparam, lparam)
            }
        }
        WM_NCLBUTTONUP => {
            if wparam as isize == HTMAXBUTTON {
                if !SWALLOW_NEXT_UP.swap(false, Ordering::SeqCst) && is_over_maximize(hwnd, lparam) {
                    toggle_maximize(hwnd);
                }
                0
            } else {
                DefSubclassProc(hwnd, msg, wparam, lparam)
            }
        }
        _ => DefSubclassProc(hwnd, msg, wparam, lparam),
    }
}

/// Instala la subclase en la ventana principal. Es idempotente por proceso.
pub fn install(hwnd: Hwnd) {
    if hwnd == 0 {
        return;
    }
    unsafe {
        // Si ya hay una subclase con este id, se reemplaza sin duplicar.
        let _ = RemoveWindowSubclass(hwnd, Some(subclass_proc), SUBCLASS_ID);
        SetWindowSubclass(hwnd, Some(subclass_proc), SUBCLASS_ID, 0);
    }
}
