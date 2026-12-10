# Nova Board — Pizarra digital nativa para Windows 11

Aplicación de escritorio nativa (Tauri 2 + Rust + WebView2 + React + Fabric.js)
con diseño **Liquid Glass** estilo iOS, motor vectorial, exportación nativa y
auto-recuperación offline.

## Características principales

- **Ventana frameless** con barra de título personalizada (arrastre nativo, doble
  clic para maximar, minimizar, cerrar).
- **Animación de apertura**: splash con logo animado (pop + glow) que se
  desvanece automáticamente al iniciar (~1 s). El lienzo (fabric.js) se carga
  bajo demanda al abrir una pizarra para acelerar el arranque.
- **Ajustes (engranaje en el encabezado del Dashboard y también en la pizarra)**:
  idioma ES/EN, **tema** Automático (sigue Windows) / Oscuro / Claro / Default
  (Nova Neon personalizable: primario, secundario, acento y fondo), **botones**
  con grosor de borde y opacidad ajustables, **texto predeterminado** (fuente,
  tamaño, negrita, cursiva, subrayado), **editor** (herramienta inicial, pincel
  predeterminado, estabilización, presión, pasos de deshacer), **lienzo** por
  pizarra (fondo y guías), **pistas y límites de página**, **movimiento
  reducido**, **atajos de teclado** listados, versión instalada, notas de la
  nueva versión y comprobación de actualizaciones al abrir Ajustes o al pulsar
  «Comprobar ahora».
- **Interfaz estilo Apple/Liquid Glass 1.5**: barra superior compacta con
  estado de guardado, riel vertical de herramientas, inspector de capas
  flotante y barra contextual de propiedades; controles segmentados, switches
  iOS y materiales claros/oscuros coherentes con el tema.
- **Actualizaciones por internet** vía `tauri-plugin-updater`: comprueba,
  descarga, instala y reinicia desde el diálogo de Ajustes. Si hay una versión
  nueva, Ajustes muestra versión, fecha, novedades y un botón para instalarla.
- **Snap Layouts de Windows 11**: implementado con subclase Win32
  (`WM_NCHITTEST` → `HTMAXBUTTON`) sobre la barra HTML para que el panel de
  distribuciones aparezca al arrastrar la ventana al borde.
- **Liquid Glass**: refracción real (recreación en JS puro de la técnica de los
  repos de la comunidad: SDF del rectángulo redondeado → `feDisplacementMap`
  en `backdrop-filter`, ver `src/lib/liquidGlass.ts`), más material translúcido
  con `blur + saturate`, borde refractivo de 1px, esquinas squircle y sombras
  ambientales profundas. Paleta **Nova Neon**: púrpuras profundos y naranjas
  cálidos (`#8B5CF6`, `#BF5AF2`, `#E879F9`, `#FF8A00`) con gradientes suaves,
  reflejos especulares y brillo neón en estados activos.
- **Motor vectorial**: Fabric.js 5 con pincel por presión (Windows Ink), texturas
  (suave, rotulador, lápiz, acuarela), opacidad, grosor, estabilización de trazo
  y sensibilidad a la presión ajustables; simetría vertical/horizontal/ambas y
  ajuste a cuadrícula.
- **Herramientas**: lápiz, pincel, borrador, lazo de selección, relleno,
  cuentagotas, líneas, flechas, rectángulos, elipses y texto con fuentes
  instaladas y estilos (negrita/cursiva/subrayado/tachado).
- **Selección**: mover, duplicar, voltear horizontal/vertical, rotar 90°,
  traer al frente, enviar al fondo, rellenar y eliminar.
- **Navegación**: pan con `Espacio` + arrastre, zoom con `Ctrl` + rueda, pinch
  nativo de trackpad Windows (WheelEvent), Ctrl+Z / Ctrl+Y / Ctrl+S / Ctrl+C /
  Ctrl+V / Ctrl+D / Ctrl+0.
- **Capas**: crear, eliminar (con confirmación; siempre se conserva al menos
  una), reordenar, mostrar/ocultar, bloquear, renombrar, duplicar, combinar
  hacia abajo, vaciar, opacidad y 16 modos de fusión.
- **Persistencia**: `%APPDATA%\Nova Board\boards\*.board` (gzip + JSON con
  vectores) y `%APPDATA%\Nova Board\recovery\*.json` (autosave cada 30 s y
  ante cierre).
- **Exportación**: SVG vectorial puro, PDF vectorial (jsPDF + svg2pdf), PNG/JPG de
  alta densidad (hasta 8×) con viewport de exportación y guardado vía diálogo nativo.
- **Dashboard**: crear, renombrar, duplicar, eliminar, reordenar por drag & drop,
  buscar por nombre, importar pizarras `.board`, exportar copias `.board`,
  tamaño finito/infinito, fondo, cuadrícula o puntos.

## Arquitectura

```
whiteboard/
├── src/                        # Frontend React + TypeScript (WebView2)
│   ├── components/
│   │   ├── Canvas/             # Motor Fabric.js, toolbar, propiedades, capas, export
│   │   ├── Dashboard/          # Gestión de pizarras
│   │   └── Glass/               # GlassCard, GlassButton, Modal
│   ├── lib/                     # Export (SVG/PDF/PNG/JPG), wrappers Tauri
│   ├── store/                   # Zustand (dashboard)
│   ├── hooks/                   # useBoardLoader
│   └── types/board.ts          # Contrato frontend/backend
├── src-tauri/                  # Backend Rust nativo
│   ├── src/
│   │   ├── main.rs             # App + registro de comandos + Snap Layouts
│   │   ├── board.rs            # Modelo Board (finito/infinito, capas)
│   │   ├── storage.rs          # Persistencia gzip, recuperación, export dialog
│   │   └── win_snap.rs        # WM_NCHITTEST / HTMAXBUTTON (Snap Layouts)
│   └── tauri.conf.json
├── package.json                 # Tauri CLI, React, Fabric, jsPDF, Zustand, Tailwind
└── vite.config.ts
```

## Requisitos

- Windows 11 (64 bits)
- [Node.js 18+](https://nodejs.org/)
- [Rust](https://rustup.rs/) (toolchain `stable`)
- WebView2 (incluido en Windows 11)

## Desarrollo

```bash
npm install
npm run tauri dev        # arranca la ventana nativa en modo debug
```

Verificación y build:

```bash
npm run typecheck        # TypeScript
npm run build            # Vite (frontend → dist/)
cargo check --manifest-path src-tauri/Cargo.toml
npm run tauri build -- --debug --no-bundle   # binario nativo debug
npm run tauri build                           # instalador (.msi / .exe NSIS)
```

Salida del instalador: `src-tauri/target/release/`.

## Almacenamiento local

- Pizarras: `%APPDATA%\Nova Board\boards\<id>.board` (gzip + JSON)
- Recuperación: `%APPDATA%\Nova Board\recovery\<id>.json`

Nunca se sube nada a la nube: 100 % offline.

## Exportaciones

| Formato | Contenido |
|---|---|
| SVG | Vectorial puro, sin pérdida. |
| PDF | Vectorial con tamaño exacto del lienzo. |
| PNG/JPG | Raster a escala 2× / 4× / 8× con viewport de exportación. |

## Actualizaciones por internet

El botón de **Ajustes → Actualizaciones** ejecuta
`check()` del plugin `tauri-plugin-updater`; si hay una versión más reciente
firmable (`pubkey` ya configurada en `tauri.conf.json`), se descarga, se instala
en silencio y la app se reinicia con `tauri-plugin-process`. La comprobación
automática se ejecuta una vez al abrir Ajustes (o al pulsar «Comprobar ahora»),
no en bucle.

Para publicar una actualización, **basta un comando**:

```powershell
.\scripts\release.cmd -NewVersion 1.6.0
```

Ese script sube la versión en los cinco archivos, compila con la clave de
firma, genera `latest.json` con la firma real, renombra los assets con puntos
y crea (o actualiza) el release de GitHub con `gh`. Requiere sesión iniciada
en GitHub CLI (`gh auth login`) y `tauri-updater.key` en la raíz. Opciones:
`-SkipBuild` reutiliza los artefactos ya compilados, `-NoUpload` solo prepara
los archivos, `-NotesFile <ruta>` cambia las notas, `-Repo <owner/repo>` cambia
el repositorio. El equivalente en PowerShell es
`.\scripts\release.ps1 -NewVersion 1.6.0`.

Publicación manual (por si no quieres usar el script):

1. Incrementa `version` en `src-tauri/tauri.conf.json`, `package.json` y
   `src-tauri/Cargo.toml`.
2. Construye firmado (la clave privada **nunca** se sube al repo):

   ```powershell
   $env:TAURI_SIGNING_PRIVATE_KEY = "C:\ruta\a\tauri-updater.key"
   # Solo si la clave tuviera contraseña:
   # $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = "..."
   npm run tauri build
   ```

3. Sube los artefactos del instalador NSIS a tu endpoint HTTPS
   (`bundle/nsis/*-setup.exe` y `*-setup.exe.sig`) y publica un
   `latest.json` en la URL configurada en `tauri.conf.json` →
   `plugins.updater.endpoints`, con el formato:

   ```json
   {
     "version": "1.5.0",
     "notes": "Mejoras y correcciones",
     "pub_date": "2026-11-11T12:00:00Z",
     "platforms": {
       "windows-x86_64": {
         "signature": "<contenido del archivo .exe.sig>",
         "url": "https://<tu-host>/Nova%20Board_1.5.0_x64-setup.exe"
       }
     }
   }
   ```

   ⚠️ Si publicas en **GitHub Releases**, GitHub renombra los assets con
   espacios convirtiéndolos en puntos (`Nova.Board_1.5.0_x64-setup.exe`):
   el `latest.json` debe apuntar al nombre con puntos y
   `/releases/latest/download/latest.json` resuelve al release más reciente.

4. La app comparará versiones con `semver` y verificará la firma minisign con
   la `pubkey` incluida; si no coincide, rechaza la actualización.
5. **Rota los MSIs**: el updater funciona con NSIS; el MSI local es solo un
   artefacto. Tras cada release, conserva únicamente el actual y el anterior
   (backup) y borra el resto:

   ```powershell
   powershell -File scripts\rotate-msi.ps1
   ```

⚠️ La `endpoint` configurada en `tauri.conf.json`
(`https://github.com/DM-droid-afk/nova-board/releases/latest/download/latest.json`)
sirve el `latest.json` desde GitHub Releases del repo público `nova-board`.
La clave pública ya está en el config; **guarda `tauri-updater.key` en un lugar
seguro y fuera del control de versiones** (está cubierta por `.gitignore`).

## Limitaciones conocidas

- Exportación SVG/PDF usa el **tamaño finito** de la pizarra; en modo infinito
  se exporta el **viewport actual**.
- Snap Layouts: la intercepción se implementa sobre el área del botón
  maximizar del título HTML; no se intercepta el arrastre por toda la barra
  (solo el botón), que es lo requerido por el sistema para activar el panel.
- La detección de fuentes usa la Web API `queryLocalFonts` cuando está disponible;
  si no, se usan fuentes del sistema por defecto.

## Licencia / uso

Uso personal offline. Sin telemetría, sin cuentas, sin nube.
