import React, { useMemo, useState } from 'react';
import { ArrowDownUp, CheckCircle2, History, Search, X } from 'lucide-react';
import {
  CHANGELOG_CATEGORIES,
  CHANGELOG_ENTRIES,
  ChangelogCategory,
  CURRENT_APP_VERSION,
} from '../data/changelog';
import { normalizeSearchText } from '../types/school';

export const AdminChangelogView: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'Todas' | ChangelogCategory>('Todas');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  const totalHighlights = useMemo(
    () => CHANGELOG_ENTRIES.reduce((acc, entry) => acc + entry.highlights.length, 0),
    []
  );

  const filteredEntries = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    const matches = CHANGELOG_ENTRIES.filter((entry) => {
      if (selectedCategory !== 'Todas' && entry.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = normalizeSearchText(
        [
          entry.version,
          entry.stageNumber,
          entry.title,
          entry.periodLabel,
          entry.category,
          entry.summary,
          ...entry.highlights,
        ].join(' ')
      );
      return haystack.includes(q);
    });

    return [...matches].sort((a, b) =>
      sortOrder === 'newest' ? b.order - a.order : a.order - b.order
    );
  }, [searchQuery, selectedCategory, sortOrder]);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-3 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6">
        {/* Encabezado principal */}
        <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
              <History className="w-3.5 h-3.5 text-blue-700 shrink-0" />
              <span>Visible para Superadministrador y Administradores</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-code font-semibold text-slate-700 tabular-nums">
                {CURRENT_APP_VERSION}
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              Changelog de la aplicación
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
              Registro cronológico completo de todas las versiones, funcionalidades, mejoras de flujo, roles y correcciones incorporadas desde la creación inicial de la plataforma.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowDownUp className="w-3.5 h-3.5 text-slate-500" />
            <span>
              {sortOrder === 'newest'
                ? 'Más recientes primero'
                : 'Desde la creación'}
            </span>
          </button>
        </div>

        {/* Resumen cuantitativo compacto */}
        <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="px-4 py-3.5">
            <div className="text-[11px] font-medium text-slate-500">
              Versión actual
            </div>
            <div className="mt-1 text-xl font-bold text-blue-700 font-mono-code tabular-nums">
              {CURRENT_APP_VERSION}
            </div>
          </div>
          <div className="px-4 py-3.5">
            <div className="text-[11px] font-medium text-slate-500">
              Versiones registradas
            </div>
            <div className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {CHANGELOG_ENTRIES.length}
            </div>
          </div>
          <div className="px-4 py-3.5">
            <div className="text-[11px] font-medium text-slate-500">
              Cambios y mejoras documentadas
            </div>
            <div className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {totalHighlights}
            </div>
          </div>
        </div>

        {/* Barra de búsqueda y filtros por área */}
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar versión o cambio (ej. v0.6, supervisor, extraacadémica, viñetas, PDF...)"
              aria-label="Buscar en el changelog"
              className="w-full pl-9 pr-9 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div
            className="flex items-center gap-1.5 flex-wrap"
            role="group"
            aria-label="Filtrar cambios por categoría"
          >
            {CHANGELOG_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-blue-700 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-950'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* Lista de versiones */}
        {filteredEntries.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900">
              No hay cambios que coincidan con tu filtro actual.
            </p>
            <p className="text-xs text-slate-500">
              Prueba con otra palabra clave o vuelve a mostrar todas las categorías.
            </p>
            <div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('Todas');
                }}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
              >
                Ver todo el historial
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {filteredEntries.map((entry) => (
              <article key={entry.id} className="p-4 sm:p-6 space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono-code font-bold text-blue-700 tabular-nums">
                    {entry.version}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-slate-700">
                    {entry.periodLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{entry.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {entry.highlights.length} cambio
                    {entry.highlights.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="space-y-1">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                    {entry.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {entry.summary}
                  </p>
                </div>

                <ul className="pt-1 space-y-2">
                  {entry.highlights.map((item, idx) => (
                    <li
                      key={`${entry.id}-h-${idx}`}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed"
                    >
                      <CheckCircle2 className="w-4 h-4 text-green-700 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
