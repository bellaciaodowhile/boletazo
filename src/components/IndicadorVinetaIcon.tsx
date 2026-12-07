import React from 'react';
import {
  INDICADOR_VINETAS,
  IndicadorVineta,
  normalizeIndicadorVineta,
} from '../types/school';

export const IndicadorVinetaIcon: React.FC<{
  vineta?: IndicadorVineta | string | null;
  sizePx?: number;
  className?: string;
  strokeWidth?: number;
}> = ({ vineta, sizePx = 14, className = '', strokeWidth = 2.6 }) => {
  const kind = normalizeIndicadorVineta(vineta);

  return (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {kind === 'square' && (
        <rect
          x="4.5"
          y="4.5"
          width="11"
          height="11"
          rx="1.2"
          fill="currentColor"
        />
      )}
      {kind === 'point' && (
        <circle cx="10" cy="10" r="4.6" fill="currentColor" />
      )}
      {kind === 'rombo' && (
        <polygon points="10,3.2 16.8,10 10,16.8 3.2,10" fill="currentColor" />
      )}
      {kind === 'check' && (
        <path
          d="M3.8 10.6L8.1 14.8L16.2 5.4"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

export const IndicadorVinetaSelector: React.FC<{
  value?: IndicadorVineta | null;
  onChange: (next: IndicadorVineta) => void;
  size?: 'sm' | 'md';
  ariaLabel?: string;
}> = ({ value, onChange, size = 'md', ariaLabel = 'Seleccionar viñeta' }) => {
  const current = value === undefined ? 'check' : value;
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="inline-flex flex-wrap items-center gap-1"
    >
      {INDICADOR_VINETAS.map((opt) => {
        const active = current === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center gap-1.5 rounded-md border font-medium transition-colors cursor-pointer ${
              size === 'sm' ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
            } ${
              active
                ? 'bg-blue-50 border-blue-600 text-blue-900 ring-1 ring-blue-500/40'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <IndicadorVinetaIcon
              vineta={opt.value}
              sizePx={size === 'sm' ? 12 : 13}
              className={active ? 'text-blue-700' : 'text-slate-600'}
            />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};
