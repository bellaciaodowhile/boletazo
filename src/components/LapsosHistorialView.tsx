import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Database,
  Download,
  Eye,
  GraduationCap,
  History,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import {
  ControlPeriodosLapsos,
  Estudiante,
  GRADOS_ESCOLARES,
  GradoEscolar,
  HistorialPeriodoEscolar,
  LAPSOS_ESCOLARES,
  NumeroLapso,
  UserSession,
  compareEstudiantesByGradoAndName,
  doesIndicatorApplyToStudent,
  getSessionGrados,
  hasAdminAccess,
  normalizeSearchText,
} from '../types/school';
import { buildBoletaWithExtraacademica } from '../utils/boletaMapper';
import { downloadBoletaPdf } from '../utils/clientPdfRenderer';
import { BoletaPreviewSheet } from './BoletaPreviewSheet';

export interface NewSchoolYearPromotionPlan {
  newPeriodoEscolar: string;
  saveBackupFirst: boolean;
  backupNote?: string;
  studentActions: Array<{
    studentId: string;
    action: 'promote' | 'keep_same' | 'graduate_remove';
    nextGrado?: GradoEscolar;
  }>;
}

interface LapsosHistorialViewProps {
  session: UserSession;
  controlPeriodosLapsos: ControlPeriodosLapsos;
  historialPeriodos: HistorialPeriodoEscolar[];
  estudiantes: Estudiante[];
  onSwitchActiveLapso?: (lapso: NumeroLapso) => Promise<boolean> | boolean | void;
  onCloseLapso: (params: {
    lapso: NumeroLapso;
    createBackup?: boolean;
    backupNote?: string;
  }) => Promise<{ ok: boolean; message?: string }> | void;
  onReopenLapso: (lapso: NumeroLapso) => Promise<{ ok: boolean; message?: string }> | void;
  onCreateSchoolYearBackup: (nota?: string) => Promise<{ ok: boolean; message?: string }> | void;
  onDownloadBackupJson: (snapshot?: HistorialPeriodoEscolar) => void;
  onStartNewSchoolYear?: (
    plan: NewSchoolYearPromotionPlan
  ) => Promise<{ ok: boolean; message?: string }> | void;
}

function getNextGrade(grado: GradoEscolar): GradoEscolar | null {
  const idx = GRADOS_ESCOLARES.indexOf(grado);
  if (idx === -1 || idx >= GRADOS_ESCOLARES.length - 1) return null;
  return GRADOS_ESCOLARES[idx + 1];
}

function suggestNextSchoolYear(current: string): string {
  const m = current.match(/(\d{4})\s*[-/]\s*(\d{4})/);
  if (m) {
    const start = Number.parseInt(m[1], 10);
    const end = Number.parseInt(m[2], 10);
    if (Number.isFinite(start) && Number.isFinite(end)) {
      return `${start + 1}-${end + 1}`;
    }
  }
  const year = new Date().getFullYear();
  return `${year}-${year + 1}`;
}

export const LapsosHistorialView: React.FC<LapsosHistorialViewProps> = ({
  session,
  controlPeriodosLapsos,
  historialPeriodos,
  estudiantes,
  onSwitchActiveLapso,
  onCloseLapso,
  onReopenLapso,
  onCreateSchoolYearBackup,
  onDownloadBackupJson,
  onStartNewSchoolYear,
}) => {
  const isAdmin = hasAdminAccess(session);
  const isSupervisor = session.role === 'supervisor';
  const isExtra = session.role === 'extraacademica';
  const canManageLapsos = isAdmin || isSupervisor;
  const canSwitchLapso = isAdmin && Boolean(onSwitchActiveLapso);
  const canCloseLapso = isAdmin || isSupervisor;
  const sessionGrados = useMemo(() => getSessionGrados(session), [session]);

  const [activeSubTab, setActiveSubTab] = useState<'lapsos' | 'historial'>(() =>
    isAdmin || isSupervisor ? 'lapsos' : 'historial'
  );

  useEffect(() => {
    if (!canManageLapsos && activeSubTab !== 'historial') {
      setActiveSubTab('historial');
    }
  }, [canManageLapsos, activeSubTab]);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  // Modal de Súper Confirmación para cerrar lapso
  const [closingLapsoTarget, setClosingLapsoTarget] = useState<NumeroLapso | null>(
    null
  );
  const [closeAckChecked, setCloseAckChecked] = useState(false);
  const [closeConfirmText, setCloseConfirmText] = useState('');
  const [closeWithBackup, setCloseWithBackup] = useState(true);
  const [closeBackupNote, setCloseBackupNote] = useState('');
  const [closeBusy, setCloseBusy] = useState(false);

  // Modal de reapertura (solo Admin)
  const [reopeningLapsoTarget, setReopeningLapsoTarget] =
    useState<NumeroLapso | null>(null);
  const [reopenBusy, setReopenBusy] = useState(false);

  // Modal de copia de seguridad manual
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [manualBackupNote, setManualBackupNote] = useState('');
  const [manualBackupBusy, setManualBackupBusy] = useState(false);

  // Modal de Nuevo Período Escolar (solo Admin)
  const [newYearModalOpen, setNewYearModalOpen] = useState(false);
  const [newYearLabel, setNewYearLabel] = useState(() =>
    suggestNextSchoolYear(controlPeriodosLapsos.periodoEscolarActual)
  );
  const [newYearBackupFirst, setNewYearBackupFirst] = useState(true);
  const [newYearBackupNote, setNewYearBackupNote] = useState('');
  const [newYearActions, setNewYearActions] = useState<
    Record<string, 'promote' | 'keep_same' | 'graduate_remove'>
  >({});
  const [newYearBusy, setNewYearBusy] = useState(false);

  // Visor de Historial por período escolar
  const [selectedHistoryId, setSelectedHistoryId] = useState<string>(
    historialPeriodos[0]?.id ?? ''
  );
  const [historyLapso, setHistoryLapso] = useState<NumeroLapso>(1);
  const [historyGradeFilter, setHistoryGradeFilter] = useState<'Todos' | GradoEscolar>(
    'Todos'
  );
  const [historySearch, setHistorySearch] = useState('');
  const [historyStudentId, setHistoryStudentId] = useState<string | null>(null);

  useEffect(() => {
    if (
      historialPeriodos.length > 0 &&
      !historialPeriodos.some((h) => h.id === selectedHistoryId)
    ) {
      setSelectedHistoryId(historialPeriodos[0].id);
    }
  }, [historialPeriodos, selectedHistoryId]);

  const selectedHistory = useMemo(
    () => historialPeriodos.find((h) => h.id === selectedHistoryId) ?? null,
    [historialPeriodos, selectedHistoryId]
  );

  const historyLapsoSnapshot = useMemo(() => {
    if (!selectedHistory || !selectedHistory.lapsosData) return null;
    return (
      selectedHistory.lapsosData[historyLapso] ??
      selectedHistory.lapsosData[1] ??
      null
    );
  }, [selectedHistory, historyLapso]);

  const historyAvailableGrados = useMemo<GradoEscolar[]>(() => {
    if (isAdmin || isSupervisor || isExtra) return GRADOS_ESCOLARES;
    return sessionGrados;
  }, [isAdmin, isSupervisor, isExtra, sessionGrados]);

  const historyFilteredStudents = useMemo(() => {
    if (!selectedHistory || !Array.isArray(selectedHistory.estudiantes)) return [];
    const allowed = new Set(historyAvailableGrados);
    const q = normalizeSearchText(historySearch);
    return selectedHistory.estudiantes
      .filter((e) => Boolean(e && e.id) && allowed.has(e.grado))
      .filter((e) =>
        historyGradeFilter === 'Todos' ? true : e.grado === historyGradeFilter
      )
      .filter((e) => {
        if (!q) return true;
        const hay = normalizeSearchText(
          `${e.nombres ?? ''} ${e.apellidos ?? ''} ${e.grado ?? ''} ${e.cedulaEscolar ?? ''} ${e.representante ?? ''}`
        );
        return hay.includes(q);
      })
      .sort(compareEstudiantesByGradoAndName);
  }, [selectedHistory, historyAvailableGrados, historyGradeFilter, historySearch]);

  const selectedHistoryStudent = useMemo(() => {
    if (historyFilteredStudents.length === 0) return null;
    return (
      historyFilteredStudents.find((e) => e.id === historyStudentId) ??
      historyFilteredStudents[0]
    );
  }, [historyFilteredStudents, historyStudentId]);

  const selectedHistoryBoleta = useMemo(() => {
    if (!selectedHistory || !historyLapsoSnapshot || !selectedHistoryStudent || isExtra) {
      return null;
    }
    const bolList = Array.isArray(historyLapsoSnapshot.boletas)
      ? historyLapsoSnapshot.boletas
      : [];
    const base = bolList.find(
      (b) => b && b.estudianteId === selectedHistoryStudent.id
    );
    if (!base) return null;
    return buildBoletaWithExtraacademica(
      base,
      historyLapsoSnapshot.extraacademicaIndicadoresBanco,
      historyLapsoSnapshot.extraacademicaEvaluaciones,
      historyLapsoSnapshot.indicadoresOrdenPorGrado,
      historyLapsoSnapshot.indicadoresOrdenPorEstudiante
    );
  }, [selectedHistory, historyLapsoSnapshot, selectedHistoryStudent, isExtra]);

  const openCloseLapsoModal = (num: NumeroLapso) => {
    setClosingLapsoTarget(num);
    setCloseAckChecked(false);
    setCloseConfirmText('');
    setCloseWithBackup(num === 3);
    setCloseBackupNote(
      num === 3
        ? `Cierre completo 3er Lapso (${controlPeriodosLapsos.periodoEscolarActual})`
        : ''
    );
  };

  const openNewYearModal = () => {
    setNewYearLabel(
      suggestNextSchoolYear(controlPeriodosLapsos.periodoEscolarActual)
    );
    setNewYearBackupFirst(true);
    setNewYearBackupNote(
      `Respaldo previo al inicio de nuevo período desde ${controlPeriodosLapsos.periodoEscolarActual}`
    );
    const initialMap: Record<string, 'promote' | 'keep_same' | 'graduate_remove'> =
      {};
    for (const est of estudiantes) {
      initialMap[est.id] = getNextGrade(est.grado) ? 'promote' : 'graduate_remove';
    }
    setNewYearActions(initialMap);
    setNewYearModalOpen(true);
  };

  const handleConfirmCloseLapso = async () => {
    if (!closingLapsoTarget) return;
    setCloseBusy(true);
    try {
      const res = await onCloseLapso({
        lapso: closingLapsoTarget,
        createBackup: closingLapsoTarget === 3 ? closeWithBackup : false,
        backupNote: closeBackupNote.trim() || undefined,
      });
      if (!res || res.ok) {
        setFeedbackBanner({
          type: 'ok',
          text:
            res?.message ??
            (closingLapsoTarget === 3 && closeWithBackup
              ? '3er Lapso cerrado y copia de seguridad del período escolar guardada correctamente en la base de datos.'
              : `${closingLapsoTarget === 1 ? '1er' : closingLapsoTarget === 2 ? '2do' : '3er'} Lapso cerrado correctamente en modo solo lectura.`),
        });
        setClosingLapsoTarget(null);
      } else if (res.message) {
        setFeedbackBanner({ type: 'error', text: res.message });
      }
    } finally {
      setCloseBusy(false);
    }
  };

  const handleConfirmReopenLapso = async () => {
    if (!reopeningLapsoTarget) return;
    setReopenBusy(true);
    try {
      const res = await onReopenLapso(reopeningLapsoTarget);
      if (!res || res.ok) {
        setFeedbackBanner({
          type: 'ok',
          text: `Lapso ${reopeningLapsoTarget} reabierto por Administrador.`,
        });
        setReopeningLapsoTarget(null);
      } else if (res.message) {
        setFeedbackBanner({ type: 'error', text: res.message });
      }
    } finally {
      setReopenBusy(false);
    }
  };

  const handleConfirmManualBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualBackupBusy(true);
    try {
      const res = await onCreateSchoolYearBackup(manualBackupNote.trim() || undefined);
      if (!res || res.ok) {
        setFeedbackBanner({
          type: 'ok',
          text:
            res?.message ??
            `Copia de seguridad del período ${controlPeriodosLapsos.periodoEscolarActual} guardada en la base de datos.`,
        });
        setBackupModalOpen(false);
        setManualBackupNote('');
      } else if (res.message) {
        setFeedbackBanner({ type: 'error', text: res.message });
      }
    } finally {
      setManualBackupBusy(false);
    }
  };

  const handleConfirmNewSchoolYear = async () => {
    if (!onStartNewSchoolYear || !newYearLabel.trim()) return;
    setNewYearBusy(true);
    try {
      const studentActions: NewSchoolYearPromotionPlan['studentActions'] =
        estudiantes.map((est) => {
          const action = newYearActions[est.id] ?? 'promote';
          const nextG = getNextGrade(est.grado);
          return {
            studentId: est.id,
            action: action === 'promote' && !nextG ? 'graduate_remove' : action,
            nextGrado: action === 'promote' && nextG ? nextG : est.grado,
          };
        });
      const res = await onStartNewSchoolYear({
        newPeriodoEscolar: newYearLabel.trim(),
        saveBackupFirst: newYearBackupFirst,
        backupNote: newYearBackupNote.trim() || undefined,
        studentActions,
      });
      if (!res || res.ok) {
        setFeedbackBanner({
          type: 'ok',
          text:
            res?.message ??
            `Nuevo período escolar ${newYearLabel.trim()} iniciado correctamente.`,
        });
        setNewYearModalOpen(false);
      } else if (res.message) {
        setFeedbackBanner({ type: 'error', text: res.message });
      }
    } finally {
      setNewYearBusy(false);
    }
  };

  const lapsoStats = (num: NumeroLapso) => {
    const snap = controlPeriodosLapsos.lapsosData?.[num];
    const bolList = Array.isArray(snap?.boletas) ? snap.boletas : [];
    const totalStudents = estudiantes.length;
    let completeCount = 0;
    let totalEvaluatedMarks = 0;
    for (const bol of bolList) {
      const inds = Array.isArray(bol?.indicadores) ? bol.indicadores : [];
      const evals = inds.filter((i) => Boolean(i?.nivel)).length;
      totalEvaluatedMarks += evals;
      if (inds.length > 0 && evals === inds.length) {
        completeCount += 1;
      }
    }
    return {
      initialized: Boolean(snap),
      boletasCount: bolList.length,
      totalStudents,
      completeCount,
      totalEvaluatedMarks,
    };
  };

  const allThreeClosed =
    controlPeriodosLapsos.estadosLapsos[1]?.cerrado &&
    controlPeriodosLapsos.estadosLapsos[2]?.cerrado &&
    controlPeriodosLapsos.estadosLapsos[3]?.cerrado;

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 overflow-y-auto">
      <div className="max-w-7xl w-full mx-auto p-3 sm:p-6 space-y-5">
        {/* Cabecera */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <span className="w-9 h-9 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-base sm:text-lg font-bold text-slate-900">
                {canManageLapsos ? 'Lapsos e Historial Escolar' : 'Historial Escolar'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 break-words">
                Período escolar activo:{' '}
                <strong className="text-slate-800">
                  {controlPeriodosLapsos.periodoEscolarActual}
                </strong>{' '}
                · Momento activo:{' '}
                <strong className="text-blue-800">
                  {
                    LAPSOS_ESCOLARES.find(
                      (l) => l.numero === controlPeriodosLapsos.lapsoActivo
                    )?.shortLabel
                  }
                </strong>
                {controlPeriodosLapsos.estadosLapsos[
                  controlPeriodosLapsos.lapsoActivo
                ]?.cerrado && (
                  <span className="ml-1.5 text-red-700 font-semibold">
                    (Cerrado — Solo lectura
                    {isAdmin ? ' · Editable por Administración' : ''})
                  </span>
                )}
                {!canManageLapsos && (
                  <span className="ml-1.5 text-slate-500">
                    · Solo Administrador o Superadministrador cambian de lapso
                  </span>
                )}
              </p>
            </div>
          </div>

          {canManageLapsos ? (
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full">
              <button
                type="button"
                onClick={() => setActiveSubTab('lapsos')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  activeSubTab === 'lapsos'
                    ? 'bg-white text-blue-800 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>Momentos / Lapsos</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('historial')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  activeSubTab === 'historial'
                    ? 'bg-white text-blue-800 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <History className="w-3.5 h-3.5 shrink-0" />
                <span>Historial por período ({historialPeriodos.length})</span>
              </button>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 max-w-full">
              <History className="w-3.5 h-3.5 text-blue-700 shrink-0" />
              <span>Historial por período ({historialPeriodos.length})</span>
            </span>
          )}
        </div>

        {feedbackBanner && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
              feedbackBanner.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <span className="font-medium">{feedbackBanner.text}</span>
            <button
              type="button"
              onClick={() => setFeedbackBanner(null)}
              className="text-xs font-semibold underline cursor-pointer shrink-0"
            >
              Ocultar
            </button>
          </div>
        )}

        {canManageLapsos && activeSubTab === 'lapsos' ? (
          <div className="space-y-5">
            {/* Tarjetas de los 3 momentos / lapsos */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {LAPSOS_ESCOLARES.map((lapsoInfo) => {
                const estado = controlPeriodosLapsos.estadosLapsos[lapsoInfo.numero];
                const isClosed = Boolean(estado?.cerrado);
                const isActive =
                  controlPeriodosLapsos.lapsoActivo === lapsoInfo.numero;
                const stats = lapsoStats(lapsoInfo.numero);

                return (
                  <article
                    key={lapsoInfo.numero}
                    className={`bg-white border rounded-xl p-4 flex flex-col justify-between gap-4 ${
                      isActive
                        ? 'border-blue-600 ring-1 ring-blue-600/20'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-sm font-bold text-slate-900">
                            {lapsoInfo.label}
                          </h2>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {isActive
                              ? 'Lapso seleccionado actualmente'
                              : stats.initialized
                                ? 'Con registros guardados'
                                : 'Sin iniciar aún'}
                          </p>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md border shrink-0 ${
                            isClosed
                              ? 'bg-red-50 text-red-800 border-red-200'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {isClosed ? (
                            <>
                              <Lock className="w-3 h-3" />
                              <span>Cerrado</span>
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3 h-3" />
                              <span>Abierto</span>
                            </>
                          )}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs tabular-nums">
                        <div>
                          <span className="text-[11px] text-slate-500 block">
                            Boletas
                          </span>
                          <strong className="text-slate-900">
                            {stats.initialized
                              ? `${stats.boletasCount} alumnos`
                              : 'Pendiente'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-500 block">
                            Marcas evaluadas
                          </span>
                          <strong className="text-slate-900">
                            {stats.totalEvaluatedMarks}
                          </strong>
                        </div>
                      </div>

                      {isClosed && estado?.cerradoPorNombre && (
                        <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 space-y-0.5">
                          <div>
                            Cerrado por: <strong>{estado.cerradoPorNombre}</strong>
                          </div>
                          {estado.cerradoAt && (
                            <div className="text-slate-500">
                              Fecha:{' '}
                              {new Date(estado.cerradoAt).toLocaleString('es-VE', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })}
                            </div>
                          )}
                          <div className="text-red-700 font-medium">
                            Solo lectura para docentes y supervisores.
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      {canSwitchLapso && onSwitchActiveLapso ? (
                        <button
                          type="button"
                          onClick={async () => {
                            if (isActive) return;
                            const confirmed = await onSwitchActiveLapso(lapsoInfo.numero);
                            if (confirmed === false) return;
                            setFeedbackBanner({
                              type: 'ok',
                              text: isClosed
                                ? `Cambiaste al ${lapsoInfo.shortLabel} (cerrado en modo solo lectura${isAdmin ? ', editable por Administración' : ''}).`
                                : `Ahora estás trabajando en el ${lapsoInfo.shortLabel}.`,
                            });
                          }}
                          className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                            isActive
                              ? 'bg-blue-50 text-blue-800 border border-blue-200'
                              : 'bg-blue-700 text-white hover:bg-blue-800'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>
                            {isActive
                              ? isClosed
                                ? 'Viendo este lapso'
                                : 'Trabajando en este lapso'
                              : isClosed
                                ? `Ver ${lapsoInfo.shortLabel} (solo lectura)`
                                : `Trabajar en ${lapsoInfo.shortLabel}`}
                          </span>
                        </button>
                      ) : (
                        <div
                          className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border ${
                            isActive
                              ? 'bg-blue-50 text-blue-800 border-blue-200'
                              : 'bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>
                            {isActive
                              ? 'Lapso activo actual'
                              : 'Cambio exclusivo de Administración'}
                          </span>
                        </div>
                      )}

                      {canCloseLapso && !isClosed && (
                        <button
                          type="button"
                          onClick={() => openCloseLapsoModal(lapsoInfo.numero)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer transition-colors"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Cerrar {lapsoInfo.shortLabel}...</span>
                        </button>
                      )}

                      {isAdmin && isClosed && (
                        <button
                          type="button"
                          onClick={() => setReopeningLapsoTarget(lapsoInfo.numero)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer transition-colors"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Reabrir lapso (Administración)</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Bloque de copia de seguridad y nuevo período escolar */}
            <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-blue-700" />
                    <h2 className="text-sm font-bold text-slate-900">
                      Copia de seguridad del Período Escolar ({controlPeriodosLapsos.periodoEscolarActual})
                    </h2>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Guarda en la base de datos una foto completa de los <strong>3 lapsos juntos</strong>, conservando exactamente en qué grado y con qué maestra cursó cada estudiante este año escolar antes de pasar de grado.
                  </p>
                  {allThreeClosed && (
                    <p className="text-xs font-semibold text-emerald-800">
                      Los 3 lapsos están cerrados. Ya puedes asegurar la copia de seguridad y, si lo deseas, iniciar el siguiente período escolar.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(isAdmin || isSupervisor) && (
                    <button
                      type="button"
                      onClick={() => {
                        setManualBackupNote(
                          `Respaldo ${controlPeriodosLapsos.periodoEscolarActual}`
                        );
                        setBackupModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-lg cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>Guardar copia en Base de Datos</span>
                    </button>
                  )}

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onDownloadBackupJson()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Descargar respaldo (.json)</span>
                    </button>
                  )}

                  {isAdmin && onStartNewSchoolYear && (
                    <button
                      type="button"
                      onClick={openNewYearModal}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      <span>Iniciar nuevo período escolar...</span>
                    </button>
                  )}
                </div>
              </div>
            </section>
          </div>
        ) : (
          /* Sub-vista Historial por Período Escolar (Todos los roles en solo lectura) */
          <div className="space-y-4">
            {historialPeriodos.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
                <History className="w-8 h-8 text-slate-300 mx-auto" />
                <h2 className="text-sm font-bold text-slate-900">
                  Aún no hay períodos escolares archivados
                </h2>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Cuando se cierre el 3er Lapso o el Administrador/Supervisor guarde una copia de seguridad del período escolar, aparecerá aquí para consulta histórica de todos los grados y lapsos.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Columna izquierda: selector de período, lapso, grado y estudiantes archivados */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                  <div className="p-4 border-b border-slate-200 space-y-3 bg-slate-50/60">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-700">
                        Período escolar archivado
                      </span>
                      <select
                        value={selectedHistoryId}
                        onChange={(e) => {
                          setSelectedHistoryId(e.target.value);
                          setHistoryStudentId(null);
                        }}
                        className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                      >
                        {historialPeriodos.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.periodoEscolar} · Guardado{' '}
                            {new Date(item.creadoAt).toLocaleDateString('es-VE')} (
                            {Array.isArray(item.estudiantes) ? item.estudiantes.length : 0} alum.)
                          </option>
                        ))}
                      </select>
                    </label>

                    {selectedHistory && (
                      <div className="text-[11px] text-slate-500 space-y-0.5">
                        <div>
                          Archivado por:{' '}
                          <strong className="text-slate-700">
                            {selectedHistory.creadoPorNombre}
                          </strong>
                        </div>
                        {selectedHistory.nota && (
                          <div className="italic text-slate-600">
                            “{selectedHistory.nota}”
                          </div>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-200/70 rounded-lg">
                      {LAPSOS_ESCOLARES.map((l) => (
                        <button
                          key={l.numero}
                          type="button"
                          onClick={() => setHistoryLapso(l.numero)}
                          className={`px-2 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                            historyLapso === l.numero
                              ? 'bg-white text-blue-800 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {l.shortLabel}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={historyGradeFilter}
                        onChange={(e) =>
                          setHistoryGradeFilter(
                            e.target.value as 'Todos' | GradoEscolar
                          )
                        }
                        aria-label="Filtrar grado en historial"
                        className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                      >
                        {historyAvailableGrados.length > 1 && (
                          <option value="Todos">Todos los grados</option>
                        )}
                        {historyAvailableGrados.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={historySearch}
                          onChange={(e) => setHistorySearch(e.target.value)}
                          placeholder="Buscar alumno..."
                          className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-100">
                    {historyFilteredStudents.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        No hay estudiantes visibles en este filtro del historial.
                      </div>
                    ) : (
                      historyFilteredStudents.map((est) => {
                        const active = selectedHistoryStudent?.id === est.id;
                        return (
                          <button
                            key={est.id}
                            type="button"
                            onClick={() => setHistoryStudentId(est.id)}
                            className={`w-full px-4 py-3 text-left transition-colors cursor-pointer ${
                              active
                                ? 'bg-blue-50/80 border-r-2 border-blue-700'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {est.nombres} {est.apellidos}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {est.grado} · Sec. “{est.seccion ?? 'A'}” ·{' '}
                              {est.tipoCedula ?? 'C.E.'}{' '}
                              {est.cedulaEscolar || 'S/N'}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Columna derecha: boleta o evaluación extraacadémica archivada en solo lectura */}
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  {!selectedHistory || !selectedHistoryStudent || !historyLapsoSnapshot ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      {!historyLapsoSnapshot
                        ? `El ${historyLapso}° Lapso no tiene datos guardados en este respaldo.`
                        : 'Selecciona un estudiante para ver su registro histórico.'}
                    </div>
                  ) : isExtra ? (
                    <div className="p-5 space-y-4">
                      {(() => {
                        const mat = session.materiaExtraacademica ?? 'Robótica';
                        const bank =
                          historyLapsoSnapshot.extraacademicaIndicadoresBanco?.[
                            mat
                          ]?.[selectedHistoryStudent.grado] ?? [];
                        const applicable = bank.filter((ind) =>
                          doesIndicatorApplyToStudent(ind, selectedHistoryStudent.id)
                        );
                        const evals =
                          historyLapsoSnapshot.extraacademicaEvaluaciones?.[
                            selectedHistoryStudent.id
                          ] ?? {};
                        return (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                              <div>
                                <h3 className="text-sm font-bold text-slate-900">
                                  {selectedHistoryStudent.nombres}{' '}
                                  {selectedHistoryStudent.apellidos}
                                </h3>
                                <p className="text-xs text-slate-500">
                                  {selectedHistory.periodoEscolar} · {historyLapso}° Lapso ·{' '}
                                  {selectedHistoryStudent.grado} · {mat}
                                </p>
                              </div>
                              <span className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 bg-slate-100 rounded-md">
                                Solo lectura
                              </span>
                            </div>

                            {applicable.length === 0 ? (
                              <p className="text-xs text-slate-500 py-4 text-center">
                                No hubo indicadores de {mat} registrados para este alumno en ese lapso.
                              </p>
                            ) : (
                              <div className="space-y-2">
                                {applicable.map((ind, idx) => (
                                  <div
                                    key={ind.id}
                                    className="p-3 rounded-lg border border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2"
                                  >
                                    <div className="text-xs text-slate-800 flex-1 min-w-[200px]">
                                      <strong className="text-slate-900 mr-1.5">
                                        #{idx + 1}
                                      </strong>
                                      {ind.descripcion}
                                    </div>
                                    <span className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-white border border-slate-200 text-slate-800">
                                      {evals[ind.id] || 'Sin evaluar'}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  ) : selectedHistoryBoleta ? (
                    <div className="flex flex-col">
                      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60">
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900 break-words">
                            {selectedHistoryStudent.nombres}{' '}
                            {selectedHistoryStudent.apellidos}
                          </div>
                          <div className="text-[11px] text-slate-500 break-words">
                            {selectedHistory.periodoEscolar} · {historyLapso}° Lapso ·{' '}
                            {selectedHistoryStudent.grado} · Docente:{' '}
                            {selectedHistoryBoleta.docenteNombre || '—'}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 max-w-full">
                          <button
                            type="button"
                            onClick={() =>
                              downloadBoletaPdf(
                                selectedHistory.plantillaActiva,
                                selectedHistory.configuracionPlantel,
                                selectedHistoryStudent,
                                selectedHistoryBoleta
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg max-w-full cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 shrink-0" />
                            <span>Descargar PDF histórico</span>
                          </button>
                        </div>
                      </div>
                      <div className="drafting-desk-bg p-4 overflow-auto max-h-[600px] flex justify-center">
                        <BoletaPreviewSheet
                          template={selectedHistory.plantillaActiva}
                          plantel={selectedHistory.configuracionPlantel}
                          estudiante={selectedHistoryStudent}
                          boleta={selectedHistoryBoleta}
                          zoom={0.56}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="p-8 text-center text-xs text-slate-500">
                      Este estudiante no tiene boleta registrada en el {historyLapso}° Lapso de este respaldo.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Súper Confirmación para Cerrar Lapso */}
      {closingLapsoTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          onClick={() => !closeBusy && setClosingLapsoTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-red-50 border-b border-red-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-red-900">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <h3 className="text-sm font-bold">
                  Súper confirmación · Cerrar{' '}
                  {closingLapsoTarget === 1
                    ? '1er Lapso'
                    : closingLapsoTarget === 2
                      ? '2do Lapso'
                      : '3er Lapso'}
                </h3>
              </div>
              <button
                type="button"
                disabled={closeBusy}
                onClick={() => setClosingLapsoTarget(null)}
                className="p-1 text-red-700 hover:bg-red-100 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <p className="text-slate-700 leading-relaxed">
                Al cerrar este lapso, <strong>ninguna maestra, profesor extraacadémica ni supervisor</strong> podrá editar boletas, indicadores o evaluaciones de este lapso. Toda la información seguirá visible en modo <strong>solo lectura</strong> para consultas y descargas de PDF.{' '}
                <strong>Únicamente el Administrador</strong> podrá reabrirlo si fuese necesario.
              </p>

              {(() => {
                const st = lapsoStats(closingLapsoTarget);
                return (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-2 gap-2 tabular-nums">
                    <div>
                      <span className="text-[11px] text-slate-500 block">
                        Boletas en el lapso
                      </span>
                      <strong className="text-slate-900">{st.boletasCount}</strong>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500 block">
                        Evaluaciones completas
                      </span>
                      <strong className="text-slate-900">
                        {st.completeCount} / {st.boletasCount}
                      </strong>
                    </div>
                  </div>
                );
              })()}

              {closingLapsoTarget === 3 && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 space-y-2">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={closeWithBackup}
                      onChange={(e) => setCloseWithBackup(e.target.checked)}
                      className="mt-0.5 rounded border-emerald-400 text-emerald-700"
                    />
                    <span className="text-emerald-950 font-semibold leading-snug">
                      Guardar automáticamente una copia de seguridad completa de los 3 lapsos del período escolar ({controlPeriodosLapsos.periodoEscolarActual}) en la base de datos.
                    </span>
                  </label>
                  {closeWithBackup && (
                    <input
                      type="text"
                      value={closeBackupNote}
                      onChange={(e) => setCloseBackupNote(e.target.value)}
                      placeholder="Nota opcional del respaldo (ej. Cierre año escolar 2025-2026)"
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-200 rounded-md focus:outline-none focus:border-emerald-600"
                    />
                  )}
                </div>
              )}

              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={closeAckChecked}
                  onChange={(e) => setCloseAckChecked(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-red-700"
                />
                <span className="text-slate-800 leading-snug">
                  Confirmo que deseo cerrar definitivamente este lapso y bloquear su edición para docentes y supervisores.
                </span>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">
                  Escribe <code className="font-mono-code text-red-700">CERRAR</code> para habilitar el botón:
                </span>
                <input
                  type="text"
                  value={closeConfirmText}
                  onChange={(e) => setCloseConfirmText(e.target.value)}
                  placeholder="CERRAR"
                  className="w-full px-3 py-2 text-xs font-mono-code bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-red-600 uppercase"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={closeBusy}
                  onClick={() => setClosingLapsoTarget(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={
                    closeBusy ||
                    !closeAckChecked ||
                    closeConfirmText.trim().toUpperCase() !== 'CERRAR'
                  }
                  onClick={handleConfirmCloseLapso}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-45 rounded-lg cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{closeBusy ? 'Cerrando...' : 'Confirmar cierre de lapso'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Reabrir Lapso (Solo Admin) */}
      {reopeningLapsoTarget && isAdmin && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          onClick={() => !reopenBusy && setReopeningLapsoTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-2xl p-5 space-y-4 text-xs"
          >
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900">
                  Reabrir {reopeningLapsoTarget}° Lapso (Solo Administrador)
                </h3>
                <p className="text-slate-600 leading-relaxed">
                  Al reabrir este lapso, las maestras, profesores extraacadémicas y supervisores volverán a tener permiso de edición sobre él hasta que sea cerrado nuevamente.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={reopenBusy}
                onClick={() => setReopeningLapsoTarget(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={reopenBusy}
                onClick={handleConfirmReopenLapso}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-lg cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>{reopenBusy ? 'Reabriendo...' : 'Confirmar reapertura'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Copia de Seguridad Manual */}
      {backupModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          onClick={() => !manualBackupBusy && setBackupModalOpen(false)}
        >
          <form
            onSubmit={handleConfirmManualBackup}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-2xl p-5 space-y-4 text-xs"
          >
            <div className="flex items-start gap-2.5">
              <Archive className="w-5 h-5 text-green-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900">
                  Guardar copia de seguridad ({controlPeriodosLapsos.periodoEscolarActual})
                </h3>
                <p className="text-slate-600 leading-relaxed">
                  Se archivará en la base de datos una copia completa de los 3 lapsos actuales con el grado y maestra de cada estudiante.
                </p>
              </div>
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-700">
                Nota o descripción de este respaldo
              </span>
              <input
                type="text"
                value={manualBackupNote}
                onChange={(e) => setManualBackupNote(e.target.value)}
                placeholder="Ej. Cierre del período escolar 2025-2026"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={manualBackupBusy}
                onClick={() => setBackupModalOpen(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={manualBackupBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-lg cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{manualBackupBusy ? 'Guardando...' : 'Guardar copia'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Iniciar Nuevo Período Escolar (Solo Admin) */}
      {newYearModalOpen && isAdmin && onStartNewSchoolYear && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          onClick={() => !newYearBusy && setNewYearModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[92dvh] bg-white border border-slate-200 rounded-xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-blue-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  Iniciar nuevo período escolar y promover estudiantes
                </h3>
              </div>
              <button
                type="button"
                disabled={newYearBusy}
                onClick={() => setNewYearModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-800 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  Este asistente reinicia los 3 lapsos para el nuevo período escolar y promueve a los estudiantes al siguiente grado. Tu información anterior quedará protegida en el <strong>Historial por período</strong> si mantienes activada la copia de seguridad.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-700">
                    Nuevo período escolar *
                  </span>
                  <input
                    type="text"
                    value={newYearLabel}
                    onChange={(e) => setNewYearLabel(e.target.value)}
                    placeholder="2026-2027"
                    className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </label>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-2 font-semibold text-emerald-900 cursor-pointer pt-5">
                    <input
                      type="checkbox"
                      checked={newYearBackupFirst}
                      onChange={(e) => setNewYearBackupFirst(e.target.checked)}
                      className="rounded border-emerald-400 text-emerald-700"
                    />
                    <span>Guardar respaldo de {controlPeriodosLapsos.periodoEscolarActual} antes de promover</span>
                  </label>
                </div>
              </div>

              {newYearBackupFirst && (
                <input
                  type="text"
                  value={newYearBackupNote}
                  onChange={(e) => setNewYearBackupNote(e.target.value)}
                  placeholder="Nota del respaldo histórico"
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                />
              )}

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 font-semibold text-slate-700 flex items-center justify-between">
                  <span>Promoción de estudiantes ({estudiantes.length})</span>
                  <span className="text-[11px] font-normal text-slate-500">
                    Puedes marcar excepciones (ej. repitientes o egresados de 6to)
                  </span>
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                  {estudiantes.map((est) => {
                    const nextG = getNextGrade(est.grado);
                    const curAction =
                      newYearActions[est.id] ??
                      (nextG ? 'promote' : 'graduate_remove');
                    return (
                      <div
                        key={est.id}
                        className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-900">
                            {est.nombres} {est.apellidos}
                          </span>
                          <span className="ml-2 text-[11px] text-slate-500">
                            ({est.grado})
                          </span>
                        </div>
                        <select
                          value={curAction}
                          onChange={(e) =>
                            setNewYearActions((prev) => ({
                              ...prev,
                              [est.id]: e.target.value as
                                | 'promote'
                                | 'keep_same'
                                | 'graduate_remove',
                            }))
                          }
                          className="px-2.5 py-1 text-[11px] font-medium bg-white border border-slate-200 rounded-md"
                        >
                          {nextG && (
                            <option value="promote">
                              Promover a {nextG}
                            </option>
                          )}
                          <option value="keep_same">
                            Mantener en {est.grado}
                          </option>
                          <option value="graduate_remove">
                            Egresado / Retirar de nómina activa
                          </option>
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex justify-end gap-2 shrink-0">
              <button
                type="button"
                disabled={newYearBusy}
                onClick={() => setNewYearModalOpen(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={newYearBusy || !newYearLabel.trim()}
                onClick={handleConfirmNewSchoolYear}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 disabled:opacity-45 rounded-lg cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {newYearBusy
                    ? 'Iniciando período...'
                    : `Iniciar período ${newYearLabel.trim()}`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
