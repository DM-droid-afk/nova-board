import { fabric } from 'fabric';
import { useState } from 'react';
import { X, Check } from 'lucide-react';
import { useT } from '../../lib/i18n';
import { GlassButton } from '../Glass/GlassButton';

interface StickyNoteProps {
  canvas: fabric.Canvas | null;
  activeLayer: string;
  onClose: () => void;
}

const COLORS = ['#fff59d', '#ffcc80', '#ef9a9a', '#ce93d8', '#b3e5fc', '#c8e6c9', '#ffffff'];

export function StickyNote({ canvas, activeLayer, onClose }: StickyNoteProps) {
  const { t } = useT();
  const [text, setText] = useState('');
  const [noteColor, setNoteColor] = useState('#fff59d');

  const createNote = () => {
    if (!canvas || !text.trim()) return;
    const note = new fabric.Textbox(text.trim(), {
      left: 100,
      top: 100,
      width: 200,
      fontFamily: 'Segoe UI',
      fontSize: 18,
      fill: '#1f2937',
      backgroundColor: noteColor,
      padding: 12,
      lineHeight: 1.3,
      layerId: activeLayer,
      selectable: true,
      evented: true,
    } as never);
    canvas.add(note);
    canvas.setActiveObject(note);
    note.enterEditing();
    canvas.requestRenderAll();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={t('newStickyNote')}
    >
      <div
        className="lg-panel animate-fade-in-up w-full max-w-md p-5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="text-base font-semibold text-white">{t('stickyNote')}</h3>
          <GlassButton size="sm" onClick={onClose}>
            <X size={14} />
          </GlassButton>
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-[var(--nova-text-muted)]">
              {t('stickyNoteColor')}
            </span>
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setNoteColor(c)}
                data-active={noteColor === c}
                className={`w-8 h-8 rounded-sm border border-white/40 transition ${noteColor === c ? 'ring-2 ring-[#BF5AF2] scale-110' : ''}`}
                style={{ backgroundColor: c }}
                aria-label={c}
              />
            ))}
          </div>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('stickyNoteText')}
            rows={6}
            className="w-full lg-field resize-none text-sm leading-relaxed"
            aria-label={t('stickyNoteText')}
          />

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
            <GlassButton size="sm" onClick={onClose}>
              {t('cancel')}
            </GlassButton>
            <GlassButton size="sm" primary onClick={createNote} disabled={!text.trim()}>
              {t('save')}
              <Check size={14} className="ml-2" />
            </GlassButton>
          </div>
        </div>
      </div>
    </div>
  );
}