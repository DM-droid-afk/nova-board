import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

interface GlassButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  size?: 'sm' | 'md';
  primary?: boolean;
  pill?: boolean;
}

/**
 * Botón Liquid Glass (estilo Apple iOS 26).
 * - active: estado seleccionado con gradiente de acento.
 * - primary: botón de acción principal (gradiente siempre visible).
 * - pill: forma píldora en lugar de cuadrado redondeado.
 */
export const GlassButton = forwardRef<HTMLButtonElement, GlassButtonProps>(
  ({ active = false, size = 'md', primary = false, pill = false, className, children, ...rest }, ref) => {
    return (
      <button
        ref={ref}
        data-active={active ? 'true' : 'false'}
        className={twMerge(
          clsx(
            'lg-btn select-none',
            primary && 'lg-btn-primary',
            pill && 'rounded-full',
            size === 'sm' ? 'lg-btn-sm' : 'h-10 min-w-10 px-3',
            'disabled:pointer-events-none disabled:opacity-35',
            className,
          ),
        )}
        {...rest}
      >
        {children}
      </button>
    );
  },
);

GlassButton.displayName = 'GlassButton';

/** Botón solo-ícono (cuadrado redondeado). */
export const GlassIconButton = forwardRef<HTMLButtonElement, GlassButtonProps>(
  ({ active = false, size = 'md', className, children, ...rest }, ref) => {
    return (
      <button
        ref={ref}
        data-active={active ? 'true' : 'false'}
        className={twMerge(
          clsx(
            'lg-btn lg-icon-btn select-none',
            active ? 'lg-btn-primary' : '',
            size === 'sm' ? 'lb-btn-icon-sm' : '',
            'disabled:pointer-events-none disabled:opacity-35',
            className,
          ),
        )}
        {...rest}
      >
        {children}
      </button>
    );
  },
);

GlassIconButton.displayName = 'GlassIconButton';