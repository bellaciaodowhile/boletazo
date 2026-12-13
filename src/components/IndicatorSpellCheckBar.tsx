import React, { useMemo } from 'react';
import { Check, CheckCircle2, SpellCheck } from 'lucide-react';
import {
  analyzeSpanishText,
  applySingleSpellIssue,
} from '../utils/spanishSpellCheck';

interface IndicatorSpellCheckBarProps {
  text: string;
  onApplyText: (nextText: string) => void;
  disabled?: boolean;
  showVerifiedHint?: boolean;
}

export const IndicatorSpellCheckBar: React.FC<IndicatorSpellCheckBarProps> = ({
  text,
  onApplyText,
  disabled = false,
  showVerifiedHint = false,
}) => {
  const result = useMemo(() => analyzeSpanishText(text), [text]);

  if (disabled || !text.trim()) {
    return null;
  }

  if (!result.hasIssues) {
    if (!showVerifiedHint || text.trim().length < 6) {
      return null;
    }
    return (
      <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 pt-0.5">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Corrector ortográfico (ES): sin observaciones</span>
      </div>
    );
  }

  return (
    <div className="mt-1.5 px-2.5 py-2 rounded-lg bg-amber-50/80 border border-amber-200 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-900">
          <SpellCheck className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span>
            Corrector ortográfico ({result.issues.length}{' '}
            {result.issues.length === 1 ? 'sugerencia' : 'sugerencias'})
          </span>
        </div>

        <button
          type="button"
          onClick={() => onApplyText(result.correctedText)}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer transition-colors"
        >
          <Check className="w-3 h-3" />
          <span>Corregir todo</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {result.issues.slice(0, 6).map((issue) => (
          <button
            key={issue.id}
            type="button"
            title={`${issue.reason}. Clic para corregir`}
            onClick={() => onApplyText(applySingleSpellIssue(text, issue))}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] bg-white hover:bg-emerald-50 border border-amber-300 hover:border-emerald-400 rounded-md text-slate-700 cursor-pointer transition-colors"
          >
            <span className="line-through text-red-600">
              {issue.original === ' ' || /^ +$/.test(issue.original)
                ? 'espacios'
                : issue.original}
            </span>
            <span aria-hidden="true" className="text-slate-400">
              →
            </span>
            <span className="font-semibold text-emerald-800">
              {issue.suggestion === ' ' ? '1 espacio' : issue.suggestion}
            </span>
          </button>
        ))}
        {result.issues.length > 6 && (
          <span className="text-[11px] text-amber-800 self-center">
            +{result.issues.length - 6} más
          </span>
        )}
      </div>
    </div>
  );
};
