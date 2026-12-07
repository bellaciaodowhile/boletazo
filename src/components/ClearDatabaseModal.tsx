import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Database, ShieldAlert, Trash2, X } from 'lucide-react';

interface ClearDatabaseModalProps {
  isOpen: boolean;
  estudiantesCount: number;
  boletasCount: number;
  indicatorsCount: number;
  maestrasCount: number;
  extraTeachersCount?: number;
  supabaseReady: boolean;
  onClose: () => void;
  onConfirmClear: (options: {
    includeMaestras: boolean;
  }) => Promise<{ ok: boolean; message: string }>;
}

const REQUIRED_PHRASE = 'VACIAR BASE DE DATOS';

export const ClearDatabaseModal: React.FC<ClearDatabaseModalProps> = ({
  isOpen,
  estudiantesCount,
  boletasCount,
  indicatorsCount,
  maestrasCount,
  extraTeachersCount = 0,
  supabaseReady,
  onClose,
  onConfirmClear,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [checkDataLoss, setCheckDataLoss] = useState(false);
  const [checkNoBackupNeeded, setCheckNoBackupNeeded] = useState(false);
  const [includeMaestras, setIncludeMaestras] = useState(false);
  const [phraseInput, setPhraseInput] = useState('');
  const [countdown, setCountdown] = useState(3);
  const [isClearing, setIsClearing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setCheckDataLoss(false);
    setCheckNoBackupNeeded(false);
    setIncludeMaestras(false);
    setPhraseInput('');
    setCountdown(3);
    setIsClearing(false);
    setErrorMsg(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || step !== 2) return;
    setCountdown(3);
    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, step]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isClearing) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isClearing, onClose]);

  if (!isOpen) return null;

  const isPhraseExact = phraseInput.trim() === REQUIRED_PHRASE;
  const canProceedToStep2 = checkDataLoss && checkNoBackupNeeded && isPhraseExact;

  const handleFinalConfirm = async () => {
    if (step !== 2 || countdown > 0 || isClearing) return;
    setIsClearing(true);
    setErrorMsg(null);
    try {
      const res = await onConfirmClear({ includeMaestras });
      if (res.ok) {
        onClose();
      } else {
        setErrorMsg(res.message);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo vaciar la base de datos.'
      );
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/70 backdrop-blur-[2px] z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-db-modal-title"
      onClick={() => {
        if (!isClearing) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border-2 border-red-300 rounded-xl shadow-2xl w-full max-w-lg max-h-[92dvh] overflow-y-auto"
      >
        {/* Cabecera */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-red-200 bg-red-50 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0 mt-0.5">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="clear-db-modal-title"
                className="text-sm font-bold text-red-950"
              >
                Súper Confirmación · Vaciar Base de Datos
              </h3>
              <p className="text-[11px] text-red-800 mt-0.5">
                Paso {step} de 2 · Acción destructiva permanente (Solo Administrador)
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isClearing}
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-1 text-red-700/70 hover:text-red-950 rounded-md cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Resumen exacto de registros que serán eliminados */}
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Database className="w-3.5 h-3.5 text-red-600" />
              <span>Registros que se eliminarán permanentemente:</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs tabular-nums">
              <div className="p-2 rounded bg-white border border-slate-200">
                <div className="text-[11px] text-slate-500">Estudiantes</div>
                <div className="text-sm font-bold text-red-700">{estudiantesCount}</div>
              </div>
              <div className="p-2 rounded bg-white border border-slate-200">
                <div className="text-[11px] text-slate-500">Boletas</div>
                <div className="text-sm font-bold text-red-700">{boletasCount}</div>
              </div>
              <div className="p-2 rounded bg-white border border-slate-200">
                <div className="text-[11px] text-slate-500">Indicadores</div>
                <div className="text-sm font-bold text-red-700">{indicatorsCount}</div>
              </div>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Se conservará la configuración institucional del plantel y tu plantilla visual FPDF.
              {supabaseReady && (
                <strong className="text-red-800">
                  {' '}
                  También se vaciarán los registros remotos en Supabase.
                </strong>
              )}
            </p>
          </div>

          {step === 1 ? (
            <>
              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-red-200 bg-red-50/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkDataLoss}
                  onChange={(e) => setCheckDataLoss(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-red-300 text-red-600 focus:ring-red-500 shrink-0 cursor-pointer"
                />
                <span className="text-xs text-slate-800 leading-relaxed">
                  Entiendo que <strong>todos los alumnos, boletas e indicadores</strong> de todos los niveles y grados serán eliminados de forma irreversible.
                </span>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-red-200 bg-red-50/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkNoBackupNeeded}
                  onChange={(e) => setCheckNoBackupNeeded(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-red-300 text-red-600 focus:ring-red-500 shrink-0 cursor-pointer"
                />
                <span className="text-xs text-slate-800 leading-relaxed">
                  Confirmo que ya respaldé la información necesaria o deseo reiniciar el sistema desde cero.
                </span>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeMaestras}
                  onChange={(e) => setIncludeMaestras(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-500 shrink-0 cursor-pointer"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  <strong>Opcional:</strong> También eliminar las{' '}
                  <strong>{maestrasCount}</strong> cuentas de maestras
                  {extraTeachersCount > 0 ? (
                    <>
                      {' '}
                      y los <strong>{extraTeachersCount}</strong> profesores de extraacadémica
                    </>
                  ) : null}{' '}
                  registrados.
                </span>
              </label>

              <div className="space-y-1.5">
                <label
                  htmlFor="super-confirm-db-phrase"
                  className="block text-xs font-semibold text-slate-900"
                >
                  Para continuar, escribe exactamente en mayúsculas:{' '}
                  <code className="px-1.5 py-0.5 bg-red-100 text-red-900 rounded font-mono-code select-all">
                    {REQUIRED_PHRASE}
                  </code>
                </label>
                <input
                  id="super-confirm-db-phrase"
                  type="text"
                  value={phraseInput}
                  onChange={(e) => setPhraseInput(e.target.value)}
                  placeholder={`Escribe: ${REQUIRED_PHRASE}`}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  autoFocus
                  className={`w-full px-3 py-2 text-xs font-mono-code rounded-lg border focus:outline-none ${
                    isPhraseExact
                      ? 'border-emerald-500 bg-emerald-50/40 text-slate-900'
                      : phraseInput.length > 0
                        ? 'border-red-400 bg-red-50/30 text-slate-900'
                        : 'border-slate-300 bg-white text-slate-900 focus:border-red-500'
                  }`}
                />
                {phraseInput.length > 0 && !isPhraseExact && (
                  <p className="text-[11px] text-red-700">
                    Debe coincidir exactamente con{' '}
                    <span className="font-mono-code font-semibold">{REQUIRED_PHRASE}</span>.
                  </p>
                )}
                {isPhraseExact && (
                  <p className="text-[11px] text-emerald-700 font-medium flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>Frase de seguridad verificada.</span>
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={!canProceedToStep2}
                  onClick={() => setStep(2)}
                  className={`w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    canProceedToStep2
                      ? 'bg-red-600 hover:bg-red-700 text-white cursor-pointer'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Continuar a verificación final</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="p-4 rounded-xl bg-red-50 border-2 border-red-300 space-y-2 text-center">
                <AlertTriangle className="w-8 h-8 text-red-600 mx-auto" />
                <h4 className="text-sm font-bold text-red-950">
                  Última advertencia antes de vaciar todo
                </h4>
                <p className="text-xs text-red-900 leading-relaxed">
                  Estás a un clic de borrar <strong>{estudiantesCount}</strong> estudiantes,{' '}
                  <strong>{boletasCount}</strong> boletas y{' '}
                  <strong>{indicatorsCount}</strong> indicadores
                  {includeMaestras
                    ? ` junto con ${maestrasCount} maestras${extraTeachersCount > 0 ? ` y ${extraTeachersCount} profesores de extraacadémica` : ''}`
                    : ''}
                  .
                  {supabaseReady
                    ? ' Los datos en Supabase también se borrarán inmediatamente.'
                    : ''}
                </p>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-100 border border-red-300 text-xs text-red-900 font-medium">
                  {errorMsg}
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isClearing}
                  onClick={() => setStep(1)}
                  className="w-full sm:w-auto px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                >
                  ← Volver atrás
                </button>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    disabled={isClearing}
                    onClick={onClose}
                    className="w-full sm:w-auto px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={countdown > 0 || isClearing}
                    onClick={() => void handleFinalConfirm()}
                    className={`w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-colors ${
                      countdown === 0 && !isClearing
                        ? 'bg-red-700 hover:bg-red-800 text-white cursor-pointer'
                        : 'bg-red-200 text-red-700 cursor-not-allowed'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {isClearing
                        ? 'Vaciando base de datos...'
                        : countdown > 0
                          ? `Espera ${countdown}s para confirmar`
                          : 'VACIAR BASE DE DATOS DEFINITIVAMENTE'}
                    </span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
