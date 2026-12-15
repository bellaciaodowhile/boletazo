import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Lock,
  MessageSquareWarning,
  Search,
} from 'lucide-react';
import {
  ExtraacademicaIndicadoresBanco,
  GRADOS_ESCOLARES,
  GradoEscolar,
  IndicadorBase,
  MATERIAS_EXTRAACADEMICAS,
  Maestra,
  MateriaExtraacademica,
  NumeroLapso,
  ProfesorExtraacademica,
  RevisionSupervisorIndicador,
  UserSession,
  getLapsoLabel,
  getMaestraGrados,
  hasAdminAccess,
  isInicialNivel,
  normalizeSearchText,
} from '../types/school';
import { buildUnifiedGradeIndicators } from '../utils/boletaMapper';
import { IndicatorSupervisorReviewBox } from './IndicatorSupervisorReviewBox';
import type { UnsavedModuleChanges } from './UnsavedNavigationModal';

interface RevisionIndicadoresViewProps {
  session: UserSession;
  maestras: Maestra[];
  profesoresExtraacademica?: ProfesorExtraacademica[];
  gradeIndicatorsBank: Partial<Record<GradoEscolar, IndicadorBase[]>>;
  extraIndicadoresBanco?: ExtraacademicaIndicadoresBanco;
  indicadoresOrdenPorGrado?: Partial<Record<GradoEscolar, string[]>>;
  activeLapso: NumeroLapso;
  isReadOnlyLapso: boolean;
  initialOpenGrado?: GradoEscolar | null;
  onSaveIndicatorSupervisorReview?: (params: {
    scope: 'grade' | 'extra';
    grado: GradoEscolar;
    indicatorId: string;
    materia?: MateriaExtraacademica;
    revision: RevisionSupervisorIndicador;
  }) => Promise<void>;
  onUseCorrectionAsIndicator?: (params: {
    scope: 'grade' | 'extra';
    grado: GradoEscolar;
    indicatorId: string;
    materia?: MateriaExtraacademica;
    correctedText: string;
  }) => Promise<void>;
  onReportUnsavedChanges?: (state: UnsavedModuleChanges | null) => void;
  onGuardUnsavedAction?: (targetLabel: string, proceed: () => void) => void;
}

export const RevisionIndicadoresView: React.FC<RevisionIndicadoresViewProps> = ({
  session,
  maestras,
  profesoresExtraacademica = [],
  gradeIndicatorsBank,
  extraIndicadoresBanco = {},
  indicadoresOrdenPorGrado = {},
  activeLapso,
  isReadOnlyLapso,
  initialOpenGrado = null,
  onSaveIndicatorSupervisorReview,
  onUseCorrectionAsIndicator,
  onReportUnsavedChanges,
  onGuardUnsavedAction,
}) => {
  const isAdmin = hasAdminAccess(session);

  // Acordeón exclusivo: abrir un grado cierra automáticamente cualquier otro
  const [openGrado, setOpenGrado] = useState<GradoEscolar | null>(
    initialOpenGrado ?? null
  );

  useEffect(() => {
    if (initialOpenGrado) {
      setDirtyIndicatorIds({});
      setOpenGrado(initialOpenGrado);
    }
  }, [initialOpenGrado]);
  const [areaFilter, setAreaFilter] = useState<
    'todas' | 'aula' | MateriaExtraacademica
  >('todas');
  const [statusFilter, setStatusFilter] = useState<
    'todos' | 'con_recomendacion' | 'sin_recomendacion'
  >('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [dirtyIndicatorIds, setDirtyIndicatorIds] = useState<
    Record<string, boolean>
  >({});
  const [resetSeed, setResetSeed] = useState(0);

  const handleDirtyChange = useCallback(
    (indicatorId: string, isDirty: boolean) => {
      setDirtyIndicatorIds((prev) => {
        const exists = Boolean(prev[indicatorId]);
        if (exists === isDirty) return prev;
        const next = { ...prev };
        if (isDirty) {
          next[indicatorId] = true;
        } else {
          delete next[indicatorId];
        }
        return next;
      });
    },
    []
  );

  const dirtyCount = Object.keys(dirtyIndicatorIds).length;

  useEffect(() => {
    if (!onReportUnsavedChanges) return;
    if (dirtyCount === 0) {
      onReportUnsavedChanges(null);
      return;
    }
    onReportUnsavedChanges({
      moduleLabel: 'Revisión de indicadores',
      items: [
        `${dirtyCount} recomendación(es) escrita(s) sin guardar${
          openGrado ? ` en ${openGrado}` : ''
        }`,
      ],
      onDiscard: () => {
        setDirtyIndicatorIds({});
        setResetSeed((v) => v + 1);
      },
    });
  }, [dirtyCount, openGrado, onReportUnsavedChanges]);

  useEffect(() => {
    return () => {
      onReportUnsavedChanges?.(null);
    };
  }, [onReportUnsavedChanges]);

  const maestrasByGrado = useMemo(() => {
    const map = new Map<GradoEscolar, string[]>();
    for (const m of maestras) {
      if (!m.activa) continue;
      for (const g of getMaestraGrados(m)) {
        const list = map.get(g) ?? [];
        if (!list.includes(m.nombre)) list.push(m.nombre);
        map.set(g, list);
      }
    }
    return map;
  }, [maestras]);

  const extraTeachersByMateria = useMemo(() => {
    const map = new Map<MateriaExtraacademica, string[]>();
    for (const mat of MATERIAS_EXTRAACADEMICAS) {
      map.set(
        mat,
        profesoresExtraacademica
          .filter((p) => p.activa && p.materia === mat)
          .map((p) => p.nombre)
      );
    }
    return map;
  }, [profesoresExtraacademica]);

  const normalizedQuery = normalizeSearchText(searchQuery);

  const gradeSections = useMemo(() => {
    return GRADOS_ESCOLARES.map((grado) => {
      const unified = buildUnifiedGradeIndicators(
        grado,
        gradeIndicatorsBank[grado] ?? [],
        extraIndicadoresBanco,
        indicadoresOrdenPorGrado[grado]
      );

      const totalCount = unified.length;
      const reviewedCount = unified.filter((entry) =>
        Boolean(entry.indicator.revisionSupervisor?.recomendacion?.trim())
      ).length;

      const filtered = unified
        .map((entry, idx) => ({ entry, number: idx + 1 }))
        .filter(({ entry }) => {
          if (areaFilter === 'aula' && entry.kind !== 'grade') return false;
          if (
            areaFilter !== 'todas' &&
            areaFilter !== 'aula' &&
            (entry.kind !== 'extra' || entry.materia !== areaFilter)
          ) {
            return false;
          }

          const hasRec = Boolean(
            entry.indicator.revisionSupervisor?.recomendacion?.trim()
          );
          if (statusFilter === 'con_recomendacion' && !hasRec) return false;
          if (statusFilter === 'sin_recomendacion' && hasRec) return false;

          if (normalizedQuery) {
            const areaText =
              entry.kind === 'extra'
                ? `extraacademica ${entry.materia ?? ''}`
                : entry.indicator.area || 'general';
            const recText =
              entry.indicator.revisionSupervisor?.recomendacion ?? '';
            const corpus = normalizeSearchText(
              `${grado} ${areaText} ${entry.indicator.descripcion} ${recText}`
            );
            if (!corpus.includes(normalizedQuery)) return false;
          }

          return true;
        });

      return {
        grado,
        teachers: maestrasByGrado.get(grado) ?? [],
        totalCount,
        reviewedCount,
        filtered,
      };
    });
  }, [
    gradeIndicatorsBank,
    extraIndicadoresBanco,
    indicadoresOrdenPorGrado,
    maestrasByGrado,
    areaFilter,
    statusFilter,
    normalizedQuery,
  ]);

  const globalTotals = useMemo(() => {
    let total = 0;
    let conRecomendacion = 0;
    let visibles = 0;
    for (const sec of gradeSections) {
      total += sec.totalCount;
      conRecomendacion += sec.reviewedCount;
      visibles += sec.filtered.length;
    }
    return { total, conRecomendacion, visibles };
  }, [gradeSections]);

  const handleToggleGrado = (grado: GradoEscolar) => {
    const nextGrado = openGrado === grado ? null : grado;
    const performSwitch = () => {
      setDirtyIndicatorIds({});
      setOpenGrado(nextGrado);
    };

    if (dirtyCount > 0 && onGuardUnsavedAction) {
      onGuardUnsavedAction(
        nextGrado ? `Revisión de ${nextGrado}` : `Cerrar ${grado}`,
        performSwitch
      );
      return;
    }
    performSwitch();
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-3 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-4">
        {/* Cabecera clara de Revisión de indicadores */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <span className="w-9 h-9 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <h1 className="text-sm sm:text-base font-bold text-slate-900">
                  Revisión de indicadores
                </h1>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Haz clic en un grado para revisar sus indicadores, su área y redactar recomendaciones. Al abrir un grado, se cierra el anterior automáticamente.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
              <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-semibold tabular-nums">
                {getLapsoLabel(activeLapso)}
              </span>
              <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-800 border border-blue-200 font-semibold tabular-nums">
                {globalTotals.total} indicador{globalTotals.total === 1 ? '' : 'es'}
              </span>
              {globalTotals.conRecomendacion > 0 && (
                <span className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-semibold tabular-nums">
                  {globalTotals.conRecomendacion} con recomendación
                </span>
              )}
            </div>
          </div>

          {isReadOnlyLapso && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950">
              <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>
                Este lapso está cerrado en modo solo lectura. Las recomendaciones no pueden modificarse.
              </span>
            </div>
          )}

          {/* Barra simple de búsqueda y filtros */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por indicador, área o recomendación..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600"
              />
            </div>

            <select
              aria-label="Filtrar por área"
              value={areaFilter}
              onChange={(e) =>
                setAreaFilter(
                  e.target.value as 'todas' | 'aula' | MateriaExtraacademica
                )
              }
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              <option value="todas">Todas las áreas</option>
              <option value="aula">Solo áreas de aula</option>
              {MATERIAS_EXTRAACADEMICAS.map((mat) => (
                <option key={mat} value={mat}>
                  Extraacadémica · {mat}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar por estado de recomendación"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as
                    | 'todos'
                    | 'con_recomendacion'
                    | 'sin_recomendacion'
                )
              }
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              <option value="todos">Todos los indicadores</option>
              <option value="con_recomendacion">Con recomendación</option>
              <option value="sin_recomendacion">Sin recomendación</option>
            </select>
          </div>
        </div>

        {/* Lista de acordeones por grado */}
        <div className="space-y-2.5">
          {gradeSections.map(
            ({ grado, teachers, totalCount, reviewedCount, filtered }) => {
              const isOpen = openGrado === grado;
              const isInicial = isInicialNivel(grado);
              const isFiltering =
                areaFilter !== 'todas' ||
                statusFilter !== 'todos' ||
                normalizedQuery.length > 0;

              return (
                <section
                  key={grado}
                  className={`bg-white border rounded-xl overflow-hidden transition-colors ${
                    isOpen
                      ? 'border-blue-400 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => handleToggleGrado(grado)}
                    className={`w-full px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                      isOpen ? 'bg-blue-50/60' : 'bg-white hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                          isOpen
                            ? 'bg-blue-700 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isOpen ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm font-bold text-slate-900">
                            {grado}
                          </h2>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                              isInicial
                                ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                : 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}
                          >
                            {isInicial ? 'Educación Inicial' : 'Educación Primaria'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                          Docente de aula:{' '}
                          <strong className="font-medium text-slate-700">
                            {teachers.length > 0
                              ? teachers.join(' / ')
                              : 'Sin asignar'}
                          </strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs tabular-nums">
                      <span className="font-semibold text-slate-700">
                        {isFiltering
                          ? `${filtered.length} de ${totalCount}`
                          : `${totalCount}`}{' '}
                        indicador{(isFiltering ? filtered.length : totalCount) === 1 ? '' : 'es'}
                      </span>
                      {reviewedCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded">
                          <MessageSquareWarning className="w-3 h-3 shrink-0" />
                          <span>{reviewedCount} con rec.</span>
                        </span>
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-slate-200 bg-slate-50/50 p-3 sm:p-4 space-y-3">
                      {totalCount === 0 ? (
                        <div className="bg-white border border-dashed border-slate-200 rounded-lg p-6 text-center text-xs text-slate-500">
                          Aún no hay indicadores registrados en {grado}.
                        </div>
                      ) : filtered.length === 0 ? (
                        <div className="bg-white border border-dashed border-slate-200 rounded-lg p-6 text-center space-y-2">
                          <p className="text-xs text-slate-500">
                            Ningún indicador de {grado} coincide con los filtros aplicados.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setAreaFilter('todas');
                              setStatusFilter('todos');
                              setSearchQuery('');
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer"
                          >
                            Limpiar filtros
                          </button>
                        </div>
                      ) : (
                        filtered.map(({ entry, number }) => {
                          const item = entry.indicator;
                          const isExtra = entry.kind === 'extra';
                          const materia = entry.materia;
                          const extraTeachers = materia
                            ? extraTeachersByMateria.get(materia) ?? []
                            : [];
                          const areaLabel = isExtra
                            ? `Extraacadémica · ${materia ?? (item.area || 'Área')}`
                            : item.area?.trim() || 'Sin área';
                          const hasSavedRec = Boolean(
                            item.revisionSupervisor?.recomendacion?.trim()
                          );

                          return (
                            <article
                              key={`${grado}_${entry.kind}_${materia ?? 'grade'}_${item.id}_${resetSeed}`}
                              className={`bg-white border rounded-xl p-4 space-y-3 ${
                                hasSavedRec
                                  ? 'border-amber-200'
                                  : 'border-slate-200'
                              }`}
                            >
                              {/* Encabezado limpio: número y área únicamente */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                                <div className="flex flex-wrap items-center gap-2 min-w-0">
                                  <span className="text-xs font-bold text-slate-900 tabular-nums">
                                    Indicador #{number}
                                  </span>
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border ${
                                      isExtra
                                        ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                        : 'bg-blue-50 text-blue-800 border-blue-200'
                                    }`}
                                  >
                                    Área: {areaLabel}
                                  </span>
                                  {isExtra && extraTeachers.length > 0 && (
                                    <span className="text-[11px] text-slate-500">
                                      (Prof. {extraTeachers.join(', ')})
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Texto claro del indicador */}
                              <p className="text-[13px] text-slate-900 leading-relaxed break-words">
                                {item.descripcion}
                              </p>

                              {/* Campo de recomendación / corrección */}
                              <IndicatorSupervisorReviewBox
                                indicatorId={item.id}
                                indicatorText={item.descripcion}
                                revision={item.revisionSupervisor}
                                sessionRole={session.role}
                                isReadOnly={isReadOnlyLapso}
                                onDirtyChange={handleDirtyChange}
                                onSaveSupervisorReview={
                                  onSaveIndicatorSupervisorReview
                                    ? (revision) =>
                                        void onSaveIndicatorSupervisorReview({
                                          scope: isExtra ? 'extra' : 'grade',
                                          grado,
                                          indicatorId: item.id,
                                          materia,
                                          revision,
                                        })
                                    : undefined
                                }
                                onUseCorrectionAsIndicator={
                                  isAdmin && onUseCorrectionAsIndicator
                                    ? (correctedText) =>
                                        void onUseCorrectionAsIndicator({
                                          scope: isExtra ? 'extra' : 'grade',
                                          grado,
                                          indicatorId: item.id,
                                          materia,
                                          correctedText,
                                        })
                                    : undefined
                                }
                              />
                            </article>
                          );
                        })
                      )}
                    </div>
                  )}
                </section>
              );
            }
          )}
        </div>
      </div>
    </div>
  );
};
