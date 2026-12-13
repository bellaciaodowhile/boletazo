import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  ExternalLink,
  Lock,
  Search,
  Unlock,
  X,
} from 'lucide-react';
import {
  BoletaInforme,
  Estudiante,
  ExtraacademicaEvaluacionesMap,
  ExtraacademicaIndicadoresBanco,
  GRADOS_ESCOLARES,
  GradoEscolar,
  LAPSO_SHORT_LABELS,
  MATERIAS_EXTRAACADEMICAS,
  NumeroLapso,
  UserSession,
  compareEstudiantesByGradoAndName,
  doesIndicatorApplyToStudent,
  hasSessionGradeAccess,
  normalizeSearchText,
} from '../types/school';
import {
  buildBoletaWithExtraacademica,
  getExtraacademicaIndicadoresForStudent,
} from '../utils/boletaMapper';

interface MissingIndicatorEntry {
  id: string;
  area: string;
  descripcion: string;
  isExtra: boolean;
}

interface PendingStudentEvaluation {
  estudiante: Estudiante;
  totalIndicators: number;
  completedIndicators: number;
  missingIndicators: MissingIndicatorEntry[];
  sinIndicadores: boolean;
}

interface LapsoSwitchConfirmModalProps {
  isOpen: boolean;
  session: UserSession | null;
  currentLapso: NumeroLapso;
  targetLapso: NumeroLapso;
  targetIsClosed: boolean;
  estudiantes: Estudiante[];
  boletas: BoletaInforme[];
  extraIndicadoresBanco?: ExtraacademicaIndicadoresBanco;
  extraEvaluaciones?: ExtraacademicaEvaluacionesMap;
  indicadoresOrdenPorGrado?: Partial<Record<GradoEscolar, string[]>>;
  indicadoresOrdenPorEstudiante?: Record<string, string[]>;
  onCancel: () => void;
  onConfirm: () => void;
  onGoToStudent?: (est: Estudiante) => void;
}

export const LapsoSwitchConfirmModal: React.FC<LapsoSwitchConfirmModalProps> = ({
  isOpen,
  session,
  currentLapso,
  targetLapso,
  targetIsClosed,
  estudiantes,
  boletas,
  extraIndicadoresBanco,
  extraEvaluaciones,
  indicadoresOrdenPorGrado,
  indicadoresOrdenPorEstudiante,
  onCancel,
  onConfirm,
  onGoToStudent,
}) => {
  const [selectedGrado, setSelectedGrado] = useState<GradoEscolar | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedStudents, setExpandedStudents] = useState<Record<string, boolean>>({});

  const analysis = useMemo(() => {
    const isExtraRole =
      session?.role === 'extraacademica' && Boolean(session.materiaExtraacademica);

    const extraIds = new Set<string>();
    if (extraIndicadoresBanco) {
      for (const mat of MATERIAS_EXTRAACADEMICAS) {
        const byGrade = extraIndicadoresBanco[mat];
        if (!byGrade) continue;
        for (const grade of GRADOS_ESCOLARES) {
          const list = byGrade[grade] ?? [];
          for (const ind of list) {
            if (ind?.id) extraIds.add(ind.id);
          }
        }
      }
    }

    const boletaByStudentId = new Map<string, BoletaInforme>();
    for (const bol of boletas) {
      if (bol?.estudianteId) {
        boletaByStudentId.set(bol.estudianteId, bol);
      }
    }

    const scopedStudents = estudiantes
      .filter((est) =>
        isExtraRole ? true : hasSessionGradeAccess(session, est.grado)
      )
      .sort(compareEstudiantesByGradoAndName);

    let completeCount = 0;
    let totalMissingEvaluations = 0;
    let withoutIndicatorsCount = 0;
    let pendingWithMissingCount = 0;

    const pendingItems: PendingStudentEvaluation[] = [];
    const gradeMap = new Map<
      GradoEscolar,
      {
        grado: GradoEscolar;
        totalStudents: number;
        completeStudents: number;
        pendingStudents: number;
        missingEvaluations: number;
      }
    >();

    for (const est of scopedStudents) {
      const gradeStats = gradeMap.get(est.grado) ?? {
        grado: est.grado,
        totalStudents: 0,
        completeStudents: 0,
        pendingStudents: 0,
        missingEvaluations: 0,
      };
      gradeStats.totalStudents += 1;

      let totalIndicators = 0;
      let missingIndicators: MissingIndicatorEntry[] = [];

      if (isExtraRole && session?.materiaExtraacademica) {
        const materia = session.materiaExtraacademica;
        const list = (extraIndicadoresBanco?.[materia]?.[est.grado] ?? []).filter(
          (ind) => doesIndicatorApplyToStudent(ind, est.id)
        );
        const studentEvals = extraEvaluaciones?.[est.id] ?? {};
        totalIndicators = list.length;
        missingIndicators = list
          .filter((ind) => !studentEvals[ind.id])
          .map((ind) => ({
            id: ind.id,
            area: ind.area?.trim() || materia,
            descripcion: ind.descripcion ?? '',
            isExtra: true,
          }));
      } else {
        const baseBoleta = boletaByStudentId.get(est.id);
        const indicadores = baseBoleta
          ? buildBoletaWithExtraacademica(
              baseBoleta,
              extraIndicadoresBanco,
              extraEvaluaciones,
              indicadoresOrdenPorGrado,
              indicadoresOrdenPorEstudiante
            ).indicadores
          : getExtraacademicaIndicadoresForStudent(
              est.id,
              est.grado,
              extraIndicadoresBanco,
              extraEvaluaciones
            );

        totalIndicators = indicadores.length;
        missingIndicators = indicadores
          .filter((ind) => !ind.nivel)
          .map((ind) => ({
            id: ind.id,
            area: ind.area?.trim() || 'Indicador',
            descripcion: ind.descripcion ?? '',
            isExtra: extraIds.has(ind.id),
          }));
      }

      const sinIndicadores = totalIndicators === 0;
      const hasMissing = missingIndicators.length > 0;
      const isComplete = !sinIndicadores && !hasMissing;

      if (isComplete) {
        completeCount += 1;
        gradeStats.completeStudents += 1;
      } else {
        gradeStats.pendingStudents += 1;
        if (sinIndicadores) {
          withoutIndicatorsCount += 1;
        }
        if (hasMissing) {
          pendingWithMissingCount += 1;
          totalMissingEvaluations += missingIndicators.length;
          gradeStats.missingEvaluations += missingIndicators.length;
        }
        pendingItems.push({
          estudiante: est,
          totalIndicators,
          completedIndicators: Math.max(0, totalIndicators - missingIndicators.length),
          missingIndicators,
          sinIndicadores,
        });
      }

      gradeMap.set(est.grado, gradeStats);
    }

    const gradeBreakdown = GRADOS_ESCOLARES.map((g) => gradeMap.get(g)).filter(
      (entry): entry is NonNullable<typeof entry> => Boolean(entry)
    );

    return {
      isExtraRole,
      totalStudents: scopedStudents.length,
      completeCount,
      pendingCount: pendingItems.length,
      pendingWithMissingCount,
      withoutIndicatorsCount,
      totalMissingEvaluations,
      pendingItems,
      gradeBreakdown,
    };
  }, [
    boletas,
    estudiantes,
    extraEvaluaciones,
    extraIndicadoresBanco,
    indicadoresOrdenPorEstudiante,
    indicadoresOrdenPorGrado,
    session,
  ]);

  const filteredPending = useMemo(() => {
    const queryNorm = normalizeSearchText(searchQuery);
    return analysis.pendingItems.filter((item) => {
      if (selectedGrado !== 'ALL' && item.estudiante.grado !== selectedGrado) {
        return false;
      }
      if (!queryNorm) return true;
      const haystack = normalizeSearchText(
        [
          item.estudiante.apellidos,
          item.estudiante.nombres,
          item.estudiante.grado,
          item.estudiante.cedulaEscolar ?? '',
          ...item.missingIndicators.map((m) => `${m.area} ${m.descripcion}`),
        ].join(' ')
      );
      return queryNorm.split(' ').filter(Boolean).every((tok) => haystack.includes(tok));
    });
  }, [analysis.pendingItems, searchQuery, selectedGrado]);

  if (!isOpen) return null;

  const currentLabel = LAPSO_SHORT_LABELS[currentLapso];
  const targetLabel = LAPSO_SHORT_LABELS[targetLapso];
  const allDone = analysis.pendingCount === 0 && analysis.totalStudents > 0;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lapso-switch-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/90 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                <ClipboardList className="h-3.5 w-3.5" />
                {currentLabel}
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
              <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
                {targetIsClosed ? (
                  <Lock className="h-3 w-3 text-amber-300" />
                ) : (
                  <Unlock className="h-3 w-3 text-emerald-300" />
                )}
                {targetLabel}
              </span>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                  targetIsClosed
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {targetIsClosed ? 'Cerrado · Solo lectura' : 'Abierto'}
              </span>
            </div>
            <h2
              id="lapso-switch-modal-title"
              className="mt-2 text-lg font-bold text-slate-900"
            >
              ¿Confirmar cambio de {currentLabel} a {targetLabel}?
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {analysis.isExtraRole && session?.materiaExtraacademica
                ? `Revisión de evaluaciones pendientes en ${session.materiaExtraacademica} antes de salir del ${currentLabel}.`
                : `Revisión de evaluaciones pendientes en el ${currentLabel} antes de cambiar de lapso.`}
            </p>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar confirmación"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Status Banner */}
          {analysis.totalStudents === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
              No hay estudiantes registrados en tu alcance actual para el {currentLabel}. Puedes cambiar al {targetLabel} sin pendientes.
            </div>
          ) : allDone ? (
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="text-sm font-bold">
                  ¡Evaluaciones completas en el {currentLabel}!
                </p>
                <p className="mt-0.5 text-xs text-emerald-800">
                  Los {analysis.totalStudents} estudiantes tienen todas sus evaluaciones asignadas al día. Tus datos del {currentLabel} se conservarán intactos.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-950">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="text-xs leading-relaxed">
                <p className="text-sm font-bold text-amber-900">
                  Faltan evaluaciones por completar en el {currentLabel}
                </p>
                <p className="mt-0.5 text-amber-900">
                  Hay{' '}
                  <span className="font-bold">
                    {analysis.pendingCount}{' '}
                    {analysis.pendingCount === 1 ? 'estudiante' : 'estudiantes'}
                  </span>{' '}
                  con pendientes (
                  <span className="font-bold">
                    {analysis.totalMissingEvaluations}{' '}
                    {analysis.totalMissingEvaluations === 1
                      ? 'evaluación sin calificar'
                      : 'evaluaciones sin calificar'}
                  </span>
                  {analysis.withoutIndicatorsCount > 0
                    ? ` y ${analysis.withoutIndicatorsCount} sin indicadores configurados`
                    : ''}
                  ). Cambiar al {targetLabel} no borrará el trabajo actual, pero conviene revisar este listado antes de continuar.
                </p>
              </div>
            </div>
          )}

          {/* Summary KPIs */}
          {analysis.totalStudents > 0 && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  Evaluados 100%
                </div>
                <div className="mt-0.5 text-lg font-extrabold text-emerald-700">
                  {analysis.completeCount}
                  <span className="ml-1 text-xs font-semibold text-slate-400">
                    / {analysis.totalStudents}
                  </span>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  Con pendientes
                </div>
                <div
                  className={`mt-0.5 text-lg font-extrabold ${
                    analysis.pendingCount > 0 ? 'text-amber-700' : 'text-slate-700'
                  }`}
                >
                  {analysis.pendingCount}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  Evaluaciones faltantes
                </div>
                <div
                  className={`mt-0.5 text-lg font-extrabold ${
                    analysis.totalMissingEvaluations > 0
                      ? 'text-rose-700'
                      : 'text-slate-700'
                  }`}
                >
                  {analysis.totalMissingEvaluations}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  Sin indicadores
                </div>
                <div className="mt-0.5 text-lg font-extrabold text-slate-700">
                  {analysis.withoutIndicatorsCount}
                </div>
              </div>
            </div>
          )}

          {/* Pending Detail List */}
          {analysis.pendingCount > 0 && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              {/* Grade filter chips */}
              {analysis.gradeBreakdown.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedGrado('ALL')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      selectedGrado === 'ALL'
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Todos los pendientes ({analysis.pendingCount})
                  </button>
                  {analysis.gradeBreakdown
                    .filter((g) => g.pendingStudents > 0)
                    .map((g) => (
                      <button
                        key={g.grado}
                        type="button"
                        onClick={() => setSelectedGrado(g.grado)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                          selectedGrado === g.grado
                            ? 'bg-amber-600 text-white'
                            : 'border border-amber-200 bg-white text-amber-800 hover:bg-amber-50'
                        }`}
                      >
                        {g.grado} ({g.pendingStudents})
                      </button>
                    ))}
                </div>
              )}

              {/* Search */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrar por estudiante, grado o indicador faltante..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              {/* Scrollable students list */}
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {filteredPending.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-xs text-slate-500">
                    No hay estudiantes pendientes que coincidan con el filtro actual.
                  </div>
                ) : (
                  filteredPending.map((item) => {
                    const est = item.estudiante;
                    const isExpanded = Boolean(expandedStudents[est.id]);
                    const visibleMissing = isExpanded
                      ? item.missingIndicators
                      : item.missingIndicators.slice(0, 4);
                    const hiddenCount = Math.max(
                      0,
                      item.missingIndicators.length - visibleMissing.length
                    );

                    return (
                      <div
                        key={est.id}
                        className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-slate-900">
                                {est.apellidos} {est.nombres}
                              </span>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                {est.grado} · Sec. {est.seccion ?? 'A'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {item.sinIndicadores ? (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                                Sin indicadores configurados
                              </span>
                            ) : (
                              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                                Faltan {item.missingIndicators.length} de{' '}
                                {item.totalIndicators}
                              </span>
                            )}
                            {onGoToStudent && (
                              <button
                                type="button"
                                onClick={() => {
                                  onCancel();
                                  onGoToStudent(est);
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-100"
                              >
                                Ir a evaluar
                                <ExternalLink className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        {item.sinIndicadores ? (
                          <p className="mt-1.5 text-[11px] text-slate-500">
                            Este estudiante todavía no tiene indicadores asignados para evaluar en el {currentLabel}.
                          </p>
                        ) : (
                          <ul className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                            {visibleMissing.map((ind) => (
                              <li
                                key={ind.id}
                                className="flex items-start gap-1.5 text-[11px] text-slate-700"
                              >
                                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                                <span className="min-w-0">
                                  <span className="font-bold text-slate-800">
                                    [{ind.area}]
                                  </span>{' '}
                                  {ind.isExtra && (
                                    <span className="mr-1 rounded bg-violet-100 px-1 py-0.5 text-[10px] font-bold text-violet-700">
                                      Extraacadémica
                                    </span>
                                  )}
                                  <span className="text-slate-600">
                                    {ind.descripcion || 'Indicador sin descripción'}
                                  </span>
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {item.missingIndicators.length > 4 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedStudents((prev) => ({
                                ...prev,
                                [est.id]: !isExpanded,
                              }))
                            }
                            className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline"
                          >
                            {isExpanded ? (
                              <>
                                Ver menos
                                <ChevronUp className="h-3 w-3" />
                              </>
                            ) : (
                              <>
                                Mostrar {hiddenCount} indicadores más
                                <ChevronDown className="h-3 w-3" />
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
          >
            Cancelar y seguir en {currentLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800"
          >
            {targetIsClosed
              ? `Confirmar y ver ${targetLabel}`
              : `Confirmar y cambiar a ${targetLabel}`}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
