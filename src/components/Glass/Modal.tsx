import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { GlassCard } from './GlassCard';
import { GlassButton } from './GlassButton';

interface ModalProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  width?: string;
}

export function Modal({ title, subtitle, children, onClose, footer, width = 'max-w-xl' }: ModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-6 backdrop-blur-[6px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <GlassCard className={`w-full ${width} p-6`}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-white">{title}</h2>
            {subtitle ? <p className="mt-1 text-xs text-white/45">{subtitle}</p> : null}
          </div>
          <GlassButton size="sm" onClick={onClose} aria-label="Cerrar">
            <X size={15} />
          </GlassButton>
        </div>

        <div className="space-y-5">{children}</div>

        {footer ? <div className="mt-6 flex justify-end gap-2">{footer}</div> : null}
      </GlassCard>
    </div>
  );
}
