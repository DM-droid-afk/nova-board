import { useEffect, useRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';
import { applyLiquidGlass } from '../../lib/liquidGlass';

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  /** `strong` = paneles flotantes principales; `soft` = controles secundarios. */
  variant?: 'strong' | 'soft';
}

export function GlassCard({ children, className, variant = 'strong', ...rest }: GlassCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  // Refracción Liquid Glass real (feDisplacementMap + backdrop-filter, Chromium).
  useEffect(() => {
    if (variant !== 'strong' || !ref.current) return undefined;
    return applyLiquidGlass(ref.current);
  }, [variant]);

  return (
    <div
      ref={ref}
      className={twMerge(clsx(variant === 'strong' ? 'glass' : 'glass-soft', className))}
      {...rest}
    >
      {children}
    </div>
  );
}
