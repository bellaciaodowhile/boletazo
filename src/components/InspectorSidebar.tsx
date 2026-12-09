import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  CornerDownLeft,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  Unlock,
  Upload,
  Wrench,
} from 'lucide-react';
import {
  CanvasElement,
  ImageElement,
  PageConfig,
  SelectedCellRef,
  ShapeElement,
  TableElement,
  TextElement,
} from '../types/template';
import { AutoGrowTextarea } from './AutoGrowTextarea';
import {
  MARGIN_PRESETS,
  PAPER_PRESETS,
  distributeTableColumnsEvenly,
  extractDynamicFieldsFromElements,
  getElementVisualHeightMm,
  getPageDimensionsMm,
  getTableBodyHeightMm,
  getTableCellWidthMm,
  getTableRowMisalignmentInfo,
  getTableTotalWidthMm,
  isTableDisordered,
  marginsEqual,
  repairDisorderedTable,
  roundMm,
  scaleTableWidthMm,
  squareTableRows,
} from '../utils/paperSizes';

interface InspectorSidebarProps {
  page: PageConfig;
  elements: CanvasElement[];
  selectedElement: CanvasElement | null;
  selectedCell: SelectedCellRef | null;
  sampleData: Record<string, string>;
  onSelectElement: (id: string | null) => void;
  onUpdateElement: (id: string, patch: Partial<CanvasElement>, recordHistory?: boolean) => void;
  onDuplicateElement: (id: string) => void;
  onDeleteElement: (id: string) => void;
  onMoveLayer: (id: string, direction: 'up' | 'down') => void;
  onUpdatePage: (patch: Partial<PageConfig>) => void;
  onUpdateSampleData: (key: string, value: string) => void;
  onInsertDynamicField: (fieldName: string) => void;
  onModifyTableStructure: (
    tableId: string,
    action: 'addRow' | 'removeRow' | 'addCol' | 'removeCol'
  ) => void;
  onUpdateTableCellContent: (tableId: string, row: number, col: number, content: string) => void;
  onUpdateTableCellWidth: (
    tableId: string,
    row: number,
    col: number,
    widthMm: number | null
  ) => void;
  onUpdateTableColWidth: (tableId: string, col: number, widthMm: number) => void;
  onUpdateTableRowHeight: (tableId: string, row: number, heightMm: number) => void;
  className?: string;
}

type InspectorTab = 'propiedades' | 'hoja' | 'variables';

function insertLineBreakAtCursor(
  textarea: HTMLTextAreaElement | null,
  currentValue: string,
  onChange: (nextValue: string) => void
) {
  if (!textarea) {
    onChange(`${currentValue}\n`);
    return;
  }
  const start = textarea.selectionStart ?? currentValue.length;
  const end = textarea.selectionEnd ?? start;
  const next = `${currentValue.slice(0, start)}\n${currentValue.slice(end)}`;
  onChange(next);
  requestAnimationFrame(() => {
    textarea.focus();
    const pos = start + 1;
    textarea.setSelectionRange(pos, pos);
  });
}

export const InspectorSidebar: React.FC<InspectorSidebarProps> = ({
  page,
  elements,
  selectedElement,
  selectedCell,
  sampleData,
  onSelectElement,
  onUpdateElement,
  onDuplicateElement,
  onDeleteElement,
  onMoveLayer,
  onUpdatePage,
  onUpdateSampleData,
  onInsertDynamicField,
  onModifyTableStructure,
  onUpdateTableCellContent,
  onUpdateTableCellWidth,
  onUpdateTableColWidth,
  onUpdateTableRowHeight,
  className = '',
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('propiedades');
  const [newVarName, setNewVarName] = useState('');
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const detectedFields = extractDynamicFieldsFromElements(elements);
  const { widthMm, heightMm } = getPageDimensionsMm(page);

  const handleUploadImageFile = (e: React.ChangeEvent<HTMLInputElement>, el: ImageElement) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const isPng = file.type.includes('png');
        onUpdateElement(el.id, {
          src: reader.result,
          imageFormat: isPng ? 'PNG' : 'JPG',
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCreateFieldSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newVarName
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_.-]/g, '');
    if (!cleaned) return;
    onInsertDynamicField(cleaned);
    setNewVarName('');
  };

  return (
    <aside
      className={`w-full lg:w-80 bg-white lg:border-l border-slate-200 flex-col shrink-0 h-full overflow-hidden ${
        className || 'flex'
      }`}
    >
      {/* Selector de pestañas */}
      <div className="p-2 border-b border-slate-200 bg-slate-50/70">
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded-lg">
          {(
            [
              { id: 'propiedades', label: 'Elemento' },
              { id: 'hoja', label: 'Hoja' },
              { id: 'variables', label: `Campos (${detectedFields.length})` },
            ] as Array<{ id: InspectorTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Contenido del Inspector */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {activeTab === 'propiedades' && (
          <>
            {selectedElement ? (
              <div className="space-y-4">
                {/* Encabezado y acciones rápidas */}
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <input
                    type="text"
                    value={selectedElement.name}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, { name: e.target.value })
                    }
                    className="text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded px-2 py-1 flex-1 min-w-0 focus:outline-none focus:border-blue-600"
                  />
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Subir capa"
                      onClick={() => onMoveLayer(selectedElement.id, 'up')}
                      className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Bajar capa"
                      onClick={() => onMoveLayer(selectedElement.id, 'down')}
                      className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title={selectedElement.locked ? 'Desbloquear' : 'Bloquear'}
                      onClick={() =>
                        onUpdateElement(selectedElement.id, {
                          locked: !selectedElement.locked,
                        })
                      }
                      className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                    >
                      {selectedElement.locked ? (
                        <Lock className="w-3.5 h-3.5 text-amber-600" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      title="Duplicar"
                      onClick={() => onDuplicateElement(selectedElement.id)}
                      className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Eliminar"
                      onClick={() => onDeleteElement(selectedElement.id)}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Geometría en mm */}
                <div>
                  <h3 className="text-xs font-semibold text-slate-700 mb-2">
                    Posición y dimensiones (mm)
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-slate-500">X (mm)</span>
                      <input
                        type="number"
                        step="0.5"
                        value={selectedElement.xMm}
                        onChange={(e) =>
                          onUpdateElement(selectedElement.id, {
                            xMm: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-slate-500">Y (mm)</span>
                      <input
                        type="number"
                        step="0.5"
                        value={selectedElement.yMm}
                        onChange={(e) =>
                          onUpdateElement(selectedElement.id, {
                            yMm: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-slate-500">Ancho (mm)</span>
                      <input
                        type="number"
                        step="0.5"
                        min="2"
                        value={
                          selectedElement.type === 'table'
                            ? roundMm(getTableTotalWidthMm(selectedElement as TableElement))
                            : selectedElement.widthMm
                        }
                        onChange={(e) =>
                          onUpdateElement(selectedElement.id, {
                            widthMm: Math.max(2, Number(e.target.value)),
                          })
                        }
                        className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                      />
                    </label>
                    {selectedElement.type !== 'line' && (
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] text-slate-500">
                          {selectedElement.type === 'table'
                            ? 'Alto filas (mm)'
                            : 'Alto (mm)'}
                        </span>
                        <input
                          type="number"
                          step="0.5"
                          min="2"
                          value={
                            selectedElement.type === 'table'
                              ? roundMm(getTableBodyHeightMm(selectedElement as TableElement))
                              : selectedElement.heightMm
                          }
                          onChange={(e) =>
                            onUpdateElement(selectedElement.id, {
                              heightMm: Math.max(2, Number(e.target.value)),
                            })
                          }
                          className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                        />
                      </label>
                    )}
                  </div>

                  {/* Alineación con márgenes y otros cuadros */}
                  <ElementAlignmentControls
                    el={selectedElement}
                    elements={elements}
                    page={page}
                    pageWidthMm={widthMm}
                    onUpdate={(patch) => onUpdateElement(selectedElement.id, patch)}
                  />
                </div>

                {/* Propiedades de Cuadro de Texto */}
                {selectedElement.type === 'text' && (
                  <TextInspectorSection
                    el={selectedElement as TextElement}
                    onUpdate={(patch) => onUpdateElement(selectedElement.id, patch)}
                  />
                )}

                {/* Propiedades de Imagen */}
                {selectedElement.type === 'image' && (
                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <h3 className="text-xs font-semibold text-slate-700">Imagen FPDF</h3>
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/jpg"
                      onChange={(e) =>
                        handleUploadImageFile(e, selectedElement as ImageElement)
                      }
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-blue-700" />
                      <span>Cargar PNG o JPG desde disco</span>
                    </button>

                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-slate-500">
                        Ruta o marcador PHP (opcional, ej. {'{{logo_ruta}}'})
                      </span>
                      <input
                        type="text"
                        value={(selectedElement as ImageElement).phpPathOverride}
                        placeholder="ej. assets/logo.png o {{logo}}"
                        onChange={(e) =>
                          onUpdateElement(selectedElement.id, {
                            phpPathOverride: e.target.value,
                          })
                        }
                        className="px-2.5 py-1.5 text-xs font-mono-code border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                      />
                    </label>

                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={(selectedElement as ImageElement).preserveAspectRatio}
                        onChange={(e) =>
                          onUpdateElement(selectedElement.id, {
                            preserveAspectRatio: e.target.checked,
                          })
                        }
                        className="rounded border-slate-300 text-blue-700"
                      />
                      <span>Mantener proporción original</span>
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] text-slate-500">Borde (mm)</span>
                        <input
                          type="number"
                          min="0"
                          step="0.1"
                          value={(selectedElement as ImageElement).borderWidthMm}
                          onChange={(e) =>
                            onUpdateElement(selectedElement.id, {
                              borderWidthMm: Math.max(0, Number(e.target.value)),
                            })
                          }
                          className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] text-slate-500">Color borde</span>
                        <input
                          type="color"
                          value={(selectedElement as ImageElement).borderColor}
                          onChange={(e) =>
                            onUpdateElement(selectedElement.id, {
                              borderColor: e.target.value,
                            })
                          }
                          className="h-7 w-full border border-slate-200 rounded p-0.5 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Propiedades de Tabla */}
                {selectedElement.type === 'table' && (
                  <TableInspectorSection
                    el={selectedElement as TableElement}
                    page={page}
                    selectedCell={selectedCell}
                    marginLeftMm={page.margins.left}
                    usableWidthMm={Math.max(20, roundMm(widthMm - page.margins.left - page.margins.right))}
                    onUpdate={(patch) => onUpdateElement(selectedElement.id, patch)}
                    onModifyStructure={(action) =>
                      onModifyTableStructure(selectedElement.id, action)
                    }
                    onUpdateCellContent={(r, c, val) =>
                      onUpdateTableCellContent(selectedElement.id, r, c, val)
                    }
                    onUpdateCellWidth={(r, c, w) =>
                      onUpdateTableCellWidth(selectedElement.id, r, c, w)
                    }
                    onUpdateColWidth={(c, w) =>
                      onUpdateTableColWidth(selectedElement.id, c, w)
                    }
                    onUpdateRowHeight={(r, h) =>
                      onUpdateTableRowHeight(selectedElement.id, r, h)
                    }
                  />
                )}

                {/* Propiedades de Línea o Recuadro */}
                {(selectedElement.type === 'line' || selectedElement.type === 'rect') && (
                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <h3 className="text-xs font-semibold text-slate-700">Trazo y relleno</h3>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] text-slate-500">Grosor (mm)</span>
                        <input
                          type="number"
                          min="0.1"
                          step="0.1"
                          value={(selectedElement as ShapeElement).strokeWidthMm}
                          onChange={(e) =>
                            onUpdateElement(selectedElement.id, {
                              strokeWidthMm: Math.max(0.1, Number(e.target.value)),
                            })
                          }
                          className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] text-slate-500">Color trazo</span>
                        <input
                          type="color"
                          value={(selectedElement as ShapeElement).strokeColor}
                          onChange={(e) =>
                            onUpdateElement(selectedElement.id, {
                              strokeColor: e.target.value,
                            })
                          }
                          className="h-7 w-full border border-slate-200 rounded p-0.5 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Lista de capas cuando no hay elemento seleccionado */
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-800">
                    Elementos en la hoja ({elements.length})
                  </h3>
                </div>
                {elements.length === 0 ? (
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Aún no hay elementos. Inserta texto, tablas o imágenes desde la barra superior.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                    {[...elements].reverse().map((el) => (
                      <button
                        key={el.id}
                        type="button"
                        onClick={() => onSelectElement(el.id)}
                        className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="text-xs font-medium text-slate-800 truncate">
                          {el.name}
                        </span>
                        <span className="text-[11px] font-mono-code text-slate-400 tabular-nums shrink-0">
                          {Math.round(el.xMm)},{Math.round(el.yMm)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {activeTab === 'hoja' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold text-slate-800 mb-2">
                Tamaño de hoja y medidas exactas
              </h3>
              <div className="space-y-2">
                {Object.values(PAPER_PRESETS).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onUpdatePage({
                        preset: preset.id,
                        customWidthMm:
                          preset.id === 'personalizado'
                            ? page.customWidthMm
                            : preset.widthMm,
                        customHeightMm:
                          preset.id === 'personalizado'
                            ? page.customHeightMm
                            : preset.heightMm,
                      })
                    }
                    className={`w-full px-3 py-2 text-left rounded-lg border transition-colors flex items-center justify-between cursor-pointer ${
                      page.preset === preset.id
                        ? 'border-blue-700 bg-blue-50/70 text-blue-950'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span className="text-xs font-medium">{preset.label}</span>
                    <span className="text-[11px] font-mono-code text-slate-500 tabular-nums">
                      {preset.note}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {page.preset === 'personalizado' && (
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-500">Ancho base (mm)</span>
                  <input
                    type="number"
                    min="50"
                    step="0.5"
                    value={page.customWidthMm}
                    onChange={(e) =>
                      onUpdatePage({ customWidthMm: Math.max(50, Number(e.target.value)) })
                    }
                    className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-500">Alto base (mm)</span>
                  <input
                    type="number"
                    min="50"
                    step="0.5"
                    value={page.customHeightMm}
                    onChange={(e) =>
                      onUpdatePage({ customHeightMm: Math.max(50, Number(e.target.value)) })
                    }
                    className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded"
                  />
                </label>
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div>
                <h3 className="text-xs font-semibold text-slate-800 mb-2">
                  Márgenes predeterminados
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {MARGIN_PRESETS.map((preset) => {
                    const active = marginsEqual(page.margins, preset.margins);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          onUpdatePage({ margins: { ...preset.margins } })
                        }
                        className={`px-2 py-1.5 text-left rounded-md border transition-colors cursor-pointer ${
                          active
                            ? 'border-blue-700 bg-blue-50/70 text-blue-950'
                            : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="text-[11px] font-semibold truncate">
                          {preset.label}
                        </div>
                        <div className="text-[10px] font-mono-code text-slate-500 truncate tabular-nums">
                          {preset.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-800 mb-2">
                  Márgenes personalizados (mm)
                </h3>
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
                        value={page.margins[key]}
                        onChange={(e) =>
                          onUpdatePage({
                            margins: {
                              ...page.margins,
                              [key]: Math.max(0, Number(e.target.value)),
                            },
                          })
                        }
                        className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded"
                      />
                    </label>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 mt-3 tabular-nums">
                  Área útil actual: {Math.max(0, widthMm - page.margins.left - page.margins.right).toFixed(1)} ×{' '}
                  {Math.max(0, heightMm - page.margins.top - page.margins.bottom).toFixed(1)} mm
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'variables' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold text-slate-800 mb-1">
                Marcadores dinámicos PHP
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Cualquier texto con formato <code className="font-mono-code text-blue-700">{'{{campo}}'}</code> se convierte en un parámetro de <code className="font-mono-code">$datos['campo']</code> dentro del archivo FPDF exportado. Puedes usar saltos de línea (Enter) en cada valor.
              </p>
            </div>

            <form onSubmit={handleCreateFieldSubmit} className="flex gap-1.5">
              <input
                type="text"
                value={newVarName}
                onChange={(e) => setNewVarName(e.target.value)}
                placeholder="nuevo_campo"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono-code border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer shrink-0"
              >
                Insertar
              </button>
            </form>

            {detectedFields.length === 0 ? (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500">
                No se detectaron marcadores aún. Escribe <code className="font-mono-code">{'{{nombre}}'}</code> dentro de un cuadro de texto o tabla.
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-[11px] font-medium text-slate-500">
                  Valores de ejemplo (previsualización y valor por defecto en PHP):
                </p>
                {detectedFields.map((field) => (
                  <DynamicFieldValueEditor
                    key={field}
                    field={field}
                    value={sampleData[field] ?? ''}
                    onChange={(val) => onUpdateSampleData(field, val)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};

const DynamicFieldValueEditor: React.FC<{
  field: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ field, value, onChange }) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-mono-code font-medium text-blue-800 truncate">
          {`{{${field}}}`}
        </span>
        <button
          type="button"
          onClick={() => insertLineBreakAtCursor(textareaRef.current, value, onChange)}
          title="Insertar salto de línea"
          className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:text-blue-800 bg-slate-100 hover:bg-blue-50 border border-slate-200 rounded cursor-pointer shrink-0"
        >
          <CornerDownLeft className="w-2.5 h-2.5" />
          <span>Salto</span>
        </button>
      </div>
      <AutoGrowTextarea
        ref={textareaRef}
        disallowLineBreaks={false}
        value={value}
        onValueChange={onChange}
        placeholder={`Valor para ${field} (pulsa Enter para salto de línea)`}
        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
      />
    </div>
  );
};

const ElementAlignmentControls: React.FC<{
  el: CanvasElement;
  elements: CanvasElement[];
  page: PageConfig;
  pageWidthMm: number;
  onUpdate: (patch: Partial<CanvasElement>) => void;
}> = ({ el, elements, page, pageWidthMm, onUpdate }) => {
  const otherElements = elements.filter((item) => item.id !== el.id);
  const [targetId, setTargetId] = useState<string>('');

  const resolvedTarget =
    otherElements.find((item) => item.id === targetId) ??
    [...otherElements]
      .filter((item) => item.yMm <= el.yMm)
      .sort((a, b) => b.yMm - a.yMm)[0] ??
    otherElements[0] ??
    null;

  const currentW =
    el.type === 'table' ? getTableTotalWidthMm(el as TableElement) : el.widthMm;
  const usableW = Math.max(
    10,
    roundMm(pageWidthMm - page.margins.left - page.margins.right)
  );

  const applyWidth = (targetW: number, extraPatch: Partial<CanvasElement> = {}) => {
    if (el.type === 'table') {
      const scaled = scaleTableWidthMm(el as TableElement, targetW);
      onUpdate({ ...extraPatch, ...scaled } as Partial<CanvasElement>);
    } else {
      onUpdate({ ...extraPatch, widthMm: roundMm(Math.max(4, targetW)) });
    }
  };

  return (
    <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-2.5">
      <div className="space-y-1.5">
        <span className="block text-[11px] font-semibold text-slate-700">
          Alinear con la hoja y márgenes
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onUpdate({ xMm: roundMm(page.margins.left) })}
            className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
          >
            Izq. margen
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdate({ xMm: roundMm(Math.max(0, (pageWidthMm - currentW) / 2)) })
            }
            className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
          >
            Centrar hoja
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdate({
                xMm: roundMm(Math.max(0, pageWidthMm - page.margins.right - currentW)),
              })
            }
            className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
          >
            Der. margen
          </button>
          <button
            type="button"
            onClick={() => applyWidth(usableW, { xMm: roundMm(page.margins.left) })}
            className="px-2 py-1 text-[11px] font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded cursor-pointer"
          >
            Ancho útil ({usableW})
          </button>
        </div>
      </div>

      {resolvedTarget && (
        <div className="space-y-1.5">
          <span className="block text-[11px] font-semibold text-slate-700">
            Alinear con otro cuadro
          </span>
          <select
            aria-label="Cuadro de referencia para alinear"
            value={resolvedTarget.id}
            onChange={(e) => setTargetId(e.target.value)}
            className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
          >
            {otherElements.map((other) => (
              <option key={other.id} value={other.id}>
                {other.name} (X:{roundMm(other.xMm)} · Ancho:
                {roundMm(
                  other.type === 'table'
                    ? getTableTotalWidthMm(other as TableElement)
                    : other.widthMm
                )}
                )
              </option>
            ))}
          </select>

          {(() => {
            const targetW =
              resolvedTarget.type === 'table'
                ? getTableTotalWidthMm(resolvedTarget as TableElement)
                : resolvedTarget.widthMm;
            const targetRight = resolvedTarget.xMm + targetW;
            const targetBottom =
              resolvedTarget.yMm + getElementVisualHeightMm(resolvedTarget);
            return (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdate({ xMm: roundMm(resolvedTarget.xMm) })}
                  className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
                >
                  Mismo X (Izq.)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate({ xMm: roundMm(Math.max(0, targetRight - currentW)) })
                  }
                  className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
                >
                  Misma Der.
                </button>
                <button
                  type="button"
                  onClick={() => applyWidth(targetW)}
                  className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
                >
                  Mismo Ancho
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyWidth(targetW, { xMm: roundMm(resolvedTarget.xMm) })
                  }
                  className="px-2 py-1 text-[11px] font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded cursor-pointer"
                >
                  Igualar X y Ancho
                </button>
                <button
                  type="button"
                  onClick={() => onUpdate({ yMm: roundMm(targetBottom) })}
                  className="px-2 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded cursor-pointer"
                >
                  Pegado debajo (0 mm)
                </button>
                <button
                  type="button"
                  onClick={() => onUpdate({ yMm: roundMm(targetBottom + 2) })}
                  className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
                >
                  Debajo (+2 mm)
                </button>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};

const TextInspectorSection: React.FC<{
  el: TextElement;
  onUpdate: (patch: Partial<TextElement>) => void;
}> = ({ el, onUpdate }) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  return (
    <div className="space-y-3 pt-3 border-t border-slate-100">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-slate-700">Contenido y caja</h3>
        <button
          type="button"
          onClick={() =>
            insertLineBreakAtCursor(textareaRef.current, el.content, (next) =>
              onUpdate({ content: next })
            )
          }
          className="flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded cursor-pointer"
        >
          <CornerDownLeft className="w-3 h-3" />
          <span>Salto de línea</span>
        </button>
      </div>
      <AutoGrowTextarea
        ref={textareaRef}
        disallowLineBreaks={false}
        value={el.content}
        onValueChange={(val) => onUpdate({ content: val })}
        className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
        placeholder="Escribe texto o marcadores {{campo}} (usa Enter para saltos de línea)"
      />

      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-slate-500">Tamaño de fuente</span>
          <input
            type="number"
            min="4"
            max="72"
            step="1"
            value={el.textStyle.fontSizePt}
            onChange={(e) =>
              onUpdate({
                textStyle: {
                  ...el.textStyle,
                  fontSizePt: Math.max(4, Number(e.target.value)),
                },
              })
            }
            className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-slate-500">Interlineado (mm)</span>
          <input
            type="number"
            min="1.5"
            step="0.25"
            value={el.textStyle.lineHeightMm}
            onChange={(e) =>
              onUpdate({
                textStyle: {
                  ...el.textStyle,
                  lineHeightMm: Math.max(1.5, Number(e.target.value)),
                },
              })
            }
            className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-slate-500">Relleno interno (mm)</span>
          <input
            type="number"
            min="0"
            step="0.5"
            value={el.appearance.paddingMm}
            onChange={(e) =>
              onUpdate({
                appearance: {
                  ...el.appearance,
                  paddingMm: Math.max(0, Number(e.target.value)),
                },
              })
            }
            className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-slate-500">Borde caja (mm)</span>
          <input
            type="number"
            min="0"
            step="0.1"
            value={el.appearance.borderWidthMm}
            onChange={(e) =>
              onUpdate({
                appearance: {
                  ...el.appearance,
                  borderWidthMm: Math.max(0, Number(e.target.value)),
                },
              })
            }
            className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded"
          />
        </label>
        <label className="flex flex-col gap-1 col-span-2">
          <span className="text-[11px] text-slate-500">Color borde</span>
          <input
            type="color"
            value={el.appearance.borderColor}
            onChange={(e) =>
              onUpdate({
                appearance: {
                  ...el.appearance,
                  borderColor: e.target.value,
                },
              })
            }
            className="h-7 w-full border border-slate-200 rounded p-0.5 cursor-pointer"
          />
        </label>
      </div>
    </div>
  );
};

const TableInspectorSection: React.FC<{
  el: TableElement;
  page: PageConfig;
  selectedCell: SelectedCellRef | null;
  marginLeftMm: number;
  usableWidthMm: number;
  onUpdate: (patch: Partial<TableElement>) => void;
  onModifyStructure: (action: 'addRow' | 'removeRow' | 'addCol' | 'removeCol') => void;
  onUpdateCellContent: (row: number, col: number, content: string) => void;
  onUpdateCellWidth: (row: number, col: number, widthMm: number | null) => void;
  onUpdateColWidth: (col: number, widthMm: number) => void;
  onUpdateRowHeight: (row: number, heightMm: number) => void;
}> = ({
  el,
  page,
  selectedCell,
  marginLeftMm,
  usableWidthMm,
  onUpdate,
  onModifyStructure,
  onUpdateCellContent,
  onUpdateCellWidth,
  onUpdateColWidth,
  onUpdateRowHeight,
}) => {
  const cellTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const activeCell =
    selectedCell && selectedCell.elementId === el.id
      ? el.cells[selectedCell.row]?.[selectedCell.col]
      : null;

  const activeCellWidthMm =
    selectedCell && activeCell
      ? getTableCellWidthMm(el, selectedCell.row, selectedCell.col)
      : 20;
  const hasCustomCellWidth = Boolean(activeCell && activeCell.widthMm !== undefined);
  const totalWidthMm = roundMm(getTableTotalWidthMm(el));
  const misalignInfo = getTableRowMisalignmentInfo(el);
  const tableDisordered = isTableDisordered(el, page);

  const updateActiveCellStyle = (stylePatch: Partial<TableElement['cells'][0][0]['textStyle']>) => {
    if (!selectedCell) return;
    const nextCells = el.cells.map((row, rIdx) =>
      row.map((cell, cIdx) =>
        rIdx === selectedCell.row && cIdx === selectedCell.col
          ? { ...cell, textStyle: { ...cell.textStyle, ...stylePatch } }
          : cell
      )
    );
    onUpdate({ cells: nextCells });
  };

  return (
    <div className="space-y-3 pt-3 border-t border-slate-100">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-slate-700">Estructura de tabla</h3>
        <span className="text-[11px] font-mono-code text-slate-500 tabular-nums">
          Total: {totalWidthMm.toFixed(1)} mm
        </span>
      </div>

      {/* Botón directo para corregir tabla desordenada */}
      <button
        type="button"
        onClick={() => onUpdate(repairDisorderedTable(el, page))}
        className={`w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
          tableDisordered
            ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600 shadow-xs'
            : 'bg-blue-50 hover:bg-blue-100 text-blue-900 border-blue-200'
        }`}
      >
        <Wrench className="w-3.5 h-3.5 shrink-0" />
        <span>
          {tableDisordered ? 'Corregir tabla desordenada' : 'Corregir y ordenar tabla'}
        </span>
      </button>

      {/* Calcular y cuadrar la tabla completa */}
      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
        <span className="block text-[11px] font-semibold text-slate-800">
          Calcular y cuadrar tabla completa
        </span>
        <div className="flex items-center gap-2">
          <label className="flex-1 flex flex-col gap-0.5">
            <span className="text-[10px] text-slate-500">Ancho total (mm)</span>
            <input
              type="number"
              min={4 * Math.max(1, el.columnWidthsMm.length)}
              step="0.5"
              value={totalWidthMm}
              onChange={(e) =>
                onUpdate(scaleTableWidthMm(el, Math.max(10, Number(e.target.value))))
              }
              className="w-full px-2 py-1 text-xs font-mono-code tabular-nums bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
            />
          </label>
          <button
            type="button"
            onClick={() =>
              onUpdate({
                xMm: roundMm(marginLeftMm),
                ...scaleTableWidthMm(el, usableWidthMm),
              })
            }
            className="mt-4 px-2 py-1 text-[11px] font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded whitespace-nowrap cursor-pointer"
          >
            Ajustar a {usableWidthMm} mm
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onUpdate(distributeTableColumnsEvenly(el, totalWidthMm))}
            className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
          >
            Columnas iguales
          </button>
          <button
            type="button"
            onClick={() => onUpdate(squareTableRows(el, misalignInfo.colSumMm))}
            className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
              misalignInfo.isSquared
                ? 'text-slate-700 bg-white hover:bg-slate-100 border-slate-200'
                : 'text-amber-950 bg-amber-100 hover:bg-amber-200 border-amber-400 font-semibold'
            }`}
          >
            Cuadrar todas las filas
          </button>
        </div>

        {!misalignInfo.isSquared && (
          <p className="text-[11px] text-amber-800 leading-snug">
            {misalignInfo.mismatchedRows
              .map((m) => `Fila ${m.rowIndex + 1} (${m.widthMm} mm)`)
              .join(', ')}{' '}
            difiere del ancho base ({misalignInfo.colSumMm} mm). Pulsa «Cuadrar todas las filas» para alinear bordes.
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => onModifyStructure('addRow')}
          className="flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
        >
          <Plus className="w-3 h-3" /> Fila
        </button>
        <button
          type="button"
          disabled={el.cells.length <= 1}
          onClick={() => onModifyStructure('removeRow')}
          className="flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded disabled:opacity-40 cursor-pointer"
        >
          <Minus className="w-3 h-3" /> Fila
        </button>
        <button
          type="button"
          onClick={() => onModifyStructure('addCol')}
          className="flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
        >
          <Plus className="w-3 h-3" /> Columna
        </button>
        <button
          type="button"
          disabled={(el.cells[0]?.length ?? 1) <= 1}
          onClick={() => onModifyStructure('removeCol')}
          className="flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded disabled:opacity-40 cursor-pointer"
        >
          <Minus className="w-3 h-3" /> Columna
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-slate-500">Borde (mm)</span>
          <input
            type="number"
            min="0"
            step="0.1"
            value={el.borderWidthMm}
            onChange={(e) =>
              onUpdate({ borderWidthMm: Math.max(0, Number(e.target.value)) })
            }
            className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-slate-500">Padding</span>
          <input
            type="number"
            min="0"
            step="0.5"
            value={el.cellPaddingMm}
            onChange={(e) =>
              onUpdate({ cellPaddingMm: Math.max(0, Number(e.target.value)) })
            }
            className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-slate-500">Color</span>
          <input
            type="color"
            value={el.borderColor}
            onChange={(e) => onUpdate({ borderColor: e.target.value })}
            className="h-7 w-full border border-slate-200 rounded p-0.5 cursor-pointer"
          />
        </label>
      </div>

      {/* Anchos base de todas las columnas */}
      <div className="pt-2 border-t border-slate-100 space-y-1.5">
        <span className="block text-[11px] font-medium text-slate-600">
          Anchos base por columna (mm) — Suma: {misalignInfo.colSumMm} mm
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          {el.columnWidthsMm.map((colW, colIdx) => (
            <label key={colIdx} className="flex flex-col gap-0.5">
              <span className="text-[10px] text-slate-400">Col {colIdx + 1}</span>
              <input
                type="number"
                min="4"
                step="0.5"
                value={colW}
                onChange={(e) =>
                  onUpdateColWidth(colIdx, Math.max(4, Number(e.target.value)))
                }
                className="px-1.5 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded focus:outline-none focus:border-blue-600"
              />
            </label>
          ))}
        </div>
      </div>

      {activeCell && selectedCell && (
        <div className="pt-3 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-blue-800">
              Celda activa (Fila {selectedCell.row + 1}, Col {selectedCell.col + 1})
            </p>
            <button
              type="button"
              onClick={() =>
                insertLineBreakAtCursor(
                  cellTextareaRef.current,
                  activeCell.content,
                  (next) => onUpdateCellContent(selectedCell.row, selectedCell.col, next)
                )
              }
              className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded cursor-pointer"
            >
              <CornerDownLeft className="w-2.5 h-2.5" />
              <span>Salto</span>
            </button>
          </div>
          <AutoGrowTextarea
            ref={cellTextareaRef}
            disallowLineBreaks={false}
            value={activeCell.content}
            onValueChange={(val) =>
              onUpdateCellContent(selectedCell.row, selectedCell.col, val)
            }
            placeholder="Contenido o {{campo}} (Enter para salto de línea)"
            className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded focus:outline-none focus:border-blue-600"
          />

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-500">Tamaño de fuente</span>
              <input
                type="number"
                min="4"
                max="72"
                step="1"
                value={activeCell.textStyle.fontSizePt}
                onChange={(e) =>
                  updateActiveCellStyle({
                    fontSizePt: Math.max(4, Number(e.target.value)),
                  })
                }
                className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-500">Interlineado (mm)</span>
              <input
                type="number"
                min="1.5"
                step="0.25"
                value={activeCell.textStyle.lineHeightMm}
                onChange={(e) =>
                  updateActiveCellStyle({
                    lineHeightMm: Math.max(1.5, Number(e.target.value)),
                  })
                }
                className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-500">Ancho toda la col. (mm)</span>
              <input
                type="number"
                min="4"
                step="0.5"
                value={el.columnWidthsMm[selectedCell.col] ?? 20}
                onChange={(e) =>
                  onUpdateColWidth(selectedCell.col, Math.max(4, Number(e.target.value)))
                }
                className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-500">Alto fila (mm)</span>
              <input
                type="number"
                min="4"
                step="0.5"
                value={el.rowHeightsMm[selectedCell.row] ?? 8}
                onChange={(e) =>
                  onUpdateRowHeight(selectedCell.row, Math.max(4, Number(e.target.value)))
                }
                className="px-2 py-1 text-xs font-mono-code tabular-nums border border-slate-200 rounded"
              />
            </label>
          </div>

          {/* Ancho individual de la celda (opcional) */}
          <div className="p-2.5 rounded-lg bg-blue-50/50 border border-blue-200/80 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-blue-950">
                Ancho solo de esta celda (mm)
              </span>
              {hasCustomCellWidth && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCellWidth(selectedCell.row, selectedCell.col, null)
                  }
                  title="Volver al ancho de la columna"
                  className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium text-blue-800 bg-white hover:bg-blue-100 border border-blue-200 rounded cursor-pointer"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>Igualar a col.</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="4"
                step="0.5"
                value={activeCellWidthMm}
                onChange={(e) =>
                  onUpdateCellWidth(
                    selectedCell.row,
                    selectedCell.col,
                    Math.max(4, Number(e.target.value))
                  )
                }
                className="flex-1 min-w-0 px-2 py-1 text-xs font-mono-code tabular-nums bg-white border border-blue-200 rounded focus:outline-none focus:border-blue-600"
              />
              <span className="text-[10px] font-medium text-slate-500 shrink-0">
                {hasCustomCellWidth ? 'Personalizado' : 'Igual a col.'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Sección configurable para Recomendaciones / Fila pie */}
      <div className="pt-3 border-t border-slate-100 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">
            Fila pie (Recomendaciones)
          </span>
          {el.footerRowLabel ? (
            <button
              type="button"
              onClick={() =>
                onUpdate({
                  footerRowLabel: undefined,
                  footerRowValueKey: undefined,
                })
              }
              className="text-[11px] text-red-600 hover:underline cursor-pointer"
            >
              Quitar
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                onUpdate({
                  footerRowLabel: 'Recomendaciones:',
                  footerRowValueKey: 'recomendaciones',
                  footerRowHeightMm: 14,
                  footerRowFontSizePt: 8.5,
                  footerRowLineHeightMm: 4.0,
                })
              }
              className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              + Agregar fila pie
            </button>
          )}
        </div>

        {el.footerRowLabel !== undefined && (
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-500">Alto mínimo (mm)</span>
                <input
                  type="number"
                  min="6"
                  step="0.5"
                  value={el.footerRowHeightMm ?? 14}
                  onChange={(e) =>
                    onUpdate({
                      footerRowHeightMm: Math.max(6, Number(e.target.value)),
                    })
                  }
                  className="px-2 py-1 text-xs font-mono-code tabular-nums bg-white border border-slate-200 rounded"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-500">Tamaño de fuente</span>
                <input
                  type="number"
                  min="4"
                  max="72"
                  step="1"
                  value={
                    el.footerRowFontSizePt ??
                    el.cells[1]?.[0]?.textStyle.fontSizePt ??
                    9
                  }
                  onChange={(e) =>
                    onUpdate({
                      footerRowFontSizePt: Math.max(4, Number(e.target.value)),
                    })
                  }
                  className="px-2 py-1 text-xs font-mono-code tabular-nums bg-white border border-slate-200 rounded"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-500">Interlineado (mm)</span>
                <input
                  type="number"
                  min="1.5"
                  step="0.25"
                  value={el.footerRowLineHeightMm ?? 4.0}
                  onChange={(e) =>
                    onUpdate({
                      footerRowLineHeightMm: Math.max(1.5, Number(e.target.value)),
                    })
                  }
                  className="px-2 py-1 text-xs font-mono-code tabular-nums bg-white border border-slate-200 rounded"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-500">Etiqueta</span>
                <input
                  type="text"
                  value={el.footerRowLabel}
                  onChange={(e) => onUpdate({ footerRowLabel: e.target.value })}
                  className="px-2 py-1 text-xs bg-white border border-slate-200 rounded"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-500">
                Campo dinámico PHP (ej. recomendaciones)
              </span>
              <input
                type="text"
                value={el.footerRowValueKey ?? ''}
                onChange={(e) =>
                  onUpdate({
                    footerRowValueKey: e.target.value.replace(/[^a-zA-Z0-9_.-]/g, ''),
                  })
                }
                placeholder="recomendaciones"
                className="px-2 py-1 text-xs font-mono-code bg-white border border-slate-200 rounded"
              />
            </label>
          </div>
        )}
      </div>

      <label className="flex flex-col gap-1 pt-2 border-t border-slate-100">
        <span className="text-[11px] text-slate-500">
          Clave de filas dinámicas PHP (opcional, ej. partidas)
        </span>
        <input
          type="text"
          value={el.dynamicRowsKey ?? ''}
          placeholder="ej. partidas"
          onChange={(e) =>
            onUpdate({
              dynamicRowsKey: e.target.value.replace(/[^a-zA-Z0-9_]/g, ''),
            })
          }
          className="px-2 py-1 text-xs font-mono-code border border-slate-200 rounded focus:outline-none focus:border-blue-600"
        />
      </label>
    </div>
  );
};
