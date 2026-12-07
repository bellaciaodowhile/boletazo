import React from 'react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';

export type SaveToastStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface SaveToastState {
  status: SaveToastStatus;
  message: string;
}

interface SaveStatusToastProps {
  status: SaveToastStatus;
  message: string;
  onDismiss: () => void;
}

export const SaveStatusToast: React.FC<SaveStatusToastProps> = ({
  status,
  message,
  onDismiss,
}) => {
  if (status === 'idle') return null;

  if (status === 'saving') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-10 right-4 z-50 pointer-events-auto bg-white border border-blue-200 rounded-xl shadow-lg px-3.5 py-2.5 flex items-center gap-2.5 max-w-xs"
      >
        <Loader2 className="w-4 h-4 text-blue-700 animate-spin shrink-0" />
        <span className="text-xs font-medium text-slate-700">
          {message || 'Guardando cambios...'}
        </span>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        role="alert"
        aria-live="assertive"
        className="fixed bottom-10 right-4 z-50 pointer-events-auto bg-white border border-red-200 rounded-xl shadow-lg px-3.5 py-2.5 flex items-center gap-2.5 max-w-sm"
      >
        <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
        <span className="text-xs font-medium text-red-800 leading-snug">
          {message || 'No se pudieron guardar los cambios.'}
        </span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Cerrar notificación"
          className="ml-1 p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-10 right-4 z-50 pointer-events-auto bg-white border border-emerald-200 rounded-xl shadow-lg px-3.5 py-2.5 flex items-center gap-2.5 max-w-xs"
    >
      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
      <span className="text-xs font-semibold text-emerald-900">
        {message || 'Guardado correctamente'}
      </span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Cerrar notificación"
        className="ml-1 p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
