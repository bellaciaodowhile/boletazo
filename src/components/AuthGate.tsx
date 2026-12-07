import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Loader2, Play, X } from 'lucide-react';
import { DeveloperFooter } from './DeveloperFooter';

interface AuthGateProps {
  onVerifyAndLogin: (
    usuario: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

const JUMPSHARE_EMBED_URL = 'https://jumpshare.com/embed/fwI8SsHoxQGnz9cCdapX';

export const AuthGate: React.FC<AuthGateProps> = ({ onVerifyAndLogin }) => {
  const [usuarioInput, setUsuarioInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const fullscreenContainerRef = useRef<HTMLDivElement | null>(null);

  const openFullscreenVideo = () => {
    setVideoModalOpen(true);
  };

  const closeFullscreenVideo = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {
        // Ignore if browser rejects exitFullscreen
      });
    }
    setVideoModalOpen(false);
  };

  useEffect(() => {
    if (!videoModalOpen) return;

    const el = fullscreenContainerRef.current;
    if (el && typeof el.requestFullscreen === 'function') {
      void el.requestFullscreen().catch(() => {
        // Full-viewport fixed overlay remains active even inside nested iframes
      });
    }

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeFullscreenVideo();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [videoModalOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = usuarioInput.trim().toLowerCase();
    if (!clean) {
      setErrorMsg('Ingresa tu usuario para iniciar sesión.');
      return;
    }

    setIsVerifying(true);
    setErrorMsg('');
    try {
      const result = await onVerifyAndLogin(clean);
      if (!result.ok) {
        setErrorMsg(
          result.error ??
            'Usuario no reconocido. Verifica tu usuario e intenta nuevamente.'
        );
      }
    } catch {
      setErrorMsg(
        'No se pudo verificar tu usuario en este momento. Intenta nuevamente.'
      );
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full grid grid-cols-1 lg:grid-cols-2 bg-white">
      {/* Mitad izquierda (escritorio lg+): Previsualización del video sin controles ni título superior + botón Play azul */}
      <div className="hidden lg:flex relative h-[100dvh] w-full bg-slate-950 overflow-hidden items-center justify-center">
        {!videoModalOpen && (
          <iframe
            src={JUMPSHARE_EMBED_URL}
            title="Previsualización del video"
            tabIndex={-1}
            aria-hidden="true"
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[max(100%,177.78dvh)] h-[max(100dvh,28.125vw)] scale-[1.18] border-0 pointer-events-none select-none"
          />
        )}
        <button
          type="button"
          onClick={openFullscreenVideo}
          aria-label="Reproducir video en pantalla completa"
          className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/20 hover:bg-slate-950/10 transition-colors cursor-pointer group"
        >
          <span className="w-24 h-24 rounded-full bg-blue-600 group-hover:bg-blue-500 group-active:scale-95 text-white flex items-center justify-center shadow-2xl shadow-blue-950/80 ring-8 ring-blue-500/25 transition-all">
            <Play className="w-10 h-10 fill-current ml-1" />
          </span>
        </button>
      </div>

      {/* Mitad derecha a pantalla completa (y pantalla completa en móviles): Formulario */}
      <main className="min-h-[100dvh] lg:h-[100dvh] w-full bg-white flex flex-col justify-center items-center px-6 sm:px-10 lg:px-14 py-8 lg:border-l lg:border-slate-200">
        <div className="w-full max-w-sm">
          <div className="space-y-1.5">
            <span className="inline-block text-xs font-bold tracking-tight text-blue-700">
              Boletazo
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Iniciar sesión
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Ingresa tu usuario para acceder a tu cuenta.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">
                Usuario de acceso
              </span>
              <input
                type="text"
                value={usuarioInput}
                onChange={(e) => {
                  setUsuarioInput(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Ingresa tu usuario"
                autoComplete="username"
                autoFocus
                disabled={isVerifying}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700 disabled:bg-slate-50"
              />
            </label>

            {errorMsg && (
              <div
                role="alert"
                className="px-3 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isVerifying}
              className="w-full px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2 min-h-[44px]"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verificando acceso...</span>
                </>
              ) : (
                <>
                  <span>Iniciar sesión</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Previsualización del video en pantallas pequeñas con botón Play azul */}
          <div className="lg:hidden mt-6 pt-5 border-t border-slate-100">
            <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-200 shadow-sm">
              {!videoModalOpen && (
                <iframe
                  src={JUMPSHARE_EMBED_URL}
                  title="Previsualización del video"
                  tabIndex={-1}
                  aria-hidden="true"
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full scale-[1.18] border-0 pointer-events-none select-none"
                />
              )}
              <button
                type="button"
                onClick={openFullscreenVideo}
                aria-label="Reproducir video en pantalla completa"
                className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/20 hover:bg-slate-950/10 transition-colors cursor-pointer group"
              >
                <span className="w-16 h-16 rounded-full bg-blue-600 group-hover:bg-blue-500 text-white flex items-center justify-center shadow-xl shadow-blue-950/60 ring-4 ring-blue-500/25 transition-transform group-active:scale-95">
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                </span>
              </button>
            </div>
          </div>

          <DeveloperFooter variant="inline" />
        </div>
      </main>

      {/* Vista a pantalla completa al pulsar Play (recorta barra superior con título y controles inferiores) */}
      {videoModalOpen && (
        <div
          ref={fullscreenContainerRef}
          className="fixed inset-0 z-50 bg-black overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Video en pantalla completa"
        >
          <button
            type="button"
            onClick={closeFullscreenVideo}
            aria-label="Cerrar video"
            className="fixed top-4 right-4 z-20 p-2.5 text-white/85 hover:text-white bg-slate-900/75 hover:bg-slate-800 rounded-full cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <iframe
            id="js_video_iframe"
            src={JUMPSHARE_EMBED_URL}
            title="Video de presentación"
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[max(100vw,177.78dvh)] h-[max(100dvh,56.25vw)] scale-[1.18] border-0"
          />
        </div>
      )}
    </div>
  );
};
