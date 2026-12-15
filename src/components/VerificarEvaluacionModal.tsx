import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Layers,
  ListChecks,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  BoletaInforme,
  Estudiante,
  ExtraacademicaEvaluacionesMap,
  ExtraacademicaIndicadoresBanco,
  GradoEscolar,
  MATERIAS_EXTRAACADEMICAS,
  MateriaExtraacademica,
  UserRole,
  compareEstudiantesByGradoAndName,
  doesIndicatorApplyToStudent,
  normalizeSearchText,
} from '../types/school';
import {
  buildBoletaWithExtraacademica,
  getExtraacademicaIndicadoresForStudent,
  sortByIndicatorOrder,
} from '../utils/boletaMapper';

interface VerificarEvaluacionModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'boleta' | 'extraacademica';
  sessionRole: UserRole;
  extraMateria?: MateriaExtraacademica;
  availableGrados: GradoEscolar[];
  initialGrado: 'Todos' | GradoEscolar;
  estudiantes: Estudiante[];
  boletas?: BoletaInforme[];
  extraIndicadoresBanco?: ExtraacademicaIndicadoresBanco;
  extraEvaluaciones?: ExtraacademicaEvaluacionesMap;
  indicadoresOrdenPorGrado?: Partial<Record<GradoEscolar, string[]>>;
  indicadoresOrdenPorEstudiante?: Record<string, string[]>;
  onSelectStudent: (estudiante: Estudiante) => void;
}

interface PendingIndicatorItem {
  id: string;
  numero: number;
  area: string;
  descripcion: string;
  isExtra: boolean;
}

interface StudentEvalRow {
  estudiante: Estudiante;
  total: number;
  evaluados: number;
  pendientes: PendingIndicatorItem[];
  aulaEvaluados: number;
  aulaTotal: number;
  extraEvaluados: number;
  extraTotal: number;
  scopedEntries: Array<{
    id: string;
    numero: number;
    area: string;
    descripcion: string;
    isExtra: boolean;
    evaluated: boolean;
  }>;
}

interface GradeSummaryRow {
  grado: GradoEscolar;
  totalStudents: number;
  completeCount: number;
  pendingCount: number;
  notStartedCount: number;
  noIndicatorsCount: number;
  totalMarks: number;
  totalPossible: number;
  percent: number;
}

interface IndicatorCoverageRow {
  id: string;
  numero: number;
  area: string;
  descripcion: string;
  isExtra: boolean;
  applicableCount: number;
  evaluatedCount: number;
  missingStudents: Estudiante[];
}

export const VerificarEvaluacionModal: React.FC<VerificarEvaluacionModalProps> = ({
  isOpen,
  onClose,
  mode,
  extraMateria,
  availableGrados,
  initialGrado,
  estudiantes,
  boletas = [],
  extraIndicadoresBanco = {},
  extraEvaluaciones = {},
  indicadoresOrdenPorGrado = {},
  indicadoresOrdenPorEstudiante = {},
  onSelectStudent,
}) => {
  const canViewAllGrades = availableGrados.length > 1;

  const [selectedGrado, setSelectedGrado] = useState<'Todos' | GradoEscolar>(
    initialGrado
  );
  const [viewMode, setViewMode] = useState<'grades' | 'students' | 'indicators'>(
    initialGrado === 'Todos' && canViewAllGrades ? 'grades' : 'students'
  );
  const [scopeFilter, setScopeFilter] = useState<'all' | 'aula' | 'extra'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'complete'>(
    'all'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!isOpen) return;
    const resolved: 'Todos' | GradoEscolar =
      initialGrado === 'Todos' && canViewAllGrades
        ? 'Todos'
        : initialGrado !== 'Todos' && availableGrados.includes(initialGrado)
          ? initialGrado
          : canViewAllGrades
            ? 'Todos'
            : availableGrados[0] ?? '1er Grado';
    setSelectedGrado(resolved);
    setViewMode(resolved === 'Todos' ? 'grades' : 'students');
    setScopeFilter('all');
    setStatusFilter('all');
    setSearchQuery('');
    setExpandedIds(new Set());
  }, [isOpen, initialGrado, availableGrados, canViewAllGrades]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const boletaByStudentId = useMemo(
    () => new Map(boletas.map((b) => [b.estudianteId, b])),
    [boletas]
  );

  const accessibleStudents = useMemo(() => {
    const allowed = new Set(availableGrados);
    return estudiantes
      .filter((e) => allowed.has(e.grado))
      .sort(compareEstudiantesByGradoAndName);
  }, [estudiantes, availableGrados]);

  const hasExtraInScope = useMemo(() => {
    if (mode !== 'boleta') return false;
    const targetGrados =
      selectedGrado === 'Todos' ? availableGrados : [selectedGrado];
    return targetGrados.some((grado) =>
      MATERIAS_EXTRAACADEMICAS.some(
        (mat) => (extraIndicadoresBanco[mat]?.[grado] ?? []).length > 0
      )
    );
  }, [mode, extraIndicadoresBanco, selectedGrado, availableGrados]);

  const allStudentRows = useMemo<StudentEvalRow[]>(() => {
    if (mode === 'extraacademica') {
      const mat: MateriaExtraacademica = extraMateria ?? 'Robótica';
      return accessibleStudents.map((est) => {
        const gradeBank = extraIndicadoresBanco[mat]?.[est.grado] ?? [];
        const applicable = gradeBank.filter((ind) =>
          doesIndicatorApplyToStudent(ind, est.id)
        );
        const evalMap = extraEvaluaciones[est.id] ?? {};
        const pendientes: PendingIndicatorItem[] = [];
        const scopedEntries: StudentEvalRow['scopedEntries'] = [];
        let evaluados = 0;
        applicable.forEach((ind, idx) => {
          const evaluated = Boolean(evalMap[ind.id]);
          const area = ind.area?.trim() || mat;
          scopedEntries.push({
            id: ind.id,
            numero: idx + 1,
            area,
            descripcion: ind.descripcion,
            isExtra: true,
            evaluated,
          });
          if (evaluated) {
            evaluados += 1;
          } else {
            pendientes.push({
              id: ind.id,
              numero: idx + 1,
              area,
              descripcion: ind.descripcion,
              isExtra: true,
            });
          }
        });
        return {
          estudiante: est,
          total: applicable.length,
          evaluados,
          pendientes,
          aulaEvaluados: 0,
          aulaTotal: 0,
          extraEvaluados: evaluados,
          extraTotal: applicable.length,
          scopedEntries,
        };
      });
    }

    return accessibleStudents.map((est) => {
      const baseBoleta = boletaByStudentId.get(est.id);
      if (!baseBoleta) {
        return {
          estudiante: est,
          total: 0,
          evaluados: 0,
          pendientes: [],
          aulaEvaluados: 0,
          aulaTotal: 0,
          extraEvaluados: 0,
          extraTotal: 0,
          scopedEntries: [],
        };
      }

      const aulaIds = new Set(baseBoleta.indicadores.map((i) => i.id));
      const extraList = getExtraacademicaIndicadoresForStudent(
        est.id,
        est.grado,
        extraIndicadoresBanco,
        extraEvaluaciones
      ).filter((i) => !aulaIds.has(i.id));
      const extraIdSet = new Set(extraList.map((i) => i.id));

      const fullBoleta = buildBoletaWithExtraacademica(
        baseBoleta,
        extraIndicadoresBanco,
        extraEvaluaciones,
        indicadoresOrdenPorGrado,
        indicadoresOrdenPorEstudiante
      );

      const aulaTotal = baseBoleta.indicadores.length;
      const aulaEvaluados = baseBoleta.indicadores.filter((i) =>
        Boolean(i.nivel)
      ).length;
      const extraTotal = extraList.length;
      const extraEvaluados = extraList.filter((i) => Boolean(i.nivel)).length;

      const scopedIndicators = fullBoleta.indicadores
        .map((ind, idx) => ({
          ind,
          numero: idx + 1,
          isExtra: extraIdSet.has(ind.id),
        }))
        .filter((entry) => {
          if (scopeFilter === 'aula') return !entry.isExtra;
          if (scopeFilter === 'extra') return entry.isExtra;
          return true;
        });

      const pendientes: PendingIndicatorItem[] = [];
      const scopedEntries: StudentEvalRow['scopedEntries'] = [];
      let evaluados = 0;

      for (const entry of scopedIndicators) {
        const evaluated = Boolean(entry.ind.nivel);
        const area =
          entry.ind.area || (entry.isExtra ? 'Extraacadémica' : 'General');
        scopedEntries.push({
          id: entry.ind.id,
          numero: entry.numero,
          area,
          descripcion: entry.ind.descripcion,
          isExtra: entry.isExtra,
          evaluated,
        });
        if (evaluated) {
          evaluados += 1;
        } else {
          pendientes.push({
            id: entry.ind.id,
            numero: entry.numero,
            area,
            descripcion: entry.ind.descripcion,
            isExtra: entry.isExtra,
          });
        }
      }

      return {
        estudiante: est,
        total: scopedIndicators.length,
        evaluados,
        pendientes,
        aulaEvaluados,
        aulaTotal,
        extraEvaluados,
        extraTotal,
        scopedEntries,
      };
    });
  }, [
    mode,
    extraMateria,
    extraIndicadoresBanco,
    accessibleStudents,
    extraEvaluaciones,
    boletaByStudentId,
    indicadoresOrdenPorGrado,
    indicadoresOrdenPorEstudiante,
    scopeFilter,
  ]);

  const studentRows = useMemo(
    () =>
      selectedGrado === 'Todos'
        ? allStudentRows
        : allStudentRows.filter((row) => row.estudiante.grado === selectedGrado),
    [allStudentRows, selectedGrado]
  );

  const gradeSummaries = useMemo<GradeSummaryRow[]>(() => {
    return availableGrados.map((grado) => {
      const rows = allStudentRows.filter((r) => r.estudiante.grado === grado);
      let completeCount = 0;
      let pendingCount = 0;
      let notStartedCount = 0;
      let noIndicatorsCount = 0;
      let totalMarks = 0;
      let totalPossible = 0;

      for (const row of rows) {
        totalMarks += row.evaluados;
        totalPossible += row.total;
        if (row.total === 0) {
          noIndicatorsCount += 1;
        } else if (row.evaluados === row.total) {
          completeCount += 1;
        } else {
          pendingCount += 1;
          if (row.evaluados === 0) {
            notStartedCount += 1;
          }
        }
      }

      return {
        grado,
        totalStudents: rows.length,
        completeCount,
        pendingCount,
        notStartedCount,
        noIndicatorsCount,
        totalMarks,
        totalPossible,
        percent:
          totalPossible > 0 ? Math.round((totalMarks / totalPossible) * 100) : 0,
      };
    });
  }, [availableGrados, allStudentRows]);

  const summary = useMemo(() => {
    const totalStudents = studentRows.length;
    let completeCount = 0;
    let pendingCount = 0;
    let notStartedCount = 0;
    let noIndicatorsCount = 0;
    let totalMarks = 0;
    let totalPossible = 0;

    for (const row of studentRows) {
      totalMarks += row.evaluados;
      totalPossible += row.total;
      if (row.total === 0) {
        noIndicatorsCount += 1;
      } else if (row.evaluados === row.total) {
        completeCount += 1;
      } else {
        pendingCount += 1;
        if (row.evaluados === 0) {
          notStartedCount += 1;
        }
      }
    }

    return {
      totalStudents,
      completeCount,
      pendingCount,
      notStartedCount,
      noIndicatorsCount,
      totalMarks,
      totalPossible,
      percent:
        totalPossible > 0 ? Math.round((totalMarks / totalPossible) * 100) : 0,
    };
  }, [studentRows]);

  const indicatorRows = useMemo<IndicatorCoverageRow[]>(() => {
    if (selectedGrado === 'Todos') return [];
    const map = new Map<
      string,
      {
        id: string;
        area: string;
        descripcion: string;
        isExtra: boolean;
        applicableCount: number;
        evaluatedCount: number;
        missingStudents: Estudiante[];
      }
    >();

    for (const row of studentRows) {
      for (const entry of row.scopedEntries) {
        let bucket = map.get(entry.id);
        if (!bucket) {
          bucket = {
            id: entry.id,
            area: entry.area,
            descripcion: entry.descripcion,
            isExtra: entry.isExtra,
            applicableCount: 0,
            evaluatedCount: 0,
            missingStudents: [],
          };
          map.set(entry.id, bucket);
        }
        bucket.applicableCount += 1;
        if (entry.evaluated) {
          bucket.evaluatedCount += 1;
        } else {
          bucket.missingStudents.push(row.estudiante);
        }
      }
    }

    const ordered = sortByIndicatorOrder(
      Array.from(map.values()),
      (item) => item.id,
      indicadoresOrdenPorGrado[selectedGrado]
    );

    return ordered.map((item, idx) => ({
      ...item,
      numero: idx + 1,
    }));
  }, [selectedGrado, studentRows, indicadoresOrdenPorGrado]);

  const filteredRows = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    return studentRows.filter((row) => {
      if (statusFilter === 'complete') {
        if (!(row.total > 0 && row.evaluados === row.total)) return false;
      } else if (statusFilter === 'pending') {
        if (!(row.total > 0 && row.evaluados < row.total)) return false;
      }

      if (!q) return true;
      const haystack = normalizeSearchText(
        [
          row.estudiante.nombres,
          row.estudiante.apellidos,
          row.estudiante.grado,
          row.estudiante.cedulaEscolar ?? '',
          row.estudiante.seccion ?? 'A',
          row.estudiante.representante,
        ].join(' ')
      );
      return haystack.includes(q);
    });
  }, [studentRows, statusFilter, searchQuery]);

  const filteredGradeSummaries = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    return gradeSummaries.filter((gRow) => {
      if (statusFilter === 'complete') {
        if (!(gRow.totalStudents > 0 && gRow.totalPossible > 0 && gRow.pendingCount === 0)) {
          return false;
        }
      } else if (statusFilter === 'pending') {
        if (gRow.pendingCount === 0) return false;
      }
      if (!q) return true;
      return normalizeSearchText(gRow.grado).includes(q);
    });
  }, [gradeSummaries, statusFilter, searchQuery]);

  const filteredIndicatorRows = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    return indicatorRows.filter((ind) => {
      if (statusFilter === 'complete') {
        if (!(ind.applicableCount > 0 && ind.missingStudents.length === 0)) {
          return false;
        }
      } else if (statusFilter === 'pending') {
        if (ind.missingStudents.length === 0) return false;
      }

      if (!q) return true;
      const haystack = normalizeSearchText(
        [
          ind.area,
          ind.descripcion,
          ...ind.missingStudents.map((s) => `${s.nombres} ${s.apellidos}`),
        ].join(' ')
      );
      return haystack.includes(q);
    });
  }, [indicatorRows, statusFilter, searchQuery]);

  if (!isOpen) return null;

  const toggleExpand = (key: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const handleSelectGrado = (next: 'Todos' | GradoEscolar) => {
    setSelectedGrado(next);
    setExpandedIds(new Set());
    if (next === 'Todos') {
      setViewMode((prev) => (prev === 'students' ? 'students' : 'grades'));
    } else if (viewMode === 'grades') {
      setViewMode('students');
    }
  };

  const gradesCompleteCount = gradeSummaries.filter(
    (g) => g.totalStudents > 0 && g.totalPossible > 0 && g.pendingCount === 0
  ).length;
  const gradesPendingCount = gradeSummaries.filter(
    (g) => g.pendingCount > 0
  ).length;

  const indicatorsCompleteCount = indicatorRows.filter(
    (i) => i.applicableCount > 0 && i.missingStudents.length === 0
  ).length;
  const indicatorsPendingCount = indicatorRows.filter(
    (i) => i.missingStudents.length > 0
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verificar-evaluacion-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl h-[100dvh] sm:h-auto sm:max-h-[92dvh] bg-white border-0 sm:border sm:border-slate-200 rounded-none sm:rounded-xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Cabecera */}
        <div className="px-3 sm:px-5 py-2.5 sm:py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 shrink-0">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0 mt-0.5">
                <ClipboardCheck className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2
                  id="verificar-evaluacion-title"
                  className="text-sm sm:text-base font-bold text-slate-900 leading-snug break-words"
                >
                  Verificar evaluación —{' '}
                  {selectedGrado === 'Todos'
                    ? 'Todos los grados'
                    : `${selectedGrado} completo`}
                  {mode === 'extraacademica' && extraMateria
                    ? ` (${extraMateria})`
                    : ''}
                </h2>
                <p className="hidden sm:block text-xs text-slate-500 mt-0.5">
                  {selectedGrado === 'Todos'
                    ? 'Resumen general de todos los grados y listado completo de estudiantes evaluados y pendientes.'
                    : 'Revisa el avance completo del grado por estudiante o indicador por indicador.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar verificación"
              className="sm:hidden p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-lg cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canViewAllGrades && (
              <select
                value={selectedGrado}
                onChange={(e) =>
                  handleSelectGrado(e.target.value as 'Todos' | GradoEscolar)
                }
                aria-label="Seleccionar grado o todos los grados"
                className="w-full sm:w-auto px-2.5 py-1.5 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer"
              >
                <option value="Todos">Todos los grados</option>
                {availableGrados.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar verificación"
              className="hidden sm:inline-flex p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* En móvil todo el contenido central se desplaza junto; en escritorio resumen y filtros quedan fijos */}
        <div className="flex-1 min-h-0 overflow-y-auto sm:overflow-hidden sm:flex sm:flex-col">
        {/* Resumen numérico */}
        <div className="border-b border-slate-200 grid grid-cols-2 sm:grid-cols-4 bg-white shrink-0">
          <div className="px-3 py-2 sm:px-4 sm:py-2.5 border-r border-b sm:border-b-0 border-slate-200 min-w-0">
            <div className="text-[11px] text-slate-500 truncate">
              {selectedGrado === 'Todos'
                ? 'Total (todos)'
                : 'Total en el grado'}
            </div>
            <div className="text-sm sm:text-base font-bold text-slate-900 tabular-nums">
              {summary.totalStudents} alum.
            </div>
          </div>
          <div className="px-3 py-2 sm:px-4 sm:py-2.5 sm:border-r border-b sm:border-b-0 border-slate-200 min-w-0">
            <div className="text-[11px] text-slate-500 truncate">Evaluados completos</div>
            <div className="text-sm sm:text-base font-bold text-green-700 tabular-nums">
              {summary.completeCount}
            </div>
          </div>
          <div className="px-3 py-2 sm:px-4 sm:py-2.5 border-r border-slate-200 min-w-0">
            <div className="text-[11px] text-slate-500 truncate">Faltan por evaluar</div>
            <div className="text-sm sm:text-base font-bold text-amber-700 tabular-nums">
              {summary.pendingCount}
              {summary.notStartedCount > 0 && (
                <span className="ml-1 text-[10px] sm:text-[11px] font-medium text-red-700 whitespace-nowrap">
                  ({summary.notStartedCount} sin iniciar)
                </span>
              )}
            </div>
          </div>
          <div className="px-3 py-2 sm:px-4 sm:py-2.5 min-w-0">
            <div className="text-[11px] text-slate-500 truncate">Avance total</div>
            <div className="text-sm sm:text-base font-bold text-blue-700 tabular-nums">
              {summary.percent}%{' '}
              <span className="text-[11px] sm:text-xs font-medium text-slate-500">
                ({summary.totalMarks}/{summary.totalPossible})
              </span>
            </div>
          </div>
        </div>

        {/* Filtros, selector de vista y búsqueda */}
        <div className="px-3 sm:px-5 py-2.5 sm:py-3 border-b border-slate-200 bg-slate-50/50 space-y-2 shrink-0">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
            {/* Cambio de vista según si está en "Todos los grados" o en un grado completo */}
            <div className="flex flex-wrap w-full sm:w-auto items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg">
              {selectedGrado === 'Todos' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('grades');
                      setExpandedIds(new Set());
                    }}
                    className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'grades'
                        ? 'bg-white text-blue-800 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                    <span>Por grado ({availableGrados.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('students');
                      setExpandedIds(new Set());
                    }}
                    className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'students'
                        ? 'bg-white text-blue-800 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    <span>Todos ({summary.totalStudents})</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('students');
                      setExpandedIds(new Set());
                    }}
                    className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'students'
                        ? 'bg-white text-blue-800 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    <span>Por estudiante ({summary.totalStudents})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('indicators');
                      setExpandedIds(new Set());
                    }}
                    className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'indicators'
                        ? 'bg-white text-blue-800 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ListChecks className="w-3.5 h-3.5 shrink-0" />
                    <span>Por indicador ({indicatorRows.length})</span>
                  </button>
                </>
              )}
            </div>

            {mode === 'boleta' && hasExtraInScope && (
              <div className="flex flex-wrap w-full sm:w-auto items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg">
                <button
                  type="button"
                  onClick={() => setScopeFilter('all')}
                  className={`flex-1 sm:flex-none px-2 sm:px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap text-center ${
                    scopeFilter === 'all'
                      ? 'bg-white text-blue-800 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => setScopeFilter('aula')}
                  className={`flex-1 sm:flex-none px-2 sm:px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap text-center ${
                    scopeFilter === 'aula'
                      ? 'bg-white text-blue-800 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Solo aula
                </button>
                <button
                  type="button"
                  onClick={() => setScopeFilter('extra')}
                  className={`flex-1 sm:flex-none px-2 sm:px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap text-center ${
                    scopeFilter === 'extra'
                      ? 'bg-white text-indigo-800 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Extraacadémicas
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
            <div className="flex flex-wrap w-full sm:w-auto items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`flex-1 sm:flex-none px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap text-center ${
                  statusFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Todos (
                {viewMode === 'grades'
                  ? gradeSummaries.length
                  : viewMode === 'indicators'
                    ? indicatorRows.length
                    : summary.totalStudents}
                )
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('pending')}
                className={`flex-1 sm:flex-none px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap text-center ${
                  statusFilter === 'pending'
                    ? 'bg-white text-amber-800 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Faltan (
                {viewMode === 'grades'
                  ? gradesPendingCount
                  : viewMode === 'indicators'
                    ? indicatorsPendingCount
                    : summary.pendingCount}
                )
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('complete')}
                className={`flex-1 sm:flex-none px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap text-center ${
                  statusFilter === 'complete'
                    ? 'bg-white text-green-800 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Completos (
                {viewMode === 'grades'
                  ? gradesCompleteCount
                  : viewMode === 'indicators'
                    ? indicatorsCompleteCount
                    : summary.completeCount}
                )
              </button>
            </div>

            <div className="relative w-full sm:flex-1 sm:min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  viewMode === 'grades'
                    ? 'Filtrar grado...'
                    : viewMode === 'indicators'
                      ? 'Buscar indicador o alumno faltante...'
                      : selectedGrado === 'Todos'
                        ? 'Buscar estudiante o grado...'
                        : 'Buscar estudiante en el grado...'
                }
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
        </div>

        {/* Contenido principal según vista */}
        <div className="sm:flex-1 sm:min-h-0 sm:overflow-y-auto divide-y divide-slate-200">
          {selectedGrado === 'Todos' && viewMode === 'grades' ? (
            filteredGradeSummaries.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <p className="text-sm font-semibold text-slate-800">
                  No hay grados en este filtro.
                </p>
                <p className="text-xs text-slate-500">
                  Cambia el filtro superior o limpia la búsqueda.
                </p>
              </div>
            ) : (
              filteredGradeSummaries.map((gRow) => {
                const isGradeComplete =
                  gRow.totalStudents > 0 &&
                  gRow.totalPossible > 0 &&
                  gRow.pendingCount === 0;
                const isEmpty = gRow.totalStudents === 0;

                return (
                  <div
                    key={gRow.grado}
                    className="px-3 sm:px-5 py-3 sm:py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-xs sm:text-sm font-bold text-slate-900">
                          {gRow.grado}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                          {gRow.totalStudents} estudiante
                          {gRow.totalStudents === 1 ? '' : 's'}
                        </span>
                        {isEmpty ? (
                          <span className="text-[11px] text-slate-400">
                            Sin estudiantes registrados
                          </span>
                        ) : gRow.totalPossible === 0 ? (
                          <span className="text-[11px] text-slate-500">
                            Sin indicadores en este alcance
                          </span>
                        ) : isGradeComplete ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-700">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Grado completo (100%)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 tabular-nums">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              Faltan {gRow.pendingCount} alumno
                              {gRow.pendingCount === 1 ? '' : 's'}
                              {gRow.notStartedCount > 0
                                ? ` · ${gRow.notStartedCount} sin iniciar`
                                : ''}
                            </span>
                          </span>
                        )}
                      </div>

                      {!isEmpty && gRow.totalPossible > 0 && (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
                          <div className="w-full sm:flex-1 sm:max-w-xs h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isGradeComplete
                                  ? 'bg-green-600'
                                  : gRow.percent === 0
                                    ? 'bg-red-500'
                                    : 'bg-blue-600'
                              }`}
                              style={{ width: `${gRow.percent}%` }}
                            />
                          </div>
                          <span className="text-[11px] text-slate-600 tabular-nums">
                            {gRow.percent}% · {gRow.totalMarks}/{gRow.totalPossible}{' '}
                            marcas · {gRow.completeCount}/{gRow.totalStudents}{' '}
                            completos
                          </span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isEmpty}
                      onClick={() => handleSelectGrado(gRow.grado)}
                      className={`w-full sm:w-auto inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer disabled:opacity-45 transition-colors shrink-0 ${
                        isGradeComplete
                          ? 'text-slate-700 bg-slate-100 hover:bg-slate-200'
                          : 'text-white bg-blue-700 hover:bg-blue-800'
                      }`}
                    >
                      <span>Ver grado completo</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                );
              })
            )
          ) : selectedGrado !== 'Todos' && viewMode === 'indicators' ? (
            filteredIndicatorRows.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <p className="text-sm font-semibold text-slate-800">
                  {indicatorRows.length === 0
                    ? `No hay indicadores asignados en ${selectedGrado}.`
                    : 'No hay indicadores en este filtro.'}
                </p>
                <p className="text-xs text-slate-500">
                  {indicatorRows.length === 0
                    ? 'Agrega indicadores al grado para verificar su cobertura.'
                    : 'Cambia el filtro superior o limpia la búsqueda.'}
                </p>
              </div>
            ) : (
              filteredIndicatorRows.map((ind) => {
                const isComplete =
                  ind.applicableCount > 0 && ind.missingStudents.length === 0;
                const isNone =
                  ind.applicableCount > 0 && ind.evaluatedCount === 0;
                const expandKey = `ind:${ind.id}`;
                const isExpanded = expandedIds.has(expandKey);
                const pct =
                  ind.applicableCount > 0
                    ? Math.round((ind.evaluatedCount / ind.applicableCount) * 100)
                    : 0;

                return (
                  <div key={ind.id} className="px-3 sm:px-5 py-3 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                          <span className="font-bold text-slate-900 tabular-nums">
                            Indicador #{ind.numero}
                          </span>
                          <span
                            className={`font-semibold ${
                              ind.isExtra ? 'text-indigo-700' : 'text-blue-700'
                            }`}
                          >
                            {ind.area}
                            {ind.isExtra && mode === 'boleta'
                              ? ' · Extraacadémica'
                              : ''}
                          </span>
                          {isComplete ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-green-700 tabular-nums">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                Completo ({ind.evaluatedCount}/
                                {ind.applicableCount})
                              </span>
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                                isNone ? 'text-red-700' : 'text-amber-800'
                              }`}
                            >
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                Faltan {ind.missingStudents.length} alumno
                                {ind.missingStudents.length === 1 ? '' : 's'} (
                                {ind.evaluatedCount}/{ind.applicableCount} · {pct}%)
                              </span>
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-700 leading-snug break-words">
                          {ind.descripcion}
                        </p>
                      </div>

                      {ind.missingStudents.length > 0 && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(expandKey)}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md cursor-pointer shrink-0"
                        >
                          <span>
                            {isExpanded
                              ? 'Ocultar alumnos'
                              : `Ver faltantes (${ind.missingStudents.length})`}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                          )}
                        </button>
                      )}
                    </div>

                    {isExpanded && ind.missingStudents.length > 0 && (
                      <div className="pl-3 border-l-2 border-amber-300 flex flex-wrap gap-1.5 pt-1">
                        {ind.missingStudents.map((est) => (
                          <button
                            key={est.id}
                            type="button"
                            onClick={() => {
                              onSelectStudent(est);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-800 bg-slate-100 hover:bg-blue-50 hover:text-blue-800 border border-slate-200 rounded-md cursor-pointer transition-colors"
                          >
                            <span>
                              {est.nombres} {est.apellidos}
                            </span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )
          ) : filteredRows.length === 0 ? (
            <div className="p-8 text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-800">
                {summary.totalStudents === 0
                  ? selectedGrado === 'Todos'
                    ? 'No hay estudiantes registrados.'
                    : `No hay estudiantes registrados en ${selectedGrado}.`
                  : 'No hay estudiantes en este filtro.'}
              </p>
              <p className="text-xs text-slate-500">
                {summary.totalStudents === 0
                  ? 'Selecciona otro grado para verificar su avance.'
                  : 'Cambia el filtro superior o limpia la búsqueda.'}
              </p>
            </div>
          ) : (
            filteredRows.map((row) => {
              const { estudiante, total, evaluados, pendientes } = row;
              const isComplete = total > 0 && evaluados === total;
              const isNone = total > 0 && evaluados === 0;
              const isExpanded = expandedIds.has(estudiante.id);

              return (
                <div key={estudiante.id} className="px-3 sm:px-5 py-3 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-xs sm:text-sm font-bold text-slate-900 break-words">
                          {estudiante.nombres} {estudiante.apellidos}
                        </span>
                        {selectedGrado === 'Todos' && (
                          <span className="text-[11px] font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded shrink-0">
                            {estudiante.grado}
                          </span>
                        )}
                        <span className="text-[11px] text-slate-500 font-mono-code">
                          Sec. “{estudiante.seccion ?? 'A'}” ·{' '}
                          {estudiante.tipoCedula ?? 'C.E.'}{' '}
                          {estudiante.cedulaEscolar || 'S/N'}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        {total === 0 ? (
                          <span className="text-slate-500">
                            Sin indicadores asignados en este alcance
                          </span>
                        ) : isComplete ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-green-700 tabular-nums">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              Evaluado completo ({evaluados} / {total})
                            </span>
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                              isNone ? 'text-red-700' : 'text-amber-800'
                            }`}
                          >
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {isNone
                                ? `Sin evaluar (0 / ${total})`
                                : `Faltan ${pendientes.length} por evaluar (${evaluados} / ${total})`}
                            </span>
                          </span>
                        )}

                        {mode === 'boleta' &&
                          scopeFilter === 'all' &&
                          row.extraTotal > 0 && (
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              Aula: {row.aulaEvaluados}/{row.aulaTotal} ·
                              Extraacadémica: {row.extraEvaluados}/
                              {row.extraTotal}
                            </span>
                          )}
                      </div>
                    </div>

                    <div className="w-full sm:w-auto flex flex-wrap sm:flex-nowrap items-center gap-1.5 shrink-0">
                      {pendientes.length > 0 && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(estudiante.id)}
                          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md cursor-pointer whitespace-nowrap"
                        >
                          <span>
                            {isExpanded
                              ? 'Ocultar faltantes'
                              : `Ver faltantes (${pendientes.length})`}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          onSelectStudent(estudiante);
                          onClose();
                        }}
                        className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                          isComplete
                            ? 'text-slate-700 bg-slate-100 hover:bg-slate-200'
                            : 'text-white bg-blue-700 hover:bg-blue-800'
                        }`}
                      >
                        <span>{isComplete ? 'Revisar' : 'Evaluar'}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && pendientes.length > 0 && (
                    <div className="pl-3 border-l-2 border-amber-300 space-y-1.5 pt-1">
                      {pendientes.map((p) => (
                        <div
                          key={p.id}
                          className="text-[11px] text-slate-700 leading-snug"
                        >
                          <span className="font-semibold text-slate-900 tabular-nums">
                            Indicador #{p.numero}
                          </span>{' '}
                          <span
                            className={
                              p.isExtra
                                ? 'font-semibold text-indigo-700'
                                : 'font-medium text-slate-500'
                            }
                          >
                            ({p.area}
                            {p.isExtra && mode === 'boleta'
                              ? ' · Extraacadémica'
                              : ''}
                            ):
                          </span>{' '}
                          <span>{p.descripcion}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
        </div>

        {/* Pie del modal */}
        <div className="px-3 sm:px-5 py-2.5 sm:py-3 border-t border-slate-200 bg-white flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-500 tabular-nums text-center sm:text-left">
            {selectedGrado === 'Todos'
              ? viewMode === 'grades'
                ? `Mostrando ${filteredGradeSummaries.length} de ${gradeSummaries.length} grados`
                : `Mostrando ${filteredRows.length} de ${summary.totalStudents} estudiantes en todos los grados`
              : viewMode === 'indicators'
                ? `Mostrando ${filteredIndicatorRows.length} de ${indicatorRows.length} indicadores de ${selectedGrado}`
                : `Mostrando ${filteredRows.length} de ${summary.totalStudents} estudiantes de ${selectedGrado}`}
          </span>
          <div className="w-full sm:w-auto flex items-center gap-2">
            {selectedGrado !== 'Todos' && canViewAllGrades && (
              <button
                type="button"
                onClick={() => handleSelectGrado('Todos')}
                className="flex-1 sm:flex-none px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer text-center whitespace-nowrap"
              >
                Ver todos los grados
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer text-center"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
