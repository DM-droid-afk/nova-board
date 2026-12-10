import { useState } from 'react';
import { Check, FileImage, FileText, Loader2, X } from 'lucide-react';
import { Modal } from '../Glass/Modal';
import { GlassButton } from '../Glass/GlassButton';
import { useT, type TextKey } from '../../lib/i18n';

type ExportFormat = 'svg' | 'pdf' | 'png' | 'jpg';

interface ExportDialogProps {
  onClose: () => void;
  onExport: (format: ExportFormat, scale?: number) => Promise<string | null>;
}

const OPTIONS: Array<{
  id: string;
  format: ExportFormat;
  scale?: number;
  titleKey?: TextKey;
  title?: string;
  descriptionKey: TextKey;
  icon: typeof FileImage;
}> = [
  {
    id: 'svg',
    format: 'svg',
    titleKey: 'svgTitle',
    descriptionKey: 'svgDesc',
    icon: FileText,
  },
  {
    id: 'pdf',
    format: 'pdf',
    titleKey: 'pdfTitle',
    descriptionKey: 'pdfDesc',
    icon: FileText,
  },
  {
    id: 'png2',
    format: 'png',
    scale: 2,
    title: 'PNG 2×',
    descriptionKey: 'png2Desc',
    icon: FileImage,
  },
  {
    id: 'png4',
    format: 'png',
    scale: 4,
    title: 'PNG 4×',
    descriptionKey: 'png4Desc',
    icon: FileImage,
  },
  {
    id: 'png8',
    format: 'png',
    scale: 8,
    title: 'PNG 8×',
    descriptionKey: 'png8Desc',
    icon: FileImage,
  },
  {
    id: 'jpg',
    format: 'jpg',
    scale: 4,
    title: 'JPG 4×',
    descriptionKey: 'jpgDesc',
    icon: FileImage,
  },
];

export function ExportDialog({ onClose, onExport }: ExportDialogProps) {
  const { t } = useT();
  const [busy, setBusy] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const run = async (option: (typeof OPTIONS)[number]) => {
    setBusy(option.id);
    setSaved(null);
    try {
      const path = await onExport(option.format, option.scale);
      if (path) {
        setSaved(path);
      }
    } catch (error) {
      console.error('Error exportando:', error);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal
      title={t('exportTitle')}
      subtitle={t('exportSubtitle')}
      onClose={onClose}
      width="max-w-2xl"
      footer={
        <GlassButton onClick={onClose} className="px-4">
          {t('close')}
        </GlassButton>
      }
    >
      <div className="grid gap-2 sm:grid-cols-2">
        {OPTIONS.map((option) => {
          const Icon = option.icon;
          const isLoading = busy === option.id;
          return (
            <button
              key={option.id}
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void run(option)}
              className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.045] p-3 text-left transition hover:border-[#BF5AF2]/40 hover:bg-white/[0.08] hover:shadow-[0_0_24px_-8px_rgba(191,90,242,0.5)] disabled:opacity-50"
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#BF5AF2]/15 text-[#E879F9]">
                {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Icon size={16} />}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-white">
                  {option.titleKey ? t(option.titleKey) : option.title}
                </span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-white/40">
                  {t(option.descriptionKey)}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {saved ? (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-300/25 bg-emerald-300/10 px-3 py-2 text-[11px] text-emerald-100">
          <Check size={14} className="mt-0.5 shrink-0" />
          <span className="break-all">{saved}</span>
        </div>
      ) : null}

      <div className="flex items-center gap-2 text-[11px] text-white/30">
        <X size={12} />
        {t('exportCloseHint')}
      </div>
    </Modal>
  );
}
