import type { fabric } from 'fabric';
import { jsPDF } from 'jspdf';
import 'svg2pdf.js';
import type { Board } from '../types/board';
import { exportFile } from './tauri';

/** Dimensiones de exportación: tamaño finito de la pizarra o viewport actual. */
function exportSize(canvas: fabric.Canvas, board: Board) {
  if (board.settings.size.mode === 'finite') {
    return {
      width: Math.max(1, board.settings.size.dims.width),
      height: Math.max(1, board.settings.size.dims.height),
    };
  }
  return { width: canvas.getWidth(), height: canvas.getHeight() };
}

/**
 * Ejecuta `task` temporalmente con el lienzo en coordenadas 1:1 y con el
 * tamaño de exportación, restaurando después el viewport del usuario.
 */
function withExportViewport<T>(
  canvas: fabric.Canvas,
  board: Board,
  task: (width: number, height: number) => T,
): T {
  const { width, height } = exportSize(canvas, board);
  const prevWidth = canvas.getWidth();
  const prevHeight = canvas.getHeight();
  const prevVpt = canvas.viewportTransform
    ? ([...canvas.viewportTransform] as number[])
    : ([1, 0, 0, 1, 0, 0] as number[]);

  const needsResize = board.settings.size.mode === 'finite';
  if (needsResize) {
    canvas.setDimensions({ width, height });
  }
  canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
  canvas.renderAll();

  try {
    return task(width, height);
  } finally {
    if (needsResize) {
      canvas.setDimensions({ width: prevWidth, height: prevHeight });
    }
    canvas.setViewportTransform(prevVpt);
    canvas.requestRenderAll();
  }
}

function safeName(name: string) {
  return (name || 'pizarra').replace(/[\\/:*?"<>|]+/g, '-').trim();
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Exportación vectorial pura (SVG). */
export async function exportSVG(canvas: fabric.Canvas, board: Board) {
  return withExportViewport(canvas, board, (width, height) => {
    const svg = canvas.toSVG({
      width,
      height,
      viewBox: { x: 0, y: 0, width, height },
    });
    return exportFile(`${safeName(board.name)}.svg`, svg, false, 'SVG vectorial', ['svg']);
  });
}

/** Exportación raster de ultra alta densidad (PNG / JPG). */
export async function exportRaster(
  canvas: fabric.Canvas,
  board: Board,
  format: 'png' | 'jpeg',
  scale: number,
) {
  return withExportViewport(canvas, board, (width, height) => {
    const multiplier = Math.max(1, Math.min(8, scale));
    const dataUrl = canvas.toDataURL({
      format,
      quality: format === 'jpeg' ? 0.95 : 1,
      multiplier,
      width,
      height,
    });
    const base64 = dataUrl.split(',')[1] ?? '';
    const ext = format === 'jpeg' ? 'jpg' : 'png';
    const label = format === 'jpeg' ? 'JPG' : 'PNG';
    return exportFile(
      `${safeName(board.name)}@${multiplier}x.${ext}`,
      base64,
      true,
      `${label} ${Math.round(multiplier * 100)}%`,
      [ext],
    );
  });
}

/** Exportación vectorial a PDF (tamaño exacto de la pizarra, sin pérdida). */
export async function exportPDF(canvas: fabric.Canvas, board: Board) {
  return withExportViewport(canvas, board, async (width, height) => {
    const svg = canvas.toSVG({ width, height });
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement as unknown as SVGSVGElement;

    const pdf = new jsPDF({
      orientation: width >= height ? 'landscape' : 'portrait',
      unit: 'pt',
      format: [width, height],
      compress: true,
    });

    // svg2pdf.js añade el método `.svg()` al prototipo de jsPDF.
    await (pdf as unknown as { svg: (el: SVGSVGElement, opts: Record<string, unknown>) => Promise<void> }).svg(
      doc,
      { x: 0, y: 0, width, height },
    );

    const buffer = pdf.output('arraybuffer') as ArrayBuffer;
    return exportFile(`${safeName(board.name)}.pdf`, arrayBufferToBase64(buffer), true, 'PDF vectorial', ['pdf']);
  });
}
