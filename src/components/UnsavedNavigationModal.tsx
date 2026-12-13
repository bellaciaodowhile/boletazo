import React from 'react';
import { AlertTriangle, ArrowRight, Save, X } from 'lucide-react';

export interface UnsavedModuleChanges {
  moduleLabel: string;
  items: string[];
  onDiscard?: () => void;
}

interface UnsavedNavigationModalProps {
  open: boolean;
  unsaved: UnsavedModuleChanges | null;
  targetLabel: string;
  onStayAndSave: () => void;
  onLeaveWithoutSaving: () => void;
}

export const UnsavedNavigationModal: React.FC<UnsavedNavigationModalProps> = ({
  open,
  unsaved,
  targetLabel,
  onStayAndSave,
  onLeaveWithoutSaving,
}) => {
  if (!open || !unsaved || unsaved.items.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unsaved-nav-modal-title"
      onClick={onStayAndSave}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 bg-amber-50 border-b border-amber-200 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h3
                id="unsaved-nav-modal-title"
                className="text-sm font-bold text-amber-950"
              >
                Cambios sin guardar en {unsaved.moduleLabel}
              </h3>
              <p className="text-[11px] text-amber-900/80 mt-0.5">
                Destino seleccionado: <strong>{targetLabel}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onStayAndSave}
            aria-label="Cerrar"
            className="p-1 text-amber-800/70 hover:text-amber-950 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3.5 text-xs text-slate-700">
          <p className="leading-relaxed">
            Tienes cambios pendientes por guardar. Si sales hacia{' '}
            <strong className="text-slate-900">{targetLabel}</strong> ahora, se
            perderán los datos que aún no has guardado:
          </p>

          <ul className="space-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-3">
            {unsaved.items.map((item, idx) => (
              <li
                key={`${idx}-${item}`}
                className="flex items-start gap-2 text-slate-800 font-medium leading-snug"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-600 mt-1.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <p className="text-[11px] text-slate-500">
            ¿Deseas salir igualmente sin guardar, o prefieres quedarte para guardar tus cambios primero?
          </p>
        </div>

        <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button
            type="button"
            onClick={onLeaveWithoutSaving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded-lg transition-colors cursor-pointer"
          >
            <span>Salir sin guardar</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onStayAndSave}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Quedarme y guardar</span>
          </button>
        </div>
      </div>
    </div>
  );
};
