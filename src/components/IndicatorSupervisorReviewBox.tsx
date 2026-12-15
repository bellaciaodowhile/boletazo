import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  MessageSquareWarning,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  RevisionSupervisorIndicador,
  UserRole,
  hasAdminRole,
} from '../types/school';
import { IndicatorSpellCheckBar } from './IndicatorSpellCheckBar';

interface IndicatorSupervisorReviewBoxProps {
  indicatorId: string;
  indicatorText: string;
  revision?: RevisionSupervisorIndicador;
  sessionRole: UserRole;
  isReadOnly?: boolean;
  onSaveSupervisorReview?: (
    nextRevision: RevisionSupervisorIndicador
  ) => void;
  onUseCorrectionAsIndicator?: (correctedText: string) => void;
  onAcceptRecommendation?: () => void;
  onDirtyChange?: (indicatorId: string, isDirty: boolean) => void;
  compact?: boolean;
}

export const IndicatorSupervisorReviewBox: React.FC<
  IndicatorSupervisorReviewBoxProps
> = ({
  indicatorId,
  indicatorText,
  revision,
  sessionRole,
  isReadOnly = false,
  onSaveSupervisorReview,
  onUseCorrectionAsIndicator,
  onAcceptRecommendation,
  onDirtyChange,
  compact = false,
}) => {
  const isSupervisor = sessionRole === 'supervisor';
  const isAdmin = hasAdminRole(sessionRole);
  const canReview = (isSupervisor || isAdmin) && Boolean(onSaveSupervisorReview);
  const canApplyCorrection =
    !isSupervisor && Boolean(onUseCorrectionAsIndicator);

  const [draftNote, setDraftNote] = useState(revision?.recomendacion ?? '');
  const [applyingPreview, setApplyingPreview] = useState(false);
  const [editableCorrection, setEditableCorrection] = useState(
    revision?.recomendacion ?? ''
  );

  useEffect(() => {
    setDraftNote(revision?.recomendacion ?? '');
    setEditableCorrection(revision?.recomendacion ?? '');
    setApplyingPreview(false);
  }, [indicatorId, revision?.recomendacion]);

  const savedNote = (revision?.recomendacion ?? '').trim();
  const hasNote = Boolean(savedNote);
  const isNoteDirty = canReview && !isReadOnly && draftNote.trim() !== savedNote;

  const onDirtyChangeRef = useRef(onDirtyChange);
  onDirtyChangeRef.current = onDirtyChange;

  useEffect(() => {
    onDirtyChangeRef.current?.(indicatorId, isNoteDirty);
  }, [indicatorId, isNoteDirty]);

  useEffect(() => {
    return () => {
      onDirtyChangeRef.current?.(indicatorId, false);
    };
  }, [indicatorId]);

  // Para docentes / extraacadémicas: solo mostrar si existe una recomendación escrita
  if (!canReview && !hasNote) {
    return null;
  }

  const saveRecommendation = (noteText: string) => {
    if (!onSaveSupervisorReview || isReadOnly) return;
    const clean = noteText.trim();
    onSaveSupervisorReview({
      estado: clean ? 'observacion' : 'pendiente',
      recomendacion: clean || undefined,
      revisadoAt: new Date().toISOString(),
    });
  };

  if (canReview) {
    return (
      <div
        className={`mt-2 rounded-lg border ${
          hasNote
            ? 'bg-amber-50/60 border-amber-200'
            : 'bg-slate-50/70 border-slate-200'
        } ${compact ? 'p-2.5' : 'p-3'} space-y-2`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {hasNote ? (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                <MessageSquareWarning className="w-3.5 h-3.5" />
                <span>Recomendación de Supervisión guardada</span>
              </span>
            ) : (
              <span className="font-semibold text-slate-700">
                Recomendación / corrección de Supervisión:
              </span>
            )}
            {hasNote && revision?.revisadoPorNombre && (
              <span className="text-slate-500">
                · por {revision.revisadoPorNombre}
              </span>
            )}
          </div>

          {hasNote && !isReadOnly && (
            <button
              type="button"
              onClick={() => {
                setDraftNote('');
                saveRecommendation('');
              }}
              title="Quitar recomendación"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-red-700 bg-white hover:bg-red-50 border border-slate-200 rounded-md cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Quitar</span>
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block">
            <span className="text-[11px] font-medium text-slate-600 block mb-1">
              Recomendación / corrección para el docente (opcional si no está bien):
            </span>
            <textarea
              rows={2}
              lang="es"
              spellCheck
              disabled={isReadOnly}
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              placeholder="Escribe aquí la redacción corregida o recomendación para este indicador..."
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-amber-600 disabled:bg-slate-100 resize-y"
            />
          </label>
          <IndicatorSpellCheckBar
            text={draftNote}
            disabled={isReadOnly}
            onApplyText={setDraftNote}
          />
          {isNoteDirty && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={isReadOnly}
                onClick={() => saveRecommendation(draftNote)}
                className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold text-white bg-green-700 hover:bg-green-800 disabled:opacity-45 rounded-md cursor-pointer"
              >
                <Check className="w-3 h-3" />
                <span>Guardar recomendación</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Vista para Maestras / Profesores de Extraacadémicas
  return (
    <div
      className={`mt-2 rounded-lg border bg-amber-50/70 border-amber-200 ${
        compact ? 'p-2.5' : 'p-3'
      } space-y-2`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 font-semibold text-amber-900">
            <MessageSquareWarning className="w-3.5 h-3.5" />
            <span>Recomendación de Supervisión</span>
          </span>
          {revision?.revisadoPorNombre && (
            <span className="text-slate-500">
              · {revision.revisadoPorNombre}
            </span>
          )}
        </div>

        {hasNote && !isReadOnly && !applyingPreview && (
          <div className="flex flex-wrap items-center gap-1.5">
            {onAcceptRecommendation && (
              <button
                type="button"
                onClick={onAcceptRecommendation}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer transition-colors"
              >
                <Check className="w-3 h-3" />
                <span>Aceptar recomendación</span>
              </button>
            )}
            {canApplyCorrection && (
              <button
                type="button"
                onClick={() => {
                  setEditableCorrection(revision?.recomendacion ?? '');
                  setApplyingPreview(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer transition-colors"
              >
                <Sparkles className="w-3 h-3" />
                <span>Usar corrección como indicador</span>
              </button>
            )}
          </div>
        )}
      </div>

      {hasNote && !applyingPreview && (
        <p className="text-xs text-slate-800 bg-white/80 border border-amber-200/80 rounded-md px-2.5 py-1.5 leading-snug">
          {revision?.recomendacion}
        </p>
      )}

      {applyingPreview && canApplyCorrection && (
        <div className="p-2.5 bg-white border border-blue-200 rounded-lg space-y-2">
          <div className="text-[11px] text-slate-600">
            <span>Texto actual: </span>
            <span className="line-through text-slate-400">{indicatorText}</span>
          </div>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-blue-900 block">
              Nuevo texto del indicador (puedes ajustarlo antes de guardar):
            </span>
            <textarea
              rows={2}
              lang="es"
              spellCheck
              value={editableCorrection}
              onChange={(e) => setEditableCorrection(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-blue-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </label>
          <IndicatorSpellCheckBar
            text={editableCorrection}
            onApplyText={setEditableCorrection}
          />
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setApplyingPreview(false)}
              className="px-2.5 py-1 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!editableCorrection.trim()}
              onClick={() => {
                if (!editableCorrection.trim()) return;
                onUseCorrectionAsIndicator?.(editableCorrection.trim());
                setApplyingPreview(false);
              }}
              className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold text-white bg-green-700 hover:bg-green-800 disabled:opacity-45 rounded-md cursor-pointer"
            >
              <Check className="w-3 h-3" />
              <span>Guardar corrección como indicador</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
