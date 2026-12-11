import React, { useEffect, useState } from 'react';
import { Check, Copy, Mail, MessageCircle, X } from 'lucide-react';
import { CURRENT_APP_VERSION } from '../data/changelog';

const DEV_EMAIL = 'couzardi@gmail.com';
const DEV_WHATSAPP_DISPLAY = '4122974011';
const DEV_WHATSAPP_URL = 'https://wa.me/584122974011';

interface DeveloperFooterProps {
  variant?: 'bar' | 'inline';
}

export const DeveloperFooter: React.FC<DeveloperFooterProps> = ({
  variant = 'bar',
}) => {
  const [open, setOpen] = useState(false);
  const [copiedField, setCopiedField] = useState<'email' | 'whatsapp' | null>(
    null
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleCopy = async (value: string, field: 'email' | 'whatsapp') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((cur) => (cur === field ? null : cur));
      }, 1800);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  return (
    <>
      {variant === 'bar' ? (
        <footer className="shrink-0 bg-white/85 border-t border-slate-200/80 px-4 py-1 flex items-center justify-end">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-slate-400 select-none">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="hover:text-slate-600 transition-colors cursor-pointer"
            >
              by lizardi
            </button>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{CURRENT_APP_VERSION}</span>
          </div>
        </footer>
      ) : (
        <footer className="pt-6 text-center">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-slate-400 select-none">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="hover:text-slate-600 transition-colors cursor-pointer"
            >
              by lizardi
            </button>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{CURRENT_APP_VERSION}</span>
          </div>
        </footer>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Información de contacto del desarrollador"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
              <div>
                <h2 className="text-xs font-bold text-slate-900">
                  Contacto del desarrollador
                </h2>
                <p className="text-[11px] text-slate-500">
                  Soporte y comunicación directa · Lizardi · {CURRENT_APP_VERSION}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar contacto"
                className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/60">
                <a
                  href={`mailto:${DEV_EMAIL}`}
                  className="flex items-center gap-2.5 min-w-0 flex-1 group"
                >
                  <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Correo
                    </div>
                    <div className="text-xs font-semibold text-slate-800 group-hover:text-blue-700 truncate transition-colors">
                      {DEV_EMAIL}
                    </div>
                  </div>
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy(DEV_EMAIL, 'email')}
                  aria-label="Copiar correo"
                  title="Copiar correo"
                  className="px-2 py-1.5 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-white border border-slate-200 rounded-md transition-colors cursor-pointer flex items-center gap-1 shrink-0"
                >
                  {copiedField === 'email' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/60">
                <a
                  href={DEV_WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 min-w-0 flex-1 group"
                >
                  <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                    <MessageCircle className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      WhatsApp
                    </div>
                    <div className="text-xs font-semibold text-slate-800 group-hover:text-emerald-700 tabular-nums truncate transition-colors">
                      {DEV_WHATSAPP_DISPLAY}
                    </div>
                  </div>
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy(DEV_WHATSAPP_DISPLAY, 'whatsapp')}
                  aria-label="Copiar WhatsApp"
                  title="Copiar WhatsApp"
                  className="px-2 py-1.5 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-white border border-slate-200 rounded-md transition-colors cursor-pointer flex items-center gap-1 shrink-0"
                >
                  {copiedField === 'whatsapp' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
