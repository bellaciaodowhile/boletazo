import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { TemplateDocument } from '../types/template';
import { generateSingleFileFpdfPhp } from '../utils/fpdfGenerator';
import { extractDynamicFieldsFromElements, getPageDimensionsMm } from '../utils/paperSizes';

interface PhpExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: TemplateDocument;
}

export const PhpExportModal: React.FC<PhpExportModalProps> = ({
  isOpen,
  onClose,
  document: doc,
}) => {
  const [copied, setCopied] = useState(false);
  const [fileName, setFileName] = useState('plantilla.php');

  const phpCode = useMemo(() => {
    if (!isOpen) return '';
    return generateSingleFileFpdfPhp(doc);
  }, [isOpen, doc]);

  if (!isOpen) return null;

  const fields = extractDynamicFieldsFromElements(doc.elements);
  const dims = getPageDimensionsMm(doc.page);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(phpCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback
    }
  };

  const handleDownload = () => {
    const normalized = fileName.trim().endsWith('.php')
      ? fileName.trim()
      : `${fileName.trim() || 'plantilla'}.php`;
    const blob = new Blob([phpCode], { type: 'application/x-httpd-php;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = normalized;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px] z-50 flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-5xl max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Exportar Archivo Único FPDF (.php)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {doc.name} · {dims.widthMm.toFixed(1)} × {dims.heightMm.toFixed(1)} mm ·{' '}
              {fields.length} marcadores dinámicos
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <input
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              aria-label="Nombre del archivo PHP"
              className="px-2.5 py-1.5 text-xs font-mono-code border border-slate-200 rounded-md flex-1 sm:flex-none sm:w-40 min-w-0 focus:outline-none focus:border-blue-600"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar código</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Descargar {fileName.endsWith('.php') ? fileName : `${fileName}.php`}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Guía rápida de uso en PHP */}
        <div className="px-4 sm:px-6 py-2.5 sm:py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 sm:gap-4 text-xs">
          <div className="text-slate-600">
            Incluye este archivo en tu proyecto PHP junto a{' '}
            <code className="font-mono-code text-slate-900">fpdf.php</code> y llama a{' '}
            <code className="font-mono-code text-blue-800 break-all">generarPlantillaPDF($datos, 'I', 'salida.pdf')</code>.
          </div>
          {fields.length > 0 && (
            <div className="text-[11px] font-mono-code text-slate-500 truncate max-w-full sm:max-w-md">
              Campos: {fields.map((f) => `$datos['${f}']`).join(', ')}
            </div>
          )}
        </div>

        {/* Visor de código fuente PHP */}
        <div className="flex-1 overflow-auto bg-slate-950 text-slate-100 p-3 sm:p-5">
          <pre className="text-xs font-mono-code leading-relaxed whitespace-pre">
            <code>{phpCode}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
