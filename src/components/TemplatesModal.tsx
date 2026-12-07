import React from 'react';
import { FilePlus2, FolderOpen, Trash2, X } from 'lucide-react';
import { TemplateDocument } from '../types/template';
import { PAPER_PRESETS, getPageDimensionsMm } from '../utils/paperSizes';

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  starterTemplates: TemplateDocument[];
  savedTemplates: TemplateDocument[];
  activeTemplateId: string;
  onSelectTemplate: (tpl: TemplateDocument) => void;
  onCreateBlank: () => void;
  onSaveCurrentAsCopy: () => void;
  onDeleteSaved: (id: string) => void;
}

export const TemplatesModal: React.FC<TemplatesModalProps> = ({
  isOpen,
  onClose,
  starterTemplates,
  savedTemplates,
  activeTemplateId,
  onSelectTemplate,
  onCreateBlank,
  onSaveCurrentAsCopy,
  onDeleteSaved,
}) => {
  if (!isOpen) return null;

  const renderCard = (tpl: TemplateDocument, isSaved: boolean) => {
    const dims = getPageDimensionsMm(tpl.page);
    const preset = PAPER_PRESETS[tpl.page.preset] ?? PAPER_PRESETS.a4;
    const isActive = tpl.id === activeTemplateId;

    return (
      <div
        key={tpl.id}
        className={`p-4 rounded-lg border transition-colors flex flex-col justify-between gap-3 ${
          isActive
            ? 'border-blue-700 bg-blue-50/40'
            : 'border-slate-200 bg-white hover:border-slate-300'
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-900">{tpl.name}</h4>
            {isSaved && (
              <button
                type="button"
                onClick={() => onDeleteSaved(tpl.id)}
                title="Eliminar plantilla guardada"
                className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1 line-clamp-2">{tpl.description}</p>
          <p className="text-[11px] text-slate-400 mt-2 tabular-nums">
            {preset.shortLabel} · {tpl.page.orientation === 'portrait' ? 'Vertical' : 'Horizontal'} ·{' '}
            {dims.widthMm.toFixed(0)}×{dims.heightMm.toFixed(0)} mm · {tpl.elements.length} elementos
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onSelectTemplate(tpl);
            onClose();
          }}
          className="w-full px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
        >
          Abrir en editor
        </button>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] z-50 flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] sm:max-h-[86vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Biblioteca de Plantillas
            </h2>
            <p className="text-xs text-slate-500">
              Carga un modelo base A4, Carta, Oficio o personalizado, o continúa editando tus diseños guardados.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                onSaveCurrentAsCopy();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Guardar copia actual</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCreateBlank();
                onClose();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Nueva hoja en blanco</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer ml-auto sm:ml-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-6">
          {/* Guardadas por el usuario */}
          <div>
            <h3 className="text-xs font-semibold text-slate-700 mb-3">
              Mis plantillas guardadas ({savedTemplates.length})
            </h3>
            {savedTemplates.length === 0 ? (
              <div className="p-4 border border-dashed border-slate-200 rounded-lg text-xs text-slate-500">
                No tienes plantillas guardadas todavía. Usa el botón "Guardar" en la barra superior para conservar tu diseño actual en este navegador.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {savedTemplates.map((tpl) => renderCard(tpl, true))}
              </div>
            )}
          </div>

          {/* Modelos base */}
          <div>
            <h3 className="text-xs font-semibold text-slate-700 mb-3">
              Plantillas base incluidas
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {starterTemplates.map((tpl) => renderCard(tpl, false))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
