import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Edit3,
  LayoutGrid,
  Maximize2,
  Printer,
  Search,
  X,
} from 'lucide-react';
import {
  BoletaInforme,
  ConfiguracionPlantel,
  Estudiante,
  ExtraacademicaEvaluacionesMap,
  ExtraacademicaIndicadoresBanco,
  GradoEscolar,
  Maestra,
  UserSession,
  getMaestraGrados,
  matchesStudentGlobalSearch,
} from '../types/school';
import { TemplateDocument } from '../types/template';
import { buildBoletaWithExtraacademica } from '../utils/boletaMapper';
import { downloadBoletaPdf } from '../utils/clientPdfRenderer';
import { BoletaOverflowInfo, BoletaPreviewSheet } from './BoletaPreviewSheet';

interface TodasLasBoletasViewProps {
  session: UserSession;
  plantel: ConfiguracionPlantel;
  maestras: Maestra[];
  estudiantes: Estudiante[];
  boletas: BoletaInforme[];
  activeTemplate: TemplateDocument;
  extraIndicadoresBanco: ExtraacademicaIndicadoresBanco;
  extraEvaluaciones: ExtraacademicaEvaluacionesMap;
  indicadoresOrdenPorGrado: Partial<Record<GradoEscolar, string[]>>;
  indicadoresOrdenPorEstudiante: Record<string, string[]>;
  availableGrados: GradoEscolar[];
  canFilterAcrossGrades: boolean;
  gradeFilter: 'Todos' | GradoEscolar;
  onChangeGradeFilter: (next: 'Todos' | GradoEscolar) => void;
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  onEditStudentBoleta: (studentId: string) => void;
  onOpenVerificarEvaluacion: (grado: 'Todos' | GradoEscolar) => void;
  onOpenBatchDownloadModal: () => void;
}

const PAGE_SIZE = 18;

export const TodasLasBoletasView: React.FC<TodasLasBoletasViewProps> = ({
  session,
  plantel,
  maestras,
  estudiantes,
  boletas,
  activeTemplate,
  extraIndicadoresBanco,
  extraEvaluaciones,
  indicadoresOrdenPorGrado,
  indicadoresOrdenPorEstudiante,
  availableGrados,
  canFilterAcrossGrades,
  gradeFilter,
  onChangeGradeFilter,
  searchQuery,
  onChangeSearchQuery,
  onEditStudentBoleta,
  onOpenVerificarEvaluacion,
  onOpenBatchDownloadModal,
}) => {
  const [statusFilter, setStatusFilter] = useState<
    'todas' | 'completas' | 'pendientes' | 'exceden'
  >('todas');
  const [columnsMode, setColumnsMode] = useState<'3' | '2' | '1'>('2');
  const [pageIndex, setPageIndex] = useState(0);
  const [overflowByStudent, setOverflowByStudent] = useState<
    Record<string, BoletaOverflowInfo>
  >({});
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);

  const boletaByStudentId = useMemo(
    () => new Map(boletas.map((b) => [b.estudianteId, b])),
    [boletas]
  );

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

  const enrichedEntries = useMemo(() => {
    const byGrade =
      canFilterAcrossGrades && gradeFilter !== 'Todos'
        ? estudiantes.filter((e) => e.grado === gradeFilter)
        : estudiantes;

    const bySearch = !searchQuery.trim()
      ? byGrade
      : byGrade.filter((e) =>
          matchesStudentGlobalSearch(e, boletaByStudentId.get(e.id), searchQuery)
        );

    return bySearch
      .map((estudiante) => {
        const rawBoleta = boletaByStudentId.get(estudiante.id);
        if (!rawBoleta) return null;
        const boleta = buildBoletaWithExtraacademica(
          rawBoleta,
          extraIndicadoresBanco,
          extraEvaluaciones,
          indicadoresOrdenPorGrado,
          indicadoresOrdenPorEstudiante
        );
        const totalInd = boleta.indicadores.length;
        const evalInd = boleta.indicadores.filter((i) => Boolean(i.nivel)).length;
        const isComplete = totalInd > 0 && evalInd === totalInd;
        const isPending = totalInd > 0 && evalInd < totalInd;
        const overflow = overflowByStudent[estudiante.id];
        return {
          estudiante,
          boleta,
          totalInd,
          evalInd,
          isComplete,
          isPending,
          isOverflowing: Boolean(overflow?.isOverflowing),
          excessMm: overflow?.excessMm ?? 0,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [
    canFilterAcrossGrades,
    gradeFilter,
    estudiantes,
    searchQuery,
    boletaByStudentId,
    extraIndicadoresBanco,
    extraEvaluaciones,
    indicadoresOrdenPorGrado,
    indicadoresOrdenPorEstudiante,
    overflowByStudent,
  ]);

  const counts = useMemo(() => {
    let completas = 0;
    let pendientes = 0;
    let exceden = 0;
    for (const item of enrichedEntries) {
      if (item.isComplete) completas += 1;
      if (item.isPending) pendientes += 1;
      if (item.isOverflowing) exceden += 1;
    }
    return {
      total: enrichedEntries.length,
      completas,
      pendientes,
      exceden,
    };
  }, [enrichedEntries]);

  const visibleEntries = useMemo(() => {
    return enrichedEntries.filter((item) => {
      if (statusFilter === 'completas') return item.isComplete;
      if (statusFilter === 'pendientes') return item.isPending;
      if (statusFilter === 'exceden') return item.isOverflowing;
      return true;
    });
  }, [enrichedEntries, statusFilter]);

  useEffect(() => {
    setPageIndex(0);
  }, [gradeFilter, searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(visibleEntries.length / PAGE_SIZE));
  const safePageIndex = Math.min(pageIndex, totalPages - 1);
  const pagedEntries = useMemo(() => {
    const start = safePageIndex * PAGE_SIZE;
    return visibleEntries.slice(start, start + PAGE_SIZE);
  }, [visibleEntries, safePageIndex]);

  const handleReportOverflow = useCallback(
    (studentId: string, info: BoletaOverflowInfo) => {
      setOverflowByStudent((prev) => {
        const cur = prev[studentId];
        if (
          cur &&
          cur.isOverflowing === info.isOverflowing &&
          cur.excessMm === info.excessMm &&
          cur.contentBottomMm === info.contentBottomMm
        ) {
          return prev;
        }
        return { ...prev, [studentId]: info };
      });
    },
    []
  );

  const expandedEntry = useMemo(
    () =>
      expandedStudentId
        ? enrichedEntries.find((e) => e.estudiante.id === expandedStudentId) ??
          null
        : null,
    [expandedStudentId, enrichedEntries]
  );

  const targetVerifyGrade: 'Todos' | GradoEscolar =
    canFilterAcrossGrades && gradeFilter === 'Todos'
      ? 'Todos'
      : canFilterAcrossGrades && gradeFilter !== 'Todos'
        ? gradeFilter
        : visibleEntries[0]?.estudiante.grado ??
          session.grado ??
          availableGrados[0] ??
          '1er Grado';

  const cardZoom =
    columnsMode === '3' ? 0.38 : columnsMode === '2' ? 0.5 : 0.72;
  const gridClassName =
    columnsMode === '3'
      ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
      : columnsMode === '2'
        ? 'grid-cols-1 xl:grid-cols-2'
        : 'grid-cols-1 max-w-4xl mx-auto';

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 overflow-hidden">
      {/* Barra superior de Todas las boletas */}
      <div className="bg-white border-b border-slate-200 px-3 sm:px-6 py-3 space-y-3 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
              <LayoutGrid className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-slate-900">
                Todas las boletas
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500">
                Vista general previsualizada ·{' '}
                <span className="tabular-nums font-medium text-slate-700">
                  {counts.total} boleta{counts.total === 1 ? '' : 's'}
                </span>
                {' · '}
                <span className="tabular-nums text-green-700 font-medium">
                  {counts.completas} completas
                </span>
                {' · '}
                <span className="tabular-nums text-amber-700 font-medium">
                  {counts.pendientes} pendientes
                </span>
                {counts.exceden > 0 && (
                  <>
                    {' · '}
                    <span className="tabular-nums text-red-700 font-semibold">
                      {counts.exceden} exceden 1 hoja
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <button
              type="button"
              onClick={() => onOpenVerificarEvaluacion(targetVerifyGrade)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer max-w-full text-center leading-snug"
            >
              <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Verificar evaluación</span>
            </button>

            <button
              type="button"
              disabled={estudiantes.length === 0}
              onClick={onOpenBatchDownloadModal}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-45 rounded-lg transition-colors cursor-pointer max-w-full text-center leading-snug"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Descargar por grado / todas</span>
            </button>
          </div>
        </div>

        {/* Filtros de grado, búsqueda, estado y tamaño */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
            {canFilterAcrossGrades && (
              <select
                value={gradeFilter}
                onChange={(e) =>
                  onChangeGradeFilter(e.target.value as 'Todos' | GradoEscolar)
                }
                aria-label="Filtrar boletas por grado"
                className="px-2.5 py-1.5 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer"
              >
                <option value="Todos">Todos los grados</option>
                {availableGrados.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            )}

            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onChangeSearchQuery(e.target.value)}
                placeholder="Buscar estudiante, cédula o representante..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setStatusFilter('todas')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                  statusFilter === 'todas'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Todas ({counts.total})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('completas')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                  statusFilter === 'completas'
                    ? 'bg-white text-green-800 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Evaluadas ({counts.completas})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('pendientes')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                  statusFilter === 'pendientes'
                    ? 'bg-white text-amber-800 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pendientes ({counts.pendientes})
              </button>
              {counts.exceden > 0 && (
                <button
                  type="button"
                  onClick={() => setStatusFilter('exceden')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                    statusFilter === 'exceden'
                      ? 'bg-white text-red-700 shadow-2xs'
                      : 'text-red-700 hover:bg-red-50'
                  }`}
                >
                  Exceden 1 hoja ({counts.exceden})
                </button>
              )}
            </div>
          </div>

          <div
            className="hidden md:inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg shrink-0"
            role="group"
            aria-label="Tamaño de vista previa"
          >
            <button
              type="button"
              onClick={() => setColumnsMode('3')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                columnsMode === '3'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              3 col
            </button>
            <button
              type="button"
              onClick={() => setColumnsMode('2')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                columnsMode === '2'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              2 col
            </button>
            <button
              type="button"
              onClick={() => setColumnsMode('1')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                columnsMode === '1'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              1 col
            </button>
          </div>
        </div>

        {downloadFeedback && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-3 py-1.5 rounded-lg text-xs font-medium">
            {downloadFeedback}
          </div>
        )}
      </div>

      {/* Grilla de boletas previsualizadas */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-6">
        {pagedEntries.length === 0 ? (
          <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2 mt-6">
            <p className="text-sm font-bold text-slate-900">
              No hay boletas para mostrar con este filtro.
            </p>
            <p className="text-xs text-slate-500">
              Ajusta el grado seleccionado, limpia el buscador o cambia el filtro de estado.
            </p>
          </div>
        ) : (
          <div className="max-w-7xl mx-auto space-y-5">
            <div className={`grid gap-4 sm:gap-5 ${gridClassName}`}>
              {pagedEntries.map((item) => {
                const { estudiante, boleta, totalInd, evalInd, isComplete, isOverflowing, excessMm } =
                  item;
                const maestraLabel =
                  boleta.docenteNombre ||
                  (maestrasByGrado.get(estudiante.grado) ?? []).join(', ') ||
                  'Sin maestra';

                return (
                  <article
                    key={estudiante.id}
                    className={`bg-white border rounded-xl overflow-hidden flex flex-col ${
                      isOverflowing ? 'border-red-300' : 'border-slate-200'
                    }`}
                  >
                    {/* Cabecera de la tarjeta */}
                    <div className="px-4 py-3 border-b border-slate-200 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="text-sm font-bold text-slate-900 truncate">
                            {estudiante.nombres} {estudiante.apellidos}
                          </h2>
                          <p className="text-[11px] text-slate-500 truncate">
                            {estudiante.grado} · Sec. “{estudiante.seccion ?? 'A'}” ·{' '}
                            {estudiante.tipoCedula ?? 'C.E.'}{' '}
                            {estudiante.cedulaEscolar || 'S/N'}
                          </p>
                        </div>

                        <div className="shrink-0 text-right">
                          {totalInd === 0 ? (
                            <span className="text-[11px] font-medium text-slate-400">
                              Sin ind.
                            </span>
                          ) : isComplete ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-700 tabular-nums">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {evalInd}/{totalInd}
                              </span>
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-amber-700 tabular-nums">
                              {evalInd}/{totalInd} eval.
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="truncate">Maestra: {maestraLabel}</span>
                        {isOverflowing && (
                          <span className="inline-flex items-center gap-1 font-semibold text-red-700 tabular-nums">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>+{excessMm.toFixed(1)} mm sobre 1 hoja</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Previsualización real en miniatura */}
                    <div
                      onClick={() => setExpandedStudentId(estudiante.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setExpandedStudentId(estudiante.id);
                        }
                      }}
                      title="Haz clic para ampliar esta boleta"
                      className="drafting-desk-bg p-3 sm:p-4 max-h-[430px] overflow-hidden cursor-pointer hover:brightness-[0.99] transition"
                    >
                      <BoletaPreviewSheet
                        template={activeTemplate}
                        plantel={plantel}
                        estudiante={estudiante}
                        boleta={boleta}
                        zoom={cardZoom}
                        onOverflowChange={(info) =>
                          handleReportOverflow(estudiante.id, info)
                        }
                      />
                    </div>

                    {/* Acciones rápidas */}
                    <div className="px-3.5 py-2.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedStudentId(estudiante.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>Ampliar</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const filename = downloadBoletaPdf(
                              activeTemplate,
                              plantel,
                              estudiante,
                              boleta
                            );
                            setDownloadFeedback(`PDF descargado: ${filename}`);
                            window.setTimeout(() => setDownloadFeedback(null), 2600);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditStudentBoleta(estudiante.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Evaluar</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-600 tabular-nums">
                  Página {safePageIndex + 1} de {totalPages} · Mostrando{' '}
                  {safePageIndex * PAGE_SIZE + 1}–
                  {Math.min((safePageIndex + 1) * PAGE_SIZE, visibleEntries.length)} de{' '}
                  {visibleEntries.length} boletas
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePageIndex === 0}
                    onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 rounded-lg cursor-pointer"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    disabled={safePageIndex >= totalPages - 1}
                    onClick={() =>
                      setPageIndex((p) => Math.min(totalPages - 1, p + 1))
                    }
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-45 rounded-lg cursor-pointer"
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal ampliado de una boleta */}
      {expandedEntry && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-[1px] z-50 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setExpandedStudentId(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Boleta de {expandedEntry.estudiante.nombres}{' '}
                  {expandedEntry.estudiante.apellidos}
                </h3>
                <p className="text-xs text-slate-500">
                  {expandedEntry.estudiante.grado} · Sec. “
                  {expandedEntry.estudiante.seccion ?? 'A'}” ·{' '}
                  <span className="tabular-nums">
                    {expandedEntry.evalInd}/{expandedEntry.totalInd} indicadores evaluados
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onEditStudentBoleta(expandedEntry.estudiante.id);
                    setExpandedStudentId(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Ir a evaluar</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBoletaPdf(
                      activeTemplate,
                      plantel,
                      expandedEntry.estudiante,
                      expandedEntry.boleta
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedStudentId(null)}
                  aria-label="Cerrar vista ampliada"
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto drafting-desk-bg p-4 sm:p-6">
              <BoletaPreviewSheet
                template={activeTemplate}
                plantel={plantel}
                estudiante={expandedEntry.estudiante}
                boleta={expandedEntry.boleta}
                zoom={0.85}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
