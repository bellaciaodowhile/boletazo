import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  ShieldAlert,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  SUPABASE_MIGRATION_GRADOS_SQL,
  SUPABASE_MIGRATION_LAPSOS_HISTORIAL_SQL,
  SUPABASE_SCHEMA_SQL,
} from '../data/supabaseSchemaSql';
import { checkLapsosTablesInSupabase } from '../services/supabaseService';
import { SupabaseConnectionConfig } from '../types/school';

interface SupabaseConfigViewProps {
  config: SupabaseConnectionConfig;
  isConfigured: boolean;
  dbStats?: {
    estudiantes: number;
    boletas: number;
    indicators: number;
    maestras: number;
  };
  onUpdateConfig: (next: SupabaseConnectionConfig) => void;
  onTestConnection: () => Promise<{ ok: boolean; message: string }>;
  onPushSeedOrCurrentToSupabase: () => Promise<{ ok: boolean; message: string }>;
  onPullFromSupabase: () => Promise<{ ok: boolean; message: string }>;
  onDownloadFullBackupJson?: () => void;
  onOpenClearDatabaseModal?: () => void;
}

export const SupabaseConfigView: React.FC<SupabaseConfigViewProps> = ({
  config,
  isConfigured,
  dbStats,
  onUpdateConfig,
  onTestConnection,
  onPushSeedOrCurrentToSupabase,
  onPullFromSupabase,
  onDownloadFullBackupJson,
  onOpenClearDatabaseModal,
}) => {
  const [urlInput, setUrlInput] = useState(config.url);
  const [anonKeyInput, setAnonKeyInput] = useState(config.anonKey);
  const [statusFeedback, setStatusFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedLapsosSql, setCopiedLapsosSql] = useState(false);
  const [copiedFixSql, setCopiedFixSql] = useState(false);
  const [lapsosTablesStatus, setLapsosTablesStatus] = useState<{
    checked: boolean;
    periodosLapsosExists: boolean;
    boletasLapsosExists: boolean;
    historialPeriodosExists: boolean;
  }>({
    checked: false,
    periodosLapsosExists: false,
    boletasLapsosExists: false,
    historialPeriodosExists: false,
  });

  useEffect(() => {
    if (!isConfigured) {
      setLapsosTablesStatus({
        checked: false,
        periodosLapsosExists: false,
        boletasLapsosExists: false,
        historialPeriodosExists: false,
      });
      return;
    }
    let cancelled = false;
    void checkLapsosTablesInSupabase(config).then((res) => {
      if (!cancelled && res.ok) {
        setLapsosTablesStatus({
          checked: true,
          periodosLapsosExists: res.periodosLapsosExists,
          boletasLapsosExists: res.boletasLapsosExists,
          historialPeriodosExists: res.historialPeriodosExists,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [config, isConfigured]);

  const handleSaveCreds = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateConfig({ url: urlInput.trim(), anonKey: anonKeyInput.trim() });
    setStatusFeedback({
      type: 'ok',
      text: 'Configuración de conexión aplicada para esta sesión.',
    });
  };

  const runAction = async (fn: () => Promise<{ ok: boolean; message: string }>) => {
    setBusy(true);
    setStatusFeedback(null);
    try {
      const res = await fn();
      setStatusFeedback({
        type: res.ok ? 'ok' : 'error',
        text: res.message,
      });
    } catch (err) {
      setStatusFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Error inesperado al conectar.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Clipboard fallback
    }
  };

  const handleDownloadSql = () => {
    const blob = new Blob([SUPABASE_SCHEMA_SQL], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'supabase_schema.sql';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-3 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900">
              Conexión con Supabase y Esquema SQL
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Conecta tu proyecto Supabase usando su URL y clave pública Anon y sincroniza o consulta tus registros cuando estés listo.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
          {/* Panel de conexión */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-blue-700" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Credenciales de proyecto
                </h2>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                {isConfigured ? 'Configurado' : 'Modo local'}
              </span>
            </div>

            <form onSubmit={handleSaveCreds} className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">
                  Project URL (VITE_SUPABASE_URL)
                </span>
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://tu-proyecto.supabase.co"
                  className="w-full px-3 py-2 text-xs font-mono-code border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">
                  Clave pública Anon (VITE_SUPABASE_ANON_KEY)
                </span>
                <input
                  type="password"
                  value={anonKeyInput}
                  onChange={(e) => setAnonKeyInput(e.target.value)}
                  placeholder="eyJhbGciOi..."
                  className="w-full px-3 py-2 text-xs font-mono-code border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </label>

              <button
                type="submit"
                className="w-full px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Aplicar conexión
              </button>
            </form>

            <div className="pt-3 border-t border-slate-100 space-y-2">
              <button
                type="button"
                disabled={busy || !isConfigured}
                onClick={() => runAction(onTestConnection)}
                className="w-full px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg disabled:opacity-45 cursor-pointer"
              >
                Probar conexión con tablas
              </button>

              <button
                type="button"
                disabled={busy || !isConfigured}
                onClick={() => runAction(onPushSeedOrCurrentToSupabase)}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-45 cursor-pointer"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Sincronizar datos actuales en Supabase</span>
              </button>

              <button
                type="button"
                disabled={busy || !isConfigured}
                onClick={() => runAction(onPullFromSupabase)}
                className="w-full px-3 py-2 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg disabled:opacity-45 cursor-pointer"
              >
                Cargar registros desde Supabase
              </button>

              {onDownloadFullBackupJson && (
                <button
                  type="button"
                  onClick={onDownloadFullBackupJson}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar respaldo completo ahora (.json)</span>
                </button>
              )}
            </div>

            {statusFeedback && (
              <div
                className={`p-3 rounded-lg border text-xs space-y-2 ${
                  statusFeedback.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                <div>{statusFeedback.text}</div>
                {statusFeedback.type === 'error' &&
                  (statusFeedback.text.includes('grado_check') ||
                    statusFeedback.text.includes('check constraint')) && (
                    <div className="pt-1 space-y-1.5">
                      <p className="text-[11px] text-red-800">
                        Ejecuta este SQL en el <strong>SQL Editor</strong> de Supabase para permitir Educación Inicial (1er-3er Nivel) y 4to-6to Grado y vuelve a sincronizar:
                      </p>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(
                              SUPABASE_MIGRATION_GRADOS_SQL
                            );
                            setCopiedFixSql(true);
                            setTimeout(() => setCopiedFixSql(false), 2500);
                          } catch {
                            // Ignore clipboard fallback
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold bg-white border border-red-300 rounded text-red-900 hover:bg-red-100 cursor-pointer"
                      >
                        {copiedFixSql ? (
                          <Check className="w-3 h-3 text-emerald-700" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>
                          {copiedFixSql
                            ? 'SQL copiado al portapapeles'
                            : 'Copiar SQL de actualización'}
                        </span>
                      </button>
                    </div>
                  )}
              </div>
            )}

            {onOpenClearDatabaseModal && (
              <div className="pt-3 border-t border-red-200">
                <div className="p-3.5 rounded-xl bg-red-50/70 border border-red-200 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-xs font-bold text-red-950">
                        Zona de peligro · Vaciar base de datos
                      </h3>
                      <p className="text-[11px] text-red-800 mt-0.5 leading-relaxed">
                        Elimina todos los estudiantes, boletas e indicadores
                        {isConfigured
                          ? ' tanto en memoria local como en Supabase'
                          : ' registrados actualmente'}
                        . Requiere súper confirmación.
                      </p>
                      {dbStats && (
                        <p className="text-[11px] text-red-900/90 font-medium mt-1 tabular-nums">
                          Registros actuales: {dbStats.estudiantes} alumnos ·{' '}
                          {dbStats.boletas} boletas · {dbStats.indicators} indicadores
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenClearDatabaseModal}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Vaciar base de datos...</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Script SQL */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Actualización segura: Lapsos e Historial (3 tablas nuevas)
                    </h2>
                    {isConfigured && lapsosTablesStatus.checked && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md ${
                          lapsosTablesStatus.periodosLapsosExists &&
                          lapsosTablesStatus.boletasLapsosExists &&
                          lapsosTablesStatus.historialPeriodosExists
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {lapsosTablesStatus.periodosLapsosExists &&
                        lapsosTablesStatus.boletasLapsosExists &&
                        lapsosTablesStatus.historialPeriodosExists
                          ? 'Tablas creadas en Supabase'
                          : 'Pendiente ejecutar en Supabase'}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Usa solo <code className="font-mono-code">CREATE TABLE IF NOT EXISTS</code>. No borra ni modifica ninguno de tus datos reales actuales.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          SUPABASE_MIGRATION_LAPSOS_HISTORIAL_SQL
                        );
                        setCopiedLapsosSql(true);
                        setTimeout(() => setCopiedLapsosSql(false), 2000);
                      } catch {
                        // Clipboard fallback
                      }
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                  >
                    {copiedLapsosSql ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar migración</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob(
                        [SUPABASE_MIGRATION_LAPSOS_HISTORIAL_SQL],
                        { type: 'text/sql;charset=utf-8' }
                      );
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'migracion_lapsos_historial.sql';
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar .sql</span>
                  </button>
                </div>
              </div>

              <div className="bg-slate-950 text-slate-100 p-3 sm:p-4 max-h-60 overflow-auto">
                <pre className="text-[11px] font-mono-code leading-relaxed whitespace-pre">
                  <code>{SUPABASE_MIGRATION_LAPSOS_HISTORIAL_SQL}</code>
                </pre>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Script SQL Completo (9 tablas + RLS)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Para instalaciones desde cero en SQL Editor dentro de Supabase.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopySql}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                  >
                    {copiedSql ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar SQL</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSql}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar .sql</span>
                  </button>
                </div>
              </div>

              <div className="bg-slate-950 text-slate-100 p-3 sm:p-4 max-h-[380px] overflow-auto">
                <pre className="text-[11px] font-mono-code leading-relaxed whitespace-pre">
                  <code>{SUPABASE_SCHEMA_SQL}</code>
                </pre>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
