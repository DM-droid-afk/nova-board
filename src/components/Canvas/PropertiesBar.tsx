import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  BringToFront,
  Copy,
  FlipHorizontal2,
  FlipVertical2,
  Grid3X3,
  Italic,
  PaintBucket,
  PenTool,
  RotateCw,
  SendToBack,
  Strikethrough,
  Trash2,
  Underline,
} from 'lucide-react';
import type { BrushTexture, SymmetryMode, Tool } from '../../types/board';
import { useT, type TextKey } from '../../lib/i18n';
import { GlassButton } from '../Glass/GlassButton';

const SWATCHES = [
  '#0f172a',
  '#ffffff',
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
];

const TEXTURES: Array<{ id: BrushTexture; labelKey: TextKey }> = [
  { id: 'smooth', labelKey: 'textureSmooth' },
  { id: 'marker', labelKey: 'textureMarker' },
  { id: 'pencil', labelKey: 'texturePencil' },
  { id: 'watercolor', labelKey: 'textureWatercolor' },
  { id: 'soft', labelKey: 'textureSoft' },
];

const SYMMETRY_OPTIONS: Array<{ id: SymmetryMode; labelKey: TextKey }> = [
  { id: 'off', labelKey: 'symmetryOff' },
  { id: 'vertical', labelKey: 'symmetryVertical' },
  { id: 'horizontal', labelKey: 'symmetryHorizontal' },
  { id: 'both', labelKey: 'symmetryBoth' },
];

interface PropertiesBarProps {
  tool: Tool;
  color: string;
  onColor: (value: string) => void;
  recentColors: string[];
  size: number;
  onSize: (value: number) => void;
  opacity: number;
  onOpacity: (value: number) => void;
  texture: BrushTexture;
  onTexture: (value: BrushTexture) => void;
  stabilization: number;
  onStabilization: (value: number) => void;
  pressure: boolean;
  onPressure: (value: boolean) => void;
  shapeFill: boolean;
  onShapeFill: (value: boolean) => void;
  fontFamily: string;
  onFontFamily: (value: string) => void;
  fontSize: number;
  onFontSize: (value: number) => void;
  bold: boolean;
  onBold: (value: boolean) => void;
  italic: boolean;
  onItalic: (value: boolean) => void;
  underline: boolean;
  onUnderline: (value: boolean) => void;
  strikethrough: boolean;
  onStrikethrough: (value: boolean) => void;
  letterSpacing: number;
  onLetterSpacing: (value: number) => void;
  lineHeight: number;
  onLineHeight: (value: number) => void;
  textAlign: 'left' | 'center' | 'right';
  onTextAlign: (value: 'left' | 'center' | 'right') => void;
  fonts: string[];
  symmetry: SymmetryMode;
  onSymmetry: (value: SymmetryMode) => void;
  snapToGrid: boolean;
  onSnapToGrid: (value: boolean) => void;
  hasSelection: boolean;
  onDuplicate: () => void;
  onFlipHorizontal: () => void;
  onFlipVertical: () => void;
  onRotate: () => void;
  onBringToFront: () => void;
  onSendToBack: () => void;
  onFillSelection: () => void;
  onDelete: () => void;
}

const labelClass =
  'text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--nova-text-faint)]';

export function PropertiesBar({
  tool,
  color,
  onColor,
  recentColors,
  size,
  onSize,
  opacity,
  onOpacity,
  texture,
  onTexture,
  stabilization,
  onStabilization,
  pressure,
  onPressure,
  shapeFill,
  onShapeFill,
  fontFamily,
  onFontFamily,
  fontSize,
  onFontSize,
  bold,
  onBold,
  italic,
  onItalic,
  underline,
  onUnderline,
  strikethrough,
  onStrikethrough,
  letterSpacing,
  onLetterSpacing,
  lineHeight,
  onLineHeight,
  textAlign,
  onTextAlign,
  fonts,
  symmetry,
  onSymmetry,
  snapToGrid,
  onSnapToGrid,
  hasSelection,
  onDuplicate,
  onFlipHorizontal,
  onFlipVertical,
  onRotate,
  onBringToFront,
  onSendToBack,
  onFillSelection,
  onDelete,
}: PropertiesBarProps) {
  const { t } = useT();
  const isText = tool === 'text';
  const isBrush = tool === 'pen' || tool === 'brush';
  const isShape = tool === 'rect' || tool === 'ellipse';

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3">
      <div className="panel pointer-events-auto flex max-w-[min(1480px,97vw)] flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
        {/* Color */}
        <div className="flex items-center gap-2">
          <div className="flex flex-col gap-1">
            <span className={labelClass}>{t('colorLabel')}</span>
            <div className="flex items-center gap-1">
              {SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => onColor(swatch)}
                  data-active={color.toLowerCase() === swatch.toLowerCase()}
                  className="swatch"
                  style={{ backgroundColor: swatch }}
                  aria-label={`${t('colorLabel')} ${swatch}`}
                />
              ))}
              <label
                className="color-well ml-0.5 h-[18px] w-[22px] rounded-md"
                style={{ backgroundColor: color }}
                title={t('customColor')}
              >
                <input
                  type="color"
                  value={color}
                  onChange={(event) => onColor(event.target.value)}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  aria-label={t('customColor')}
                />
              </label>
            </div>
          </div>
          {recentColors.length > 0 ? (
            <div className="hidden flex-col gap-1 lg:flex">
              <span className={labelClass}>{t('recentColors')}</span>
              <div className="flex items-center gap-1">
                {recentColors.slice(0, 6).map((swatch) => (
                  <button
                    key={`recent-${swatch}`}
                    type="button"
                    onClick={() => onColor(swatch)}
                    className="h-3.5 w-3.5 rounded-full border border-white/25 transition hover:scale-110"
                    style={{ backgroundColor: swatch }}
                    aria-label={`${t('colorLabel')} ${swatch}`}
                  />
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <span className="divider-v" />

        {/* Grosor + opacidad */}
        <div className="flex items-center gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelClass}>
              {t('thickness')} <span className="tabular-nums text-[var(--nova-text-muted)]">{size}</span>
            </span>
            <input
              type="range"
              min={1}
              max={64}
              value={size}
              onChange={(event) => onSize(Number(event.target.value))}
              className="w-[92px]"
              aria-label={t('thickness')}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>
              {t('opacityLabel')}{' '}
              <span className="tabular-nums text-[var(--nova-text-muted)]">
                {Math.round(opacity * 100)}%
              </span>
            </span>
            <input
              type="range"
              min={5}
              max={100}
              value={Math.round(opacity * 100)}
              onChange={(event) => onOpacity(Number(event.target.value) / 100)}
              className="w-[82px]"
              aria-label={t('opacityLabel')}
            />
          </label>
        </div>

        {isBrush ? (
          <>
            <span className="divider-v" />
            <div className="flex items-center gap-2">
              <div className="flex flex-col gap-1">
                <span className={labelClass}>{t('brushSettings')}</span>
                <div className="segmented">
                  {TEXTURES.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => onTexture(option.id)}
                      data-active={texture === option.id}
                      className="segmented-item"
                    >
                      {t(option.labelKey)}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex flex-col gap-1">
                <span className={labelClass}>
                  {t('stabilize')}{' '}
                  <span className="tabular-nums text-[var(--nova-text-muted)]">{stabilization}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={stabilization}
                  onChange={(event) => onStabilization(Number(event.target.value))}
                  className="w-[72px]"
                  aria-label={t('stabilize')}
                />
              </label>
              <GlassButton
                size="sm"
                active={pressure}
                onClick={() => onPressure(!pressure)}
                title={t('pressureHint')}
                aria-label={t('pressure')}
              >
                <PenTool size={13} />
              </GlassButton>
            </div>
          </>
        ) : null}

        {isShape ? (
          <>
            <span className="divider-v" />
            <GlassButton
              size="sm"
              active={shapeFill}
              onClick={() => onShapeFill(!shapeFill)}
              title={t('fillColor')}
              aria-label={t('fillColor')}
            >
              <PaintBucket size={13} />
            </GlassButton>
          </>
        ) : null}

        {isText ? (
          <>
            <span className="divider-v" />
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={fontFamily}
                onChange={(event) => onFontFamily(event.target.value)}
                className="field h-8 w-[150px]"
                style={{ fontFamily }}
                aria-label={t('fontLabel')}
              >
                {fonts.map((font) => (
                  <option key={font} value={font} style={{ fontFamily: font, color: '#111' }}>
                    {font}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={8}
                max={160}
                value={fontSize}
                onChange={(event) => onFontSize(Number(event.target.value))}
                className="field h-8 w-14"
                aria-label={t('fontSize')}
              />
              <GlassButton size="sm" active={bold} onClick={() => onBold(!bold)} title={t('bold')} aria-label={t('bold')}>
                <Bold size={13} />
              </GlassButton>
              <GlassButton size="sm" active={italic} onClick={() => onItalic(!italic)} title={t('italic')} aria-label={t('italic')}>
                <Italic size={13} />
              </GlassButton>
              <GlassButton size="sm" active={underline} onClick={() => onUnderline(!underline)} title={t('underline')} aria-label={t('underline')}>
                <Underline size={13} />
              </GlassButton>
              <GlassButton size="sm" active={strikethrough} onClick={() => onStrikethrough(!strikethrough)} title={t('strikethrough')} aria-label={t('strikethrough')}>
                <Strikethrough size={13} />
              </GlassButton>
              <span className="segmented">
                {(
                  [
                    { value: 'left', icon: AlignLeft, label: t('alignLeft') },
                    { value: 'center', icon: AlignCenter, label: t('alignCenter') },
                    { value: 'right', icon: AlignRight, label: t('alignRight') },
                  ] as const
                ).map(({ value, icon: Icon, label }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onTextAlign(value)}
                    data-active={textAlign === value}
                    className="segmented-item w-7 px-0"
                    title={label}
                    aria-label={label}
                  >
                    <Icon size={13} />
                  </button>
                ))}
              </span>
              <label className="flex items-center gap-1.5">
                <span className={labelClass}>{t('letterSpacing')}</span>
                <input
                  type="range"
                  min={0}
                  max={30}
                  value={letterSpacing}
                  onChange={(event) => onLetterSpacing(Number(event.target.value))}
                  className="w-14"
                  aria-label={t('letterSpacing')}
                />
                <span className="w-5 text-[10px] tabular-nums text-[var(--nova-text-muted)]">
                  {letterSpacing}
                </span>
              </label>
              <label className="flex items-center gap-1.5">
                <span className={labelClass}>{t('lineHeight')}</span>
                <input
                  type="range"
                  min={0.8}
                  max={3}
                  step={0.1}
                  value={lineHeight}
                  onChange={(event) => onLineHeight(Number(event.target.value))}
                  className="w-14"
                  aria-label={t('lineHeight')}
                />
                <span className="w-6 text-[10px] tabular-nums text-[var(--nova-text-muted)]">
                  {lineHeight.toFixed(1)}
                </span>
              </label>
            </div>
          </>
        ) : null}

        {hasSelection ? (
          <>
            <span className="divider-v" />
            <div className="flex flex-col gap-1">
              <span className={labelClass}>{t('selectionActions')}</span>
              <div className="flex items-center gap-0.5">
                <GlassButton size="sm" onClick={onDuplicate} title={`${t('duplicateSelection')} (Ctrl+D)`} aria-label={t('duplicateSelection')}>
                  <Copy size={13} />
                </GlassButton>
                <GlassButton size="sm" onClick={onFlipHorizontal} title={t('flipHorizontal')} aria-label={t('flipHorizontal')}>
                  <FlipHorizontal2 size={13} />
                </GlassButton>
                <GlassButton size="sm" onClick={onFlipVertical} title={t('flipVertical')} aria-label={t('flipVertical')}>
                  <FlipVertical2 size={13} />
                </GlassButton>
                <GlassButton size="sm" onClick={onRotate} title={t('rotate90')} aria-label={t('rotate90')}>
                  <RotateCw size={13} />
                </GlassButton>
                <GlassButton size="sm" onClick={onBringToFront} title={t('bringToFront')} aria-label={t('bringToFront')}>
                  <BringToFront size={13} />
                </GlassButton>
                <GlassButton size="sm" onClick={onSendToBack} title={t('sendToBack')} aria-label={t('sendToBack')}>
                  <SendToBack size={13} />
                </GlassButton>
                <GlassButton size="sm" onClick={onFillSelection} title={t('fillColor')} aria-label={t('fillColor')}>
                  <PaintBucket size={13} />
                </GlassButton>
                <GlassButton
                  size="sm"
                  onClick={onDelete}
                  title={t('deleteSelection')}
                  aria-label={t('deleteSelection')}
                  className="hover:!bg-red-500/25 hover:!text-red-200"
                >
                  <Trash2 size={13} />
                </GlassButton>
              </div>
            </div>
          </>
        ) : null}

        <span className="divider-v" />

        {/* Simetría y cuadrícula */}
        <div className="flex items-center gap-2">
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t('symmetry')}</span>
            <select
              value={symmetry}
              onChange={(event) => onSymmetry(event.target.value as SymmetryMode)}
              className="field h-8 w-[104px]"
              aria-label={t('symmetry')}
            >
              {SYMMETRY_OPTIONS.map((option) => (
                <option key={option.id} value={option.id} style={{ color: '#111' }}>
                  {t(option.labelKey)}
                </option>
              ))}
            </select>
          </label>
          <GlassButton
            size="sm"
            active={snapToGrid}
            onClick={() => onSnapToGrid(!snapToGrid)}
            title={t('snapToGrid')}
            aria-label={t('snapToGrid')}
          >
            <Grid3X3 size={13} />
          </GlassButton>
        </div>
      </div>
    </div>
  );
}
