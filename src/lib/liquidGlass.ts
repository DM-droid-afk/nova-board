/**
 * Liquid Glass — refracción real (estilo iOS 26) para la app.
 *
 * Técnica basada en los repositorios públicos que replican el Apple Liquid
 * Glass en web (rizroze/liquid-glass, nikdelvin/liquid-glass, nordify/css-
 * liquid-glass), recreada aquí sin dependencias:
 *
 *  1. Se genera con Canvas 2D un mapa de desplazamiento a partir de la
 *     distancia con signo (SDF) a un rectángulo redondeado: el centro queda
 *     intacto y el borde desplaza hacia dentro ("el borde tira del mundo").
 *  2. El mapa alimenta un `feDisplacementMap` de SVG (feImage → blur →
 *     displacement). Rojo = desplazamiento X, verde = Y, azul = luz de borde.
 *  3. El filtro se aplica como `backdrop-filter: url(#id)` — funciona en
 *     Chromium, y WebView2 (Windows) es Chromium, así que el efecto completo
 *     se ve en la app empaquetada.
 *  4. Donde no haya soporte, el `.glass` de CSS (blur + saturación) queda
 *     como fallback — nunca se rompe la vista.
 *
 * Se regenera con debounce cuando cambia el tamaño del elemento.
 */

interface LiquidGlassOptions {
  /** Radio de las esquinas en px. Por defecto se lee del border-radius. */
  radius?: number;
  /** Grosor del anillo refractante en px (profundidad del bisel). */
  depth?: number;
  /** Desenfoque del contenido tras el cristal (frost), px. */
  blur?: number;
  /** Desplazamiento máximo en px (fuerza de la refracción). */
  scale?: number;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

let svgRoot: SVGSVGElement | null = null;
let uid = 0;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function ensureSvgRoot(): SVGSVGElement {
  if (svgRoot && svgRoot.isConnected) return svgRoot;
  svgRoot = document.createElementNS(SVG_NS, 'svg');
  svgRoot.setAttribute('width', '0');
  svgRoot.setAttribute('height', '0');
  svgRoot.setAttribute('aria-hidden', 'true');
  svgRoot.style.position = 'absolute';
  svgRoot.style.pointerEvents = 'none';
  svgRoot.style.overflow = 'hidden';
  document.body.appendChild(svgRoot);
  return svgRoot;
}

/** SDF clásico de un rectángulo redondeado centrado en el origen. */
function roundedRectSdf(px: number, py: number, halfW: number, halfH: number, r: number) {
  const qx = Math.abs(px) - (halfW - r);
  const qy = Math.abs(py) - (halfH - r);
  const ax = Math.max(qx, 0);
  const ay = Math.max(qy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(qx, qy), 0) - r;
}

function buildDisplacementMap(w: number, h: number, radius: number, depth: number, scale: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.ceil(w));
  canvas.height = Math.max(2, Math.ceil(h));
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(canvas.width, canvas.height);
  const data = img.data;
  const halfW = canvas.width / 2;
  const halfH = canvas.height / 2;
  const r = clamp(radius, 0, Math.min(halfW, halfH));
  const e = 1.4;

  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const px = x + 0.5 - halfW;
      const py = y + 0.5 - halfH;
      const dist = roundedRectSdf(px, py, halfW, halfH, r);

      // 0 en el borde exterior → 1 hacia el interior (se satura a `depth`)
      const inner = clamp(-dist / depth, 0, 1);
      // Caída suave: máximo en el bisel, cero en el interior
      const fall = Math.cos((inner * Math.PI) / 2);

      // Normal exterior por gradiente numérico del SDF
      const dx = roundedRectSdf(px + e, py, halfW, halfH, r) - roundedRectSdf(px - e, py, halfW, halfH, r);
      const dy = roundedRectSdf(px, py + e, halfW, halfH, r) - roundedRectSdf(px, py - e, halfW, halfH, r);
      const len = Math.hypot(dx, dy) || 1;
      const nx = dx / len;
      const ny = dy / len;

      // El contenido se tira hacia dentro del cristal
      const disp = fall * depth;
      const i = (y * canvas.width + x) * 4;
      data[i] = clamp(Math.round(128 + ((-nx * disp * 128) / scale)), 0, 255);
      data[i + 1] = clamp(Math.round(128 + ((-ny * disp * 128) / scale)), 0, 255);
      data[i + 2] = clamp(Math.round(fall * 255), 0, 255); // luz de bisel
      data[i + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

function buildFilter(id: string, mapUrl: string, width: number, height: number, blur: number, scale: number) {
  const root = ensureSvgRoot();
  const prev = document.getElementById(id);
  if (prev) prev.remove();

  const filter = document.createElementNS(SVG_NS, 'filter');
  filter.setAttribute('id', id);
  filter.setAttribute('x', '0');
  filter.setAttribute('y', '0');
  filter.setAttribute('width', String(width));
  filter.setAttribute('height', String(height));
  filter.setAttribute('filterUnits', 'userSpaceOnUse');
  filter.setAttribute('color-interpolation-filters', 'sRGB');

  // 1. Mapa de desplazamiento
  const feImage = document.createElementNS(SVG_NS, 'feImage');
  feImage.setAttribute('href', mapUrl);
  feImage.setAttribute('x', '0');
  feImage.setAttribute('y', '0');
  feImage.setAttribute('width', String(width));
  feImage.setAttribute('height', String(height));
  feImage.setAttribute('result', 'map');
  feImage.setAttribute('preserveAspectRatio', 'none');

  // 2. Frost del backdrop
  const feBlur = document.createElementNS(SVG_NS, 'feGaussianBlur');
  feBlur.setAttribute('in', 'SourceGraphic');
  feBlur.setAttribute('stdDeviation', String(blur));
  feBlur.setAttribute('result', 'frosted');

  // 3. Refracción propiamente dicha
  const feDisp = document.createElementNS(SVG_NS, 'feDisplacementMap');
  feDisp.setAttribute('in', 'frosted');
  feDisp.setAttribute('in2', 'map');
  feDisp.setAttribute('scale', String(scale));
  feDisp.setAttribute('xChannelSelector', 'R');
  feDisp.setAttribute('yChannelSelector', 'G');
  feDisp.setAttribute('result', 'refracted');

  filter.appendChild(feImage);
  filter.appendChild(feBlur);
  filter.appendChild(feDisp);
  root.appendChild(filter);
}

/**
 * Aplica la refracción Liquid Glass a un elemento.
 * Devuelve una función de limpieza. El elemento conserva su clase `.glass`
 * (tint, borde, sombras); aquí solo se sustituye el backdrop-filter.
 */
export function applyLiquidGlass(element: HTMLElement, options: LiquidGlassOptions = {}): () => void {
  if (!ensureSvgRoot().ownerDocument.contains(element) && element.isConnected === false) {
    // aún no montado; continuar igualmente
  }

  const id = `nova-liquid-${++uid}`;
  let timer: number | undefined;
  let disposed = false;

  const apply = () => {
    if (disposed) return;
    const rect = element.getBoundingClientRect();
    const width = Math.max(2, Math.round(rect.width));
    const height = Math.max(2, Math.round(rect.height));
    if (width < 8 || height < 8) return;

    const computedRadius =
      options.radius ?? (parseFloat(getComputedStyle(element).borderTopLeftRadius) || 22);
    const depth = options.depth ?? clamp(Math.min(width, height) * 0.14, 10, 26);
    const blur = options.blur ?? 2.5;
    const scale = options.scale ?? depth * 2.1;

    const map = buildDisplacementMap(width, height, computedRadius, depth, scale);
    if (!map) return;
    buildFilter(id, map, width, height, blur, scale);

    // Si el motor no soporta filtros de backdrop SVG (no Chromium), la
    // declaración es inválida y el fallback de `.glass` (CSS) sigue mandando.
    element.style.backdropFilter = `url(#${id}) saturate(1.6)`;
    element.style.setProperty('-webkit-backdrop-filter', `url(#${id}) saturate(1.6)`);
  };

  const schedule = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(apply, 120);
  };

  apply();
  const observer = new ResizeObserver(schedule);
  observer.observe(element);

  return () => {
    disposed = true;
    window.clearTimeout(timer);
    observer.disconnect();
    element.style.backdropFilter = '';
    element.style.removeProperty('-webkit-backdrop-filter');
    document.getElementById(id)?.remove();
  };
}
