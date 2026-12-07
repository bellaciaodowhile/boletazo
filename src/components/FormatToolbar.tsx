import React, { useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Braces,
  ChevronDown,
  ChevronUp,
  Code2,
  Eye,
  Grid,
  Image as ImageIcon,
  Italic,
  Minus,
  PaintBucket,
  Redo2,
  SlidersHorizontal,
  Square,
  Table as TableIcon,
  Type,
  Underline,
  Undo2,
  Wrench,
} from 'lucide-react';
import {
  FpdfFontFamily,
  Orientation,
  PageMargins,
  PaperPreset,
  TextAlign,
  TextStyle,
} from '../types/template';
import { MARGIN_PRESETS, PAPER_PRESETS, marginsEqual } from '../utils/paperSizes';

interface FormatToolbarProps {
  templateName: string;
  onChangeTemplateName: (name: string) => void;
  paperPreset: PaperPreset;
  orientation: Orientation;
  pageMargins: PageMargins;
  pageWidthMm: number;
  pageHeightMm: number;
  onChangePaperPreset: (preset: PaperPreset) => void;
  onChangeOrientation: (orientation: Orientation) => void;
  onUpdateMargins: (margins: PageMargins) => void;
  zoom: number;
  onChangeZoom: (zoom: number) => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  previewWithData: boolean;
  onTogglePreviewWithData: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onInsertText: () => void;
  onInsertImage: () => void;
  onInsertTable: () => void;
  onInsertLine: () => void;
  onInsertRect: () => void;
  onInsertDynamicField: (fieldName: string) => void;
  activeTextStyle: TextStyle | null;
  activeFillColor: string | null;
  hasTextSelection: boolean;
  onUpdateTextStyle: (patch: Partial<TextStyle>) => void;
  onUpdateFillColor: (color: string | null) => void;
  onOpenTemplates?: () => void;
  onSaveTemplate?: () => void;
  onImportJson?: () => void;
  onExportJson?: () => void;
  onOpenPhpExport?: () => void;
  justSaved?: boolean;
  templateSaveError?: string | null;
  hasTableInDoc?: boolean;
  hasDisorderedTable?: boolean;
  onRepairTables?: () => void;
}

const FONT_SIZES = [
  6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 18, 20, 22, 24, 28, 36,
];

const QUICK_FIELDS = [
  'estudiante_nombre_completo',
  'cedula_etiqueta',
  'cedula_escolar',
  'grado',
  'directora_nombre',
  'docente_nombre',
  'proyecto_aprendizaje',
  'fecha_entrega',
  'representante',
  'recomendaciones',
];

export const FormatToolbar: React.FC<FormatToolbarProps> = ({
  templateName,
  onChangeTemplateName,
  paperPreset,
  orientation,
  pageMargins,
  pageWidthMm,
  pageHeightMm,
  onChangePaperPreset,
  onChangeOrientation,
  onUpdateMargins,
  zoom,
  onChangeZoom,
  showGrid,
  onToggleGrid,
  previewWithData,
  onTogglePreviewWithData,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onInsertText,
  onInsertImage,
  onInsertTable,
  onInsertLine,
  onInsertRect,
  onInsertDynamicField,
  activeTextStyle,
  activeFillColor,
  hasTextSelection,
  onUpdateTextStyle,
  onUpdateFillColor,
  onOpenTemplates,
  onSaveTemplate,
  onImportJson,
  onExportJson,
  onOpenPhpExport,
  justSaved,
  templateSaveError,
  hasTableInDoc,
  hasDisorderedTable,
  onRepairTables,
}) => {
  const [fieldMenuOpen, setFieldMenuOpen] = useState(false);
  const [marginsMenuOpen, setMarginsMenuOpen] = useState(false);
  const [customField, setCustomField] = useState('');
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [justRepaired, setJustRepaired] = useState(false);

  const handleRepairClick = () => {
    if (!onRepairTables) return;
    onRepairTables();
    setJustRepaired(true);
    setTimeout(() => setJustRepaired(false), 1800);
  };

  const usableWidthMm = Math.max(0, pageWidthMm - pageMargins.left - pageMargins.right);
  const usableHeightMm = Math.max(0, pageHeightMm - pageMargins.top - pageMargins.bottom);

  const handleAddCustomField = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customField
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_.-]/g, '');
    if (!cleaned) return;
    onInsertDynamicField(cleaned);
    setCustomField('');
    setFieldMenuOpen(false);
  };

  return (
    <div className="bg-slate-50 border-b border-slate-200 px-3 md:px-4 py-1.5 md:py-2 flex flex-col gap-2 shrink-0 z-20">
      {templateSaveError && (
        <div className="px-2.5 py-1.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          Error al guardar la plantilla en la base de datos: {templateSaveError}
        </div>
      )}
      {/* Barra compacta en dispositivos pequeños para dejar espacio al lienzo */}
      <div className="md:hidden flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Deshacer"
            className="p-1.5 rounded-md text-slate-600 hover:bg-slate-200/70 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Rehacer"
            className="p-1.5 rounded-md text-slate-600 hover:bg-slate-200/70 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          {onSaveTemplate && (
            <button
              type="button"
              onClick={onSaveTemplate}
              className="px-2.5 py-1 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer whitespace-nowrap"
            >
              {justSaved ? 'Guardada' : 'Guardar'}
            </button>
          )}
          {onOpenPhpExport && (
            <button
              type="button"
              onClick={onOpenPhpExport}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer whitespace-nowrap"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Exportar PHP</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileToolsOpen((v) => !v)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-blue-700" />
          <span>Herramientas</span>
          {mobileToolsOpen ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      <div
        className={`${
          mobileToolsOpen ? 'flex' : 'hidden'
        } md:flex flex-col gap-2 max-h-[48dvh] overflow-y-auto md:max-h-none md:overflow-visible`}
      >
      {/* Fila 1: Documento, Inserción y Configuración de Hoja */}
      <div className="flex flex-wrap items-center justify-between gap-2 md:gap-3">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          {/* Nombre del documento + Deshacer/Rehacer */}
          <div className="flex items-center flex-wrap gap-1 sm:pr-2 sm:border-r border-slate-200">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Deshacer (Ctrl+Z)"
              className="p-1.5 rounded-md text-slate-600 hover:bg-slate-200/70 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Rehacer (Ctrl+Y)"
              className="p-1.5 rounded-md text-slate-600 hover:bg-slate-200/70 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <input
              type="text"
              value={templateName}
              onChange={(e) => onChangeTemplateName(e.target.value)}
              aria-label="Nombre de la plantilla"
              className="ml-1 px-2.5 py-1 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-md w-32 sm:w-40 focus:outline-none focus:border-blue-600"
            />
            {onOpenTemplates && (
              <button
                type="button"
                onClick={onOpenTemplates}
                className="px-2 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap"
              >
                Plantillas
              </button>
            )}
            {onSaveTemplate && (
              <button
                type="button"
                onClick={onSaveTemplate}
                className="px-2 py-1 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer whitespace-nowrap"
              >
                {justSaved ? 'Guardada' : 'Guardar'}
              </button>
            )}
            {onImportJson && (
              <button
                type="button"
                onClick={onImportJson}
                title="Cargar proyecto JSON"
                className="px-2 py-1 text-xs font-medium text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap"
              >
                JSON ↑
              </button>
            )}
            {onExportJson && (
              <button
                type="button"
                onClick={onExportJson}
                title="Descargar proyecto JSON"
                className="px-2 py-1 text-xs font-medium text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap"
              >
                JSON ↓
              </button>
            )}
            {onOpenPhpExport && (
              <button
                type="button"
                onClick={onOpenPhpExport}
                title="Exportar código PHP con FPDF"
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer whitespace-nowrap"
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Exportar PHP</span>
              </button>
            )}
          </div>

          {/* Herramientas de Inserción */}
          <div className="flex items-center flex-wrap gap-1 sm:pr-2 sm:border-r border-slate-200">
            <button
              type="button"
              onClick={onInsertText}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Type className="w-3.5 h-3.5 text-blue-700" />
              <span>Texto</span>
            </button>
            <button
              type="button"
              onClick={onInsertImage}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5 text-blue-700" />
              <span>Imagen</span>
            </button>
            <button
              type="button"
              onClick={onInsertTable}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <TableIcon className="w-3.5 h-3.5 text-blue-700" />
              <span>Tabla</span>
            </button>
            {hasTableInDoc && onRepairTables && (
              <button
                type="button"
                onClick={handleRepairClick}
                title="Cuadrar filas, ajustar columnas a los márgenes y corregir la tabla"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  justRepaired
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : hasDisorderedTable
                      ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600 shadow-xs'
                      : 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-200'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>{justRepaired ? 'Tabla corregida' : 'Corregir tabla'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onInsertLine}
              title="Insertar línea horizontal"
              className="flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5 text-slate-600" />
              <span>Línea</span>
            </button>
            <button
              type="button"
              onClick={onInsertRect}
              title="Insertar recuadro / marco"
              className="flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 text-slate-600" />
              <span>Marco</span>
            </button>

            {/* Menú desplegable para insertar {{campo}} */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setMarginsMenuOpen(false);
                  setFieldMenuOpen((v) => !v);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Braces className="w-3.5 h-3.5" />
                <span>Insertar {'{{campo}}'}</span>
              </button>

              {fieldMenuOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-60 sm:w-64 max-w-[90vw] bg-white border border-slate-200 rounded-lg shadow-lg p-3 z-50">
                  <p className="text-xs font-semibold text-slate-800 mb-2">
                    Marcador dinámico PHP
                  </p>
                  <form onSubmit={handleAddCustomField} className="flex gap-1.5 mb-2.5">
                    <input
                      type="text"
                      value={customField}
                      onChange={(e) => setCustomField(e.target.value)}
                      placeholder="nombre_campo"
                      className="flex-1 min-w-0 px-2 py-1 text-xs font-mono-code border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded cursor-pointer shrink-0"
                    >
                      Añadir
                    </button>
                  </form>
                  <div className="grid grid-cols-2 gap-1">
                    {QUICK_FIELDS.map((field) => (
                      <button
                        key={field}
                        type="button"
                        onClick={() => {
                          onInsertDynamicField(field);
                          setFieldMenuOpen(false);
                        }}
                        className="text-left px-2 py-1 text-[11px] font-mono-code text-slate-700 hover:bg-slate-100 rounded truncate cursor-pointer"
                      >
                        {`{{${field}}}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Selector de Hoja, Orientación, Márgenes, Zoom y Vista previa */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <label htmlFor="paper-preset-select" className="text-xs font-medium text-slate-500">
              Hoja:
            </label>
            <select
              id="paper-preset-select"
              value={paperPreset}
              onChange={(e) => onChangePaperPreset(e.target.value as PaperPreset)}
              className="px-2.5 py-1 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              {Object.values(PAPER_PRESETS).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.note})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center p-0.5 bg-slate-200/70 rounded-md">
            <button
              type="button"
              onClick={() => onChangeOrientation('portrait')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                orientation === 'portrait'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Vertical
            </button>
            <button
              type="button"
              onClick={() => onChangeOrientation('landscape')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                orientation === 'landscape'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Horizontal
            </button>
          </div>

          {/* Configuración rápida de márgenes predeterminados y personalizados */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setFieldMenuOpen(false);
                setMarginsMenuOpen((v) => !v);
              }}
              title="Configurar márgenes de la página"
              className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                marginsMenuOpen
                  ? 'bg-blue-50 text-blue-800 border-blue-300'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>Márgenes</span>
              <span className="text-[11px] font-mono-code text-slate-500 tabular-nums">
                ({pageMargins.top}/{pageMargins.right}/{pageMargins.bottom}/{pageMargins.left})
              </span>
              <ChevronDown className="w-3 h-3 text-slate-500" />
            </button>

            {marginsMenuOpen && (
              <div className="absolute right-0 sm:left-0 top-full mt-1.5 w-72 max-w-[92vw] bg-white border border-slate-200 rounded-lg shadow-xl p-3 z-50 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-800">
                    Márgenes predeterminados
                  </p>
                  <button
                    type="button"
                    onClick={() => setMarginsMenuOpen(false)}
                    className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-1.5">
                  {MARGIN_PRESETS.map((preset) => {
                    const active = marginsEqual(pageMargins, preset.margins);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onUpdateMargins({ ...preset.margins })}
                        className={`w-full px-2.5 py-1.5 text-left rounded-md border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                          active
                            ? 'border-blue-600 bg-blue-50 text-blue-950'
                            : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span className="text-xs font-medium truncate">
                          {preset.label}
                        </span>
                        <span className="text-[10px] font-mono-code text-slate-500 shrink-0 tabular-nums">
                          {preset.description}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-700">
                    Personalizados (mm)
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { key: 'top', label: 'Superior' },
                        { key: 'bottom', label: 'Inferior' },
                        { key: 'left', label: 'Izquierdo' },
                        { key: 'right', label: 'Derecho' },
                      ] as const
                    ).map(({ key, label }) => (
                      <label key={key} className="flex flex-col gap-1">
                        <span className="text-[11px] text-slate-500">{label}</span>
                        <input
                          type="number"
                          min="0"
                          max="80"
                          step="0.5"
                          value={pageMargins[key]}
                          onChange={(e) =>
                            onUpdateMargins({
                              ...pageMargins,
                              [key]: Math.max(0, Number(e.target.value)),
                            })
                          }
                          className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                        />
                      </label>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    Área útil: {usableWidthMm.toFixed(1)} × {usableHeightMm.toFixed(1)} mm
                  </p>
                </div>
              </div>
            )}
          </div>

          <select
            aria-label="Nivel de zoom"
            value={zoom}
            onChange={(e) => onChangeZoom(Number(e.target.value))}
            className="px-2 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md tabular-nums cursor-pointer"
          >
            <option value={0.45}>45%</option>
            <option value={0.65}>65%</option>
            <option value={0.8}>80%</option>
            <option value={1}>100%</option>
            <option value={1.2}>120%</option>
          </select>

          <button
            type="button"
            onClick={onToggleGrid}
            title="Mostrar / ocultar cuadrícula y márgenes"
            className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showGrid
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>Guías</span>
          </button>

          <button
            type="button"
            onClick={onTogglePreviewWithData}
            title="Alternar entre marcadores {{campo}} y datos de prueba"
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              previewWithData
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{previewWithData ? 'Viendo datos' : 'Ver marcadores'}</span>
          </button>
        </div>
      </div>

      {/* Fila 2: Barra de formato tipo Word para textos y celdas */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-200/80">
        <span className="text-[11px] font-medium text-slate-500 mr-1 whitespace-nowrap">
          Formato:
        </span>

        {/* Familia tipográfica FPDF */}
        <select
          aria-label="Fuente tipográfica"
          disabled={!hasTextSelection}
          value={activeTextStyle?.fontFamily ?? 'Arial'}
          onChange={(e) =>
            onUpdateTextStyle({ fontFamily: e.target.value as FpdfFontFamily })
          }
          className="px-2 py-1 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md w-28 sm:w-36 disabled:opacity-45 focus:outline-none focus:border-blue-600 cursor-pointer"
        >
          <option value="Arial">Arial / Helvetica</option>
          <option value="Times">Times New Roman</option>
          <option value="Courier">Courier (Monoespacio)</option>
        </select>

        {/* Tamaño de fuente (formato estándar 10, 11, 12...) */}
        <div className="flex items-center">
          <button
            type="button"
            disabled={!hasTextSelection || (activeTextStyle?.fontSizePt ?? 11) <= 4}
            onClick={() => {
              const cur = activeTextStyle?.fontSizePt ?? 11;
              const next = Math.max(
                4,
                Number.isInteger(cur) ? cur - 1 : Math.floor(cur)
              );
              onUpdateTextStyle({ fontSizePt: next });
            }}
            title="Reducir tamaño de fuente"
            aria-label="Reducir tamaño de fuente"
            className="px-1.5 py-1 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-r-0 border-slate-200 rounded-l-md disabled:opacity-40 cursor-pointer"
          >
            −
          </button>
          <select
            aria-label="Tamaño de fuente"
            disabled={!hasTextSelection}
            value={activeTextStyle?.fontSizePt ?? 11}
            onChange={(e) => onUpdateTextStyle({ fontSizePt: Number(e.target.value) })}
            className="px-2 py-1 text-xs font-medium text-slate-800 bg-white border border-slate-200 w-16 tabular-nums disabled:opacity-45 focus:outline-none focus:border-blue-600 cursor-pointer"
          >
            {(() => {
              const cur = activeTextStyle?.fontSizePt;
              const options =
                cur !== undefined && !FONT_SIZES.includes(cur)
                  ? [...FONT_SIZES, cur].sort((a, b) => a - b)
                  : FONT_SIZES;
              return options.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ));
            })()}
          </select>
          <button
            type="button"
            disabled={!hasTextSelection || (activeTextStyle?.fontSizePt ?? 11) >= 72}
            onClick={() => {
              const cur = activeTextStyle?.fontSizePt ?? 11;
              const next = Math.min(
                72,
                Number.isInteger(cur) ? cur + 1 : Math.ceil(cur)
              );
              onUpdateTextStyle({ fontSizePt: next });
            }}
            title="Aumentar tamaño de fuente"
            aria-label="Aumentar tamaño de fuente"
            className="px-1.5 py-1 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-l-0 border-slate-200 rounded-r-md disabled:opacity-40 cursor-pointer"
          >
            +
          </button>
        </div>

        <div className="h-4 w-px bg-slate-200 mx-1" />

        {/* Negrita, Cursiva, Subrayado */}
        <button
          type="button"
          disabled={!hasTextSelection}
          onClick={() => onUpdateTextStyle({ bold: !activeTextStyle?.bold })}
          title="Negrita"
          className={`p-1.5 rounded-md border text-xs transition-colors disabled:opacity-40 cursor-pointer ${
            activeTextStyle?.bold
              ? 'bg-blue-50 border-blue-300 text-blue-800'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={!hasTextSelection}
          onClick={() => onUpdateTextStyle({ italic: !activeTextStyle?.italic })}
          title="Cursiva"
          className={`p-1.5 rounded-md border text-xs transition-colors disabled:opacity-40 cursor-pointer ${
            activeTextStyle?.italic
              ? 'bg-blue-50 border-blue-300 text-blue-800'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={!hasTextSelection}
          onClick={() =>
            onUpdateTextStyle({ underline: !activeTextStyle?.underline })
          }
          title="Subrayado"
          className={`p-1.5 rounded-md border text-xs transition-colors disabled:opacity-40 cursor-pointer ${
            activeTextStyle?.underline
              ? 'bg-blue-50 border-blue-300 text-blue-800'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Underline className="w-3.5 h-3.5" />
        </button>

        <div className="h-4 w-px bg-slate-200 mx-1" />

        {/* Color de texto */}
        <label
          title="Color del texto"
          className={`flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200 rounded-md text-xs text-slate-700 ${
            !hasTextSelection ? 'opacity-45 pointer-events-none' : 'cursor-pointer hover:bg-slate-100'
          }`}
        >
          <span className="font-bold text-[11px]">A</span>
          <input
            type="color"
            disabled={!hasTextSelection}
            value={activeTextStyle?.color ?? '#0F172A'}
            onChange={(e) => onUpdateTextStyle({ color: e.target.value })}
            className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
          />
        </label>

        {/* Color de relleno / celda */}
        <div className="flex items-center gap-1">
          <label
            title="Color de fondo / relleno de celda"
            className={`flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200 rounded-md text-xs text-slate-700 ${
              !hasTextSelection ? 'opacity-45 pointer-events-none' : 'cursor-pointer hover:bg-slate-100'
            }`}
          >
            <PaintBucket className="w-3.5 h-3.5 text-slate-600" />
            <input
              type="color"
              disabled={!hasTextSelection}
              value={activeFillColor ?? '#FFFFFF'}
              onChange={(e) => onUpdateFillColor(e.target.value)}
              className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
            />
          </label>
          {hasTextSelection && activeFillColor && (
            <button
              type="button"
              onClick={() => onUpdateFillColor(null)}
              title="Quitar relleno"
              className="px-1.5 py-1 text-[11px] text-slate-500 hover:text-slate-800 bg-white border border-slate-200 rounded-md cursor-pointer"
            >
              Sin fondo
            </button>
          )}
        </div>

        <div className="h-4 w-px bg-slate-200 mx-1" />

        {/* Alineación */}
        {(
          [
            { align: 'L', icon: AlignLeft, title: 'Alinear a la izquierda' },
            { align: 'C', icon: AlignCenter, title: 'Centrar' },
            { align: 'R', icon: AlignRight, title: 'Alinear a la derecha' },
            { align: 'J', icon: AlignJustify, title: 'Justificar' },
          ] as Array<{ align: TextAlign; icon: React.ComponentType<{ className?: string }>; title: string }>
        ).map(({ align, icon: Icon, title }) => (
          <button
            key={align}
            type="button"
            disabled={!hasTextSelection}
            onClick={() => onUpdateTextStyle({ align })}
            title={title}
            className={`p-1.5 rounded-md border transition-colors disabled:opacity-40 cursor-pointer ${
              activeTextStyle?.align === align
                ? 'bg-blue-50 border-blue-300 text-blue-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        ))}

        {!hasTextSelection && (
          <span className="ml-2 text-[11px] text-slate-400 hidden xl:inline">
            Selecciona un cuadro de texto o una celda de tabla para dar formato
          </span>
        )}
      </div>
      </div>
    </div>
  );
};
