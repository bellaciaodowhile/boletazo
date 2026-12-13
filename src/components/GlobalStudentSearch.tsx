import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, CheckCircle2, Clock, FileText, MapPin, Search, User, X } from 'lucide-react';
import {
  BoletaInforme,
  Estudiante,
  GRADOS_ESCOLARES,
  GradoEscolar,
  TipoCedula,
  UserSession,
  compareEstudiantesByGradoAndName,
  getSessionGrados,
  hasAdminAccess,
  hasSessionGradeAccess,
  matchesStudentGlobalSearch,
} from '../types/school';

interface GlobalStudentSearchProps {
  session: UserSession;
  estudiantes: Estudiante[];
  boletas: BoletaInforme[];
  query: string;
  onChangeQuery: (q: string) => void;
  onSelectStudent: (student: Estudiante) => void;
  compactMobile?: boolean;
}

export const GlobalStudentSearch: React.FC<GlobalStudentSearchProps> = ({
  session,
  estudiantes,
  boletas,
  query,
  onChangeQuery,
  onSelectStudent,
  compactMobile = false,
}) => {
  const isAdmin = hasAdminAccess(session) || session.role === 'supervisor';
  const isExtra = session.role === 'extraacademica';
  const sessionGrados = useMemo(() => getSessionGrados(session), [session]);
  const isMultiGrade = isAdmin || isExtra || sessionGrados.length > 1;
  const availableGrados: GradoEscolar[] =
    isAdmin || isExtra ? GRADOS_ESCOLARES : sessionGrados;

  const [isOpen, setIsOpen] = useState(false);
  const [tipoDocFilter, setTipoDocFilter] = useState<'Todos' | TipoCedula>('Todos');
  const [gradoFilter, setGradoFilter] = useState<'Todos' | GradoEscolar>('Todos');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const boletaByStudentId = useMemo(
    () => new Map(boletas.map((b) => [b.estudianteId, b])),
    [boletas]
  );

  const accessibleStudents = useMemo(() => {
    const base =
      isAdmin || isExtra
        ? estudiantes
        : estudiantes.filter((e) => hasSessionGradeAccess(session, e.grado));
    return [...base].sort(compareEstudiantesByGradoAndName);
  }, [isAdmin, isExtra, estudiantes, session]);

  const filteredMatches = useMemo(() => {
    return accessibleStudents.filter((e) => {
      if (isMultiGrade && gradoFilter !== 'Todos' && e.grado !== gradoFilter) {
        return false;
      }
      if (tipoDocFilter !== 'Todos' && (e.tipoCedula ?? 'C.E.') !== tipoDocFilter) {
        return false;
      }
      return matchesStudentGlobalSearch(
        e,
        isExtra ? undefined : boletaByStudentId.get(e.id),
        query
      );
    });
  }, [
    accessibleStudents,
    isMultiGrade,
    isExtra,
    gradoFilter,
    tipoDocFilter,
    boletaByStudentId,
    query,
  ]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [query, tipoDocFilter, gradoFilter]);

  // Cierra el menú desplegable al hacer clic fuera
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isOpen]);

  // Atajo global Ctrl+K / Cmd+K solo en la instancia visible
  useEffect(() => {
    if (compactMobile) return;
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (inputRef.current && inputRef.current.offsetParent !== null) {
          e.preventDefault();
          inputRef.current.focus();
          setIsOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [compactMobile]);

  const visibleResults = filteredMatches.slice(0, 40);

  const handleSelect = (est: Estudiante) => {
    setIsOpen(false);
    onSelectStudent(est);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setIsOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        visibleResults.length === 0 ? 0 : (prev + 1) % visibleResults.length
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        visibleResults.length === 0
          ? 0
          : (prev - 1 + visibleResults.length) % visibleResults.length
      );
    } else if (e.key === 'Enter' && isOpen && visibleResults[highlightedIndex]) {
      e.preventDefault();
      handleSelect(visibleResults[highlightedIndex]);
    }
  };

  const hasActiveFilters =
    Boolean(query.trim()) ||
    tipoDocFilter !== 'Todos' ||
    gradoFilter !== 'Todos';

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onChangeQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleInputKeyDown}
          placeholder="Buscar estudiante: nombre, C.E., C.I., fecha, lugar, representante..."
          aria-label="Buscador general en tiempo real"
          className={`w-full pl-8 ${
            hasActiveFilters ? 'pr-8' : compactMobile ? 'pr-3' : 'pr-16'
          } py-1.5 text-xs bg-slate-50 focus:bg-white text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:border-blue-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/15 transition-colors`}
        />

        {hasActiveFilters ? (
          <button
            type="button"
            onClick={() => {
              onChangeQuery('');
              setTipoDocFilter('Todos');
              setGradoFilter('Todos');
              inputRef.current?.focus();
            }}
            title="Limpiar búsqueda y filtros"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          !compactMobile && (
            <kbd className="hidden xl:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 bg-white border border-slate-200 rounded absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
              Ctrl K
            </kbd>
          )
        )}
      </div>

      {/* Panel flotante de resultados en tiempo real */}
      {isOpen && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-2xl z-50 overflow-hidden min-w-0 sm:min-w-[460px] lg:min-w-[560px]">
          {/* Barra superior de filtros rápidos en vivo */}
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-md">
                {(['Todos', 'C.E.', 'C.I.'] as const).map((docOpt) => (
                  <button
                    key={docOpt}
                    type="button"
                    onClick={() => setTipoDocFilter(docOpt)}
                    className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                      tipoDocFilter === docOpt
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {docOpt}
                  </button>
                ))}
              </div>

              {isMultiGrade && (
                <select
                  value={gradoFilter}
                  onChange={(e) =>
                    setGradoFilter(e.target.value as 'Todos' | GradoEscolar)
                  }
                  aria-label="Filtrar por grado"
                  className="px-2 py-1 text-[11px] font-medium bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600 cursor-pointer"
                >
                  <option value="Todos">
                    {isAdmin || isExtra ? 'Todos los grados' : 'Todos mis niveles'}
                  </option>
                  {availableGrados.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 tabular-nums">
              <span>
                <strong className="text-slate-800">{filteredMatches.length}</strong>{' '}
                {filteredMatches.length === 1 ? 'resultado' : 'resultados'}
              </span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-0.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                title="Cerrar buscador"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Resultados en tiempo real */}
          <div className="max-h-[62dvh] overflow-y-auto divide-y divide-slate-100">
            {visibleResults.length === 0 ? (
              <div className="px-4 py-7 text-center space-y-1">
                <p className="text-xs font-semibold text-slate-700">
                  No hay estudiantes que coincidan con “{query.trim()}”
                </p>
                <p className="text-[11px] text-slate-500">
                  Puedes buscar por nombres, apellidos, fecha de nacimiento, C.E., C.I., lugar de nacimiento o representante.
                </p>
              </div>
            ) : (
              visibleResults.map((est, idx) => {
                const bol = boletaByStudentId.get(est.id);
                const totalInd = bol?.indicadores.length ?? 0;
                const evalInd =
                  bol?.indicadores.filter((i) => Boolean(i.nivel)).length ?? 0;
                const isComplete = totalInd > 0 && evalInd === totalInd;
                const tipoDoc = est.tipoCedula ?? 'C.E.';
                const isActiveRow = idx === highlightedIndex;

                return (
                  <button
                    key={est.id}
                    type="button"
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => handleSelect(est)}
                    className={`w-full px-3.5 py-2.5 text-left transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer ${
                      isActiveRow ? 'bg-blue-50/85' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900">
                          {est.apellidos}, {est.nombres}
                        </span>
                        <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-700 rounded">
                          {est.grado} · Sec. “{est.seccion ?? 'A'}”
                        </span>
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-bold rounded font-mono-code ${
                            tipoDoc === 'C.I.'
                              ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                              : 'bg-blue-50 text-blue-800 border border-blue-200'
                          }`}
                        >
                          {tipoDoc}: {est.cedulaEscolar || 'S/N'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          <span>Nac: {est.fechaNacimiento || '—'}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          <span>{est.lugarNacimiento || '—'}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <User className="w-3 h-3 text-slate-400" />
                          <span className="truncate max-w-[200px]">
                            Rep: {est.representante || '—'}
                          </span>
                        </span>
                        {!isExtra && bol?.fechaEntrega && (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <FileText className="w-3 h-3 text-slate-400" />
                            <span>Entrega: {bol.fechaEntrega}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      {!isExtra && (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums ${
                            isComplete ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {isComplete ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {totalInd === 0
                              ? 'Sin ind.'
                              : `${evalInd}/${totalInd}`}
                          </span>
                        </span>
                      )}
                      <span className="px-2 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md whitespace-nowrap">
                        {isExtra ? 'Evaluar' : 'Abrir boleta'}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {filteredMatches.length > 40 && (
            <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 text-center">
              Mostrando los primeros 40 resultados de {filteredMatches.length}. Sigue escribiendo para afinar la búsqueda.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
