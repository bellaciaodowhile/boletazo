import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  GripVertical,
  Layers,
  ListChecks,
  Loader2,
  Lock,
  Maximize2,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  Administrador,
  AuditoriaActualizaciones,
  BoletaInforme,
  ConfiguracionPlantel,
  Estudiante,
  ExtraacademicaEvaluacionesMap,
  ExtraacademicaIndicadoresBanco,
  GRADOS_ESCOLARES,
  GradoEscolar,
  INICIAL_NIVELES,
  IndicadorBase,
  IndicadorEvaluado,
  IndicadorNivel,
  IndicadorVineta,
  InstrumentoEvaluacion,
  LAPSO_SHORT_LABELS,
  MATERIAS_EXTRAACADEMICAS,
  Maestra,
  MateriaExtraacademica,
  NIVELES_INDICADOR,
  NumeroLapso,
  ProfesorExtraacademica,
  RegistroActualizacion,
  RevisionSupervisorIndicador,
  Supervisor,
  TipoCedula,
  UserRole,
  UserSession,
  WorkspaceSection,
  compareEstudiantesByGradoAndName,
  doesIndicatorApplyToStudent,
  getMaestraGrados,
  getSessionGrados,
  hasAdminAccess,
  hasSessionGradeAccess,
  isInicialNivel,
  isSuperAdminSession,
  matchesStudentGlobalSearch,
  normalizeEstudianteIds,
  normalizeIndicadorVineta,
  normalizeSearchText,
} from '../types/school';
import { TemplateDocument } from '../types/template';
import {
  buildBoletaPdfFilename,
  downloadBatchBoletasCombinedPdf,
  downloadBatchBoletasZip,
  downloadBoletaPdf,
  getBoletaPdfBlob,
} from '../utils/clientPdfRenderer';
import {
  buildBoletaWithExtraacademica,
  buildUnifiedGradeIndicators,
  getEffectiveIndicatorOrderIds,
  getExtraacademicaIndicadoresForStudent,
  sortByIndicatorOrder,
} from '../utils/boletaMapper';
import { AdminInstrumentosBetaView } from './AdminInstrumentosBetaView';
import {
  AdminPdfImportView,
  BatchImportProgress,
  BatchImportResult,
  BatchPdfImportPayload,
} from './AdminPdfImportView';
import { AutoGrowTextarea, stripTextareaLineBreaks } from './AutoGrowTextarea';
import { BoletaOverflowInfo, BoletaPreviewSheet } from './BoletaPreviewSheet';
import { IndicatorSpellCheckBar } from './IndicatorSpellCheckBar';
import { IndicatorSupervisorReviewBox } from './IndicatorSupervisorReviewBox';
import {
  StudentRegisterModal,
  StudentRegisterPayload,
  TransferStudentsConfig,
  TransferStudentsModal,
} from './StudentRegisterTransferModals';
import { TodasLasBoletasView } from './TodasLasBoletasView';
import { VerificarEvaluacionModal } from './VerificarEvaluacionModal';
import {
  IndicadorVinetaIcon,
  IndicadorVinetaSelector,
} from './IndicadorVinetaIcon';
import type { UnsavedModuleChanges } from './UnsavedNavigationModal';
import { SUPABASE_MIGRATION_ADMIN_USER_SQL } from '../data/supabaseSchemaSql';
import {
  DEFAULT_ADMIN_USERNAME,
  auditTeacherAccounts,
  normalizeAdminUsername,
  normalizeTeacherUsername,
  suggestUniqueAdministradorUsername,
  suggestUniqueExtraTeacherUsername,
  suggestUniqueSupervisorUsername,
  suggestUniqueTeacherUsername,
  validateAdministradorUsername,
  validateExtraTeacherUsername,
  validateSupervisorUsername,
  validateTeacherUsername,
} from '../utils/teacherAccounts';

interface SchoolBoletasViewProps {
  session: UserSession;
  plantel: ConfiguracionPlantel;
  maestras: Maestra[];
  estudiantes: Estudiante[];
  boletas: BoletaInforme[];
  gradeIndicatorsBank: Record<GradoEscolar, IndicadorBase[]>;
  activeTemplate: TemplateDocument;
  activeSection: WorkspaceSection;
  onChangeSection: (section: WorkspaceSection) => void;
  showBoletaHeaderEditor: boolean;
  onToggleBoletaHeaderEditor: () => void;
  onCloseBoletaHeaderEditor: () => void;
  showTeacherProfileEditor: boolean;
  onToggleTeacherProfileEditor: () => void;
  onCloseTeacherProfileEditor: () => void;
  onUpdatePlantel: (patch: Partial<ConfiguracionPlantel>) => void;
  onSaveAdminUsername?: (rawUsuario: string) => Promise<{
    ok: boolean;
    savedUsuario?: string;
    verifiedInDb: boolean;
    missingColumn?: boolean;
    error?: string;
  }>;
  onVerifyAdminInDb?: () => Promise<{
    ok: boolean;
    existsInDb: boolean;
    dbUsuarioAdmin?: string;
    matchesExpected: boolean;
    missingColumn?: boolean;
    notConnected?: boolean;
    error?: string;
  }>;
  onSaveMaestra: (
    maestra: Maestra
  ) => Promise<{ ok: boolean; error?: string }> | void;
  onDeleteMaestra: (id: string) => void;
  onVerifyAndRepairTeachersInDb?: () => Promise<{
    ok: boolean;
    repairedUsersCount: number;
    activatedCount: number;
    createdFromBoletasCount: number;
    totalMaestras: number;
    error?: string;
  }>;
  onUpdateOwnTeacherProfile: (newName: string, applyToGradeBoletas: boolean) => void;
  onUpdateGradeBoletaDefaults: (
    targetGrado: GradoEscolar | 'Todos',
    defaults: {
      titulo: string;
      proyectoAprendizaje: string;
      fechaEntrega: string;
    }
  ) => void;
  onUpdateGradeFechaEntrega: (
    targetGrado: GradoEscolar | 'Todos',
    fechaEntrega: string
  ) => void;
  onSaveGradeIndicatorsBank: (
    grado: GradoEscolar,
    nextBank: IndicadorBase[]
  ) => Promise<{ ok: boolean; error?: string }> | void;
  onAddIndicatorToGrades?: (
    targetGrados: GradoEscolar[],
    indicator: Omit<IndicadorBase, 'id'>
  ) => {
    ok: boolean;
    duplicates?: Array<{ grado: GradoEscolar; existing: IndicadorBase }>;
  };
  onUpdateIndicatorAcrossGrades?: (params: {
    sourceGrado: GradoEscolar;
    sourceItemId: string;
    originalDescripcion: string;
    targetGrados: GradoEscolar[];
    nextArea: string;
    nextDescripcion: string;
    nextVineta: IndicadorVineta;
    sourceGradeEstudianteIds?: string[] | undefined;
    hasSourceScopeOverride?: boolean;
    createIfMissing?: boolean;
  }) => Promise<{
    ok: boolean;
    error?: string;
    updatedCount?: number;
    createdCount?: number;
    skippedGrades?: GradoEscolar[];
  }>;
  onCreateStudent: (student: Estudiante, boleta: BoletaInforme) => void;
  onUpdateStudent: (student: Estudiante) => void;
  onUpdateBoleta: (boleta: BoletaInforme) => void;
  onDeleteStudent: (studentId: string) => void;
  globalSearchQuery: string;
  onChangeGlobalSearchQuery: (q: string) => void;
  selectedStudentId: string | null;
  onSelectStudentId: (id: string | null) => void;
  routeGradeFilter?: 'Todos' | GradoEscolar | null;
  onRouteChangeGradeFilter?: (grado: 'Todos' | GradoEscolar) => void;
  routeBankGrade?: GradoEscolar | null;
  onRouteChangeBankGrade?: (grado: GradoEscolar, openIndicators?: boolean) => void;
  onOpenTemplateEditor?: () => void;
  onRepairBoletaTable?: () => void;
  supabaseReady?: boolean;
  supabaseSyncError?: string | null;
  onDismissSupabaseSyncError?: () => void;
  onSyncDatabaseBeforeCheck?: () => Promise<boolean>;
  onBatchImportPdfRosters?: (
    payload: BatchPdfImportPayload,
    onProgress?: (progress: BatchImportProgress) => void
  ) => Promise<BatchImportResult>;
  onRetrySyncAllToSupabase?: () => Promise<{ ok: boolean; message: string }>;
  onOpenClearDatabaseModal?: () => void;
  instrumentosEvaluacion?: InstrumentoEvaluacion[];
  onSaveInstrumentoEvaluacion?: (
    instrumento: InstrumentoEvaluacion
  ) => Promise<{ ok: boolean; missingTable?: boolean; error?: string }>;
  onDeleteInstrumentoEvaluacion?: (
    id: string
  ) => Promise<{ ok: boolean; missingTable?: boolean; error?: string }>;
  administradores?: Administrador[];
  onSaveAdministrador?: (
    administrador: Administrador
  ) => Promise<{ ok: boolean; error?: string }> | void;
  onDeleteAdministrador?: (id: string) => void;
  profesoresExtraacademica?: ProfesorExtraacademica[];
  supervisores?: Supervisor[];
  extraIndicadoresBanco?: ExtraacademicaIndicadoresBanco;
  extraEvaluaciones?: ExtraacademicaEvaluacionesMap;
  onSaveProfesorExtra?: (
    profesor: ProfesorExtraacademica
  ) => Promise<{ ok: boolean; error?: string }> | void;
  onDeleteProfesorExtra?: (id: string) => void;
  onSaveSupervisor?: (
    supervisor: Supervisor
  ) => Promise<{ ok: boolean; error?: string }> | void;
  onDeleteSupervisor?: (id: string) => void;
  onSaveExtraIndicatorsBank?: (
    materia: MateriaExtraacademica,
    grado: GradoEscolar,
    nextBank: IndicadorBase[]
  ) => Promise<{ ok: boolean; error?: string }> | void;
  onAddExtraIndicatorToGrades?: (
    materia: MateriaExtraacademica,
    targetGrados: GradoEscolar[],
    indicator: Omit<IndicadorBase, 'id'>
  ) => {
    ok: boolean;
    duplicates?: Array<{ grado: GradoEscolar; existing: IndicadorBase }>;
  };
  onUpdateExtraIndicatorAcrossGrades?: (params: {
    materia: MateriaExtraacademica;
    sourceGrado: GradoEscolar;
    sourceItemId: string;
    originalDescripcion: string;
    targetGrados: GradoEscolar[];
    nextArea: string;
    nextDescripcion: string;
    nextVineta: IndicadorVineta;
    sourceGradeEstudianteIds?: string[] | undefined;
    hasSourceScopeOverride?: boolean;
    createIfMissing?: boolean;
  }) => Promise<{
    ok: boolean;
    error?: string;
    updatedCount?: number;
    createdCount?: number;
    skippedGrades?: GradoEscolar[];
  }>;
  onUpdateExtraEvaluacion?: (
    studentId: string,
    indicadorId: string,
    nivel: IndicadorNivel | ''
  ) => void;
  indicadoresOrdenPorGrado?: Partial<Record<GradoEscolar, string[]>>;
  indicadoresOrdenPorEstudiante?: Record<string, string[]>;
  onSaveGradeIndicatorsOrder?: (
    grado: GradoEscolar,
    orderedIds: string[],
    nextGradeBank?: IndicadorBase[]
  ) => Promise<{ ok: boolean; error?: string }> | void;
  onSaveStudentIndicatorsOrder?: (
    studentId: string,
    orderedIds: string[] | null
  ) => Promise<{ ok: boolean; error?: string }> | void;
  activeLapso?: NumeroLapso;
  isActiveLapsoClosed?: boolean;
  isReadOnlyLapso?: boolean;
  onSwitchActiveLapso?: (lapso: NumeroLapso) => Promise<boolean> | boolean | void;
  onTransferStudents?: (config: TransferStudentsConfig) => Promise<void> | void;
  onSaveIndicatorSupervisorReview?: (params: {
    scope: 'grade' | 'extra';
    grado: GradoEscolar;
    indicatorId: string;
    materia?: MateriaExtraacademica;
    revision: RevisionSupervisorIndicador;
  }) => Promise<void> | void;
  onUseCorrectionAsIndicator?: (params: {
    scope: 'grade' | 'extra';
    grado: GradoEscolar;
    indicatorId: string;
    materia?: MateriaExtraacademica;
    correctedText: string;
  }) => Promise<void> | void;
  onAcceptIndicatorRecommendation?: (params: {
    scope: 'grade' | 'extra';
    grado: GradoEscolar;
    indicatorId: string;
    materia?: MateriaExtraacademica;
  }) => Promise<void> | void;
  auditoriaActualizaciones?: AuditoriaActualizaciones;
  onReportUnsavedChanges?: (state: UnsavedModuleChanges | null) => void;
  onGuardUnsavedAction?: (targetLabel: string, onProceed: () => void) => void;
}

function isoDateToSlash(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function slashDateToIso(val: string): string {
  const m = val.trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (!m) return '';
  const day = m[1].padStart(2, '0');
  const month = m[2].padStart(2, '0');
  const year = m[3].length === 2 ? `20${m[3]}` : m[3];
  return `${year}-${month}-${day}`;
}

const AREAS_SUGERIDAS = [
  'Lenguaje',
  'Matemática',
  'Ciencias Naturales',
  'Ciencias Sociales',
  'Educación Estética',
  'Convivencia',
];

const NIVEL_CHECK_STYLES: Record<
  IndicadorNivel,
  { activeButton: string; activeBox: string }
> = {
  Iniciado: {
    activeButton:
      'bg-amber-50 border-amber-500 text-amber-950 ring-1 ring-amber-400/60',
    activeBox: 'bg-amber-600 border-amber-600 text-white',
  },
  'En proceso': {
    activeButton:
      'bg-blue-50 border-blue-600 text-blue-950 ring-1 ring-blue-400/60',
    activeBox: 'bg-blue-700 border-blue-700 text-white',
  },
  Alcanzado: {
    activeButton:
      'bg-emerald-50 border-emerald-600 text-emerald-950 ring-1 ring-emerald-400/60',
    activeBox: 'bg-emerald-600 border-emerald-600 text-white',
  },
  Destacado: {
    activeButton:
      'bg-indigo-50 border-indigo-600 text-indigo-950 ring-1 ring-indigo-400/60',
    activeBox: 'bg-indigo-700 border-indigo-700 text-white',
  },
};

const LiteralCheckGroup: React.FC<{
  label: string;
  value: IndicadorNivel | '';
  vineta?: IndicadorVineta;
  hideVineta?: boolean;
  onChange: (nivel: IndicadorNivel) => void;
  disabled?: boolean;
}> = ({ label, value, vineta, hideVineta = false, onChange, disabled = false }) => {
  return (
    <div className="space-y-1.5">
      <span className="block text-[11px] font-semibold text-slate-700">
        {label}
      </span>
      <div
        role="radiogroup"
        aria-label={label}
        aria-disabled={disabled}
        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
      >
        {NIVELES_INDICADOR.map((nivel) => {
          const checked = value === nivel;
          const style = NIVEL_CHECK_STYLES[nivel];
          return (
            <button
              key={nivel}
              type="button"
              role="radio"
              aria-checked={checked}
              disabled={disabled}
              onClick={() => {
                if (!disabled) onChange(nivel);
              }}
              className={`flex items-center gap-2 px-2.5 py-2 sm:py-1.5 text-xs font-medium rounded-lg border transition-all text-left ${
                disabled ? 'cursor-default' : 'cursor-pointer'
              } ${
                checked
                  ? style.activeButton
                  : disabled
                    ? 'bg-slate-50/70 border-slate-200 text-slate-400 opacity-75'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                  checked
                    ? style.activeBox
                    : disabled
                      ? 'bg-slate-100 border-slate-200 text-transparent'
                      : 'bg-white border-slate-300 text-transparent'
                }`}
              >
                {hideVineta ? (
                  <Check className="w-3 h-3 stroke-[3]" />
                ) : (
                  <IndicadorVinetaIcon
                    vineta={vineta}
                    sizePx={11}
                    strokeWidth={3}
                  />
                )}
              </span>
              <span className="truncate">{nivel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const AUDIT_ROLE_LABELS: Record<UserRole, string> = {
  superadmin: 'Superadministrador',
  admin: 'Administrador',
  supervisor: 'Supervisor',
  teacher: 'Maestra',
  extraacademica: 'Extraacadémica',
};

function formatAuditTimestamp(iso?: string): string {
  if (!iso) return '';
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

const AdminAuditInfo: React.FC<{
  isAdmin: boolean;
  audit?: RegistroActualizacion;
  label?: string;
  className?: string;
}> = ({ isAdmin, audit, label = 'Última actualización', className = '' }) => {
  if (!isAdmin || !audit) return null;
  const formattedDate = formatAuditTimestamp(audit.updatedAt);
  const roleLabel = AUDIT_ROLE_LABELS[audit.role] ?? audit.role;
  return (
    <div
      className={`flex flex-wrap items-start justify-between gap-x-3 gap-y-1 text-[11px] leading-snug text-slate-600 bg-slate-50 border border-slate-200/90 rounded-md px-2.5 py-1.5 ${className}`}
    >
      <div className="flex items-start gap-1.5 min-w-0 flex-1">
        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
        <p className="min-w-0 break-words">
          <span className="font-medium text-slate-500">{label}: </span>
          <strong className="font-semibold text-slate-800">{audit.nombre}</strong>{' '}
          <span className="font-mono-code text-[10px] text-slate-500">
            (@{audit.usuario} · {roleLabel})
          </span>
          {audit.detalle && (
            <span className="text-slate-600"> — {audit.detalle}</span>
          )}
        </p>
      </div>
      {formattedDate && (
        <span className="text-[10px] text-slate-400 tabular-nums shrink-0 whitespace-nowrap self-center">
          {formattedDate}
        </span>
      )}
    </div>
  );
};

export const SchoolBoletasView: React.FC<SchoolBoletasViewProps> = ({
  session,
  plantel,
  maestras,
  estudiantes,
  boletas,
  gradeIndicatorsBank,
  activeTemplate,
  activeSection,
  onChangeSection: setActiveSection,
  showBoletaHeaderEditor,
  onToggleBoletaHeaderEditor,
  onCloseBoletaHeaderEditor,
  showTeacherProfileEditor,
  onToggleTeacherProfileEditor,
  onCloseTeacherProfileEditor,
  onUpdatePlantel,
  onSaveAdminUsername,
  onVerifyAdminInDb,
  onSaveMaestra,
  onDeleteMaestra,
  onVerifyAndRepairTeachersInDb,
  onUpdateOwnTeacherProfile,
  onUpdateGradeBoletaDefaults,
  onUpdateGradeFechaEntrega,
  onSaveGradeIndicatorsBank,
  onAddIndicatorToGrades,
  onUpdateIndicatorAcrossGrades,
  onCreateStudent,
  onUpdateStudent,
  onUpdateBoleta,
  onDeleteStudent,
  globalSearchQuery: searchQuery,
  onChangeGlobalSearchQuery: setSearchQuery,
  selectedStudentId,
  onSelectStudentId: setSelectedStudentId,
  routeGradeFilter,
  onRouteChangeGradeFilter,
  routeBankGrade,
  onRouteChangeBankGrade,
  onOpenTemplateEditor,
  onRepairBoletaTable,
  supabaseReady,
  supabaseSyncError,
  onDismissSupabaseSyncError,
  onSyncDatabaseBeforeCheck,
  onBatchImportPdfRosters,
  onRetrySyncAllToSupabase,
  onOpenClearDatabaseModal,
  instrumentosEvaluacion = [],
  onSaveInstrumentoEvaluacion,
  onDeleteInstrumentoEvaluacion,
  administradores = [],
  onSaveAdministrador,
  onDeleteAdministrador,
  profesoresExtraacademica = [],
  supervisores = [],
  extraIndicadoresBanco = {},
  extraEvaluaciones = {},
  onSaveProfesorExtra,
  onDeleteProfesorExtra,
  onSaveSupervisor,
  onDeleteSupervisor,
  onSaveExtraIndicatorsBank,
  onAddExtraIndicatorToGrades,
  onUpdateExtraIndicatorAcrossGrades,
  onUpdateExtraEvaluacion,
  indicadoresOrdenPorGrado = {},
  indicadoresOrdenPorEstudiante = {},
  onSaveGradeIndicatorsOrder,
  onSaveStudentIndicatorsOrder,
  activeLapso = 1,
  isActiveLapsoClosed = false,
  isReadOnlyLapso = false,
  onSwitchActiveLapso,
  onTransferStudents,
  onSaveIndicatorSupervisorReview,
  onUseCorrectionAsIndicator,
  onAcceptIndicatorRecommendation,
  auditoriaActualizaciones,
  onReportUnsavedChanges,
  onGuardUnsavedAction,
}) => {
  const isAdmin = hasAdminAccess(session);
  const isSuperAdmin = isSuperAdminSession(session);
  const isSupervisor = session.role === 'supervisor';
  const canViewAllGrades = isAdmin || isSupervisor;
  const canTransferStudents = (isAdmin || isSupervisor) && Boolean(onTransferStudents);
  const teacherGrados = useMemo(() => getSessionGrados(session), [session]);
  const isMultiGradeTeacher = !canViewAllGrades && teacherGrados.length > 1;
  const isSharedInicialTeacher =
    isMultiGradeTeacher && teacherGrados.every((g) => isInicialNivel(g));
  const teacherScopeLabel = isSharedInicialTeacher
    ? 'Educación Inicial (1er, 2do y 3er Nivel)'
    : teacherGrados.join(', ');
  const availableGradosForUser: GradoEscolar[] = useMemo(
    () => (canViewAllGrades ? GRADOS_ESCOLARES : teacherGrados),
    [canViewAllGrades, teacherGrados]
  );

  const [mobilePane, setMobilePane] = useState<'alumnos' | 'boleta' | 'documento'>('boleta');
  const [gradeFilter, setGradeFilter] = useState<'Todos' | GradoEscolar>(() => {
    if (routeGradeFilter && (routeGradeFilter === 'Todos' || availableGradosForUser.includes(routeGradeFilter))) {
      return routeGradeFilter;
    }
    return canViewAllGrades || isMultiGradeTeacher ? 'Todos' : session.grado ?? '1er Grado';
  });
  const [bankGrade, setBankGrade] = useState<GradoEscolar>(() => {
    if (routeBankGrade && availableGradosForUser.includes(routeBankGrade)) {
      return routeBankGrade;
    }
    return session.grado ?? availableGradosForUser[0] ?? '1er Grado';
  });
  const [bankAreaMode, setBankAreaMode] = useState<'general' | MateriaExtraacademica>('general');
  const [showNewStudentForm, setShowNewStudentForm] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferInitialStudent, setTransferInitialStudent] =
    useState<Estudiante | null>(null);

  useEffect(() => {
    if (!canViewAllGrades && bankAreaMode !== 'general') {
      setBankAreaMode('general');
    }
  }, [canViewAllGrades, bankAreaMode]);

  useEffect(() => {
    if (!routeGradeFilter) return;
    if (routeGradeFilter === 'Todos') {
      if (canViewAllGrades || isMultiGradeTeacher) {
        setGradeFilter('Todos');
      }
      return;
    }
    if (availableGradosForUser.includes(routeGradeFilter)) {
      setGradeFilter(routeGradeFilter);
    }
  }, [routeGradeFilter, availableGradosForUser, canViewAllGrades, isMultiGradeTeacher]);

  useEffect(() => {
    if (routeBankGrade && availableGradosForUser.includes(routeBankGrade)) {
      setBankGrade(routeBankGrade);
    }
  }, [routeBankGrade, availableGradosForUser]);

  const handleSelectGradeFilter = (next: 'Todos' | GradoEscolar) => {
    setGradeFilter(next);
    onRouteChangeGradeFilter?.(next);
  };

  const handleSelectBankGrade = (
    next: GradoEscolar,
    openIndicators = false
  ) => {
    const proceed = () => {
      setBankGrade(next);
      if (onRouteChangeBankGrade) {
        onRouteChangeBankGrade(next, openIndicators);
      } else if (openIndicators) {
        setActiveSection('indicadores');
      }
    };
    if (
      activeSection === 'indicadores' &&
      !openIndicators &&
      next !== bankGrade &&
      onGuardUnsavedAction
    ) {
      onGuardUnsavedAction(next, proceed);
      return;
    }
    proceed();
  };
  const [previewCollapsed, setPreviewCollapsed] = useState(false);
  const [previewOverflow, setPreviewOverflow] = useState<BoletaOverflowInfo | null>(null);
  const [retryingSync, setRetryingSync] = useState(false);
  const [verifyEvalOpen, setVerifyEvalOpen] = useState(false);
  const [verifyEvalInitialGrado, setVerifyEvalInitialGrado] = useState<
    'Todos' | GradoEscolar
  >(
    canViewAllGrades || isMultiGradeTeacher
      ? 'Todos'
      : availableGradosForUser[0] ?? '1er Grado'
  );

  // Teacher profile editor drawer/panel
  const [teacherNameInput, setTeacherNameInput] = useState(session.displayName);
  const [teacherProfileSaved, setTeacherProfileSaved] = useState(false);

  // Top panel for shared boleta header/enunciado, proyecto de aprendizaje, and fecha de entrega
  const defaultScopeGrado: GradoEscolar | 'Todos' =
    canViewAllGrades || isMultiGradeTeacher ? 'Todos' : session.grado ?? '1er Grado';
  const [headerScopeGrado, setHeaderScopeGrado] = useState<GradoEscolar | 'Todos'>(
    defaultScopeGrado
  );
  const [gradeDefaultsMap, setGradeDefaultsMap] = useState<
    Partial<
      Record<
        GradoEscolar,
        { titulo: string; proyectoAprendizaje: string; fechaEntrega: string }
      >
    >
  >({});

  const resolveHeaderDefaultsForScope = (scope: GradoEscolar | 'Todos') => {
    const sample =
      scope === 'Todos'
        ? canViewAllGrades
          ? boletas[0]
          : boletas.find((b) => hasSessionGradeAccess(session, b.grado)) ?? boletas[0]
        : boletas.find((b) => b.grado === scope) ?? boletas[0];
    const cached = scope !== 'Todos' ? gradeDefaultsMap[scope] : undefined;
    const defaultTitulo =
      (scope !== 'Todos' && isInicialNivel(scope)) || isSharedInicialTeacher
        ? 'INFORME PEDAGÓGICO – EDUCACIÓN INICIAL'
        : 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA';
    return {
      titulo: cached?.titulo ?? sample?.titulo ?? defaultTitulo,
      proyectoAprendizaje:
        cached?.proyectoAprendizaje ??
        sample?.proyectoAprendizaje ??
        'La comunidad de amigos de Jesús: Viviendo la empatía y el buen trato.',
      fechaEntrega: cached?.fechaEntrega ?? sample?.fechaEntrega ?? '12/12/2025',
    };
  };

  const initialHeader = resolveHeaderDefaultsForScope(defaultScopeGrado);
  const [headerTituloInput, setHeaderTituloInput] = useState(initialHeader.titulo);
  const [headerProyectoInput, setHeaderProyectoInput] = useState(
    initialHeader.proyectoAprendizaje
  );
  const [headerFechaInput, setHeaderFechaInput] = useState(
    initialHeader.fechaEntrega
  );
  const [headerSaved, setHeaderSaved] = useState(false);

  // Barra directa para aplicar Fecha de entrega general (sin tener que abrir otros menús)
  const [generalFechaInput, setGeneralFechaInput] = useState(
    initialHeader.fechaEntrega
  );
  const [generalFechaScope, setGeneralFechaScope] = useState<GradoEscolar | 'Todos'>(
    defaultScopeGrado
  );
  const [generalFechaSaved, setGeneralFechaSaved] = useState(false);

  // Fullscreen read-only preview modal for inspecting the boleta document larger
  const [expandedPreviewOpen, setExpandedPreviewOpen] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  // Quick-add indicator form state (used inside the dedicated "Indicadores del grado" section)
  const [newIndArea, setNewIndArea] = useState('Lenguaje');
  const [newIndDesc, setNewIndDesc] = useState('');
  const [newIndVineta, setNewIndVineta] = useState<IndicadorVineta>('check');
  const [addIndTargetMode, setAddIndTargetMode] = useState<'single' | 'multi'>('single');
  const [addIndTargetGrades, setAddIndTargetGrades] = useState<GradoEscolar[]>([
    session.grado ?? availableGradosForUser[0] ?? '1er Grado',
  ]);
  const [addIndStudentScope, setAddIndStudentScope] = useState<'all' | 'one' | 'specific'>('all');
  const [addIndSingleStudentId, setAddIndSingleStudentId] = useState<string>('');
  const [addIndSelectedStudentIds, setAddIndSelectedStudentIds] = useState<string[]>([]);
  const [addIndStudentSearch, setAddIndStudentSearch] = useState('');
  const [addIndFeedback, setAddIndFeedback] = useState<string | null>(null);
  const [supReviewDirtyIds, setSupReviewDirtyIds] = useState<Record<string, boolean>>({});
  const [supReviewResetSeed, setSupReviewResetSeed] = useState(0);
  const handleSupReviewDirtyChange = useCallback(
    (indicatorId: string, isDirty: boolean) => {
      setSupReviewDirtyIds((prev) => {
        const exists = Boolean(prev[indicatorId]);
        if (exists === isDirty) return prev;
        const next = { ...prev };
        if (isDirty) {
          next[indicatorId] = true;
        } else {
          delete next[indicatorId];
        }
        return next;
      });
    },
    []
  );

  // Strict confirmation modal state before deleting a student
  const [studentPendingDelete, setStudentPendingDelete] =
    useState<Estudiante | null>(null);
  const [deleteConfirmNameInput, setDeleteConfirmNameInput] = useState('');
  const [deleteConfirmAcknowledged, setDeleteConfirmAcknowledged] =
    useState(false);

  // Confirmation modal state before deleting a grade indicator
  const [indicatorPendingDelete, setIndicatorPendingDelete] =
    useState<IndicadorBase | null>(null);
  const [deleteIndConfirmed, setDeleteIndConfirmed] = useState(false);

  // Popup modal when trying to add a duplicate indicator in the same grade
  const [duplicateIndicatorModal, setDuplicateIndicatorModal] = useState<{
    descripcion: string;
    matches: Array<{ grado: GradoEscolar; existing: IndicadorBase }>;
    requestedStudentIds?: string[];
    extraMateria?: MateriaExtraacademica | null;
  } | null>(null);

  // Drag-and-drop state for indicator reordering inside the grade indicator bank
  const [draggingIndIndex, setDraggingIndIndex] = useState<number | null>(null);
  const [dragOverIndIndex, setDragOverIndIndex] = useState<number | null>(null);
  // Drag-and-drop state for per-student indicator reordering inside boleta evaluation
  const [draggingEvalIndex, setDraggingEvalIndex] = useState<number | null>(null);
  const [dragOverEvalIndex, setDragOverEvalIndex] = useState<number | null>(null);

  // Per-indicator edit draft and explicit save feedback
  const [editingIndDrafts, setEditingIndDrafts] = useState<
    Record<
      string,
      {
        area: string;
        descripcion: string;
        vineta: IndicadorVineta;
        estudianteIds: string[] | undefined;
      }
    >
  >({});
  const [editIndGradeScopeMap, setEditIndGradeScopeMap] = useState<
    Record<
      string,
      {
        mode: 'single' | 'multi';
        targetGrades: GradoEscolar[];
        createIfMissing: boolean;
      }
    >
  >({});
  const [expandedGradesIndId, setExpandedGradesIndId] = useState<string | null>(null);
  const [expandedAssignIndId, setExpandedAssignIndId] = useState<string | null>(null);
  const [assignIndStudentSearch, setAssignIndStudentSearch] = useState('');
  const [bankScopeFilter, setBankScopeFilter] = useState<string>('all');
  const [bankIndSearch, setBankIndSearch] = useState('');
  const [savingIndId, setSavingIndId] = useState<string | null>(null);
  const [indSaveFeedback, setIndSaveFeedback] = useState<
    Record<string, { type: 'ok' | 'error'; text: string }>
  >({});
  const [bankHeaderFeedback, setBankHeaderFeedback] = useState<string | null>(null);

  // Quick-add indicator directly for the currently selected student in "Estudiantes y Boletas"
  const [quickStudentIndOpen, setQuickStudentIndOpen] = useState(false);
  const [quickIndTab, setQuickIndTab] = useState<'create' | 'existing'>('create');
  const [quickIndOptionsOpen, setQuickIndOptionsOpen] = useState(false);
  const [quickIndArea, setQuickIndArea] = useState('Lenguaje');
  const [quickIndDesc, setQuickIndDesc] = useState('');
  const [quickIndVineta, setQuickIndVineta] = useState<IndicadorVineta>('check');
  const [quickIndStudentIds, setQuickIndStudentIds] = useState<string[]>([]);
  const [quickIndPickerExpanded, setQuickIndPickerExpanded] = useState(false);
  const [quickIndFeedback, setQuickIndFeedback] = useState<string | null>(null);

  // Mandatory confirmation modal gate for supervisor mutations + buffered text drafts
  const [pendingSupervisorConfirm, setPendingSupervisorConfirm] = useState<{
    title: string;
    description: string;
    details?: string[];
    confirmLabel?: string;
    danger?: boolean;
    onConfirm: () => unknown | Promise<unknown>;
    onCancel?: () => void;
  } | null>(null);
  const [supervisorConfirmBusy, setSupervisorConfirmBusy] = useState(false);

  const runWithSupervisorConfirm = (
    config: {
      title: string;
      description: string;
      details?: string[];
      confirmLabel?: string;
      danger?: boolean;
      onCancel?: () => void;
    },
    action: () => unknown | Promise<unknown>
  ) => {
    if (isReadOnlyLapso) return;
    if (!isSupervisor) {
      void action();
      return;
    }
    setPendingSupervisorConfirm({
      ...config,
      onConfirm: action,
    });
  };

  const [supStudentDraft, setSupStudentDraft] = useState<Estudiante | null>(null);
  const [supFechaEntregaDraft, setSupFechaEntregaDraft] = useState<string>('');
  const [supRecomendacionesDraft, setSupRecomendacionesDraft] = useState<string>('');

  const boletaByStudentId = useMemo(
    () => new Map(boletas.map((b) => [b.estudianteId, b])),
    [boletas]
  );

  // Strict grade isolation for teachers (admin & supervisor can view all grades)
  const roleAccessibleStudents = useMemo(() => {
    const base = canViewAllGrades
      ? estudiantes
      : estudiantes.filter((e) => hasSessionGradeAccess(session, e.grado));
    return [...base].sort(compareEstudiantesByGradoAndName);
  }, [canViewAllGrades, estudiantes, session]);

  const scopedStudents = useMemo(() => {
    const byGrade =
      (canViewAllGrades || isMultiGradeTeacher) && gradeFilter !== 'Todos'
        ? roleAccessibleStudents.filter((e) => e.grado === gradeFilter)
        : roleAccessibleStudents;

    const filtered = !searchQuery.trim()
      ? byGrade
      : byGrade.filter((e) =>
          matchesStudentGlobalSearch(e, boletaByStudentId.get(e.id), searchQuery)
        );
    return filtered;
  }, [
    canViewAllGrades,
    isMultiGradeTeacher,
    roleAccessibleStudents,
    gradeFilter,
    searchQuery,
    boletaByStudentId,
  ]);

  const maestrasByGrado = useMemo(() => {
    const map = new Map<GradoEscolar, string[]>();
    for (const m of maestras) {
      if (!m.activa) continue;
      for (const g of getMaestraGrados(m)) {
        const list = map.get(g) ?? [];
        if (!list.includes(m.nombre)) list.push(m.nombre);
        map.set(g, list);
      }
    }
    return map;
  }, [maestras]);

  const prevSelectedStudentIdRef = useRef<string | null>(selectedStudentId);
  useEffect(() => {
    if (
      selectedStudentId &&
      selectedStudentId !== prevSelectedStudentIdRef.current
    ) {
      setMobilePane('boleta');
    }
    prevSelectedStudentIdRef.current = selectedStudentId;
  }, [selectedStudentId]);

  const selectedStudent = useMemo(
    () =>
      scopedStudents.find((e) => e.id === selectedStudentId) ??
      scopedStudents[0] ??
      null,
    [scopedStudents, selectedStudentId]
  );

  const selectedBoleta = useMemo(
    () =>
      selectedStudent
        ? boletas.find((b) => b.estudianteId === selectedStudent.id) ?? null
        : null,
    [boletas, selectedStudent]
  );

  useEffect(() => {
    setPreviewOverflow(null);
    if (!selectedStudent || !selectedBoleta) {
      setSupStudentDraft(null);
      setSupFechaEntregaDraft('');
      setSupRecomendacionesDraft('');
      return;
    }
    setSupStudentDraft({ ...selectedStudent });
    setSupFechaEntregaDraft(selectedBoleta.fechaEntrega);
    setSupRecomendacionesDraft(selectedBoleta.recomendaciones);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStudent?.id, selectedBoleta?.id]);

  const selectedBoletaForDocument = useMemo(
    () =>
      selectedBoleta
        ? buildBoletaWithExtraacademica(
            selectedBoleta,
            extraIndicadoresBanco,
            extraEvaluaciones,
            indicadoresOrdenPorGrado,
            indicadoresOrdenPorEstudiante
          )
        : null,
    [
      selectedBoleta,
      extraIndicadoresBanco,
      extraEvaluaciones,
      indicadoresOrdenPorGrado,
      indicadoresOrdenPorEstudiante,
    ]
  );

  const selectedStudentExtraAreas = useMemo(() => {
    if (!selectedStudent) return [];
    const studentExtraEvals = extraEvaluaciones[selectedStudent.id] ?? {};
    return MATERIAS_EXTRAACADEMICAS.map((materia) => {
      const bank = extraIndicadoresBanco[materia]?.[selectedStudent.grado] ?? [];
      const applicable = bank.filter((ind) =>
        doesIndicatorApplyToStudent(ind, selectedStudent.id)
      );
      const areaTeachers = profesoresExtraacademica
        .filter((p) => p.activa && p.materia === materia)
        .map((p) => p.nombre);
      return {
        materia,
        applicable,
        areaTeachers,
        studentExtraEvals,
      };
    }).filter((entry) => entry.applicable.length > 0);
  }, [
    selectedStudent,
    extraIndicadoresBanco,
    extraEvaluaciones,
    profesoresExtraacademica,
  ]);

  // Quick add teacher state (Admin only)
  const [newMaestraNombre, setNewMaestraNombre] = useState('');
  const [newMaestraGrado, setNewMaestraGrado] = useState<GradoEscolar>('1er Grado');
  const [newMaestraUsuario, setNewMaestraUsuario] = useState('');
  const [newMaestraUsuarioTouched, setNewMaestraUsuarioTouched] = useState(false);
  const [teacherFormFeedback, setTeacherFormFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [editingNombreById, setEditingNombreById] = useState<
    Record<string, string>
  >({});
  const [editingUsuarioById, setEditingUsuarioById] = useState<
    Record<string, string>
  >({});
  const [rowUserFeedback, setRowUserFeedback] = useState<
    Record<string, { type: 'ok' | 'error'; text: string }>
  >({});
  const [dbRepairBusy, setDbRepairBusy] = useState(false);
  const [dbAuditFeedback, setDbAuditFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  // Extra-academic teachers management state (Admin only)
  const [newExtraNombre, setNewExtraNombre] = useState('');
  const [newExtraMateria, setNewExtraMateria] =
    useState<MateriaExtraacademica>('Robótica');
  const [newExtraUsuario, setNewExtraUsuario] = useState('');
  const [newExtraUsuarioTouched, setNewExtraUsuarioTouched] = useState(false);
  const [extraFormFeedback, setExtraFormFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [editingExtraUsuarioById, setEditingExtraUsuarioById] = useState<
    Record<string, string>
  >({});
  const [extraRowFeedback, setExtraRowFeedback] = useState<
    Record<string, { type: 'ok' | 'error'; text: string }>
  >({});

  // Supervisors management state (Admin only)
  const [newSupNombre, setNewSupNombre] = useState('');
  const [newSupUsuario, setNewSupUsuario] = useState('');
  const [newSupUsuarioTouched, setNewSupUsuarioTouched] = useState(false);
  const [supFormFeedback, setSupFormFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [editingSupUsuarioById, setEditingSupUsuarioById] = useState<
    Record<string, string>
  >({});
  const [supRowFeedback, setSupRowFeedback] = useState<
    Record<string, { type: 'ok' | 'error'; text: string }>
  >({});
  const [pendingDeleteSupId, setPendingDeleteSupId] = useState<string | null>(null);

  // Administrators management state (Superadmin only)
  const [newAdmNombre, setNewAdmNombre] = useState('');
  const [newAdmUsuario, setNewAdmUsuario] = useState('');
  const [newAdmUsuarioTouched, setNewAdmUsuarioTouched] = useState(false);
  const [admFormFeedback, setAdmFormFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [editingAdmUsuarioById, setEditingAdmUsuarioById] = useState<
    Record<string, string>
  >({});
  const [admRowFeedback, setAdmRowFeedback] = useState<
    Record<string, { type: 'ok' | 'error'; text: string }>
  >({});
  const [pendingDeleteAdmId, setPendingDeleteAdmId] = useState<string | null>(null);

  const currentAdminUsuario =
    normalizeAdminUsername(plantel.usuarioAdmin ?? '') || DEFAULT_ADMIN_USERNAME;

  const teacherDbAudit = useMemo(
    () =>
      auditTeacherAccounts(
        maestras,
        boletas,
        estudiantes,
        currentAdminUsuario
      ),
    [maestras, boletas, estudiantes, currentAdminUsuario]
  );

  // Plantel & admin user saved indicators
  const [plantelSaved, setPlantelSaved] = useState(false);
  const [adminUserInput, setAdminUserInput] = useState(currentAdminUsuario);
  const [showAdminUsuario, setShowAdminUsuario] = useState(false);
  const [adminUserSaving, setAdminUserSaving] = useState(false);
  const [adminUserVerifying, setAdminUserVerifying] = useState(false);
  const [adminUserFeedback, setAdminUserFeedback] = useState<{
    type: 'ok' | 'error' | 'warn';
    text: string;
    missingColumn?: boolean;
  } | null>(null);
  const [copiedAdminSql, setCopiedAdminSql] = useState(false);

  // Batch PDF download modal (admin, supervisor, and teacher)
  const [batchDownloadOpen, setBatchDownloadOpen] = useState(false);
  const [batchDownloadScope, setBatchDownloadScope] = useState<
    GradoEscolar | 'Todos' | 'Educacion Inicial'
  >('Todos');
  const [batchDownloadFormat, setBatchDownloadFormat] = useState<
    'combined_pdf' | 'zip'
  >(() =>
    hasAdminAccess(session) || session.role === 'supervisor'
      ? 'zip'
      : 'combined_pdf'
  );
  const [batchDownloadBusy, setBatchDownloadBusy] = useState(false);
  const [batchDownloadProgress, setBatchDownloadProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [batchDownloadFeedback, setBatchDownloadFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setAdminUserInput(currentAdminUsuario);
  }, [currentAdminUsuario]);

  const handleRegisterStudentFromModal = (payload: StudentRegisterPayload) => {
    if (isReadOnlyLapso) return;

    const targetGrado: GradoEscolar =
      canViewAllGrades || isMultiGradeTeacher
        ? payload.grado
        : session.grado ?? '1er Grado';

    const gradeTeacher =
      maestras.find((m) => m.activa && getMaestraGrados(m).includes(targetGrado))
        ?.nombre ??
      (session.role === 'teacher' ? session.displayName : 'Docente de Grado');

    const now = new Date().toISOString();
    const estId = `est_${Date.now()}`;
    const student: Estudiante = {
      id: estId,
      grado: targetGrado,
      tipoCedula: payload.tipoCedula,
      cedulaEscolar: payload.cedulaEscolar,
      seccion: payload.seccion || 'A',
      nombres: payload.nombres,
      apellidos: payload.apellidos,
      ...(payload.sexo ? { sexo: payload.sexo } : {}),
      ...(payload.edad !== undefined ? { edad: payload.edad } : {}),
      lugarNacimiento: payload.lugarNacimiento,
      fechaNacimiento: payload.fechaNacimiento,
      representante: payload.representante,
      createdAt: now,
    };

    const gradeSampleBoleta = boletas.find((b) => b.grado === targetGrado);
    const cachedDefaults = gradeDefaultsMap[targetGrado];
    const activeBank = gradeIndicatorsBank[targetGrado] ?? [];

    const boleta: BoletaInforme = {
      id: `bol_${Date.now()}`,
      estudianteId: estId,
      grado: targetGrado,
      titulo:
        cachedDefaults?.titulo ??
        gradeSampleBoleta?.titulo ??
        (isInicialNivel(targetGrado)
          ? 'INFORME PEDAGÓGICO – EDUCACIÓN INICIAL'
          : 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA'),
      docenteNombre: gradeTeacher,
      fechaEntrega:
        cachedDefaults?.fechaEntrega ??
        gradeSampleBoleta?.fechaEntrega ??
        '12/12/2025',
      proyectoAprendizaje:
        cachedDefaults?.proyectoAprendizaje ??
        gradeSampleBoleta?.proyectoAprendizaje ??
        'La comunidad de amigos de Jesús: Viviendo la empatía y el buen trato.',
      indicadores: activeBank
        .filter((base) => doesIndicatorApplyToStudent(base, estId))
        .map((base) => ({
          id: base.id,
          area: base.area,
          descripcion: base.descripcion,
          nivel: '',
          vineta: normalizeIndicadorVineta(base.vineta),
        })),
      recomendaciones: '',
      updatedAt: now,
    };

    onCreateStudent(student, boleta);
    if (
      (canViewAllGrades || isMultiGradeTeacher) &&
      gradeFilter !== 'Todos' &&
      gradeFilter !== targetGrado
    ) {
      setGradeFilter(targetGrado);
    }
    setSelectedStudentId(estId);
    setShowNewStudentForm(false);
  };

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setTeacherFormFeedback(null);

    const cleanNombre = newMaestraNombre.trim();
    if (!cleanNombre) {
      setTeacherFormFeedback({
        type: 'error',
        text: 'Ingresa el nombre completo de la maestra.',
      });
      return;
    }

    const rawCandidate =
      newMaestraUsuario.trim() ||
      suggestUniqueTeacherUsername(
        cleanNombre,
        newMaestraGrado,
        maestras,
        undefined,
        currentAdminUsuario,
        profesoresExtraacademica,
        supervisores,
        administradores
      );

    const validation = validateTeacherUsername(
      rawCandidate,
      maestras,
      undefined,
      currentAdminUsuario,
      profesoresExtraacademica,
      supervisores,
      administradores
    );
    if (!validation.valid) {
      setTeacherFormFeedback({
        type: 'error',
        text: validation.error ?? 'Usuario inválido.',
      });
      return;
    }

    const newTeacher: Maestra = {
      id: `maestra_${Date.now()}`,
      nombre: cleanNombre,
      grado: newMaestraGrado,
      grados: isInicialNivel(newMaestraGrado)
        ? [...INICIAL_NIVELES]
        : [newMaestraGrado],
      usuario: validation.normalized,
      activa: true,
      createdAt: new Date().toISOString(),
    };

    const saveResult = await Promise.resolve(onSaveMaestra(newTeacher));
    if (saveResult && !saveResult.ok) {
      setTeacherFormFeedback({
        type: 'error',
        text: saveResult.error ?? 'No se pudo registrar la maestra en la base de datos.',
      });
      return;
    }

    setNewMaestraNombre('');
    setNewMaestraUsuario('');
    setNewMaestraUsuarioTouched(false);
    setTeacherFormFeedback({
      type: 'ok',
      text: `Maestra "${cleanNombre}" registrada con acceso activo mediante el usuario "${validation.normalized}".`,
    });
  };

  const handleSaveExistingTeacherUsuario = async (m: Maestra) => {
    const draft = editingUsuarioById[m.id] ?? m.usuario;
    const validation = validateTeacherUsername(
      draft,
      maestras,
      m.id,
      currentAdminUsuario,
      profesoresExtraacademica,
      supervisores,
      administradores
    );
    if (!validation.valid) {
      setRowUserFeedback((prev) => ({
        ...prev,
        [m.id]: {
          type: 'error',
          text: validation.error ?? 'Usuario inválido.',
        },
      }));
      return;
    }

    const saveResult = await Promise.resolve(
      onSaveMaestra({ ...m, usuario: validation.normalized })
    );
    if (saveResult && !saveResult.ok) {
      setRowUserFeedback((prev) => ({
        ...prev,
        [m.id]: {
          type: 'error',
          text: saveResult.error ?? 'Error al guardar en la base de datos.',
        },
      }));
      return;
    }

    setEditingUsuarioById((prev) => {
      const next = { ...prev };
      delete next[m.id];
      return next;
    });
    setRowUserFeedback((prev) => ({
      ...prev,
      [m.id]: {
        type: 'ok',
        text: `Usuario "${validation.normalized}" guardado.`,
      },
    }));
    setTimeout(() => {
      setRowUserFeedback((prev) => {
        const next = { ...prev };
        delete next[m.id];
        return next;
      });
    }, 2400);
  };

  const handleSaveExistingTeacherNombre = async (m: Maestra) => {
    const rawDraft = editingNombreById[m.id];
    if (rawDraft === undefined) return;
    const clean = rawDraft.trim();
    if (!clean) {
      setRowUserFeedback((prev) => ({
        ...prev,
        [m.id]: {
          type: 'error',
          text: 'El nombre de la maestra no puede quedar vacío.',
        },
      }));
      return;
    }
    if (clean === m.nombre.trim()) {
      setEditingNombreById((prev) => {
        const next = { ...prev };
        delete next[m.id];
        return next;
      });
      return;
    }

    const saveResult = await Promise.resolve(onSaveMaestra({ ...m, nombre: clean }));
    if (saveResult && !saveResult.ok) {
      setRowUserFeedback((prev) => ({
        ...prev,
        [m.id]: {
          type: 'error',
          text: saveResult.error ?? 'Error al actualizar el nombre.',
        },
      }));
      return;
    }

    setEditingNombreById((prev) => {
      const next = { ...prev };
      delete next[m.id];
      return next;
    });
    setRowUserFeedback((prev) => ({
      ...prev,
      [m.id]: {
        type: 'ok',
        text: `Nombre actualizado a "${clean}" y aplicado a las boletas.`,
      },
    }));
    setTimeout(() => {
      setRowUserFeedback((prev) => {
        const next = { ...prev };
        delete next[m.id];
        return next;
      });
    }, 2600);
  };

  const handleAddProfesorExtra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !onSaveProfesorExtra) return;
    setExtraFormFeedback(null);

    const cleanNombre = newExtraNombre.trim();
    if (!cleanNombre) {
      setExtraFormFeedback({
        type: 'error',
        text: 'Ingresa el nombre completo del profesor de extraacadémica.',
      });
      return;
    }

    const rawCandidate =
      newExtraUsuario.trim() ||
      suggestUniqueExtraTeacherUsername(
        cleanNombre,
        newExtraMateria,
        profesoresExtraacademica,
        maestras,
        undefined,
        currentAdminUsuario,
        supervisores,
        administradores
      );

    const validation = validateExtraTeacherUsername(
      rawCandidate,
      profesoresExtraacademica,
      maestras,
      undefined,
      currentAdminUsuario,
      supervisores,
      administradores
    );
    if (!validation.valid) {
      setExtraFormFeedback({
        type: 'error',
        text: validation.error ?? 'Usuario inválido.',
      });
      return;
    }

    const newProf: ProfesorExtraacademica = {
      id: `extra_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      nombre: cleanNombre,
      materia: newExtraMateria,
      usuario: validation.normalized,
      activa: true,
      createdAt: new Date().toISOString(),
    };

    const saveResult = await Promise.resolve(onSaveProfesorExtra(newProf));
    if (saveResult && !saveResult.ok) {
      setExtraFormFeedback({
        type: 'error',
        text:
          saveResult.error ??
          'No se pudo registrar el profesor de extraacadémica en la base de datos.',
      });
      return;
    }

    setNewExtraNombre('');
    setNewExtraUsuario('');
    setNewExtraUsuarioTouched(false);
    setExtraFormFeedback({
      type: 'ok',
      text: `Profesor "${cleanNombre}" (${newExtraMateria}) registrado con el usuario "${validation.normalized}".`,
    });
  };

  const handleSaveExistingExtraUsuario = async (p: ProfesorExtraacademica) => {
    if (!onSaveProfesorExtra) return;
    const draft = editingExtraUsuarioById[p.id] ?? p.usuario;
    const validation = validateExtraTeacherUsername(
      draft,
      profesoresExtraacademica,
      maestras,
      p.id,
      currentAdminUsuario,
      supervisores,
      administradores
    );
    if (!validation.valid) {
      setExtraRowFeedback((prev) => ({
        ...prev,
        [p.id]: {
          type: 'error',
          text: validation.error ?? 'Usuario inválido.',
        },
      }));
      return;
    }

    const saveResult = await Promise.resolve(
      onSaveProfesorExtra({ ...p, usuario: validation.normalized })
    );
    if (saveResult && !saveResult.ok) {
      setExtraRowFeedback((prev) => ({
        ...prev,
        [p.id]: {
          type: 'error',
          text: saveResult.error ?? 'Error al guardar en la base de datos.',
        },
      }));
      return;
    }

    setEditingExtraUsuarioById((prev) => {
      const next = { ...prev };
      delete next[p.id];
      return next;
    });
    setExtraRowFeedback((prev) => ({
      ...prev,
      [p.id]: {
        type: 'ok',
        text: `Usuario "${validation.normalized}" guardado.`,
      },
    }));
    setTimeout(() => {
      setExtraRowFeedback((prev) => {
        const next = { ...prev };
        delete next[p.id];
        return next;
      });
    }, 2400);
  };

  const handleAddSupervisor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !onSaveSupervisor) return;
    setSupFormFeedback(null);

    const cleanNombre = newSupNombre.trim();
    if (!cleanNombre) {
      setSupFormFeedback({
        type: 'error',
        text: 'Ingresa el nombre completo del supervisor.',
      });
      return;
    }

    const rawCandidate =
      newSupUsuario.trim() ||
      suggestUniqueSupervisorUsername(
        cleanNombre,
        supervisores,
        maestras,
        profesoresExtraacademica,
        undefined,
        currentAdminUsuario,
        administradores
      );

    const validation = validateSupervisorUsername(
      rawCandidate,
      supervisores,
      maestras,
      profesoresExtraacademica,
      undefined,
      currentAdminUsuario,
      administradores
    );
    if (!validation.valid) {
      setSupFormFeedback({
        type: 'error',
        text: validation.error ?? 'Usuario inválido.',
      });
      return;
    }

    const newSup: Supervisor = {
      id: `sup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      nombre: cleanNombre,
      usuario: validation.normalized,
      activa: true,
      createdAt: new Date().toISOString(),
    };

    const saveResult = await Promise.resolve(onSaveSupervisor(newSup));
    if (saveResult && !saveResult.ok) {
      setSupFormFeedback({
        type: 'error',
        text:
          saveResult.error ??
          'No se pudo registrar el supervisor en la base de datos.',
      });
      return;
    }

    setNewSupNombre('');
    setNewSupUsuario('');
    setNewSupUsuarioTouched(false);
    setSupFormFeedback({
      type: 'ok',
      text: `Supervisor "${cleanNombre}" registrado con acceso activo mediante el usuario "${validation.normalized}".`,
    });
  };

  const handleSaveExistingSupUsuario = async (s: Supervisor) => {
    if (!onSaveSupervisor) return;
    const draft = editingSupUsuarioById[s.id] ?? s.usuario;
    const validation = validateSupervisorUsername(
      draft,
      supervisores,
      maestras,
      profesoresExtraacademica,
      s.id,
      currentAdminUsuario,
      administradores
    );
    if (!validation.valid) {
      setSupRowFeedback((prev) => ({
        ...prev,
        [s.id]: {
          type: 'error',
          text: validation.error ?? 'Usuario inválido.',
        },
      }));
      return;
    }

    const saveResult = await Promise.resolve(
      onSaveSupervisor({ ...s, usuario: validation.normalized })
    );
    if (saveResult && !saveResult.ok) {
      setSupRowFeedback((prev) => ({
        ...prev,
        [s.id]: {
          type: 'error',
          text: saveResult.error ?? 'Error al guardar en la base de datos.',
        },
      }));
      return;
    }

    setEditingSupUsuarioById((prev) => {
      const next = { ...prev };
      delete next[s.id];
      return next;
    });
    setSupRowFeedback((prev) => ({
      ...prev,
      [s.id]: {
        type: 'ok',
        text: `Usuario "${validation.normalized}" guardado.`,
      },
    }));
    setTimeout(() => {
      setSupRowFeedback((prev) => {
        const next = { ...prev };
        delete next[s.id];
        return next;
      });
    }, 2400);
  };

  const handleAddAdministrador = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !onSaveAdministrador) return;
    setAdmFormFeedback(null);

    const cleanNombre = newAdmNombre.trim();
    if (!cleanNombre) {
      setAdmFormFeedback({
        type: 'error',
        text: 'Ingresa el nombre completo del administrador.',
      });
      return;
    }

    const rawCandidate =
      newAdmUsuario.trim() ||
      suggestUniqueAdministradorUsername(
        cleanNombre,
        administradores,
        maestras,
        profesoresExtraacademica,
        supervisores,
        undefined,
        currentAdminUsuario
      );

    const validation = validateAdministradorUsername(
      rawCandidate,
      administradores,
      maestras,
      profesoresExtraacademica,
      supervisores,
      undefined,
      currentAdminUsuario
    );
    if (!validation.valid) {
      setAdmFormFeedback({
        type: 'error',
        text: validation.error ?? 'Usuario inválido.',
      });
      return;
    }

    const newAdm: Administrador = {
      id: `adm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      nombre: cleanNombre,
      usuario: validation.normalized,
      activa: true,
      createdAt: new Date().toISOString(),
    };

    const saveResult = await Promise.resolve(onSaveAdministrador(newAdm));
    if (saveResult && !saveResult.ok) {
      setAdmFormFeedback({
        type: 'error',
        text:
          saveResult.error ??
          'No se pudo registrar el administrador en la base de datos.',
      });
      return;
    }

    setNewAdmNombre('');
    setNewAdmUsuario('');
    setNewAdmUsuarioTouched(false);
    setAdmFormFeedback({
      type: 'ok',
      text: `Administrador "${cleanNombre}" registrado con acceso activo mediante el usuario "${validation.normalized}".`,
    });
  };

  const handleSaveExistingAdmUsuario = async (a: Administrador) => {
    if (!isSuperAdmin || !onSaveAdministrador) return;
    const draft = editingAdmUsuarioById[a.id] ?? a.usuario;
    const validation = validateAdministradorUsername(
      draft,
      administradores,
      maestras,
      profesoresExtraacademica,
      supervisores,
      a.id,
      currentAdminUsuario
    );
    if (!validation.valid) {
      setAdmRowFeedback((prev) => ({
        ...prev,
        [a.id]: {
          type: 'error',
          text: validation.error ?? 'Usuario inválido.',
        },
      }));
      return;
    }

    const saveResult = await Promise.resolve(
      onSaveAdministrador({ ...a, usuario: validation.normalized })
    );
    if (saveResult && !saveResult.ok) {
      setAdmRowFeedback((prev) => ({
        ...prev,
        [a.id]: {
          type: 'error',
          text: saveResult.error ?? 'Error al guardar en la base de datos.',
        },
      }));
      return;
    }

    setEditingAdmUsuarioById((prev) => {
      const next = { ...prev };
      delete next[a.id];
      return next;
    });
    setAdmRowFeedback((prev) => ({
      ...prev,
      [a.id]: {
        type: 'ok',
        text: `Usuario "${validation.normalized}" guardado.`,
      },
    }));
    setTimeout(() => {
      setAdmRowFeedback((prev) => {
        const next = { ...prev };
        delete next[a.id];
        return next;
      });
    }, 2400);
  };

  const handleRunTeacherDbAuditRepair = async () => {
    if (!onVerifyAndRepairTeachersInDb) return;
    setDbRepairBusy(true);
    setDbAuditFeedback(null);
    try {
      const res = await onVerifyAndRepairTeachersInDb();
      if (!res.ok) {
        setDbAuditFeedback({
          type: 'error',
          text: res.error ?? 'No se pudo completar la verificación en la base de datos.',
        });
        return;
      }
      const parts: string[] = [];
      if (res.createdFromBoletasCount > 0) {
        parts.push(
          `${res.createdFromBoletasCount} cuenta(s) docente(s) creada(s) con usuario de acceso`
        );
      }
      if (res.repairedUsersCount > 0) {
        parts.push(`${res.repairedUsersCount} usuario(s) corregido(s)`);
      }
      if (res.activatedCount > 0) {
        parts.push(`${res.activatedCount} cuenta(s) activada(s)`);
      }
      setDbAuditFeedback({
        type: 'ok',
        text:
          parts.length > 0
            ? `Verificación completada en BBDD: ${parts.join(', ')}. Total activas: ${res.totalMaestras}.`
            : `Base de datos verificada: las ${res.totalMaestras} maestra(s) tienen usuario válido y acceso activo.`,
      });
    } catch (err) {
      setDbAuditFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Error inesperado al verificar accesos.',
      });
    } finally {
      setDbRepairBusy(false);
    }
  };

  const handleSaveAdminUserForm = async () => {
    if (!onSaveAdminUsername) return;
    setAdminUserSaving(true);
    setAdminUserFeedback(null);
    try {
      const res = await onSaveAdminUsername(adminUserInput);
      if (res.ok && res.verifiedInDb) {
        setAdminUserFeedback({
          type: 'ok',
          text: showAdminUsuario
            ? `Usuario "${res.savedUsuario}" guardado y verificado en Supabase (tabla configuracion_plantel).`
            : 'Usuario administrador guardado y verificado en Supabase (tabla configuracion_plantel).',
        });
      } else if (res.ok) {
        setAdminUserFeedback({
          type: 'warn',
          text: showAdminUsuario
            ? `Usuario "${res.savedUsuario}" guardado localmente. Conecta Supabase para verificarlo en la base de datos.`
            : 'Usuario administrador guardado localmente. Conecta Supabase para verificarlo en la base de datos.',
        });
      } else {
        setAdminUserFeedback({
          type: 'error',
          text: res.error ?? 'No se pudo guardar el usuario del Administrador.',
          missingColumn: res.missingColumn,
        });
      }
    } catch (err) {
      setAdminUserFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Error inesperado al guardar el usuario del Administrador.',
      });
    } finally {
      setAdminUserSaving(false);
    }
  };

  const handleVerifyAdminUserInDb = async () => {
    if (!onVerifyAdminInDb) return;
    setAdminUserVerifying(true);
    setAdminUserFeedback(null);
    try {
      const res = await onVerifyAdminInDb();
      if (res.notConnected) {
        setAdminUserFeedback({
          type: 'warn',
          text: res.error ?? 'Supabase no está conectado en esta sesión.',
        });
      } else if (res.missingColumn) {
        setAdminUserFeedback({
          type: 'error',
          text:
            res.error ??
            'Falta la columna usuario_admin en la tabla configuracion_plantel de Supabase.',
          missingColumn: true,
        });
      } else if (res.ok && res.existsInDb) {
        setAdminUserFeedback({
          type: 'ok',
          text: showAdminUsuario
            ? `Verificado en BD: configuracion_plantel tiene guardado el usuario "${res.dbUsuarioAdmin}".`
            : 'Verificado en BD: configuracion_plantel tiene el usuario administrador guardado y sincronizado.',
        });
      } else {
        setAdminUserFeedback({
          type: 'error',
          text:
            res.error ??
            'No se pudo confirmar el usuario del Administrador en Supabase.',
        });
      }
    } catch (err) {
      setAdminUserFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Error inesperado al consultar la base de datos.',
      });
    } finally {
      setAdminUserVerifying(false);
    }
  };

  const handleSaveTeacherProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherNameInput.trim()) return;
    onUpdateOwnTeacherProfile(teacherNameInput.trim(), true);
    setTeacherProfileSaved(true);
    setTimeout(() => setTeacherProfileSaved(false), 1800);
  };

  useEffect(() => {
    if (!showBoletaHeaderEditor) return;
    const targetScope: GradoEscolar | 'Todos' =
      canViewAllGrades || isMultiGradeTeacher
        ? gradeFilter
        : session.grado ?? '1er Grado';
    const resolved = resolveHeaderDefaultsForScope(targetScope);
    setHeaderScopeGrado(targetScope);
    setHeaderTituloInput(resolved.titulo);
    setHeaderProyectoInput(resolved.proyectoAprendizaje);
    setHeaderFechaInput(resolved.fechaEntrega);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showBoletaHeaderEditor]);

  useEffect(() => {
    if (!showTeacherProfileEditor) return;
    setTeacherNameInput(session.displayName);
  }, [showTeacherProfileEditor, session.displayName]);

  const handleOpenBoletaHeaderEditor = () => {
    onToggleBoletaHeaderEditor();
  };

  const handleSaveBoletaHeaderDefaults = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyLapso) return;
    const scopeToApply: GradoEscolar | 'Todos' =
      canViewAllGrades || isMultiGradeTeacher
        ? headerScopeGrado
        : session.grado ?? '1er Grado';
    const fallbackTitle =
      (scopeToApply !== 'Todos' && isInicialNivel(scopeToApply)) ||
      isSharedInicialTeacher
        ? 'INFORME PEDAGÓGICO – EDUCACIÓN INICIAL'
        : 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA';

    const payload = {
      titulo: stripTextareaLineBreaks(headerTituloInput).trim() || fallbackTitle,
      proyectoAprendizaje: stripTextareaLineBreaks(headerProyectoInput).trim(),
      fechaEntrega: headerFechaInput.trim(),
    };

    runWithSupervisorConfirm(
      {
        title: 'Confirmar actualización de encabezado general',
        description: `Se aplicará el nuevo título, proyecto y fecha a las boletas de ${
          scopeToApply === 'Todos' ? 'todos los grados' : scopeToApply
        }.`,
        details: [
          `Título: ${payload.titulo}`,
          `Proyecto: ${payload.proyectoAprendizaje || '(Sin proyecto)'}`,
          `Fecha de entrega: ${payload.fechaEntrega || '(Sin cambio)'}`,
        ],
        confirmLabel: 'Aplicar cambios',
      },
      () => {
        setGradeDefaultsMap((prev) => {
          if (scopeToApply === 'Todos') {
            const nextAll: Partial<
              Record<
                GradoEscolar,
                { titulo: string; proyectoAprendizaje: string; fechaEntrega: string }
              >
            > = { ...prev };
            for (const g of availableGradosForUser) {
              nextAll[g] = payload;
            }
            return nextAll;
          }
          return { ...prev, [scopeToApply]: payload };
        });

        setGeneralFechaInput(payload.fechaEntrega);
        onUpdateGradeBoletaDefaults(scopeToApply, payload);
        setHeaderSaved(true);
        setTimeout(() => setHeaderSaved(false), 1800);
      }
    );
  };

  const applyGeneralFechaEntrega = (
    targetScope: GradoEscolar | 'Todos',
    rawFecha: string
  ) => {
    if (isReadOnlyLapso) return;
    const cleanFecha = rawFecha.trim();
    if (!cleanFecha) return;

    runWithSupervisorConfirm(
      {
        title: 'Confirmar fecha de entrega general',
        description: `Se actualizará la fecha de entrega a "${cleanFecha}" en ${
          targetScope === 'Todos' ? 'todas las boletas' : `todo ${targetScope}`
        }.`,
        confirmLabel: 'Aplicar fecha',
      },
      () => {
        setGradeDefaultsMap((prev) => {
          const next = { ...prev };
          const gradosToUpdate =
            targetScope === 'Todos' ? availableGradosForUser : [targetScope];
          for (const g of gradosToUpdate) {
            const base = resolveHeaderDefaultsForScope(g);
            next[g] = {
              ...(prev[g] ?? base),
              fechaEntrega: cleanFecha,
            };
          }
          return next;
        });

        setGeneralFechaInput(cleanFecha);
        setHeaderFechaInput(cleanFecha);
        onUpdateGradeFechaEntrega(targetScope, cleanFecha);
        setGeneralFechaSaved(true);
        setTimeout(() => setGeneralFechaSaved(false), 1800);
      }
    );
  };

  const generalScopeBoletasCount = useMemo(() => {
    const scopeToCount =
      canViewAllGrades || isMultiGradeTeacher
        ? generalFechaScope
        : session.grado ?? '1er Grado';
    return roleAccessibleStudents.filter((e) =>
      scopeToCount === 'Todos' ? true : e.grado === scopeToCount
    ).length;
  }, [
    canViewAllGrades,
    isMultiGradeTeacher,
    generalFechaScope,
    session.grado,
    roleAccessibleStudents,
  ]);

  // Manejadores del apartado dedicado "Indicadores del grado"
  const activeBankGrado: GradoEscolar =
    canViewAllGrades || isMultiGradeTeacher ? bankGrade : session.grado ?? '1er Grado';
  const activeExtraMateria: MateriaExtraacademica | null =
    canViewAllGrades && bankAreaMode !== 'general' ? bankAreaMode : null;
  const activeGradeIndicators = activeExtraMateria
    ? extraIndicadoresBanco[activeExtraMateria]?.[activeBankGrado] ?? []
    : gradeIndicatorsBank[activeBankGrado] ?? [];

  const unifiedGradeIndicators = useMemo(
    () =>
      buildUnifiedGradeIndicators(
        activeBankGrado,
        gradeIndicatorsBank[activeBankGrado] ?? [],
        extraIndicadoresBanco,
        indicadoresOrdenPorGrado[activeBankGrado]
      ),
    [
      activeBankGrado,
      gradeIndicatorsBank,
      extraIndicadoresBanco,
      indicadoresOrdenPorGrado,
    ]
  );

  const extraTeachersByMateria = useMemo(() => {
    const map = new Map<MateriaExtraacademica, string[]>();
    for (const materia of MATERIAS_EXTRAACADEMICAS) {
      map.set(
        materia,
        profesoresExtraacademica
          .filter((p) => p.activa && p.materia === materia)
          .map((p) => p.nombre)
      );
    }
    return map;
  }, [profesoresExtraacademica]);

  const saveActiveBankIndicators = (
    grado: GradoEscolar,
    nextList: IndicadorBase[]
  ) => {
    if (activeExtraMateria && onSaveExtraIndicatorsBank) {
      return onSaveExtraIndicatorsBank(activeExtraMateria, grado, nextList);
    }
    return onSaveGradeIndicatorsBank(grado, nextList);
  };

  const activeBankStudents = useMemo(
    () =>
      estudiantes
        .filter((e) => e.grado === activeBankGrado)
        .sort(compareEstudiantesByGradoAndName),
    [estudiantes, activeBankGrado]
  );

  const activeBankStudentMap = useMemo(
    () => new Map(activeBankStudents.map((s) => [s.id, s])),
    [activeBankStudents]
  );

  useEffect(() => {
    setAddIndSingleStudentId('');
    setAddIndSelectedStudentIds([]);
    setAddIndStudentSearch('');
    setBankScopeFilter('all');
    setBankIndSearch('');
    setExpandedAssignIndId(null);
    setExpandedGradesIndId(null);
    setAssignIndStudentSearch('');
    setEditingIndDrafts({});
    setEditIndGradeScopeMap({});
    setIndSaveFeedback({});
    setAddIndFeedback(null);
    setSupReviewDirtyIds({});
  }, [activeBankGrado, bankAreaMode]);

  useEffect(() => {
    setDraggingEvalIndex(null);
    setDragOverEvalIndex(null);
    setSupReviewDirtyIds({});
    if (!selectedStudent) {
      setQuickIndStudentIds([]);
      return;
    }
    setQuickIndStudentIds([selectedStudent.id]);
    setQuickIndTab('create');
    setQuickIndOptionsOpen(false);
    setQuickIndPickerExpanded(false);
    setQuickIndFeedback(null);
  }, [selectedStudent?.id]);

  const discardSchoolUnsavedRef = useRef<() => void>(() => {});
  discardSchoolUnsavedRef.current = () => {
    setEditingIndDrafts({});
    setEditIndGradeScopeMap({});
    setExpandedGradesIndId(null);
    setNewIndDesc('');
    setQuickIndDesc('');
    setQuickStudentIndOpen(false);
    setSupReviewDirtyIds({});
    setSupReviewResetSeed((v) => v + 1);
    setNewMaestraNombre('');
    setNewMaestraUsuario('');
    setNewExtraNombre('');
    setNewExtraUsuario('');
    setNewSupNombre('');
    setNewSupUsuario('');
    setNewAdmNombre('');
    setNewAdmUsuario('');
    setEditingNombreById({});
    setEditingUsuarioById({});
    setEditingExtraUsuarioById({});
    setEditingSupUsuarioById({});
    setEditingAdmUsuarioById({});
    setAdminUserInput(currentAdminUsuario);
    if (selectedStudent && selectedBoleta) {
      setSupStudentDraft({ ...selectedStudent });
      setSupFechaEntregaDraft(selectedBoleta.fechaEntrega);
      setSupRecomendacionesDraft(selectedBoleta.recomendaciones);
    }
  };

  const unsavedModuleChanges = useMemo<UnsavedModuleChanges | null>(() => {
    if (activeSection === 'instrumentos_beta') return null;

    const items: string[] = [];

    if (activeSection === 'indicadores') {
      const editedCount = Object.keys(editingIndDrafts).length;
      if (editedCount > 0) {
        items.push(
          `${editedCount} indicador${editedCount === 1 ? '' : 'es'} editado${editedCount === 1 ? '' : 's'} sin guardar en ${activeBankGrado}`
        );
      }
      const cleanNew = stripTextareaLineBreaks(newIndDesc).trim();
      if (cleanNew) {
        const preview =
          cleanNew.length > 65 ? `${cleanNew.slice(0, 65)}...` : cleanNew;
        items.push(`Nuevo indicador escrito sin agregar («${preview}»)`);
      }
      const supDirtyCount = Object.keys(supReviewDirtyIds).length;
      if (supDirtyCount > 0) {
        items.push(
          `${supDirtyCount} recomendación(es) de supervisión escrita(s) sin guardar en ${activeBankGrado}`
        );
      }
    }

    if (activeSection === 'boletas') {
      const cleanQuick = stripTextareaLineBreaks(quickIndDesc).trim();
      if (quickStudentIndOpen && cleanQuick) {
        const preview =
          cleanQuick.length > 65 ? `${cleanQuick.slice(0, 65)}...` : cleanQuick;
        items.push(
          `Indicador rápido sin agregar para ${selectedStudent ? `${selectedStudent.nombres} ${selectedStudent.apellidos}` : 'el estudiante'} («${preview}»)`
        );
      }
      const supDirtyCount = Object.keys(supReviewDirtyIds).length;
      if (supDirtyCount > 0) {
        items.push(
          `${supDirtyCount} recomendación(es) de supervisión escrita(s) sin guardar`
        );
      }
      if (isSupervisor && selectedStudent && selectedBoleta) {
        const hasSupTextChange =
          supFechaEntregaDraft !== selectedBoleta.fechaEntrega ||
          supRecomendacionesDraft !== selectedBoleta.recomendaciones ||
          (supStudentDraft !== null &&
            (supStudentDraft.nombres !== selectedStudent.nombres ||
              supStudentDraft.apellidos !== selectedStudent.apellidos ||
              supStudentDraft.cedulaEscolar !== selectedStudent.cedulaEscolar ||
              supStudentDraft.representante !== selectedStudent.representante ||
              (supStudentDraft.seccion ?? 'A') !== (selectedStudent.seccion ?? 'A')));
        if (hasSupTextChange) {
          items.push(
            `Cambios en la boleta de ${selectedStudent.nombres} ${selectedStudent.apellidos} sin confirmar`
          );
        }
      }
    }

    if (showBoletaHeaderEditor) {
      const resolved = resolveHeaderDefaultsForScope(headerScopeGrado);
      const hasHeaderDiff =
        stripTextareaLineBreaks(headerTituloInput).trim() !==
          stripTextareaLineBreaks(resolved.titulo).trim() ||
        stripTextareaLineBreaks(headerProyectoInput).trim() !==
          stripTextareaLineBreaks(resolved.proyectoAprendizaje).trim() ||
        headerFechaInput.trim() !== resolved.fechaEntrega.trim();
      if (hasHeaderDiff) {
        items.push('Datos de «Encabezado y proyecto» modificados sin aplicar');
      }
    }

    if (!canViewAllGrades && showTeacherProfileEditor) {
      if (teacherNameInput.trim() !== session.displayName.trim()) {
        items.push('Cambio en «Mis datos de maestra» sin guardar');
      }
    }

    if (activeSection === 'plantel_maestras') {
      const hasPendingAccounts =
        newMaestraNombre.trim().length > 0 ||
        newExtraNombre.trim().length > 0 ||
        newSupNombre.trim().length > 0 ||
        newAdmNombre.trim().length > 0 ||
        Object.keys(editingNombreById).length > 0 ||
        Object.keys(editingUsuarioById).length > 0 ||
        Object.keys(editingExtraUsuarioById).length > 0 ||
        Object.keys(editingSupUsuarioById).length > 0 ||
        Object.keys(editingAdmUsuarioById).length > 0 ||
        (isSuperAdmin &&
          normalizeAdminUsername(adminUserInput) !== currentAdminUsuario);
      if (hasPendingAccounts) {
        items.push('Cambios o registros en «Perfiles» sin guardar');
      }
    }

    if (items.length === 0) return null;

    const moduleLabel =
      activeSection === 'indicadores'
        ? activeExtraMateria
          ? `Indicadores (${activeExtraMateria})`
          : isAdmin || isSupervisor
            ? 'Indicadores por grado'
            : 'Indicadores del grado'
        : activeSection === 'plantel_maestras'
          ? 'Perfiles'
          : activeSection === 'todas_boletas'
            ? 'Todas las boletas'
            : 'Estudiantes y Boletas';

    return {
      moduleLabel,
      items,
      onDiscard: () => discardSchoolUnsavedRef.current(),
    };
  }, [
    activeSection,
    activeBankGrado,
    activeExtraMateria,
    isAdmin,
    isSupervisor,
    isSuperAdmin,
    canViewAllGrades,
    editingIndDrafts,
    supReviewDirtyIds,
    newIndDesc,
    quickStudentIndOpen,
    quickIndDesc,
    selectedStudent,
    selectedBoleta,
    supFechaEntregaDraft,
    supRecomendacionesDraft,
    supStudentDraft,
    showBoletaHeaderEditor,
    headerScopeGrado,
    headerTituloInput,
    headerProyectoInput,
    headerFechaInput,
    boletas,
    gradeDefaultsMap,
    showTeacherProfileEditor,
    teacherNameInput,
    session.displayName,
    newMaestraNombre,
    newExtraNombre,
    newSupNombre,
    newAdmNombre,
    editingNombreById,
    editingUsuarioById,
    editingExtraUsuarioById,
    editingSupUsuarioById,
    editingAdmUsuarioById,
    adminUserInput,
    currentAdminUsuario,
  ]);

  useEffect(() => {
    if (activeSection === 'instrumentos_beta') return;
    onReportUnsavedChanges?.(unsavedModuleChanges);
  }, [activeSection, onReportUnsavedChanges, unsavedModuleChanges]);

  useEffect(() => {
    return () => {
      onReportUnsavedChanges?.(null);
    };
  }, [onReportUnsavedChanges]);

  const effectiveAddTargetGrades: GradoEscolar[] =
    canViewAllGrades || isMultiGradeTeacher
      ? addIndTargetMode === 'single'
        ? [activeBankGrado]
        : addIndTargetGrades
      : [activeBankGrado];

  const isSingleGradeAddMode = effectiveAddTargetGrades.length === 1;

  const toggleAddIndTargetGrade = (g: GradoEscolar) => {
    setAddIndTargetGrades((prev) =>
      prev.includes(g) ? prev.filter((item) => item !== g) : [...prev, g]
    );
    if (addIndFeedback) setAddIndFeedback(null);
  };

  const normalizeIndicatorCompareText = (txt: string): string =>
    txt.trim().replace(/\s+/g, ' ').toLowerCase();

  const areStudentScopesEqual = (
    a?: string[],
    b?: string[]
  ): boolean => {
    if (a === undefined && b === undefined) return true;
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    const normA = Array.from(new Set(a)).sort();
    const normB = Array.from(new Set(b)).sort();
    return (
      normA.length === normB.length &&
      normA.every((id, idx) => id === normB[idx])
    );
  };

  const describeIndicatorScope = (
    estudianteIds: string[] | undefined,
    gradeStudents: Estudiante[]
  ): {
    isAll: boolean;
    count: number;
    badgeText: string;
    namesPreview: string;
    validIds: string[];
  } => {
    if (!Array.isArray(estudianteIds)) {
      return {
        isAll: true,
        count: gradeStudents.length,
        badgeText: `Todo el grado (${gradeStudents.length})`,
        namesPreview: '',
        validIds: [],
      };
    }
    const studentById = new Map(gradeStudents.map((s) => [s.id, s]));
    const matched = estudianteIds
      .map((id) => studentById.get(id))
      .filter((s): s is Estudiante => Boolean(s));
    const validIds = matched.map((s) => s.id);
    if (matched.length === 0) {
      return {
        isAll: false,
        count: 0,
        badgeText: '0 alumnos asignados',
        namesPreview: 'Sin alumnos asignados actualmente',
        validIds: [],
      };
    }
    if (matched.length === 1) {
      const only = matched[0];
      const fullName = `${only.nombres} ${only.apellidos}`.trim();
      return {
        isAll: false,
        count: 1,
        badgeText: `Solo: ${fullName}`,
        namesPreview: fullName,
        validIds,
      };
    }
    const previewNames = matched
      .slice(0, 4)
      .map((s) => `${s.nombres} ${s.apellidos}`.trim());
    const extra = matched.length - previewNames.length;
    return {
      isAll: false,
      count: matched.length,
      badgeText: `${matched.length} de ${gradeStudents.length} alumnos`,
      namesPreview:
        extra > 0
          ? `${previewNames.join(', ')} y ${extra} más`
          : previewNames.join(', '),
      validIds,
    };
  };

  const handleAddBankIndicator = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyLapso) return;
    if (!newIndDesc.trim() || effectiveAddTargetGrades.length === 0) return;

    const resolvedSingleStudentId =
      addIndSingleStudentId && activeBankStudentMap.has(addIndSingleStudentId)
        ? addIndSingleStudentId
        : activeBankStudents[0]?.id ?? '';

    if (
      isSingleGradeAddMode &&
      addIndStudentScope === 'one' &&
      !resolvedSingleStudentId
    ) {
      return;
    }
    if (
      isSingleGradeAddMode &&
      addIndStudentScope === 'specific' &&
      addIndSelectedStudentIds.length === 0
    ) {
      return;
    }

    const cleanDesc = stripTextareaLineBreaks(newIndDesc).trim();
    const normNewDesc = normalizeIndicatorCompareText(cleanDesc);
    const scopedStudentIds =
      isSingleGradeAddMode && addIndStudentScope === 'one'
        ? [resolvedSingleStudentId]
        : isSingleGradeAddMode && addIndStudentScope === 'specific'
          ? normalizeEstudianteIds(
              addIndSelectedStudentIds.filter((id) => activeBankStudentMap.has(id))
            )
          : undefined;

    const localDuplicates: Array<{ grado: GradoEscolar; existing: IndicadorBase }> = [];
    for (const g of effectiveAddTargetGrades) {
      const targetList = activeExtraMateria
        ? extraIndicadoresBanco[activeExtraMateria]?.[g] ?? []
        : gradeIndicatorsBank[g] ?? [];
      const existing = targetList.find(
        (item) => normalizeIndicatorCompareText(item.descripcion) === normNewDesc
      );
      if (existing) {
        localDuplicates.push({ grado: g, existing });
      }
    }

    if (localDuplicates.length > 0) {
      setDuplicateIndicatorModal({
        descripcion: cleanDesc,
        matches: localDuplicates,
        requestedStudentIds: scopedStudentIds,
        extraMateria: activeExtraMateria,
      });
      return;
    }

    const basePayload: Omit<IndicadorBase, 'id'> = {
      area: activeExtraMateria ?? (newIndArea.trim() || 'General'),
      descripcion: cleanDesc,
      vineta: newIndVineta,
      ...(scopedStudentIds !== undefined
        ? { estudianteIds: scopedStudentIds }
        : {}),
    };

    const areaSuffix = activeExtraMateria ? ` en ${activeExtraMateria}` : '';
    const singleStudentTarget =
      scopedStudentIds?.length === 1
        ? activeBankStudentMap.get(scopedStudentIds[0])
        : undefined;

    runWithSupervisorConfirm(
      {
        title: `Confirmar nuevo indicador${areaSuffix}`,
        description: `Se agregará este indicador en ${effectiveAddTargetGrades.join(', ')}.`,
        details: [
          `Área: ${basePayload.area}`,
          `Descripción: ${cleanDesc}`,
          scopedStudentIds !== undefined
            ? singleStudentTarget
              ? `Alcance: Solo para ${singleStudentTarget.nombres} ${singleStudentTarget.apellidos}`
              : `Alcance: ${scopedStudentIds.length} estudiante(s) seleccionado(s)`
            : `Alcance: Todo ${effectiveAddTargetGrades.join(', ')}`,
        ],
        confirmLabel: 'Agregar indicador',
      },
      () => {
        if (activeExtraMateria) {
          if (onAddExtraIndicatorToGrades) {
            const res = onAddExtraIndicatorToGrades(
              activeExtraMateria,
              effectiveAddTargetGrades,
              basePayload
            );
            if (!res.ok && res.duplicates && res.duplicates.length > 0) {
              setDuplicateIndicatorModal({
                descripcion: cleanDesc,
                matches: res.duplicates,
                requestedStudentIds: scopedStudentIds,
                extraMateria: activeExtraMateria,
              });
              return;
            }
          } else if (onSaveExtraIndicatorsBank) {
            effectiveAddTargetGrades.forEach((g, idx) => {
              const list = extraIndicadoresBanco[activeExtraMateria]?.[g] ?? [];
              void onSaveExtraIndicatorsBank(activeExtraMateria, g, [
                ...list,
                {
                  id: `ind_extra_${Date.now()}_${idx}`,
                  ...basePayload,
                },
              ]);
            });
          }
        } else if (onAddIndicatorToGrades) {
          const res = onAddIndicatorToGrades(
            effectiveAddTargetGrades,
            basePayload
          );
          if (!res.ok && res.duplicates && res.duplicates.length > 0) {
            setDuplicateIndicatorModal({
              descripcion: cleanDesc,
              matches: res.duplicates,
              requestedStudentIds: scopedStudentIds,
              extraMateria: null,
            });
            return;
          }
        } else {
          effectiveAddTargetGrades.forEach((g, idx) => {
            const list = gradeIndicatorsBank[g] ?? [];
            onSaveGradeIndicatorsBank(g, [
              ...list,
              {
                id: `ind_${Date.now()}_${idx}`,
                ...basePayload,
              },
            ]);
          });
        }

        if (!effectiveAddTargetGrades.includes(activeBankGrado)) {
          handleSelectBankGrade(effectiveAddTargetGrades[0], false);
        }

        setNewIndDesc('');
        if (scopedStudentIds !== undefined) {
          const targetStudent =
            scopedStudentIds.length === 1
              ? activeBankStudentMap.get(scopedStudentIds[0])
              : undefined;
          setAddIndFeedback(
            targetStudent
              ? `Indicador${areaSuffix} agregado solo para ${targetStudent.nombres} ${targetStudent.apellidos}.`
              : scopedStudentIds.length === 1
                ? `Indicador${areaSuffix} agregado en ${activeBankGrado} solo para 1 estudiante.`
                : `Indicador${areaSuffix} agregado en ${activeBankGrado} para ${scopedStudentIds.length} estudiantes seleccionados.`
          );
        } else {
          setAddIndFeedback(
            effectiveAddTargetGrades.length === 1
              ? `Indicador${areaSuffix} agregado correctamente a todo ${effectiveAddTargetGrades[0]}.`
              : `Indicador${areaSuffix} agregado correctamente a ${effectiveAddTargetGrades.length} grados: ${effectiveAddTargetGrades.join(', ')}.`
          );
        }
      }
    );
  };

  const handleQuickAddIndicatorForSelectedStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyLapso) return;
    if (!selectedStudent || !quickIndDesc.trim() || quickIndStudentIds.length === 0) {
      return;
    }
    const cleanDesc = stripTextareaLineBreaks(quickIndDesc).trim();
    const normNewDesc = normalizeIndicatorCompareText(cleanDesc);
    const targetGrado = selectedStudent.grado;
    const targetGradeStudents = estudiantes.filter((st) => st.grado === targetGrado);
    const targetStudentIdSet = new Set(targetGradeStudents.map((st) => st.id));
    const scopedIds =
      normalizeEstudianteIds(
        quickIndStudentIds.filter((id) => targetStudentIdSet.has(id))
      ) ?? [selectedStudent.id];

    const existing = (gradeIndicatorsBank[targetGrado] ?? []).find(
      (item) => normalizeIndicatorCompareText(item.descripcion) === normNewDesc
    );
    if (existing) {
      setDuplicateIndicatorModal({
        descripcion: cleanDesc,
        matches: [{ grado: targetGrado, existing }],
        requestedStudentIds: scopedIds,
      });
      return;
    }

    const basePayload: Omit<IndicadorBase, 'id'> = {
      area: quickIndArea.trim() || 'General',
      descripcion: cleanDesc,
      vineta: quickIndVineta,
      estudianteIds: scopedIds,
    };

    runWithSupervisorConfirm(
      {
        title: 'Confirmar indicador para estudiante',
        description: `Se agregará este indicador en ${targetGrado}.`,
        details: [
          `Área: ${basePayload.area}`,
          `Descripción: ${cleanDesc}`,
          scopedIds.length === 1
            ? `Alumno: ${selectedStudent.nombres} ${selectedStudent.apellidos}`
            : `Alumnos seleccionados: ${scopedIds.length}`,
        ],
        confirmLabel: 'Agregar indicador',
      },
      () => {
        if (onAddIndicatorToGrades) {
          const res = onAddIndicatorToGrades([targetGrado], basePayload);
          if (!res.ok && res.duplicates && res.duplicates.length > 0) {
            setDuplicateIndicatorModal({
              descripcion: cleanDesc,
              matches: res.duplicates,
              requestedStudentIds: scopedIds,
            });
            return;
          }
        } else {
          const list = gradeIndicatorsBank[targetGrado] ?? [];
          void onSaveGradeIndicatorsBank(targetGrado, [
            ...list,
            { id: `ind_${Date.now()}`, ...basePayload },
          ]);
        }

        setQuickIndDesc('');
        setQuickIndFeedback(
          scopedIds.length === 1
            ? `Indicador agregado solo para ${selectedStudent.nombres} ${selectedStudent.apellidos}.`
            : `Indicador agregado para ${scopedIds.length} estudiantes de ${targetGrado}.`
        );
        setTimeout(() => setQuickIndFeedback(null), 3200);
      }
    );
  };

  const handleQuickIncludeExistingIndicator = async (ind: IndicadorBase) => {
    if (isReadOnlyLapso || !selectedStudent) return;
    const studentSnapshot = selectedStudent;
    const targetGrado = studentSnapshot.grado;
    runWithSupervisorConfirm(
      {
        title: 'Confirmar inclusión de indicador',
        description: `¿Deseas incluir este indicador en la boleta de ${studentSnapshot.nombres} ${studentSnapshot.apellidos}?`,
        details: [`Indicador: ${ind.descripcion}`],
        confirmLabel: 'Incluir indicador',
      },
      async () => {
        const currentList = gradeIndicatorsBank[targetGrado] ?? [];
        const nextList = currentList.map((entry) => {
          if (entry.id !== ind.id) return entry;
          if (!Array.isArray(entry.estudianteIds)) return entry;
          const merged = Array.from(
            new Set([...entry.estudianteIds, studentSnapshot.id])
          );
          return { ...entry, estudianteIds: merged };
        });
        await Promise.resolve(onSaveGradeIndicatorsBank(targetGrado, nextList));
        setQuickIndFeedback(
          `Indicador incluido para ${studentSnapshot.nombres} ${studentSnapshot.apellidos}.`
        );
        setTimeout(() => setQuickIndFeedback(null), 2800);
      }
    );
  };

  const handleQuickRemoveIndicatorFromSelectedStudent = async (
    indId: string
  ) => {
    if (isReadOnlyLapso || !selectedStudent) return;
    const studentSnapshot = selectedStudent;
    const targetGrado = studentSnapshot.grado;
    const currentList = gradeIndicatorsBank[targetGrado] ?? [];
    const target = currentList.find((entry) => entry.id === indId);
    if (!target || !Array.isArray(target.estudianteIds)) return;

    runWithSupervisorConfirm(
      {
        title: 'Confirmar retiro de indicador',
        description: `Se quitará este indicador de la boleta de ${studentSnapshot.nombres} ${studentSnapshot.apellidos}.`,
        details: [`Indicador: ${target.descripcion}`],
        confirmLabel: 'Quitar de esta boleta',
        danger: true,
      },
      async () => {
        const latestList = gradeIndicatorsBank[targetGrado] ?? [];
        const nextIds = (
          latestList.find((entry) => entry.id === indId)?.estudianteIds ??
          target.estudianteIds ??
          []
        ).filter((id) => id !== studentSnapshot.id);
        const nextList = latestList.map((entry) =>
          entry.id === indId ? { ...entry, estudianteIds: nextIds } : entry
        );
        await Promise.resolve(onSaveGradeIndicatorsBank(targetGrado, nextList));
      }
    );
  };

  const handleMergeRequestedStudentsIntoDuplicate = async () => {
    if (
      !duplicateIndicatorModal ||
      duplicateIndicatorModal.matches.length !== 1 ||
      !Array.isArray(duplicateIndicatorModal.requestedStudentIds) ||
      duplicateIndicatorModal.requestedStudentIds.length === 0
    ) {
      return;
    }
    const match = duplicateIndicatorModal.matches[0];
    if (!Array.isArray(match.existing.estudianteIds)) return;

    const mergedIds = Array.from(
      new Set([
        ...match.existing.estudianteIds,
        ...duplicateIndicatorModal.requestedStudentIds,
      ])
    );
    const modalMateria = duplicateIndicatorModal.extraMateria ?? null;
    const currentList = modalMateria
      ? extraIndicadoresBanco[modalMateria]?.[match.grado] ?? []
      : gradeIndicatorsBank[match.grado] ?? [];
    const nextList = currentList.map((it) =>
      it.id === match.existing.id ? { ...it, estudianteIds: mergedIds } : it
    );
    setDuplicateIndicatorModal(null);
    runWithSupervisorConfirm(
      {
        title: 'Confirmar asignación de alumnos',
        description: `Se asignará el indicador existente en ${match.grado} a los estudiantes seleccionados.`,
        details: [`Indicador: ${match.existing.descripcion}`],
        confirmLabel: 'Confirmar asignación',
      },
      async () => {
        if (modalMateria && onSaveExtraIndicatorsBank) {
          await Promise.resolve(
            onSaveExtraIndicatorsBank(modalMateria, match.grado, nextList)
          );
        } else {
          await Promise.resolve(onSaveGradeIndicatorsBank(match.grado, nextList));
        }
        setNewIndDesc('');
        setQuickIndDesc('');
        showBankHeaderToast('Asignación de alumnos actualizada');
      }
    );
  };

  const showIndCardFeedback = (
    indId: string,
    feedback: { type: 'ok' | 'error'; text: string }
  ) => {
    setIndSaveFeedback((prev) => ({ ...prev, [indId]: feedback }));
    if (feedback.type === 'ok') {
      setTimeout(() => {
        setIndSaveFeedback((prev) => {
          if (prev[indId]?.text !== feedback.text) return prev;
          const next = { ...prev };
          delete next[indId];
          return next;
        });
      }, 2800);
    }
  };

  const showBankHeaderToast = (text: string) => {
    setBankHeaderFeedback(text);
    setTimeout(() => {
      setBankHeaderFeedback((prev) => (prev === text ? null : prev));
    }, 2800);
  };

  const handleStageIndicatorEdit = (
    item: IndicadorBase,
    patch: Partial<{
      area: string;
      descripcion: string;
      vineta: IndicadorVineta;
      estudianteIds: string[] | undefined;
    }>
  ) => {
    const cleanPatch =
      typeof patch.descripcion === 'string'
        ? { ...patch, descripcion: stripTextareaLineBreaks(patch.descripcion) }
        : patch;

    setIndSaveFeedback((prev) => {
      if (!prev[item.id]) return prev;
      const next = { ...prev };
      delete next[item.id];
      return next;
    });

    setEditingIndDrafts((prev) => {
      const baseScope = normalizeEstudianteIds(item.estudianteIds);
      const current = prev[item.id] ?? {
        area: item.area,
        descripcion: item.descripcion,
        vineta: normalizeIndicadorVineta(item.vineta),
        estudianteIds: baseScope,
      };
      const updated = {
        ...current,
        ...cleanPatch,
        estudianteIds:
          'estudianteIds' in cleanPatch
            ? normalizeEstudianteIds(cleanPatch.estudianteIds)
            : current.estudianteIds,
      };
      const matchesSaved =
        updated.area === item.area &&
        updated.descripcion === item.descripcion &&
        updated.vineta === normalizeIndicadorVineta(item.vineta) &&
        areStudentScopesEqual(updated.estudianteIds, baseScope);
      if (matchesSaved) {
        const next = { ...prev };
        delete next[item.id];
        return next;
      }
      return { ...prev, [item.id]: updated };
    });
  };

  const getMatchingGradesForIndicator = (item: IndicadorBase): GradoEscolar[] => {
    const normDesc = normalizeIndicatorCompareText(item.descripcion);
    return availableGradosForUser.filter((g) => {
      const list = activeExtraMateria
        ? extraIndicadoresBanco[activeExtraMateria]?.[g] ?? []
        : gradeIndicatorsBank[g] ?? [];
      if (g === activeBankGrado) {
        return list.some((entry) => entry.id === item.id);
      }
      return list.some(
        (entry) => normalizeIndicatorCompareText(entry.descripcion) === normDesc
      );
    });
  };

  const setEditScopeForIndicator = (
    item: IndicadorBase,
    updater: (prev: {
      mode: 'single' | 'multi';
      targetGrades: GradoEscolar[];
      createIfMissing: boolean;
    }) => {
      mode: 'single' | 'multi';
      targetGrades: GradoEscolar[];
      createIfMissing: boolean;
    }
  ) => {
    setIndSaveFeedback((prev) => {
      if (!prev[item.id]) return prev;
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    setEditIndGradeScopeMap((prev) => {
      const existing = prev[item.id] ?? {
        mode: 'single' as const,
        targetGrades: [activeBankGrado],
        createIfMissing: true,
      };
      return {
        ...prev,
        [item.id]: updater(existing),
      };
    });
  };

  const handleDiscardIndicatorEdit = (indId: string) => {
    setEditingIndDrafts((prev) => {
      const next = { ...prev };
      delete next[indId];
      return next;
    });
    setEditIndGradeScopeMap((prev) => {
      if (!prev[indId]) return prev;
      const next = { ...prev };
      delete next[indId];
      return next;
    });
    setExpandedGradesIndId((prev) => (prev === indId ? null : prev));
    setIndSaveFeedback((prev) => {
      if (!prev[indId]) return prev;
      const next = { ...prev };
      delete next[indId];
      return next;
    });
  };

  const handleCommitIndicatorEdit = async (
    item: IndicadorBase,
    overridePatch?: Partial<{
      area: string;
      descripcion: string;
      vineta: IndicadorVineta;
      estudianteIds: string[] | undefined;
    }>
  ) => {
    if (isReadOnlyLapso) return;
    const draft = editingIndDrafts[item.id];
    const nextArea = activeExtraMateria
      ? activeExtraMateria
      : (overridePatch?.area ?? draft?.area ?? item.area).trim() || 'General';
    const nextDesc = stripTextareaLineBreaks(
      overridePatch?.descripcion ?? draft?.descripcion ?? item.descripcion
    ).trim();
    const nextVineta = normalizeIndicadorVineta(
      overridePatch?.vineta ?? draft?.vineta ?? item.vineta
    );
    const hasOverrideScope =
      overridePatch !== undefined && 'estudianteIds' in overridePatch;
    const rawNextScope = hasOverrideScope
      ? overridePatch.estudianteIds
      : draft
        ? draft.estudianteIds
        : item.estudianteIds;
    const nextEstudianteIds = normalizeEstudianteIds(rawNextScope);
    const hasScopeChangedInDraft =
      hasOverrideScope ||
      (draft !== undefined &&
        !areStudentScopesEqual(draft.estudianteIds, item.estudianteIds));

    if (!nextDesc) {
      showIndCardFeedback(item.id, {
        type: 'error',
        text: 'La descripción del indicador no puede quedar vacía.',
      });
      return;
    }

    const editScopeConfig = editIndGradeScopeMap[item.id];
    const isMultiGradeEdit =
      (canViewAllGrades || isMultiGradeTeacher) &&
      editScopeConfig?.mode === 'multi';
    const selectedTargetGrades = isMultiGradeEdit
      ? Array.from(new Set(editScopeConfig.targetGrades))
      : [activeBankGrado];

    if (isMultiGradeEdit && selectedTargetGrades.length === 0) {
      showIndCardFeedback(item.id, {
        type: 'error',
        text: 'Selecciona al menos un grado para aplicar la edición.',
      });
      return;
    }

    const requiresMultiGradeRoute =
      isMultiGradeEdit &&
      (selectedTargetGrades.length > 1 ||
        selectedTargetGrades[0] !== activeBankGrado);

    if (requiresMultiGradeRoute) {
      const createIfMissing = editScopeConfig?.createIfMissing ?? true;
      const matchingSet = new Set(getMatchingGradesForIndicator(item));
      const existingTargets = selectedTargetGrades.filter((g) => matchingSet.has(g));
      const missingTargets = selectedTargetGrades.filter((g) => !matchingSet.has(g));

      if (existingTargets.length === 0 && !createIfMissing) {
        showIndCardFeedback(item.id, {
          type: 'error',
          text: 'Este indicador no existe en los grados marcados. Activa la opción para crearlo o marca donde ya existe.',
        });
        return;
      }

      const normNewDesc = normalizeIndicatorCompareText(nextDesc);
      const normOrigDesc = normalizeIndicatorCompareText(item.descripcion);
      const conflictGrades: GradoEscolar[] = [];
      for (const g of selectedTargetGrades) {
        const list = activeExtraMateria
          ? extraIndicadoresBanco[activeExtraMateria]?.[g] ?? []
          : gradeIndicatorsBank[g] ?? [];
        const matchInG =
          g === activeBankGrado
            ? list.find((it) => it.id === item.id)
            : list.find(
                (it) => normalizeIndicatorCompareText(it.descripcion) === normOrigDesc
              );
        const dupOther = list.find(
          (other) =>
            other.id !== matchInG?.id &&
            normalizeIndicatorCompareText(other.descripcion) === normNewDesc
        );
        if (dupOther) {
          conflictGrades.push(g);
        }
      }
      if (conflictGrades.length > 0) {
        showIndCardFeedback(item.id, {
          type: 'error',
          text: `Ya existe otro indicador igual en: ${conflictGrades.join(', ')}.`,
        });
        return;
      }

      runWithSupervisorConfirm(
        {
          title: 'Confirmar edición de indicador en varios grados',
          description: `Se aplicarán los cambios en ${selectedTargetGrades.length} grado(s): ${selectedTargetGrades.join(', ')}${
            activeExtraMateria ? ` (${activeExtraMateria})` : ''
          }.`,
          details: [
            `Área: ${nextArea}`,
            `Descripción: ${nextDesc}`,
            ...(missingTargets.length > 0 && createIfMissing
              ? [`También se agregará en: ${missingTargets.join(', ')}`]
              : []),
          ],
          confirmLabel: `Guardar en ${selectedTargetGrades.length} grados`,
        },
        async () => {
          setSavingIndId(item.id);
          try {
            let res:
              | {
                  ok: boolean;
                  error?: string;
                  updatedCount?: number;
                  createdCount?: number;
                }
              | undefined;
            if (activeExtraMateria && onUpdateExtraIndicatorAcrossGrades) {
              res = await onUpdateExtraIndicatorAcrossGrades({
                materia: activeExtraMateria,
                sourceGrado: activeBankGrado,
                sourceItemId: item.id,
                originalDescripcion: item.descripcion,
                targetGrados: selectedTargetGrades,
                nextArea,
                nextDescripcion: nextDesc,
                nextVineta,
                sourceGradeEstudianteIds: nextEstudianteIds,
                hasSourceScopeOverride: hasScopeChangedInDraft,
                createIfMissing,
              });
            } else if (!activeExtraMateria && onUpdateIndicatorAcrossGrades) {
              res = await onUpdateIndicatorAcrossGrades({
                sourceGrado: activeBankGrado,
                sourceItemId: item.id,
                originalDescripcion: item.descripcion,
                targetGrados: selectedTargetGrades,
                nextArea,
                nextDescripcion: nextDesc,
                nextVineta,
                sourceGradeEstudianteIds: nextEstudianteIds,
                hasSourceScopeOverride: hasScopeChangedInDraft,
                createIfMissing,
              });
            }

            if (res && !res.ok) {
              showIndCardFeedback(item.id, {
                type: 'error',
                text: res.error ?? 'No se pudo guardar en Supabase.',
              });
              return;
            }

            setEditingIndDrafts((prev) => {
              const copy = { ...prev };
              delete copy[item.id];
              return copy;
            });
            setEditIndGradeScopeMap((prev) => {
              const copy = { ...prev };
              delete copy[item.id];
              return copy;
            });
            setExpandedGradesIndId((prev) => (prev === item.id ? null : prev));

            const totalTouched =
              (res?.updatedCount ?? existingTargets.length) +
              (res?.createdCount ?? (createIfMissing ? missingTargets.length : 0));
            showIndCardFeedback(item.id, {
              type: 'ok',
              text: `Guardado en ${totalTouched} grado${totalTouched === 1 ? '' : 's'}`,
            });
            showBankHeaderToast(
              `Indicador actualizado en ${totalTouched} grado${totalTouched === 1 ? '' : 's'}`
            );
          } finally {
            setSavingIndId((prev) => (prev === item.id ? null : prev));
          }
        }
      );
      return;
    }

    const normNewDesc = normalizeIndicatorCompareText(nextDesc);
    const duplicateOther = activeGradeIndicators.find(
      (other) =>
        other.id !== item.id &&
        normalizeIndicatorCompareText(other.descripcion) === normNewDesc
    );
    if (duplicateOther) {
      setDuplicateIndicatorModal({
        descripcion: nextDesc,
        matches: [{ grado: activeBankGrado, existing: duplicateOther }],
        extraMateria: activeExtraMateria,
      });
      return;
    }

    const next = activeGradeIndicators.map((entry) => {
      if (entry.id !== item.id) return entry;
      const updatedEntry: IndicadorBase = {
        id: entry.id,
        area: nextArea,
        descripcion: nextDesc,
        vineta: nextVineta,
        ...(entry.revisionSupervisor
          ? { revisionSupervisor: entry.revisionSupervisor }
          : {}),
      };
      if (nextEstudianteIds !== undefined) {
        updatedEntry.estudianteIds = nextEstudianteIds;
      }
      return updatedEntry;
    });

    runWithSupervisorConfirm(
      {
        title: 'Confirmar edición de indicador',
        description: `Se guardarán los cambios del indicador en ${activeBankGrado}${
          activeExtraMateria ? ` (${activeExtraMateria})` : ''
        }.`,
        details: [`Área: ${nextArea}`, `Descripción: ${nextDesc}`],
        confirmLabel: 'Guardar indicador',
      },
      async () => {
        setSavingIndId(item.id);
        try {
          const res = await Promise.resolve(
            saveActiveBankIndicators(activeBankGrado, next)
          );
          if (res && !res.ok) {
            showIndCardFeedback(item.id, {
              type: 'error',
              text: res.error ?? 'No se pudo guardar en Supabase.',
            });
            return;
          }

          setEditingIndDrafts((prev) => {
            const copy = { ...prev };
            delete copy[item.id];
            return copy;
          });
          setEditIndGradeScopeMap((prev) => {
            const copy = { ...prev };
            delete copy[item.id];
            return copy;
          });
          setExpandedGradesIndId((prev) => (prev === item.id ? null : prev));
          showIndCardFeedback(item.id, {
            type: 'ok',
            text: 'Guardado',
          });
        } finally {
          setSavingIndId((prev) => (prev === item.id ? null : prev));
        }
      }
    );
  };

  const handleApplyVinetaToAllGradeIndicators = async (vineta: IndicadorVineta) => {
    if (isReadOnlyLapso) return;
    if (activeGradeIndicators.length === 0) {
      setNewIndVineta(vineta);
      return;
    }
    runWithSupervisorConfirm(
      {
        title: 'Confirmar cambio de viñeta',
        description: `Se aplicará la nueva viñeta a los ${activeGradeIndicators.length} indicador(es) de ${activeBankGrado}${
          activeExtraMateria ? ` (${activeExtraMateria})` : ''
        }.`,
        confirmLabel: 'Aplicar viñeta',
      },
      async () => {
        setNewIndVineta(vineta);
        const next = activeGradeIndicators.map((item) => ({
          ...item,
          vineta,
        }));
        const res = await Promise.resolve(
          saveActiveBankIndicators(activeBankGrado, next)
        );
        if (!res || res.ok) {
          showBankHeaderToast('Viñeta aplicada y guardada');
        }
      }
    );
  };

  const handleDeleteBankIndicator = async (indId: string) => {
    if (isReadOnlyLapso) return;
    handleDiscardIndicatorEdit(indId);
    if (expandedAssignIndId === indId) {
      setExpandedAssignIndId(null);
    }
    const next = activeGradeIndicators.filter((item) => item.id !== indId);
    const res = await Promise.resolve(
      saveActiveBankIndicators(activeBankGrado, next)
    );
    if (!res || res.ok) {
      showBankHeaderToast('Indicador eliminado y guardado');
    }
  };

  const openDeleteIndicatorModal = (item: IndicadorBase) => {
    setIndicatorPendingDelete(item);
    setDeleteIndConfirmed(false);
  };

  const closeDeleteIndicatorModal = () => {
    setIndicatorPendingDelete(null);
    setDeleteIndConfirmed(false);
  };

  const handleConfirmDeleteIndicator = (e: React.FormEvent) => {
    e.preventDefault();
    if (!indicatorPendingDelete || !deleteIndConfirmed) return;
    const idToRemove = indicatorPendingDelete.id;
    closeDeleteIndicatorModal();
    void handleDeleteBankIndicator(idToRemove);
  };

  const affectedStudentsInBankGrade = useMemo(() => {
    if (!indicatorPendingDelete) {
      return activeBankStudents.length;
    }
    return activeBankStudents.filter((s) =>
      doesIndicatorApplyToStudent(indicatorPendingDelete, s.id)
    ).length;
  }, [activeBankStudents, indicatorPendingDelete]);

  const pendingIndicatorEvaluatedCount = useMemo(() => {
    if (!indicatorPendingDelete) return 0;
    if (activeExtraMateria) {
      return activeBankStudents.reduce((acc, st) => {
        return extraEvaluaciones[st.id]?.[indicatorPendingDelete.id]
          ? acc + 1
          : acc;
      }, 0);
    }
    return boletas.reduce((acc, bol) => {
      if (bol.grado !== activeBankGrado) return acc;
      const match = bol.indicadores.find(
        (i) => i.id === indicatorPendingDelete.id && Boolean(i.nivel)
      );
      return match ? acc + 1 : acc;
    }, 0);
  }, [
    boletas,
    activeBankGrado,
    indicatorPendingDelete,
    activeExtraMateria,
    activeBankStudents,
    extraEvaluaciones,
  ]);

  const totalGradeBankIndicatorsCount = useMemo(() => {
    if (activeExtraMateria) {
      return Object.values(
        extraIndicadoresBanco[activeExtraMateria] ?? {}
      ).reduce((sum, list) => sum + (list?.length ?? 0), 0);
    }
    return Object.values(gradeIndicatorsBank).reduce(
      (sum, list) => sum + (list?.length ?? 0),
      0
    );
  }, [gradeIndicatorsBank, activeExtraMateria, extraIndicadoresBanco]);

  const reorderBankIndicators = async (fromIdx: number, toIdx: number) => {
    if (isReadOnlyLapso) return;
    if (activeExtraMateria) {
      if (
        fromIdx < 0 ||
        toIdx < 0 ||
        fromIdx >= activeGradeIndicators.length ||
        toIdx >= activeGradeIndicators.length ||
        fromIdx === toIdx
      ) {
        return;
      }
      const next = [...activeGradeIndicators];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      runWithSupervisorConfirm(
        {
          title: 'Confirmar nuevo orden de indicadores',
          description: `Se actualizará el orden de indicadores de ${activeExtraMateria} en ${activeBankGrado}.`,
          details: [`Indicador movido: ${moved.descripcion}`],
          confirmLabel: 'Guardar orden',
        },
        async () => {
          const res = await Promise.resolve(
            saveActiveBankIndicators(activeBankGrado, next)
          );
          if (!res || res.ok) {
            showBankHeaderToast('Orden actualizado y guardado');
          }
        }
      );
      return;
    }

    if (
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= unifiedGradeIndicators.length ||
      toIdx >= unifiedGradeIndicators.length ||
      fromIdx === toIdx
    ) {
      return;
    }

    const reorderedUnified = [...unifiedGradeIndicators];
    const [moved] = reorderedUnified.splice(fromIdx, 1);
    reorderedUnified.splice(toIdx, 0, moved);

    const nextOrderedIds = reorderedUnified.map((entry) => entry.indicator.id);
    const nextGradeBank = reorderedUnified
      .filter((entry) => entry.kind === 'grade')
      .map((entry) => entry.indicator);

    runWithSupervisorConfirm(
      {
        title: 'Confirmar orden en boletas del grado',
        description: `Se actualizará el orden de indicadores en ${activeBankGrado}.`,
        details: [`Indicador movido: ${moved.indicator.descripcion}`],
        confirmLabel: 'Guardar orden',
      },
      async () => {
        const res = onSaveGradeIndicatorsOrder
          ? await Promise.resolve(
              onSaveGradeIndicatorsOrder(
                activeBankGrado,
                nextOrderedIds,
                nextGradeBank
              )
            )
          : await Promise.resolve(
              onSaveGradeIndicatorsBank(activeBankGrado, nextGradeBank)
            );
        if (!res || res.ok) {
          showBankHeaderToast('Orden actualizado y guardado');
        }
      }
    );
  };

  const handleUpdateStudentIndicatorNivel = (
    indId: string,
    nivel: IndicadorNivel
  ) => {
    if (isReadOnlyLapso || !selectedBoleta || !selectedStudent) return;
    const bolSnapshot = selectedBoleta;
    const studentSnapshot = selectedStudent;
    const targetInd = bolSnapshot.indicadores.find((i) => i.id === indId);
    runWithSupervisorConfirm(
      {
        title: 'Confirmar evaluación de indicador',
        description: `Se cambiará la estimación para ${studentSnapshot.nombres} ${studentSnapshot.apellidos}.`,
        details: [
          `Indicador: ${targetInd?.descripcion ?? ''}`,
          `Nueva estimación: ${nivel}`,
        ],
        confirmLabel: 'Guardar evaluación',
      },
      () => {
        onUpdateBoleta({
          ...bolSnapshot,
          indicadores: bolSnapshot.indicadores.map((ind) =>
            ind.id === indId ? { ...ind, nivel } : ind
          ),
        });
      }
    );
  };

  const expectedDeleteStudentName = studentPendingDelete
    ? `${studentPendingDelete.nombres.trim()} ${studentPendingDelete.apellidos.trim()}`.trim()
    : '';
  const isDeleteNameExactMatch =
    Boolean(studentPendingDelete) &&
    deleteConfirmNameInput.trim() === expectedDeleteStudentName;
  const canConfirmDeleteStudent =
    Boolean(studentPendingDelete) &&
    deleteConfirmAcknowledged &&
    isDeleteNameExactMatch;

  const openDeleteStudentModal = (student: Estudiante) => {
    setStudentPendingDelete(student);
    setDeleteConfirmNameInput('');
    setDeleteConfirmAcknowledged(false);
  };

  const closeDeleteStudentModal = () => {
    setStudentPendingDelete(null);
    setDeleteConfirmNameInput('');
    setDeleteConfirmAcknowledged(false);
  };

  const handleConfirmDeleteStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyLapso || !studentPendingDelete || !canConfirmDeleteStudent) return;
    const idToDelete = studentPendingDelete.id;
    closeDeleteStudentModal();
    onDeleteStudent(idToDelete);
    if (selectedStudentId === idToDelete) {
      setSelectedStudentId(null);
    }
  };

  const handleDownloadStudentPdf = () => {
    if (!selectedStudent || !selectedBoletaForDocument) return;
    const savedName = downloadBoletaPdf(
      activeTemplate,
      plantel,
      selectedStudent,
      selectedBoletaForDocument
    );
    setShareFeedback(`PDF descargado: ${savedName}`);
    setTimeout(() => setShareFeedback(null), 2600);
  };

  const openBatchDownloadModal = () => {
    const initialScope: GradoEscolar | 'Todos' | 'Educacion Inicial' =
      canViewAllGrades || isMultiGradeTeacher
        ? gradeFilter
        : session.grado ?? availableGradosForUser[0] ?? '1er Grado';
    setBatchDownloadScope(initialScope);
    if (canViewAllGrades) {
      setBatchDownloadFormat('zip');
    }
    setBatchDownloadProgress(null);
    setBatchDownloadFeedback(null);
    setBatchDownloadOpen(true);
  };

  const batchTargetEntries = useMemo(() => {
    const scopedStudentsList =
      batchDownloadScope === 'Todos'
        ? roleAccessibleStudents
        : batchDownloadScope === 'Educacion Inicial'
          ? roleAccessibleStudents.filter((e) => isInicialNivel(e.grado))
          : roleAccessibleStudents.filter((e) => e.grado === batchDownloadScope);

    const list: Array<{ estudiante: Estudiante; boleta: BoletaInforme }> = [];
    for (const est of scopedStudentsList) {
      const bol = boletaByStudentId.get(est.id);
      if (bol) {
        list.push({
          estudiante: est,
          boleta: buildBoletaWithExtraacademica(
            bol,
            extraIndicadoresBanco,
            extraEvaluaciones,
            indicadoresOrdenPorGrado,
            indicadoresOrdenPorEstudiante
          ),
        });
      }
    }
    return list;
  }, [
    batchDownloadScope,
    roleAccessibleStudents,
    boletaByStudentId,
    extraIndicadoresBanco,
    extraEvaluaciones,
    indicadoresOrdenPorGrado,
    indicadoresOrdenPorEstudiante,
  ]);

  const handleExecuteBatchDownload = async () => {
    if (batchTargetEntries.length === 0 || batchDownloadBusy) return;
    setBatchDownloadBusy(true);
    setBatchDownloadProgress({ current: 0, total: batchTargetEntries.length });
    setBatchDownloadFeedback(null);

    const scopeLabel =
      batchDownloadScope === 'Todos'
        ? canViewAllGrades
          ? 'Todos_los_Grados'
          : 'Todos_Mis_Niveles'
        : batchDownloadScope === 'Educacion Inicial'
          ? 'Educacion_Inicial'
          : batchDownloadScope;

    const shouldGroupInOrderedFolders = canViewAllGrades || isMultiGradeTeacher;

    try {
      const savedFileName =
        batchDownloadFormat === 'combined_pdf'
          ? await downloadBatchBoletasCombinedPdf(
              activeTemplate,
              plantel,
              batchTargetEntries,
              scopeLabel,
              (current, total) => setBatchDownloadProgress({ current, total })
            )
          : await downloadBatchBoletasZip(
              activeTemplate,
              plantel,
              batchTargetEntries,
              scopeLabel,
              shouldGroupInOrderedFolders,
              (current, total) => setBatchDownloadProgress({ current, total })
            );

      setBatchDownloadFeedback({
        type: 'ok',
        text: `Descarga lista (${batchTargetEntries.length} boleta(s)): ${savedFileName}`,
      });
    } catch (err) {
      setBatchDownloadFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudieron generar los PDFs en lote.',
      });
    } finally {
      setBatchDownloadBusy(false);
    }
  };

  const handleShareStudentBoleta = async () => {
    if (!selectedStudent || !selectedBoletaForDocument) return;
    const fileName = buildBoletaPdfFilename(selectedStudent);
    const pdfBlob = getBoletaPdfBlob(
      activeTemplate,
      plantel,
      selectedStudent,
      selectedBoletaForDocument
    );
    const pdfFile = new File([pdfBlob], fileName, { type: 'application/pdf' });

    const nav = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
    };

    if (typeof nav.share === 'function' && nav.canShare?.({ files: [pdfFile] })) {
      try {
        await nav.share({
          title: `Boleta - ${selectedStudent.nombres} ${selectedStudent.apellidos}`,
          text: `${selectedBoletaForDocument.titulo} (${selectedStudent.grado})`,
          files: [pdfFile],
        });
        setShareFeedback('Documento compartido.');
        setTimeout(() => setShareFeedback(null), 2400);
        return;
      } catch {
        // Fallback below if user cancels or browser restricts share inside iframe
      }
    }

    // Fallback: download PDF and copy text summary to clipboard for easy sharing
    downloadBoletaPdf(
      activeTemplate,
      plantel,
      selectedStudent,
      selectedBoletaForDocument
    );
    const resumen = [
      `${plantel.nombrePlantel}`,
      `${selectedBoletaForDocument.titulo}`,
      `Estudiante: ${selectedStudent.nombres} ${selectedStudent.apellidos} (${selectedStudent.grado})`,
      `Representante: ${selectedStudent.representante}`,
      `Docente: ${selectedBoletaForDocument.docenteNombre}`,
      `Directora: ${plantel.nombreDirectora}`,
      `Proyecto: ${selectedBoletaForDocument.proyectoAprendizaje}`,
      'Indicadores:',
      ...selectedBoletaForDocument.indicadores.map(
        (i, idx) => `${idx + 1}. [${i.area}] ${i.descripcion} -> ${i.nivel || 'Pendiente'}`
      ),
      `Recomendaciones: ${selectedBoletaForDocument.recomendaciones}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(resumen);
      setShareFeedback('PDF descargado y resumen copiado para compartir.');
    } catch {
      setShareFeedback(`PDF descargado (${fileName}) listo para enviar.`);
    }
    setTimeout(() => setShareFeedback(null), 3000);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 overflow-hidden">
      {supabaseSyncError && (
        <div
          role="alert"
          className="bg-red-50 border-b border-red-200 px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0"
        >
          <div className="flex items-center gap-2 text-xs text-red-900 min-w-0">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span className="font-medium truncate">
              Error al guardar en Supabase: {supabaseSyncError}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onRetrySyncAllToSupabase && (
              <button
                type="button"
                disabled={retryingSync}
                onClick={async () => {
                  setRetryingSync(true);
                  try {
                    await onRetrySyncAllToSupabase();
                  } finally {
                    setRetryingSync(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 disabled:opacity-50 rounded-md cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${retryingSync ? 'animate-spin' : ''}`}
                />
                <span>{retryingSync ? 'Reintentando...' : 'Reintentar guardar'}</span>
              </button>
            )}
            {onDismissSupabaseSyncError && (
              <button
                type="button"
                onClick={onDismissSupabaseSyncError}
                aria-label="Cerrar aviso de error"
                className="p-1 text-red-600 hover:text-red-900 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Barra de Momento / Lapso activo y aviso de solo lectura */}
      {activeSection !== 'plantel_maestras' &&
        activeSection !== 'importar_pdfs' &&
        activeSection !== 'instrumentos_beta' && (
          <div className="bg-white border-b border-slate-200 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-slate-700">
                {isAdmin && onSwitchActiveLapso
                  ? 'Momento escolar:'
                  : 'Momento escolar activo:'}
              </span>

              {isAdmin && onSwitchActiveLapso ? (
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 gap-0.5">
                  {([1, 2, 3] as NumeroLapso[]).map((num) => {
                    const active = activeLapso === num;
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => onSwitchActiveLapso(num)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-700 text-white shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {LAPSO_SHORT_LABELS[num]}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <span className="inline-flex items-center px-2.5 py-0.5 text-[11px] font-bold rounded-md bg-blue-700 text-white">
                  {LAPSO_SHORT_LABELS[activeLapso]}
                </span>
              )}

              {isActiveLapsoClosed && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-md">
                  <Lock className="w-3 h-3 text-amber-700" />
                  <span>
                    {isAdmin
                      ? 'Cerrado (editable por Administrador)'
                      : 'Cerrado · Solo lectura'}
                  </span>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActiveSection('lapsos_historial')}
              className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 hover:underline cursor-pointer"
            >
              {isAdmin || isSupervisor
                ? 'Lapsos e Historial →'
                : 'Historial escolar →'}
            </button>
          </div>
        )}

      {isReadOnlyLapso &&
        activeSection !== 'plantel_maestras' &&
        activeSection !== 'importar_pdfs' &&
        activeSection !== 'instrumentos_beta' && (
          <div className="bg-amber-50 border-b border-amber-300 px-3 sm:px-5 py-2 flex flex-wrap items-center gap-2 text-xs text-amber-950 shrink-0">
            <Lock className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>{LAPSO_SHORT_LABELS[activeLapso]} cerrado:</strong> toda la información sigue visible para consulta, verificación y descarga en PDF, pero en modo solo lectura. Solo el Administrador puede reabrirlo.
            </span>
          </div>
        )}

      {/* Panel desplegable: Encabezado, Título, Proyecto de Aprendizaje y Fecha de Entrega (fuera de cada boleta) */}
      {showBoletaHeaderEditor && (
        <div className="bg-blue-50/60 border-b border-blue-200 px-3 sm:px-6 py-3 shrink-0 max-h-[60dvh] overflow-y-auto">
          <form
            onSubmit={handleSaveBoletaHeaderDefaults}
            className="max-w-6xl space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-bold text-blue-950">
                  Datos generales de las boletas (
                  {canViewAllGrades || isMultiGradeTeacher
                    ? headerScopeGrado === 'Todos'
                      ? canViewAllGrades
                        ? 'Todos los grados'
                        : teacherScopeLabel
                      : headerScopeGrado
                    : session.grado}
                  )
                </h2>
                <p className="text-[11px] text-blue-900/80">
                  Define el título/enunciado, proyecto de aprendizaje y fecha de entrega una sola vez para aplicarlos a todas las boletas.
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseBoletaHeaderEditor}
                className="p-1 text-slate-500 hover:text-slate-800 rounded cursor-pointer"
                title="Cerrar panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
              {(canViewAllGrades || isMultiGradeTeacher) && (
                <label className="lg:col-span-2 space-y-1 min-w-0">
                  <span className="block text-[11px] font-semibold text-blue-950">
                    Aplicar a grado / nivel
                  </span>
                  <select
                    value={headerScopeGrado}
                    onChange={(e) => {
                      const nextScope = e.target.value as GradoEscolar | 'Todos';
                      setHeaderScopeGrado(nextScope);
                      const resolved = resolveHeaderDefaultsForScope(nextScope);
                      setHeaderTituloInput(resolved.titulo);
                      setHeaderProyectoInput(resolved.proyectoAprendizaje);
                      setHeaderFechaInput(resolved.fechaEntrega);
                    }}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-blue-200 rounded-md focus:outline-none focus:border-blue-700"
                  >
                    <option value="Todos">
                      {canViewAllGrades ? 'Todos los grados' : 'Todos mis niveles'}
                    </option>
                    {availableGradosForUser.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label
                className={`sm:col-span-2 ${
                  canViewAllGrades || isMultiGradeTeacher ? 'lg:col-span-3' : 'lg:col-span-4'
                } space-y-1 min-w-0`}
              >
                <span className="block text-[11px] font-semibold text-blue-950">
                  Título / Enunciado de la boleta
                </span>
                <AutoGrowTextarea
                  disallowLineBreaks
                  value={headerTituloInput}
                  onValueChange={setHeaderTituloInput}
                  placeholder="Ej. INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA"
                  className="w-full px-2.5 py-1.5 text-xs font-medium bg-white border border-blue-200 rounded-md focus:outline-none focus:border-blue-700"
                />
              </label>

              <label
                className={`${
                  canViewAllGrades || isMultiGradeTeacher ? 'lg:col-span-3' : 'lg:col-span-4'
                } space-y-1 min-w-0`}
              >
                <span className="block text-[11px] font-semibold text-blue-950">
                  Proyecto de aprendizaje
                </span>
                <AutoGrowTextarea
                  disallowLineBreaks
                  value={headerProyectoInput}
                  onValueChange={setHeaderProyectoInput}
                  placeholder="Ej. La comunidad de amigos de Jesús..."
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-blue-200 rounded-md focus:outline-none focus:border-blue-700"
                />
              </label>

              <label className="lg:col-span-2 space-y-1 min-w-0">
                <span className="block text-[11px] font-semibold text-blue-950">
                  Fecha de entrega
                </span>
                <input
                  type="text"
                  value={headerFechaInput}
                  onChange={(e) => setHeaderFechaInput(e.target.value)}
                  placeholder="Ej. 12/12/2025"
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-blue-200 rounded-md focus:outline-none focus:border-blue-700"
                />
              </label>

              <div className="sm:col-span-2 lg:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={isReadOnlyLapso}
                  className="w-full lg:w-auto flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-45 rounded-md whitespace-nowrap cursor-pointer"
                >
                  {headerSaved ? (
                    <>
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>Aplicado</span>
                    </>
                  ) : (
                    <span>Aplicar</span>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Panel desplegable: Mis datos de la maestra (para editar su nombre y aplicarlo en su grado) */}
      {!canViewAllGrades && showTeacherProfileEditor && (
        <div className="bg-blue-50/60 border-b border-blue-200 px-3 sm:px-6 py-3 shrink-0 max-h-[60dvh] overflow-y-auto">
          <form
            onSubmit={handleSaveTeacherProfile}
            className="max-w-5xl space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-blue-950">
                Mis datos de maestra ({teacherScopeLabel})
              </span>
              <button
                type="button"
                onClick={onCloseTeacherProfileEditor}
                className="p-1 text-slate-500 hover:text-slate-800 rounded cursor-pointer"
                title="Cerrar panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <label className="flex-1 min-w-[200px] space-y-1">
                <span className="text-[11px] font-semibold text-blue-950">
                  Nombre completo de la maestra ({teacherScopeLabel})
                </span>
                <input
                  type="text"
                  value={teacherNameInput}
                  onChange={(e) => setTeacherNameInput(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-white border border-blue-200 rounded-md focus:outline-none focus:border-blue-700"
                  placeholder="Ej. María Pérez"
                />
              </label>

              <label className="w-full sm:w-44 space-y-1">
                <span className="text-[11px] font-medium text-slate-600">
                  Usuario asignado
                </span>
                <input
                  type="text"
                  readOnly
                  value={session.usuario}
                  className="w-full px-3 py-1.5 text-xs font-mono-code bg-slate-100 text-slate-600 border border-slate-200 rounded-md"
                />
              </label>

              <label className="w-full sm:w-64 space-y-1">
                <span className="text-[11px] font-medium text-slate-600">
                  Grado / Niveles asignados
                </span>
                <input
                  type="text"
                  readOnly
                  value={teacherScopeLabel}
                  className="w-full px-3 py-1.5 text-xs bg-slate-100 text-slate-600 border border-slate-200 rounded-md"
                />
              </label>

              <button
                type="submit"
                className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer"
              >
                {teacherProfileSaved ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Actualizado</span>
                  </>
                ) : (
                  <span>Guardar y aplicar a mis boletas</span>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Apartado dedicado: Agregar, editar y ordenar indicadores del grado */}
      {activeSection === 'indicadores' ? (
        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          <datalist id="areas-indicadores-list">
            {AREAS_SUGERIDAS.map((areaOpt) => (
              <option key={areaOpt} value={areaOpt} />
            ))}
          </datalist>

          <div className="max-w-4xl mx-auto space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-sm sm:text-base font-bold text-slate-900">
                    Banco de indicadores · {activeBankGrado}
                    {activeExtraMateria ? ` · ${activeExtraMateria}` : ''}
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeExtraMateria
                      ? `Indicadores extraacadémicos de ${activeExtraMateria} en ${activeBankGrado}. Solo el profesor de ${activeExtraMateria}, supervisor y administrador pueden editarlos o evaluarlos; las maestras los verán en modo solo lectura y se integran en la boleta.`
                      : `Agrega y ordena aquí los indicadores del grado. Aparecerán automáticamente en todas las boletas de ${activeBankGrado} para que solo marques el literal por alumno.`}
                  </p>
                  {canViewAllGrades && (
                    <p className="text-[11px] text-slate-600 mt-1">
                      {activeExtraMateria ? (
                        <>
                          Profesor(a) de {activeExtraMateria}:{' '}
                          <strong className="text-slate-900">
                            {(extraTeachersByMateria.get(activeExtraMateria) ?? []).join(', ') || 'Sin asignar'}
                          </strong>
                        </>
                      ) : (
                        <>
                          Maestra asignada a {activeBankGrado}:{' '}
                          <strong className="text-slate-900">
                            {(maestrasByGrado.get(activeBankGrado) ?? []).join(', ') || 'Sin asignar'}
                          </strong>
                        </>
                      )}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(canViewAllGrades || isMultiGradeTeacher) && (
                    <div className="flex flex-wrap items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg">
                      {availableGradosForUser.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => {
                            handleSelectBankGrade(g, false);
                            if (addIndTargetMode === 'single') {
                              setAddIndTargetGrades([g]);
                            }
                            if (addIndFeedback) setAddIndFeedback(null);
                          }}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            bankGrade === g
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveSection('boletas')}
                    className="px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md whitespace-nowrap cursor-pointer"
                  >
                    Ir a evaluar boletas
                  </button>
                </div>
              </div>

              {isSupervisor && (
                <div className="p-2.5 rounded-lg bg-amber-50/80 border border-amber-200 flex items-center gap-2 text-xs text-amber-950">
                  <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    <strong>Modo Supervisión:</strong> vista simplificada para revisar el indicador, su área y redactar recomendaciones. Para revisar por grado con acordeones, también puedes usar «Revisión de indicadores».
                  </span>
                </div>
              )}

              {canViewAllGrades && (
                <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-600 mr-1">
                    Área del banco:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (bankAreaMode === 'general') return;
                      if (onGuardUnsavedAction) {
                        onGuardUnsavedAction('Indicadores del grado', () =>
                          setBankAreaMode('general')
                        );
                      } else {
                        setBankAreaMode('general');
                      }
                    }}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                      bankAreaMode === 'general'
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Indicadores del grado ({(gradeIndicatorsBank[activeBankGrado] ?? []).length})
                  </button>
                  {MATERIAS_EXTRAACADEMICAS.map((mat) => {
                    const count = (
                      extraIndicadoresBanco[mat]?.[activeBankGrado] ?? []
                    ).length;
                    const active = bankAreaMode === mat;
                    return (
                      <button
                        key={mat}
                        type="button"
                        onClick={() => {
                          if (bankAreaMode === mat) return;
                          if (onGuardUnsavedAction) {
                            onGuardUnsavedAction(mat, () => setBankAreaMode(mat));
                          } else {
                            setBankAreaMode(mat);
                          }
                        }}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                          active
                            ? 'bg-indigo-700 text-white border-indigo-700'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {mat} ({count})
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Formulario dedicado para añadir indicadores */}
            {!isReadOnlyLapso && !isSupervisor && (() => {
              const resolvedSingleStudentId =
                addIndSingleStudentId && activeBankStudentMap.has(addIndSingleStudentId)
                  ? addIndSingleStudentId
                  : activeBankStudents[0]?.id ?? '';
              const selectedSingleStudent = resolvedSingleStudentId
                ? activeBankStudentMap.get(resolvedSingleStudentId)
                : undefined;

              return (
                <form
                  onSubmit={handleAddBankIndicator}
                  className="bg-white border border-blue-200 rounded-xl p-4 sm:p-5 space-y-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div>
                      <h2 className="text-xs font-bold text-blue-950">
                        {activeExtraMateria
                          ? `Añadir indicador de ${activeExtraMateria} en ${activeBankGrado}`
                          : `Añadir indicador en ${activeBankGrado}`}
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        Elige si es para todo el grado, para un alumno específico o varios.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(canViewAllGrades || isMultiGradeTeacher) &&
                        addIndTargetMode === 'single' && (
                          <select
                            aria-label="Grado del nuevo indicador"
                            value={activeBankGrado}
                            onChange={(e) => {
                              const g = e.target.value as GradoEscolar;
                              if (addIndFeedback) setAddIndFeedback(null);
                              handleSelectBankGrade(g, false);
                              setAddIndTargetGrades([g]);
                            }}
                            className="px-2.5 py-1 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:border-blue-600 cursor-pointer"
                          >
                            {availableGradosForUser.map((g) => {
                              const gCount = activeExtraMateria
                                ? (extraIndicadoresBanco[activeExtraMateria]?.[g] ?? []).length
                                : (gradeIndicatorsBank[g] ?? []).length;
                              return (
                                <option key={g} value={g}>
                                  {g} ({gCount})
                                </option>
                              );
                            })}
                          </select>
                        )}
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {activeGradeIndicators.length} en {activeBankGrado} ·{' '}
                        {totalGradeBankIndicatorsCount} total
                      </span>
                    </div>
                  </div>

                  {/* Selector único y directo: Todo el grado | Un alumno | Varios alumnos | Varios grados */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-700">
                        ¿Para quién es?
                      </span>
                      <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setAddIndTargetMode('single');
                            setAddIndTargetGrades([activeBankGrado]);
                            setAddIndStudentScope('all');
                            if (addIndFeedback) setAddIndFeedback(null);
                          }}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                            addIndTargetMode === 'single' && addIndStudentScope === 'all'
                              ? 'bg-white text-blue-800 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Todo el grado ({activeBankStudents.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAddIndTargetMode('single');
                            setAddIndTargetGrades([activeBankGrado]);
                            setAddIndStudentScope('one');
                            if (
                              !addIndSingleStudentId ||
                              !activeBankStudentMap.has(addIndSingleStudentId)
                            ) {
                              const fromFilter =
                                bankScopeFilter !== 'all' &&
                                bankScopeFilter !== 'general' &&
                                bankScopeFilter !== 'specific' &&
                                activeBankStudentMap.has(bankScopeFilter)
                                  ? bankScopeFilter
                                  : activeBankStudents[0]?.id ?? '';
                              setAddIndSingleStudentId(fromFilter);
                            }
                            if (addIndFeedback) setAddIndFeedback(null);
                          }}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                            addIndTargetMode === 'single' && addIndStudentScope === 'one'
                              ? 'bg-white text-indigo-800 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Un alumno
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAddIndTargetMode('single');
                            setAddIndTargetGrades([activeBankGrado]);
                            setAddIndStudentScope('specific');
                            if (addIndFeedback) setAddIndFeedback(null);
                          }}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                            addIndTargetMode === 'single' &&
                            addIndStudentScope === 'specific'
                              ? 'bg-white text-indigo-800 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Varios alumnos
                        </button>
                        {(canViewAllGrades || isMultiGradeTeacher) && (
                          <button
                            type="button"
                            onClick={() => {
                              setAddIndTargetMode('multi');
                              setAddIndStudentScope('all');
                              setAddIndTargetGrades((prev) =>
                                prev.length > 0 ? prev : [activeBankGrado]
                              );
                              if (addIndFeedback) setAddIndFeedback(null);
                            }}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                              addIndTargetMode === 'multi'
                                ? 'bg-white text-blue-800 shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Varios grados
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Selector directo de 1 alumno (sin checkboxes ni pasos extra) */}
                    {addIndTargetMode === 'single' && addIndStudentScope === 'one' && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {activeBankStudents.length === 0 ? (
                          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-2 w-full">
                            Aún no hay estudiantes registrados en {activeBankGrado}. Registra primero al estudiante o usa «Todo el grado».
                          </p>
                        ) : (
                          <label className="flex flex-wrap items-center gap-2 w-full sm:w-auto flex-1">
                            <span className="text-xs font-semibold text-indigo-950 whitespace-nowrap">
                              Alumno:
                            </span>
                            <select
                              aria-label="Seleccionar alumno específico"
                              value={resolvedSingleStudentId}
                              onChange={(e) => {
                                setAddIndSingleStudentId(e.target.value);
                                if (addIndFeedback) setAddIndFeedback(null);
                              }}
                              className="flex-1 min-w-[220px] max-w-md px-3 py-1.5 text-xs font-semibold bg-indigo-50/60 border border-indigo-300 rounded-md text-indigo-950 focus:outline-none focus:border-indigo-600 cursor-pointer"
                            >
                              {activeBankStudents.map((st) => (
                                <option key={st.id} value={st.id}>
                                  {st.nombres} {st.apellidos}
                                  {st.cedulaEscolar ? ` · ${st.cedulaEscolar}` : ''}
                                </option>
                              ))}
                            </select>
                            <span className="text-[11px] text-slate-500">
                              Puedes agregar varios seguidos para este mismo alumno.
                            </span>
                          </label>
                        )}
                      </div>
                    )}

                    {/* Selector de varios alumnos (solo si elige "Varios alumnos") */}
                    {addIndTargetMode === 'single' &&
                      addIndStudentScope === 'specific' && (
                        <div className="pt-2 border-t border-slate-100 space-y-2">
                          {activeBankStudents.length === 0 ? (
                            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-2">
                              Aún no hay estudiantes registrados en {activeBankGrado}.
                            </p>
                          ) : (
                            <>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="relative flex-1 min-w-[180px]">
                                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  <input
                                    type="text"
                                    value={addIndStudentSearch}
                                    onChange={(e) => setAddIndStudentSearch(e.target.value)}
                                    placeholder="Buscar estudiante por nombre o cédula..."
                                    className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                                  />
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[11px] font-semibold text-blue-900 tabular-nums">
                                    {addIndSelectedStudentIds.length} seleccionado(s)
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setAddIndSelectedStudentIds(
                                        activeBankStudents.map((s) => s.id)
                                      )
                                    }
                                    className="px-2 py-1 text-[11px] font-medium bg-white hover:bg-slate-100 text-blue-800 border border-blue-200 rounded cursor-pointer"
                                  >
                                    Todos
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setAddIndSelectedStudentIds([])}
                                    className="px-2 py-1 text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded cursor-pointer"
                                  >
                                    Limpiar
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
                                {activeBankStudents
                                  .filter((st) => {
                                    const q = addIndStudentSearch.trim().toLowerCase();
                                    if (!q) return true;
                                    const full = `${st.nombres} ${st.apellidos} ${st.cedulaEscolar}`.toLowerCase();
                                    return full.includes(q);
                                  })
                                  .map((st) => {
                                    const checked = addIndSelectedStudentIds.includes(st.id);
                                    return (
                                      <label
                                        key={st.id}
                                        className={`flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-md border cursor-pointer transition-colors ${
                                          checked
                                            ? 'bg-indigo-50 border-indigo-500 text-indigo-950 font-medium'
                                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                        }`}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={() => {
                                            setAddIndSelectedStudentIds((prev) =>
                                              prev.includes(st.id)
                                                ? prev.filter((id) => id !== st.id)
                                                : [...prev, st.id]
                                            );
                                            if (addIndFeedback) setAddIndFeedback(null);
                                          }}
                                          className="w-3.5 h-3.5 rounded border-slate-300 text-indigo-700 focus:ring-indigo-500 shrink-0 cursor-pointer"
                                        />
                                        <span className="truncate">
                                          {st.nombres} {st.apellidos}
                                        </span>
                                      </label>
                                    );
                                  })}
                              </div>
                            </>
                          )}
                        </div>
                      )}

                    {/* Selector multi-grado (solo si elige "Varios grados") */}
                    {addIndTargetMode === 'multi' && (
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-600 font-medium">
                            Marca los grados que recibirán este indicador ({addIndTargetGrades.length} seleccionados):
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {canViewAllGrades && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setAddIndTargetGrades([...INICIAL_NIVELES])}
                                  className="px-2 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded cursor-pointer"
                                >
                                  Solo Inicial
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAddIndTargetGrades(
                                      availableGradosForUser.filter((g) => !isInicialNivel(g))
                                    )
                                  }
                                  className="px-2 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded cursor-pointer"
                                >
                                  Solo Primaria
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setAddIndTargetGrades([...availableGradosForUser])}
                              className="px-2 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 text-blue-800 border border-blue-200 rounded cursor-pointer"
                            >
                              Todos
                            </button>
                            <button
                              type="button"
                              onClick={() => setAddIndTargetGrades([])}
                              className="px-2 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-500 border border-slate-200 rounded cursor-pointer"
                            >
                              Limpiar
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {availableGradosForUser.map((g) => {
                            const checked = addIndTargetGrades.includes(g);
                            return (
                              <button
                                key={g}
                                type="button"
                                aria-pressed={checked}
                                onClick={() => toggleAddIndTargetGrade(g)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                                  checked
                                    ? 'bg-blue-700 text-white border-blue-700 shadow-2xs'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                                }`}
                              >
                                <span
                                  className={`w-3.5 h-3.5 rounded-xs border flex items-center justify-center ${
                                    checked
                                      ? 'bg-white text-blue-700 border-white'
                                      : 'border-slate-300 bg-white'
                                  }`}
                                >
                                  {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                </span>
                                <span>{g}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <label className="sm:col-span-4 space-y-1">
                      <span className="block text-[11px] font-semibold text-slate-700">
                        Área de aprendizaje
                      </span>
                      <input
                        type="text"
                        list={activeExtraMateria ? undefined : 'areas-indicadores-list'}
                        readOnly={Boolean(activeExtraMateria)}
                        value={activeExtraMateria ?? newIndArea}
                        onChange={(e) => {
                          if (!activeExtraMateria) setNewIndArea(e.target.value);
                        }}
                        placeholder="Ej. Lenguaje"
                        className={`w-full px-2.5 py-2 text-xs font-medium border border-slate-200 rounded-md focus:outline-none ${
                          activeExtraMateria
                            ? 'bg-slate-100 text-slate-600 cursor-default'
                            : 'bg-white focus:border-blue-600'
                        }`}
                      />
                    </label>

                    <label className="sm:col-span-8 space-y-1">
                      <span className="block text-[11px] font-semibold text-slate-700">
                        Descripción del indicador
                      </span>
                      <AutoGrowTextarea
                        disallowLineBreaks
                        value={newIndDesc}
                        onValueChange={(val) => {
                          setNewIndDesc(val);
                          if (addIndFeedback) setAddIndFeedback(null);
                        }}
                        placeholder={
                          addIndTargetMode === 'multi'
                            ? `Escribe el indicador para ${effectiveAddTargetGrades.length} grados...`
                            : addIndStudentScope === 'one' && selectedSingleStudent
                              ? `Escribe el indicador solo para ${selectedSingleStudent.nombres} ${selectedSingleStudent.apellidos}...`
                              : `Escribe el indicador para ${activeBankGrado}...`
                        }
                        className="w-full px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                      />
                      <IndicatorSpellCheckBar
                        text={newIndDesc}
                        onApplyText={(next) => {
                          setNewIndDesc(next);
                          if (addIndFeedback) setAddIndFeedback(null);
                        }}
                        showVerifiedHint
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-semibold text-slate-700">
                        Viñeta de marca en la boleta
                      </span>
                      <IndicadorVinetaSelector
                        value={newIndVineta}
                        onChange={setNewIndVineta}
                        ariaLabel="Viñeta para el nuevo indicador"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={
                        !newIndDesc.trim() ||
                        effectiveAddTargetGrades.length === 0 ||
                        (isSingleGradeAddMode &&
                          addIndStudentScope === 'one' &&
                          !resolvedSingleStudentId) ||
                        (isSingleGradeAddMode &&
                          addIndStudentScope === 'specific' &&
                          addIndSelectedStudentIds.length === 0)
                      }
                      className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-45 rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        {effectiveAddTargetGrades.length === 0
                          ? 'Selecciona al menos un grado'
                          : addIndTargetMode === 'multi'
                            ? `Agregar a ${effectiveAddTargetGrades.length} grados`
                            : addIndStudentScope === 'one'
                              ? selectedSingleStudent
                                ? `Agregar indicador solo para ${selectedSingleStudent.nombres}`
                                : 'Selecciona un alumno'
                              : addIndStudentScope === 'specific'
                                ? addIndSelectedStudentIds.length === 0
                                  ? 'Selecciona al menos 1 alumno'
                                  : addIndSelectedStudentIds.length === 1
                                    ? 'Agregar para 1 alumno'
                                    : `Agregar para ${addIndSelectedStudentIds.length} alumnos`
                                : `Agregar a todo ${activeBankGrado}`}
                      </span>
                    </button>
                  </div>

                  {addIndFeedback && (
                    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{addIndFeedback}</span>
                    </div>
                  )}
                </form>
              );
            })()}

            {/* Lista de indicadores del grado con arrastrar y soltar */}
            {(() => {
              const displayItems = activeExtraMateria
                ? activeGradeIndicators.map((indicator) => ({
                    kind: 'grade' as const,
                    materia: undefined as MateriaExtraacademica | undefined,
                    indicator,
                  }))
                : unifiedGradeIndicators;
              const extraCountInList = activeExtraMateria
                ? 0
                : unifiedGradeIndicators.filter((entry) => entry.kind === 'extra')
                    .length;
              const normalizedBankSearch = normalizeSearchText(bankIndSearch);
              const isReorderDisabled =
                bankScopeFilter !== 'all' ||
                normalizedBankSearch.length > 0 ||
                isReadOnlyLapso ||
                isSupervisor;
              const indexedIndicators = displayItems
                .map((entry, origIdx) => ({ entry, origIdx }))
                .filter(({ entry, origIdx }) => {
                  if (!isSupervisor && bankScopeFilter !== 'all') {
                    if (bankScopeFilter === 'general') {
                      if (Array.isArray(entry.indicator.estudianteIds)) return false;
                    } else if (bankScopeFilter === 'specific') {
                      if (!Array.isArray(entry.indicator.estudianteIds)) return false;
                    } else if (
                      !doesIndicatorApplyToStudent(entry.indicator, bankScopeFilter)
                    ) {
                      return false;
                    }
                  }

                  if (normalizedBankSearch) {
                    const areaText =
                      entry.kind === 'extra'
                        ? `extraacademica ${entry.materia ?? ''}`
                        : entry.indicator.area || 'general';
                    const recText =
                      entry.indicator.revisionSupervisor?.recomendacion ?? '';
                    const haystack = normalizeSearchText(
                      `#${origIdx + 1} indicador ${origIdx + 1} ${areaText} ${entry.indicator.descripcion} ${recText}`
                    );
                    if (!haystack.includes(normalizedBankSearch)) return false;
                  }

                  return true;
                });

              return (
                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xs font-bold text-slate-900">
                          Indicadores configurados ({displayItems.length})
                        </h2>
                        {bankHeaderFeedback && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>{bankHeaderFeedback}</span>
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {isSupervisor
                          ? 'Vista clara de revisión · Indicador, área y campo de recomendación'
                          : isReadOnlyLapso
                            ? 'Lapso cerrado en modo solo lectura · La edición y el reordenamiento están deshabilitados'
                            : isReorderDisabled
                              ? 'Mostrando resultados filtrados · Limpia la búsqueda y vuelve a «Todos» para reordenar'
                              : extraCountInList > 0
                                ? 'Arrastra desde el icono lateral o usa las flechas para ordenar (incluye indicadores extraacadémicos en modo solo lectura)'
                                : 'Arrastra desde el icono lateral o usa las flechas para ordenar'}
                      </span>
                      {!activeExtraMateria && !isSupervisor && (
                        <AdminAuditInfo
                          isAdmin={isAdmin}
                          audit={
                            auditoriaActualizaciones?.ordenPorGrado?.[
                              activeBankGrado
                            ]
                          }
                          label="Último ordenamiento del grado"
                          className="mt-2"
                        />
                      )}
                    </div>

                    {!isReadOnlyLapso && !isSupervisor && activeGradeIndicators.length > 0 && (() => {
                      const firstVineta = normalizeIndicadorVineta(
                        activeGradeIndicators[0]?.vineta
                      );
                      const allSameVineta = activeGradeIndicators.every(
                        (it) => normalizeIndicadorVineta(it.vineta) === firstVineta
                      );
                      return (
                        <div className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                          <span className="text-[11px] font-semibold text-slate-700 whitespace-nowrap">
                            Aplicar viñeta a todos:
                          </span>
                          <IndicadorVinetaSelector
                            size="sm"
                            value={allSameVineta ? firstVineta : null}
                            onChange={(v) => void handleApplyVinetaToAllGradeIndicators(v)}
                            ariaLabel="Aplicar viñeta a todos los indicadores del grado"
                          />
                        </div>
                      );
                    })()}
                  </div>

                  {displayItems.length > 0 && (
                    <div className="space-y-2.5 pt-2 border-t border-slate-100">
                      <div className="relative w-full">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={bankIndSearch}
                          onChange={(e) => setBankIndSearch(e.target.value)}
                          placeholder="Buscar indicador por texto, área, número o recomendación..."
                          aria-label="Buscar indicadores"
                          className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600"
                        />
                      </div>

                      {!isSupervisor && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {[
                              { id: 'all', label: `Todos (${displayItems.length})` },
                              {
                                id: 'general',
                                label: `Todo el grado (${
                                  displayItems.filter(
                                    (it) => !Array.isArray(it.indicator.estudianteIds)
                                  ).length
                                })`,
                              },
                              {
                                id: 'specific',
                                label: `Por alumno (${
                                  displayItems.filter((it) =>
                                    Array.isArray(it.indicator.estudianteIds)
                                  ).length
                                })`,
                              },
                            ].map((tab) => {
                              const active = bankScopeFilter === tab.id;
                              return (
                                <button
                                  key={tab.id}
                                  type="button"
                                  onClick={() => setBankScopeFilter(tab.id)}
                                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-blue-700 text-white border-blue-700'
                                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  {tab.label}
                                </button>
                              );
                            })}
                          </div>

                          {activeBankStudents.length > 0 && (
                            <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                              <span className="font-medium whitespace-nowrap">Ver de alumno:</span>
                              <select
                                value={
                                  bankScopeFilter !== 'all' &&
                                  bankScopeFilter !== 'general' &&
                                  bankScopeFilter !== 'specific'
                                    ? bankScopeFilter
                                    : ''
                                }
                                onChange={(e) =>
                                  setBankScopeFilter(e.target.value || 'all')
                                }
                                className="px-2 py-1 text-[11px] font-medium bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600 max-w-[220px]"
                              >
                                <option value="">Todos los alumnos</option>
                                {activeBankStudents.map((st) => (
                                  <option key={st.id} value={st.id}>
                                    {st.nombres} {st.apellidos}
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {displayItems.length === 0 ? (
                    <div className="p-6 border border-dashed border-slate-200 rounded-lg text-center text-xs text-slate-500">
                      {isSupervisor
                        ? `Aún no hay indicadores registrados en ${activeBankGrado}.`
                        : `Aún no hay indicadores en ${activeBankGrado}. Añade el primero usando el formulario de arriba.`}
                    </div>
                  ) : indexedIndicators.length === 0 ? (
                    <div className="p-5 border border-dashed border-slate-200 rounded-lg text-center space-y-2">
                      <p className="text-xs text-slate-500">
                        No hay indicadores que coincidan con {normalizedBankSearch ? `«${bankIndSearch.trim()}»` : 'este filtro'}.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setBankScopeFilter('all');
                          setBankIndSearch('');
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer"
                      >
                        Ver todos los indicadores
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {indexedIndicators.map(({ entry, origIdx }) => {
                        const item = entry.indicator;
                        const isExtraReadOnlyCard = entry.kind === 'extra';
                        const isDropTarget =
                          !isReorderDisabled &&
                          dragOverIndIndex === origIdx &&
                          draggingIndIndex !== origIdx;

                        if (isExtraReadOnlyCard) {
                          const materiaLabel = entry.materia ?? (item.area || 'Extraacadémica');
                          const extraTeachers = entry.materia
                            ? extraTeachersByMateria.get(entry.materia) ?? []
                            : [];
                          if (isSupervisor) {
                            const hasSavedRec = Boolean(
                              item.revisionSupervisor?.recomendacion?.trim()
                            );
                            return (
                              <div
                                key={`extra_${materiaLabel}_${item.id}_${supReviewResetSeed}`}
                                className={`p-4 border rounded-xl space-y-3 bg-white ${
                                  hasSavedRec ? 'border-amber-200' : 'border-slate-200'
                                }`}
                              >
                                <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-slate-100">
                                  <span className="text-xs font-bold text-slate-900 tabular-nums">
                                    Indicador #{origIdx + 1}
                                  </span>
                                  <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border bg-indigo-50 text-indigo-800 border-indigo-200">
                                    Área: Extraacadémica · {materiaLabel}
                                  </span>
                                  {extraTeachers.length > 0 && (
                                    <span className="text-[11px] text-slate-500 truncate">
                                      (Prof. {extraTeachers.join(', ')})
                                    </span>
                                  )}
                                </div>

                                <p className="text-[13px] text-slate-900 leading-relaxed break-words">
                                  {item.descripcion}
                                </p>

                                {(onSaveIndicatorSupervisorReview || hasSavedRec) &&
                                  entry.materia && (
                                    <IndicatorSupervisorReviewBox
                                      indicatorId={item.id}
                                      indicatorText={item.descripcion}
                                      revision={item.revisionSupervisor}
                                      sessionRole={session.role}
                                      isReadOnly={isReadOnlyLapso}
                                      onDirtyChange={handleSupReviewDirtyChange}
                                      onSaveSupervisorReview={
                                        onSaveIndicatorSupervisorReview
                                          ? (revision) =>
                                              void onSaveIndicatorSupervisorReview({
                                                scope: 'extra',
                                                grado: activeBankGrado,
                                                indicatorId: item.id,
                                                materia: entry.materia,
                                                revision,
                                              })
                                          : undefined
                                      }
                                    />
                                  )}
                              </div>
                            );
                          }
                          const currentEstudianteIds = normalizeEstudianteIds(
                            item.estudianteIds
                          );
                          const scopeInfo = describeIndicatorScope(
                            currentEstudianteIds,
                            activeBankStudents
                          );
                          const currentVineta = normalizeIndicadorVineta(item.vineta);

                          return (
                            <div
                              key={`extra_${materiaLabel}_${item.id}`}
                              draggable={!isReorderDisabled}
                              onDragStart={(e) => {
                                if (isReorderDisabled) return;
                                setDraggingIndIndex(origIdx);
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', String(origIdx));
                              }}
                              onDragOver={(e) => {
                                if (isReorderDisabled) return;
                                e.preventDefault();
                                e.dataTransfer.dropEffect = 'move';
                                if (dragOverIndIndex !== origIdx) {
                                  setDragOverIndIndex(origIdx);
                                }
                              }}
                              onDrop={(e) => {
                                if (isReorderDisabled) return;
                                e.preventDefault();
                                const fromIdx = draggingIndIndex;
                                setDraggingIndIndex(null);
                                setDragOverIndIndex(null);
                                if (fromIdx !== null) {
                                  void reorderBankIndicators(fromIdx, origIdx);
                                }
                              }}
                              onDragEnd={() => {
                                setDraggingIndIndex(null);
                                setDragOverIndIndex(null);
                              }}
                              className={`p-3.5 border rounded-xl space-y-2.5 transition-all ${
                                isDropTarget
                                  ? 'border-blue-600 bg-blue-50/50'
                                  : draggingIndIndex === origIdx
                                    ? 'border-slate-300 bg-slate-100 opacity-65'
                                    : 'border-slate-200 bg-slate-50/50'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                                <div className="flex flex-wrap items-center gap-2 min-w-0">
                                  <span
                                    title={
                                      isReorderDisabled
                                        ? 'Quita el filtro para reordenar'
                                        : 'Arrastrar para reordenar'
                                    }
                                    className={`shrink-0 p-1 -ml-1 ${
                                      isReorderDisabled
                                        ? 'text-slate-200 cursor-not-allowed'
                                        : 'text-slate-400 hover:text-slate-700 cursor-grab active:cursor-grabbing'
                                    }`}
                                  >
                                    <GripVertical className="w-4 h-4" />
                                  </span>
                                  <span className="text-xs font-bold text-slate-900 tabular-nums">
                                    Indicador #{origIdx + 1}
                                  </span>
                                  <span className="text-[11px] font-semibold text-indigo-800">
                                    · Extraacadémica: {materiaLabel}
                                  </span>
                                  {extraTeachers.length > 0 && (
                                    <span className="text-[11px] text-slate-500 truncate">
                                      (Prof. {extraTeachers.join(', ')})
                                    </span>
                                  )}
                                  <span
                                    title={scopeInfo.namesPreview || scopeInfo.badgeText}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded border ${
                                      scopeInfo.isAll
                                        ? 'bg-white text-slate-600 border-slate-200'
                                        : scopeInfo.count === 0
                                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                                          : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                    }`}
                                  >
                                    <UserCheck className="w-3 h-3 shrink-0" />
                                    <span>{scopeInfo.badgeText}</span>
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-1 shrink-0">
                                  {canViewAllGrades && entry.materia && (
                                    <button
                                      type="button"
                                      onClick={() => setBankAreaMode(entry.materia!)}
                                      className="px-2 py-1 text-[11px] font-medium text-indigo-700 bg-white hover:bg-indigo-50 border border-indigo-200 rounded-md cursor-pointer"
                                    >
                                      Editar en {entry.materia}
                                    </button>
                                  )}
                                  <span className="px-2 py-0.5 text-[10px] font-semibold text-slate-500 bg-white border border-slate-200 rounded">
                                    Solo lectura
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isReorderDisabled || origIdx === 0}
                                    onClick={() =>
                                      void reorderBankIndicators(origIdx, origIdx - 1)
                                    }
                                    title="Subir indicador"
                                    className="p-2 sm:p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowUp className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={
                                      isReorderDisabled ||
                                      origIdx === displayItems.length - 1
                                    }
                                    onClick={() =>
                                      void reorderBankIndicators(origIdx, origIdx + 1)
                                    }
                                    title="Bajar indicador"
                                    className="p-2 sm:p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowDown className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <p className="text-xs text-slate-800 leading-relaxed">
                                {item.descripcion}
                              </p>

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                                <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
                                  <span className="inline-flex items-center justify-center w-5 h-5 rounded border border-slate-200 bg-white text-slate-700">
                                    <IndicadorVinetaIcon
                                      vineta={currentVineta}
                                      sizePx={11}
                                      strokeWidth={2.5}
                                    />
                                  </span>
                                  <span>
                                    Texto y estimación gestionados por {materiaLabel} (puedes reordenarlo en la boleta)
                                  </span>
                                </div>

                                {scopeInfo.namesPreview && (
                                  <span className="text-[11px] text-slate-500 truncate max-w-md">
                                    Alumnos: {scopeInfo.namesPreview}
                                  </span>
                                )}
                              </div>

                              {(onSaveIndicatorSupervisorReview ||
                                Boolean(item.revisionSupervisor?.recomendacion?.trim())) &&
                                entry.materia && (
                                <IndicatorSupervisorReviewBox
                                  indicatorId={item.id}
                                  indicatorText={item.descripcion}
                                  revision={item.revisionSupervisor}
                                  sessionRole={session.role}
                                  isReadOnly={isReadOnlyLapso}
                                  onSaveSupervisorReview={
                                    onSaveIndicatorSupervisorReview
                                      ? (revision) =>
                                          void onSaveIndicatorSupervisorReview({
                                            scope: 'extra',
                                            grado: activeBankGrado,
                                            indicatorId: item.id,
                                            materia: entry.materia,
                                            revision,
                                          })
                                      : undefined
                                  }
                                  onUseCorrectionAsIndicator={
                                    isAdmin && onUseCorrectionAsIndicator
                                      ? (correctedText) =>
                                          void onUseCorrectionAsIndicator({
                                            scope: 'extra',
                                            grado: activeBankGrado,
                                            indicatorId: item.id,
                                            materia: entry.materia,
                                            correctedText,
                                          })
                                      : undefined
                                  }
                                  compact
                                />
                              )}

                              <AdminAuditInfo
                                isAdmin={isAdmin}
                                audit={
                                  item.actualizadoPor ??
                                  auditoriaActualizaciones?.indicadoresBanco?.[
                                    item.id
                                  ]
                                }
                                label="Última actualización del indicador"
                              />
                            </div>
                          );
                        }

                        const draft = editingIndDrafts[item.id];
                        const currentArea = draft ? draft.area : item.area;
                        const currentDesc = draft ? draft.descripcion : item.descripcion;
                        const currentVineta = draft
                          ? draft.vineta
                          : normalizeIndicadorVineta(item.vineta);
                        const currentEstudianteIds = draft
                          ? draft.estudianteIds
                          : normalizeEstudianteIds(item.estudianteIds);
                        const scopeInfo = describeIndicatorScope(
                          currentEstudianteIds,
                          activeBankStudents
                        );
                        const isAssignExpanded = expandedAssignIndId === item.id;
                        const isGradesExpanded = expandedGradesIndId === item.id;
                        const canEditMultiGrades =
                          canViewAllGrades || isMultiGradeTeacher;
                        const matchingGrades = canEditMultiGrades
                          ? getMatchingGradesForIndicator(item)
                          : [activeBankGrado];
                        const editScopeConfig = editIndGradeScopeMap[item.id] ?? {
                          mode: 'single' as const,
                          targetGrades: [activeBankGrado],
                          createIfMissing: true,
                        };
                        const isMultiGradeEdit =
                          canEditMultiGrades && editScopeConfig.mode === 'multi';
                        const selectedEditGrades = isMultiGradeEdit
                          ? editScopeConfig.targetGrades
                          : [activeBankGrado];
                        const matchingSet = new Set(matchingGrades);
                        const existingTargetGrades = selectedEditGrades.filter((g) =>
                          matchingSet.has(g)
                        );
                        const missingTargetGrades = selectedEditGrades.filter(
                          (g) => !matchingSet.has(g)
                        );
                        const isDirty = Boolean(draft);
                        const isSavingThis = savingIndId === item.id;
                        const rowFeedback = indSaveFeedback[item.id];
                        const validSelectedInGrade = Array.isArray(currentEstudianteIds)
                          ? currentEstudianteIds.filter((id) =>
                              activeBankStudentMap.has(id)
                            )
                          : [];

                        if (isSupervisor) {
                          const supervisorAreaLabel = activeExtraMateria
                            ? `Extraacadémica · ${activeExtraMateria}`
                            : item.area?.trim() || 'Sin área';
                          const hasSavedRec = Boolean(
                            item.revisionSupervisor?.recomendacion?.trim()
                          );
                          return (
                            <div
                              key={`${item.id}_${supReviewResetSeed}`}
                              className={`p-4 border rounded-xl space-y-3 bg-white ${
                                hasSavedRec ? 'border-amber-200' : 'border-slate-200'
                              }`}
                            >
                              <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-slate-100">
                                <span className="text-xs font-bold text-slate-900 tabular-nums">
                                  Indicador #{origIdx + 1}
                                </span>
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border ${
                                    activeExtraMateria
                                      ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                      : 'bg-blue-50 text-blue-800 border-blue-200'
                                  }`}
                                >
                                  Área: {supervisorAreaLabel}
                                </span>
                              </div>

                              <p className="text-[13px] text-slate-900 leading-relaxed break-words">
                                {item.descripcion}
                              </p>

                              {(onSaveIndicatorSupervisorReview || hasSavedRec) && (
                                <IndicatorSupervisorReviewBox
                                  indicatorId={item.id}
                                  indicatorText={item.descripcion}
                                  revision={item.revisionSupervisor}
                                  sessionRole={session.role}
                                  isReadOnly={isReadOnlyLapso}
                                  onDirtyChange={handleSupReviewDirtyChange}
                                  onSaveSupervisorReview={
                                    onSaveIndicatorSupervisorReview
                                      ? (revision) =>
                                          void onSaveIndicatorSupervisorReview({
                                            scope: activeExtraMateria ? 'extra' : 'grade',
                                            grado: activeBankGrado,
                                            indicatorId: item.id,
                                            materia: activeExtraMateria ?? undefined,
                                            revision,
                                          })
                                      : undefined
                                  }
                                />
                              )}
                            </div>
                          );
                        }

                        return (
                          <div
                            key={item.id}
                            draggable={!isDirty && !isReorderDisabled}
                            onDragStart={(e) => {
                              if (isDirty || isReorderDisabled) return;
                              setDraggingIndIndex(origIdx);
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', String(origIdx));
                            }}
                            onDragOver={(e) => {
                              if (isReorderDisabled) return;
                              e.preventDefault();
                              e.dataTransfer.dropEffect = 'move';
                              if (dragOverIndIndex !== origIdx) {
                                setDragOverIndIndex(origIdx);
                              }
                            }}
                            onDrop={(e) => {
                              if (isReorderDisabled) return;
                              e.preventDefault();
                              const fromIdx = draggingIndIndex;
                              setDraggingIndIndex(null);
                              setDragOverIndIndex(null);
                              if (fromIdx !== null) {
                                void reorderBankIndicators(fromIdx, origIdx);
                              }
                            }}
                            onDragEnd={() => {
                              setDraggingIndIndex(null);
                              setDragOverIndIndex(null);
                            }}
                            className={`p-3.5 border rounded-xl space-y-2.5 transition-all focus-within:border-blue-600 ${
                              isDropTarget
                                ? 'border-blue-600 bg-blue-50/50'
                                : draggingIndIndex === origIdx
                                  ? 'border-slate-300 bg-slate-100 opacity-65'
                                  : isDirty
                                    ? 'border-blue-400 bg-blue-50/20'
                                    : rowFeedback?.type === 'ok'
                                      ? 'border-emerald-300 bg-emerald-50/20'
                                      : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                              <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <span
                                  title={
                                    isReorderDisabled
                                      ? 'Quita el filtro para reordenar'
                                      : 'Arrastrar para reordenar'
                                  }
                                  className={`shrink-0 p-1 -ml-1 ${
                                    isReorderDisabled
                                      ? 'text-slate-200 cursor-not-allowed'
                                      : 'text-slate-400 hover:text-slate-700 cursor-grab active:cursor-grabbing'
                                  }`}
                                >
                                  <GripVertical className="w-4 h-4" />
                                </span>
                                <span className="text-xs font-bold text-slate-900 tabular-nums">
                                  Indicador #{origIdx + 1}
                                </span>
                                <span className="text-[11px] text-slate-500 truncate">
                                  · {currentArea || 'Sin área'}
                                </span>
                                <span
                                  title={scopeInfo.namesPreview || scopeInfo.badgeText}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded border ${
                                    scopeInfo.isAll
                                      ? 'bg-slate-50 text-slate-600 border-slate-200'
                                      : scopeInfo.count === 0
                                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                                        : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                  }`}
                                >
                                  <UserCheck className="w-3 h-3 shrink-0" />
                                  <span>{scopeInfo.badgeText}</span>
                                </span>
                                {isDirty && (
                                  <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded">
                                    Cambios sin guardar
                                  </span>
                                )}
                                {!isDirty && rowFeedback?.type === 'ok' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                    <span>{rowFeedback.text}</span>
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-1 shrink-0">
                                {canEditMultiGrades && !isReadOnlyLapso && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isGradesExpanded) {
                                        setExpandedGradesIndId(null);
                                      } else {
                                        setExpandedGradesIndId(item.id);
                                        if (!editIndGradeScopeMap[item.id]) {
                                          setEditScopeForIndicator(item, () => ({
                                            mode:
                                              matchingGrades.length > 1
                                                ? 'multi'
                                                : 'single',
                                            targetGrades:
                                              matchingGrades.length > 0
                                                ? matchingGrades
                                                : [activeBankGrado],
                                            createIfMissing: true,
                                          }));
                                        }
                                      }
                                    }}
                                    title="Elegir en qué grados aplicar cambios"
                                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                                      isGradesExpanded || isMultiGradeEdit
                                        ? 'bg-blue-700 text-white border-blue-700'
                                        : 'bg-white text-blue-800 border-blue-200 hover:bg-blue-50'
                                    }`}
                                  >
                                    <Layers className="w-3 h-3" />
                                    <span>
                                      {isMultiGradeEdit
                                        ? `Grados (${selectedEditGrades.length})`
                                        : matchingGrades.length > 1
                                          ? `Grados (${matchingGrades.length})`
                                          : 'Grados'}
                                    </span>
                                  </button>
                                )}
                                {!isReadOnlyLapso && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isAssignExpanded) {
                                        setExpandedAssignIndId(null);
                                      } else {
                                        setExpandedAssignIndId(item.id);
                                        setAssignIndStudentSearch('');
                                      }
                                    }}
                                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                                      isAssignExpanded
                                        ? 'bg-indigo-700 text-white border-indigo-700'
                                        : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50'
                                    }`}
                                  >
                                    <UserCheck className="w-3 h-3" />
                                    <span>Asignar alumnos</span>
                                  </button>
                                )}
                                {!isReadOnlyLapso &&
                                  (isDirty ||
                                    (isMultiGradeEdit &&
                                      missingTargetGrades.length > 0 &&
                                      editScopeConfig.createIfMissing)) && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isSavingThis}
                                        onClick={() => handleDiscardIndicatorEdit(item.id)}
                                        className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer disabled:opacity-50"
                                      >
                                        Cancelar
                                      </button>
                                      <button
                                        type="button"
                                        disabled={
                                          isSavingThis ||
                                          !currentDesc.trim() ||
                                          (isMultiGradeEdit &&
                                            (selectedEditGrades.length === 0 ||
                                              (existingTargetGrades.length === 0 &&
                                                !editScopeConfig.createIfMissing)))
                                        }
                                        onClick={() => void handleCommitIndicatorEdit(item)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer disabled:opacity-50"
                                      >
                                        <Save className="w-3 h-3" />
                                        <span>
                                          {isSavingThis
                                            ? 'Guardando...'
                                            : isMultiGradeEdit
                                              ? `Guardar en ${selectedEditGrades.length} ${selectedEditGrades.length === 1 ? 'grado' : 'grados'}`
                                              : 'Guardar cambios'}
                                        </span>
                                      </button>
                                    </>
                                  )}
                                <button
                                  type="button"
                                  disabled={isReorderDisabled || origIdx === 0}
                                  onClick={() =>
                                    void reorderBankIndicators(origIdx, origIdx - 1)
                                  }
                                  title="Subir indicador"
                                  className="p-2 sm:p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    isReorderDisabled ||
                                    origIdx === displayItems.length - 1
                                  }
                                  onClick={() =>
                                    void reorderBankIndicators(origIdx, origIdx + 1)
                                  }
                                  title="Bajar indicador"
                                  className="p-2 sm:p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isReadOnlyLapso}
                                  onClick={() => openDeleteIndicatorModal(item)}
                                  title="Eliminar indicador de este grado"
                                  className="p-2 sm:p-1 text-slate-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                              <label className="sm:col-span-4 space-y-1">
                                <span className="block text-[11px] font-medium text-slate-600">
                                  Área (Indicador #{origIdx + 1})
                                </span>
                                <input
                                  type="text"
                                  disabled={isReadOnlyLapso}
                                  list={activeExtraMateria ? undefined : 'areas-indicadores-list'}
                                  readOnly={Boolean(activeExtraMateria)}
                                  value={activeExtraMateria ?? currentArea}
                                  onChange={(e) => {
                                    if (!activeExtraMateria && !isReadOnlyLapso) {
                                      handleStageIndicatorEdit(item, {
                                        area: e.target.value,
                                      });
                                    }
                                  }}
                                  className={`w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-md focus:outline-none disabled:bg-slate-100 disabled:text-slate-600 ${
                                    activeExtraMateria
                                      ? 'bg-slate-100 text-slate-600 cursor-default'
                                      : 'bg-slate-50 focus:border-blue-600'
                                  }`}
                                />
                              </label>

                              <label className="sm:col-span-8 space-y-1">
                                <span className="block text-[11px] font-medium text-slate-600">
                                  Descripción del indicador #{origIdx + 1}
                                </span>
                                <AutoGrowTextarea
                                  disallowLineBreaks
                                  disabled={isReadOnlyLapso}
                                  value={currentDesc}
                                  onValueChange={(val) => {
                                    if (!isReadOnlyLapso) {
                                      handleStageIndicatorEdit(item, {
                                        descripcion: val,
                                      });
                                    }
                                  }}
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-700"
                                />
                                <IndicatorSpellCheckBar
                                  text={currentDesc}
                                  disabled={isReadOnlyLapso}
                                  onApplyText={(next) => {
                                    if (!isReadOnlyLapso) {
                                      handleStageIndicatorEdit(item, {
                                        descripcion: next,
                                      });
                                    }
                                  }}
                                />
                              </label>
                            </div>

                            {isAssignExpanded && (
                              <div className="p-3 rounded-lg bg-indigo-50/40 border border-indigo-200 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <span className="block text-xs font-bold text-indigo-950">
                                      Estudiantes asignados a este indicador
                                    </span>
                                    <span className="block text-[11px] text-slate-600">
                                      Elige si aplica a todo {activeBankGrado}, a 1 alumno o a varios.
                                    </span>
                                  </div>
                                  <div className="inline-flex rounded-lg border border-indigo-200 bg-white p-0.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleStageIndicatorEdit(item, {
                                          estudianteIds: undefined,
                                        })
                                      }
                                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                                        !Array.isArray(currentEstudianteIds)
                                          ? 'bg-indigo-700 text-white'
                                          : 'text-slate-600 hover:text-slate-900'
                                      }`}
                                    >
                                      Todo el grado
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const fallbackId =
                                          validSelectedInGrade[0] ??
                                          activeBankStudents[0]?.id;
                                        handleStageIndicatorEdit(item, {
                                          estudianteIds: fallbackId ? [fallbackId] : [],
                                        });
                                      }}
                                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                                        Array.isArray(currentEstudianteIds) &&
                                        validSelectedInGrade.length === 1
                                          ? 'bg-indigo-700 text-white'
                                          : 'text-slate-600 hover:text-slate-900'
                                      }`}
                                    >
                                      Solo 1 alumno
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (!Array.isArray(currentEstudianteIds)) {
                                          handleStageIndicatorEdit(item, {
                                            estudianteIds: [],
                                          });
                                        }
                                      }}
                                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                                        Array.isArray(currentEstudianteIds) &&
                                        validSelectedInGrade.length !== 1
                                          ? 'bg-indigo-700 text-white'
                                          : 'text-slate-600 hover:text-slate-900'
                                      }`}
                                    >
                                      Varios alumnos
                                    </button>
                                  </div>
                                </div>

                                {Array.isArray(currentEstudianteIds) && (
                                  <div className="space-y-2 pt-2 border-t border-indigo-200/70">
                                    {activeBankStudents.length === 0 ? (
                                      <p className="text-[11px] text-slate-600">
                                        No hay estudiantes registrados actualmente en {activeBankGrado}.
                                      </p>
                                    ) : (
                                      <>
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span className="text-[11px] font-semibold text-indigo-950">
                                            Selección rápida (1 alumno):
                                          </span>
                                          <select
                                            aria-label="Seleccionar un alumno para el indicador"
                                            value={
                                              validSelectedInGrade.length === 1
                                                ? validSelectedInGrade[0]
                                                : ''
                                            }
                                            onChange={(e) => {
                                              if (!e.target.value) return;
                                              handleStageIndicatorEdit(item, {
                                                estudianteIds: [e.target.value],
                                              });
                                            }}
                                            className="flex-1 min-w-[200px] max-w-sm px-2.5 py-1 text-xs font-medium bg-white border border-indigo-200 rounded-md text-slate-800 focus:outline-none focus:border-indigo-600 cursor-pointer"
                                          >
                                            <option value="">
                                              — Elegir un alumno —
                                            </option>
                                            {activeBankStudents.map((st) => (
                                              <option key={st.id} value={st.id}>
                                                {st.nombres} {st.apellidos}
                                              </option>
                                            ))}
                                          </select>
                                        </div>

                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <div className="relative flex-1 min-w-[180px]">
                                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                            <input
                                              type="text"
                                              value={assignIndStudentSearch}
                                              onChange={(e) =>
                                                setAssignIndStudentSearch(e.target.value)
                                              }
                                              placeholder="Buscar estudiante para marcar varios..."
                                              className="w-full pl-8 pr-2.5 py-1 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-indigo-600"
                                            />
                                          </div>
                                          <div className="flex items-center gap-1.5">
                                            <span className="text-[11px] font-semibold text-indigo-900 tabular-nums">
                                              {validSelectedInGrade.length} de{' '}
                                              {activeBankStudents.length}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleStageIndicatorEdit(item, {
                                                  estudianteIds: activeBankStudents.map(
                                                    (s) => s.id
                                                  ),
                                                })
                                              }
                                              className="px-2 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 text-indigo-800 border border-indigo-200 rounded cursor-pointer"
                                            >
                                              Todos
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleStageIndicatorEdit(item, {
                                                  estudianteIds: [],
                                                })
                                              }
                                              className="px-2 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded cursor-pointer"
                                            >
                                              Ninguno
                                            </button>
                                          </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-40 overflow-y-auto pr-1">
                                          {activeBankStudents
                                            .filter((st) => {
                                              const q = assignIndStudentSearch
                                                .trim()
                                                .toLowerCase();
                                              if (!q) return true;
                                              return `${st.nombres} ${st.apellidos} ${st.cedulaEscolar}`
                                                .toLowerCase()
                                                .includes(q);
                                            })
                                            .map((st) => {
                                              const checked =
                                                validSelectedInGrade.includes(st.id);
                                              return (
                                                <label
                                                  key={st.id}
                                                  className={`flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-md border cursor-pointer transition-colors ${
                                                    checked
                                                      ? 'bg-white border-indigo-500 text-indigo-950 font-medium'
                                                      : 'bg-white/80 border-slate-200 text-slate-600 hover:border-slate-300'
                                                  }`}
                                                >
                                                  <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => {
                                                      const nextIds = checked
                                                        ? validSelectedInGrade.filter(
                                                            (id) => id !== st.id
                                                          )
                                                        : [
                                                            ...validSelectedInGrade,
                                                            st.id,
                                                          ];
                                                      handleStageIndicatorEdit(item, {
                                                        estudianteIds: nextIds,
                                                      });
                                                    }}
                                                    className="w-3.5 h-3.5 rounded border-slate-300 text-indigo-700 focus:ring-indigo-500 shrink-0 cursor-pointer"
                                                  />
                                                  <span className="truncate">
                                                    {st.nombres} {st.apellidos}
                                                  </span>
                                                </label>
                                              );
                                            })}
                                        </div>
                                      </>
                                    )}
                                  </div>
                                )}

                                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-indigo-200/70">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleDiscardIndicatorEdit(item.id);
                                      setExpandedAssignIndId(null);
                                    }}
                                    className="px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-md cursor-pointer"
                                  >
                                    Cerrar
                                  </button>
                                  {isDirty && (
                                    <button
                                      type="button"
                                      disabled={isSavingThis || !currentDesc.trim()}
                                      onClick={async () => {
                                        await handleCommitIndicatorEdit(item);
                                        setExpandedAssignIndId(null);
                                      }}
                                      className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer disabled:opacity-50"
                                    >
                                      <Save className="w-3 h-3" />
                                      <span>
                                        {isSavingThis ? 'Guardando...' : 'Guardar asignación'}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}

                            {canEditMultiGrades && (isDirty || isGradesExpanded) && (
                              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[11px] font-semibold text-slate-700">
                                      ¿En qué grados aplicar esta edición?
                                    </span>
                                    <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 gap-0.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setEditScopeForIndicator(item, (prev) => ({
                                            ...prev,
                                            mode: 'single',
                                            targetGrades: [activeBankGrado],
                                          }))
                                        }
                                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                                          !isMultiGradeEdit
                                            ? 'bg-blue-700 text-white'
                                            : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                      >
                                        Solo {activeBankGrado}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setEditScopeForIndicator(item, (prev) => ({
                                            ...prev,
                                            mode: 'multi',
                                            targetGrades:
                                              prev.mode === 'multi' &&
                                              prev.targetGrades.length > 0
                                                ? prev.targetGrades
                                                : matchingGrades.length > 0
                                                  ? matchingGrades
                                                  : [activeBankGrado],
                                          }))
                                        }
                                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                                          isMultiGradeEdit
                                            ? 'bg-blue-700 text-white'
                                            : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                      >
                                        Varios grados
                                        {matchingGrades.length > 1
                                          ? ` (existe en ${matchingGrades.length})`
                                          : ''}
                                      </button>
                                    </div>
                                  </div>

                                  {isGradesExpanded && !isDirty && (
                                    <button
                                      type="button"
                                      onClick={() => setExpandedGradesIndId(null)}
                                      className="px-2 py-0.5 text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                                    >
                                      Cerrar
                                    </button>
                                  )}
                                </div>

                                {isMultiGradeEdit && (
                                  <div className="space-y-2 pt-2 border-t border-slate-200/80">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="text-[11px] text-slate-600 font-medium">
                                        Marca los grados a editar ({selectedEditGrades.length} seleccionados):
                                      </span>
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        {matchingGrades.length > 0 && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setEditScopeForIndicator(item, (prev) => ({
                                                ...prev,
                                                mode: 'multi',
                                                targetGrades: [...matchingGrades],
                                              }))
                                            }
                                            className="px-2 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 text-emerald-800 border border-emerald-200 rounded cursor-pointer"
                                          >
                                            Donde ya existe ({matchingGrades.length})
                                          </button>
                                        )}
                                        {canViewAllGrades && (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setEditScopeForIndicator(item, (prev) => ({
                                                  ...prev,
                                                  mode: 'multi',
                                                  targetGrades: [...INICIAL_NIVELES],
                                                }))
                                              }
                                              className="px-2 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded cursor-pointer"
                                            >
                                              Solo Inicial
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setEditScopeForIndicator(item, (prev) => ({
                                                  ...prev,
                                                  mode: 'multi',
                                                  targetGrades: availableGradosForUser.filter(
                                                    (g) => !isInicialNivel(g)
                                                  ),
                                                }))
                                              }
                                              className="px-2 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded cursor-pointer"
                                            >
                                              Solo Primaria
                                            </button>
                                          </>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setEditScopeForIndicator(item, (prev) => ({
                                              ...prev,
                                              mode: 'multi',
                                              targetGrades: [...availableGradosForUser],
                                            }))
                                          }
                                          className="px-2 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 text-blue-800 border border-blue-200 rounded cursor-pointer"
                                        >
                                          Todos
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setEditScopeForIndicator(item, (prev) => ({
                                              ...prev,
                                              mode: 'multi',
                                              targetGrades: [],
                                            }))
                                          }
                                          className="px-2 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-500 border border-slate-200 rounded cursor-pointer"
                                        >
                                          Limpiar
                                        </button>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap gap-1.5">
                                      {availableGradosForUser.map((g) => {
                                        const checked = selectedEditGrades.includes(g);
                                        const existsInGrade = matchingSet.has(g);
                                        return (
                                          <button
                                            key={g}
                                            type="button"
                                            aria-pressed={checked}
                                            title={
                                              existsInGrade
                                                ? 'Este indicador ya existe en este grado'
                                                : 'Aún no existe en este grado'
                                            }
                                            onClick={() =>
                                              setEditScopeForIndicator(item, (prev) => ({
                                                ...prev,
                                                mode: 'multi',
                                                targetGrades: prev.targetGrades.includes(g)
                                                  ? prev.targetGrades.filter((itemG) => itemG !== g)
                                                  : [...prev.targetGrades, g],
                                              }))
                                            }
                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                                              checked
                                                ? 'bg-blue-700 text-white border-blue-700 shadow-2xs'
                                                : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                                            }`}
                                          >
                                            <span
                                              className={`w-3.5 h-3.5 rounded-xs border flex items-center justify-center ${
                                                checked
                                                  ? 'bg-white text-blue-700 border-white'
                                                  : 'border-slate-300 bg-white'
                                              }`}
                                            >
                                              {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                            </span>
                                            <span>{g}</span>
                                            {existsInGrade && (
                                              <span
                                                className={`w-1.5 h-1.5 rounded-full ${
                                                  checked ? 'bg-emerald-300' : 'bg-emerald-500'
                                                }`}
                                              />
                                            )}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    {missingTargetGrades.length > 0 && (
                                      <label className="flex items-start gap-2 text-[11px] text-slate-700 bg-white border border-slate-200 rounded-md px-2.5 py-1.5 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={editScopeConfig.createIfMissing}
                                          onChange={(e) =>
                                            setEditScopeForIndicator(item, (prev) => ({
                                              ...prev,
                                              createIfMissing: e.target.checked,
                                            }))
                                          }
                                          className="mt-0.5 w-3.5 h-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-500 shrink-0 cursor-pointer"
                                        />
                                        <span>
                                          En{' '}
                                          <strong>
                                            {missingTargetGrades.join(', ')}
                                          </strong>{' '}
                                          este indicador aún no existe: crearlo también ahí al guardar.
                                        </span>
                                      </label>
                                    )}

                                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                                      <span>
                                        {selectedEditGrades.length === 0
                                          ? 'Selecciona al menos un grado.'
                                          : missingTargetGrades.length > 0 &&
                                              editScopeConfig.createIfMissing
                                            ? `Se actualizará en ${existingTargetGrades.length} grado(s) y se agregará en ${missingTargetGrades.length} grado(s) nuevo(s).`
                                            : `Se actualizará en ${existingTargetGrades.length} grado(s) donde existe, conservando las evaluaciones existentes.`}
                                      </span>
                                      {draft &&
                                        !areStudentScopesEqual(
                                          draft.estudianteIds,
                                          item.estudianteIds
                                        ) && (
                                          <span className="text-indigo-700 font-medium">
                                            La asignación de alumnos aplica solo a {activeBankGrado}.
                                          </span>
                                        )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] font-medium text-slate-600">
                                  Viñeta al marcar literal:
                                </span>
                                <div className={isReadOnlyLapso ? 'pointer-events-none opacity-55' : ''}>
                                  <IndicadorVinetaSelector
                                    size="sm"
                                    value={currentVineta}
                                    onChange={(vineta) => {
                                      if (isReadOnlyLapso) return;
                                      if (isDirty || isMultiGradeEdit || isGradesExpanded) {
                                        handleStageIndicatorEdit(item, { vineta });
                                      } else {
                                        void handleCommitIndicatorEdit(item, { vineta });
                                      }
                                    }}
                                    ariaLabel={`Viñeta del indicador ${origIdx + 1}`}
                                  />
                                </div>
                              </div>

                              {scopeInfo.namesPreview && (
                                <span className="text-[11px] text-slate-500 truncate max-w-md">
                                  Alumnos: {scopeInfo.namesPreview}
                                </span>
                              )}

                              {rowFeedback?.type === 'error' && (
                                <span className="text-[11px] font-medium text-red-700">
                                  {rowFeedback.text}
                                </span>
                              )}
                            </div>

                            {(onSaveIndicatorSupervisorReview ||
                              Boolean(item.revisionSupervisor?.recomendacion?.trim())) && (
                              <IndicatorSupervisorReviewBox
                                indicatorId={item.id}
                                indicatorText={item.descripcion}
                                revision={item.revisionSupervisor}
                                sessionRole={session.role}
                                isReadOnly={isReadOnlyLapso}
                                onSaveSupervisorReview={
                                  onSaveIndicatorSupervisorReview
                                    ? (revision) =>
                                        void onSaveIndicatorSupervisorReview({
                                          scope: activeExtraMateria ? 'extra' : 'grade',
                                          grado: activeBankGrado,
                                          indicatorId: item.id,
                                          materia: activeExtraMateria ?? undefined,
                                          revision,
                                        })
                                    : undefined
                                }
                                onUseCorrectionAsIndicator={
                                  onUseCorrectionAsIndicator && !isSupervisor
                                    ? (correctedText) =>
                                        void onUseCorrectionAsIndicator({
                                          scope: activeExtraMateria ? 'extra' : 'grade',
                                          grado: activeBankGrado,
                                          indicatorId: item.id,
                                          materia: activeExtraMateria ?? undefined,
                                          correctedText,
                                        })
                                    : undefined
                                }
                                onAcceptRecommendation={
                                  onAcceptIndicatorRecommendation &&
                                  !isSupervisor &&
                                  !isAdmin
                                    ? () =>
                                        void onAcceptIndicatorRecommendation({
                                          scope: activeExtraMateria ? 'extra' : 'grade',
                                          grado: activeBankGrado,
                                          indicatorId: item.id,
                                          materia: activeExtraMateria ?? undefined,
                                        })
                                    : undefined
                                }
                              />
                            )}

                            <AdminAuditInfo
                              isAdmin={isAdmin}
                              audit={
                                item.actualizadoPor ??
                                auditoriaActualizaciones?.indicadoresBanco?.[
                                  item.id
                                ]
                              }
                              label="Última actualización del indicador"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      ) : isAdmin && activeSection === 'plantel_maestras' ? (
        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          <div className="max-w-5xl mx-auto flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-base font-bold text-slate-900">Perfiles</h1>
                <p className="text-xs text-slate-500">
                  Configuración del plantel, dirección, {isSuperAdmin ? 'administradores, ' : ''}maestras por grado, profesores de extraacadémicas y supervisores.
                </p>
              </div>
            </div>

            {/* Datos generales del plantel (Directora compartida) */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Dirección General del Plantel
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Este nombre y cargo se aplican automáticamente en las boletas de todos los grados.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <label className="md:col-span-5 block space-y-1">
                    <span className="text-xs font-medium text-slate-700">
                      Nombre del plantel
                    </span>
                    <input
                      type="text"
                      value={plantel.nombrePlantel}
                      onChange={(e) =>
                        onUpdatePlantel({ nombrePlantel: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </label>

                  <label className="md:col-span-2 block space-y-1">
                    <span className="text-xs font-medium text-slate-700">
                      Código DEA
                    </span>
                    <input
                      type="text"
                      value={plantel.codigoPlantel ?? ''}
                      onChange={(e) =>
                        onUpdatePlantel({ codigoPlantel: e.target.value })
                      }
                      placeholder="PD-00130705"
                      className="w-full px-3 py-2 text-xs font-mono-code border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </label>

                  <label className="md:col-span-5 block space-y-1">
                    <span className="text-xs font-medium text-slate-700">
                      Nombre y título de la Directora
                    </span>
                    <input
                      type="text"
                      value={plantel.nombreDirectora}
                      onChange={(e) =>
                        onUpdatePlantel({ nombreDirectora: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <label className="md:col-span-6 lg:col-span-4 block space-y-1 min-w-0">
                    <span className="text-xs font-medium text-slate-700">Cargo</span>
                    <input
                      type="text"
                      value={plantel.cargoDirectora}
                      onChange={(e) =>
                        onUpdatePlantel({ cargoDirectora: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </label>

                  <label className="md:col-span-6 lg:col-span-4 block space-y-1 min-w-0">
                    <span className="text-xs font-medium text-slate-700">
                      Lapso y año escolar
                    </span>
                    <input
                      type="text"
                      value={plantel.anioEscolar}
                      onChange={(e) =>
                        onUpdatePlantel({ anioEscolar: e.target.value })
                      }
                      placeholder="1er LAPSO, AÑO ESCOLAR 2025-2026"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </label>

                  <div className="md:col-span-12 lg:col-span-4">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdatePlantel({ updatedAt: new Date().toISOString() });
                        setPlantelSaved(true);
                        setTimeout(() => setPlantelSaved(false), 1800);
                      }}
                      className="w-full flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer text-center"
                    >
                      {plantelSaved ? (
                        <>
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          <span>Datos actualizados</span>
                        </>
                      ) : (
                        <span>Aplicar a todas las boletas</span>
                      )}
                    </button>
                  </div>
                </div>

                <AdminAuditInfo
                  isAdmin={isAdmin}
                  audit={auditoriaActualizaciones?.plantel}
                  label="Última actualización del plantel"
                />

                {/* Usuario de acceso del Superadministrador (solo visible para Superadministrador) */}
                {isSuperAdmin && (onSaveAdminUsername || onVerifyAdminInDb) && (
                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold text-slate-900">
                          Usuario de acceso del Superadministrador
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Define con qué usuario inicias sesión como Superadministrador (acceso total incluyendo Supabase e Instrumentos). Se almacena en{' '}
                          <span className="font-mono-code text-slate-700">
                            configuracion_plantel.usuario_admin
                          </span>
                          .
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-end gap-2">
                      <label className="flex-1 min-w-[200px] max-w-xs block space-y-1">
                        <span className="text-[11px] font-medium text-slate-700">
                          Usuario superadministrador actual
                        </span>
                        <div className="relative">
                          <input
                            type={showAdminUsuario ? 'text' : 'password'}
                            value={adminUserInput}
                            onChange={(e) => {
                              setAdminUserInput(e.target.value);
                              if (adminUserFeedback) setAdminUserFeedback(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleSaveAdminUserForm();
                              }
                            }}
                            autoComplete="off"
                            placeholder="*********"
                            className="w-full pl-3 pr-9 py-2 text-xs font-mono-code border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAdminUsuario((v) => !v)}
                            aria-label={
                              showAdminUsuario
                                ? 'Ocultar usuario administrador'
                                : 'Mostrar usuario administrador'
                            }
                            title={
                              showAdminUsuario
                                ? 'Ocultar usuario'
                                : 'Ver usuario'
                            }
                            className="absolute inset-y-0 right-0 flex items-center px-2.5 text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            {showAdminUsuario ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </label>

                      {onSaveAdminUsername && (
                        <button
                          type="button"
                          disabled={adminUserSaving || adminUserVerifying}
                          onClick={() => void handleSaveAdminUserForm()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-lg cursor-pointer disabled:opacity-50"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>
                            {adminUserSaving ? 'Guardando...' : 'Guardar usuario admin'}
                          </span>
                        </button>
                      )}

                      {onVerifyAdminInDb && (
                        <button
                          type="button"
                          disabled={adminUserSaving || adminUserVerifying}
                          onClick={() => void handleVerifyAdminUserInDb()}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${adminUserVerifying ? 'animate-spin' : ''}`}
                          />
                          <span>
                            {adminUserVerifying ? 'Verificando...' : 'Verificar en BD'}
                          </span>
                        </button>
                      )}
                    </div>

                    {showAdminUsuario &&
                      adminUserInput.trim() &&
                      normalizeAdminUsername(adminUserInput) !== adminUserInput.trim() && (
                        <p className="text-[11px] text-slate-500">
                          Se guardará normalizado como:{' '}
                          <strong className="font-mono-code text-slate-800">
                            {normalizeAdminUsername(adminUserInput) || '—'}
                          </strong>
                        </p>
                      )}

                    {adminUserFeedback && (
                      <div
                        className={`p-3 rounded-lg border text-xs space-y-2 ${
                          adminUserFeedback.type === 'ok'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                            : adminUserFeedback.type === 'warn'
                              ? 'bg-amber-50 border-amber-200 text-amber-950'
                              : 'bg-red-50 border-red-200 text-red-950'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {adminUserFeedback.type === 'ok' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                adminUserFeedback.type === 'warn'
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                              }`}
                            />
                          )}
                          <span>{adminUserFeedback.text}</span>
                        </div>

                        {adminUserFeedback.missingColumn && (
                          <div className="space-y-2 pl-6">
                            <p className="text-[11px] text-red-900">
                              Ejecuta esta consulta en el <strong>SQL Editor</strong> de Supabase para crear la columna y luego vuelve a verificar:
                            </p>
                            <pre className="p-2.5 rounded-md bg-slate-950 text-slate-100 text-[11px] font-mono-code overflow-x-auto whitespace-pre">
                              <code>{SUPABASE_MIGRATION_ADMIN_USER_SQL}</code>
                            </pre>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await navigator.clipboard.writeText(
                                      SUPABASE_MIGRATION_ADMIN_USER_SQL
                                    );
                                    setCopiedAdminSql(true);
                                    setTimeout(() => setCopiedAdminSql(false), 2200);
                                  } catch {
                                    // Clipboard fallback
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold bg-white border border-red-300 rounded text-red-900 hover:bg-red-100 cursor-pointer"
                              >
                                {copiedAdminSql ? (
                                  <Check className="w-3 h-3 text-emerald-700" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>
                                  {copiedAdminSql ? 'SQL copiado' : 'Copiar SQL'}
                                </span>
                              </button>
                              {onSaveAdminUsername && (
                                <button
                                  type="button"
                                  disabled={adminUserSaving || adminUserVerifying}
                                  onClick={() => void handleSaveAdminUserForm()}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-white bg-green-700 hover:bg-green-800 rounded cursor-pointer disabled:opacity-50"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  <span>Guardar y verificar nuevamente</span>
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Gestión de maestras por grado */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-700" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Maestras asignadas por grado ({maestras.length})
                  </h2>
                </div>
                {onVerifyAndRepairTeachersInDb && (
                  <button
                    type="button"
                    disabled={dbRepairBusy}
                    onClick={handleRunTeacherDbAuditRepair}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${dbRepairBusy ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {dbRepairBusy
                        ? 'Verificando BBDD...'
                        : 'Verificar accesos en BBDD'}
                    </span>
                  </button>
                )}
              </div>

              {/* Auditoría automática de accesos de maestras en la BBDD */}
              <div
                className={`rounded-lg border p-3 text-xs space-y-2 ${
                  teacherDbAudit.hasIssues
                    ? 'bg-amber-50/80 border-amber-300 text-amber-950'
                    : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold">
                    {teacherDbAudit.hasIssues ? (
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    )}
                    <span>
                      {teacherDbAudit.hasIssues
                        ? 'Se detectaron maestras o grados sin acceso activo completo en la BBDD'
                        : `Acceso verificado: ${teacherDbAudit.validActiveCount} maestra(s) con usuario activo válido`}
                    </span>
                  </div>
                </div>

                {teacherDbAudit.hasIssues && (
                  <ul className="space-y-1 text-[11px] text-amber-900 pl-6 list-disc">
                    {teacherDbAudit.maestrasWithoutUser.length > 0 && (
                      <li>
                        {teacherDbAudit.maestrasWithoutUser.length} maestra(s) sin usuario asignado:{' '}
                        <strong>
                          {teacherDbAudit.maestrasWithoutUser
                            .map((m) => `${m.nombre} (${m.grado})`)
                            .join(', ')}
                        </strong>
                      </li>
                    )}
                    {teacherDbAudit.maestrasWithDuplicateOrReservedUser.length > 0 && (
                      <li>
                        Usuario repetido o reservado en:{' '}
                        <strong>
                          {teacherDbAudit.maestrasWithDuplicateOrReservedUser
                            .map((m) => `${m.nombre} [${m.usuario}]`)
                            .join(', ')}
                        </strong>
                      </li>
                    )}
                    {teacherDbAudit.inactiveMaestras.length > 0 && (
                      <li>
                        Cuentas inactivas sin acceso:{' '}
                        <strong>
                          {teacherDbAudit.inactiveMaestras
                            .map((m) => `${m.nombre} (${m.usuario || 'sin usuario'})`)
                            .join(', ')}
                        </strong>
                      </li>
                    )}
                    {teacherDbAudit.boletaTeachersWithoutAccount.length > 0 && (
                      <li>
                        Docentes en boletas/grados sin cuenta de usuario registrada:{' '}
                        <strong>
                          {teacherDbAudit.boletaTeachersWithoutAccount
                            .map(
                              (b) =>
                                `${b.docenteNombre} (${isInicialNivel(b.grado) ? 'Educación Inicial' : b.grado})`
                            )
                            .join(', ')}
                        </strong>
                      </li>
                    )}
                  </ul>
                )}

                {teacherDbAudit.hasIssues && onVerifyAndRepairTeachersInDb && (
                  <div className="pt-1">
                    <button
                      type="button"
                      disabled={dbRepairBusy}
                      onClick={handleRunTeacherDbAuditRepair}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-md cursor-pointer disabled:opacity-50"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      <span>Crear usuarios faltantes y reparar accesos en BBDD</span>
                    </button>
                  </div>
                )}
              </div>

              {dbAuditFeedback && (
                <div
                  className={`p-2.5 rounded-lg border text-xs ${
                    dbAuditFeedback.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {dbAuditFeedback.text}
                </div>
              )}

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {maestras.map((m) => {
                  const mGrados = getMaestraGrados(m);
                  const isInicialShared =
                    mGrados.length > 1 && mGrados.every((g) => isInicialNivel(g));
                  const draftNombre = editingNombreById[m.id] ?? m.nombre;
                  const nombreDirty =
                    draftNombre.trim() !== '' &&
                    draftNombre.trim() !== m.nombre.trim();
                  const draftUsuario = editingUsuarioById[m.id] ?? m.usuario;
                  const userDirty =
                    normalizeTeacherUsername(draftUsuario) !==
                    normalizeTeacherUsername(m.usuario);
                  const userCheck = validateTeacherUsername(
                    m.usuario,
                    maestras,
                    m.id,
                    currentAdminUsuario,
                    profesoresExtraacademica,
                    supervisores,
                    administradores
                  );
                  const hasValidAccess = m.activa && userCheck.valid;
                  const rowFb = rowUserFeedback[m.id];

                  return (
                    <div
                      key={m.id}
                      className="p-3 space-y-2 bg-white"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex-1 min-w-[200px]">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={draftNombre}
                              onChange={(e) =>
                                setEditingNombreById((prev) => ({
                                  ...prev,
                                  [m.id]: e.target.value,
                                }))
                              }
                              onBlur={() => {
                                if (nombreDirty) {
                                  void handleSaveExistingTeacherNombre(m);
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleSaveExistingTeacherNombre(m);
                                } else if (e.key === 'Escape') {
                                  setEditingNombreById((prev) => {
                                    const next = { ...prev };
                                    delete next[m.id];
                                    return next;
                                  });
                                }
                              }}
                              aria-label={`Nombre de maestra ${m.nombre}`}
                              className="text-xs font-semibold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-blue-600 focus:outline-none w-full"
                            />
                            {nombreDirty && (
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() =>
                                  void handleSaveExistingTeacherNombre(m)
                                }
                                className="px-2 py-0.5 text-[11px] font-semibold text-white bg-green-700 hover:bg-green-800 rounded shrink-0 cursor-pointer"
                              >
                                Guardar nombre
                              </button>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                            <span className={isInicialShared ? 'text-blue-700 font-medium' : ''}>
                              {isInicialShared
                                ? 'Compartida: 1er, 2do y 3er Nivel (Inicial)'
                                : m.grado}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                hasValidAccess
                                  ? 'text-emerald-700 font-medium'
                                  : 'text-amber-700 font-semibold'
                              }
                            >
                              {hasValidAccess
                                ? 'Acceso docente habilitado'
                                : !m.activa
                                  ? 'Sin acceso (cuenta inactiva)'
                                  : 'Sin usuario válido'}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={m.grado}
                            onChange={(e) => {
                              const nextGrado = e.target.value as GradoEscolar;
                              const resolvedName = draftNombre.trim() || m.nombre;
                              void onSaveMaestra({
                                ...m,
                                nombre: resolvedName,
                                grado: nextGrado,
                                grados: isInicialNivel(nextGrado)
                                  ? [...INICIAL_NIVELES]
                                  : [nextGrado],
                              });
                            }}
                            className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-white cursor-pointer"
                          >
                            {GRADOS_ESCOLARES.map((g) => (
                              <option key={g} value={g}>
                                {g}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => {
                              const resolvedName = draftNombre.trim() || m.nombre;
                              void onSaveMaestra({
                                ...m,
                                nombre: resolvedName,
                                activa: !m.activa,
                              });
                            }}
                            className={`px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer ${
                              m.activa
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : 'bg-slate-100 border-slate-200 text-slate-500'
                            }`}
                          >
                            {m.activa ? 'Activa' : 'Inactiva'}
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeleteMaestra(m.id)}
                            title="Eliminar maestra"
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                          <span className="font-medium shrink-0">Usuario:</span>
                          <input
                            type="text"
                            value={draftUsuario}
                            onChange={(e) =>
                              setEditingUsuarioById((prev) => ({
                                ...prev,
                                [m.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleSaveExistingTeacherUsuario(m);
                              }
                            }}
                            placeholder="usuario"
                            className="w-40 px-2 py-1 text-xs font-mono-code bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-blue-600"
                          />
                        </label>
                        {userDirty && (
                          <button
                            type="button"
                            onClick={() => void handleSaveExistingTeacherUsuario(m)}
                            className="px-2.5 py-1 text-[11px] font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer"
                          >
                            Guardar usuario
                          </button>
                        )}
                        {rowFb && (
                          <span
                            className={`text-[11px] font-medium ${
                              rowFb.type === 'ok'
                                ? 'text-emerald-700'
                                : 'text-red-600'
                            }`}
                          >
                            {rowFb.text}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Registrar nueva maestra con creación obligatoria de usuario */}
              <form
                onSubmit={handleAddTeacher}
                className="pt-3 border-t border-slate-100 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5 text-blue-700" />
                    <span>Registrar nueva maestra y crear su usuario de acceso</span>
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                  <label className="md:col-span-5 min-w-0 space-y-1">
                    <span className="block text-[11px] font-medium text-slate-700">
                      Nombre completo
                    </span>
                    <input
                      type="text"
                      value={newMaestraNombre}
                      onChange={(e) => {
                        const nextName = e.target.value;
                        setNewMaestraNombre(nextName);
                        if (!newMaestraUsuarioTouched) {
                          setNewMaestraUsuario(
                            nextName.trim()
                              ? suggestUniqueTeacherUsername(
                                  nextName,
                                  newMaestraGrado,
                                  maestras,
                                  undefined,
                                  currentAdminUsuario,
                                  profesoresExtraacademica,
                                  supervisores,
                                  administradores
                                )
                              : ''
                          );
                        }
                        if (teacherFormFeedback) setTeacherFormFeedback(null);
                      }}
                      placeholder="Ej. María Pérez"
                      className="w-full min-w-0 px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                    />
                  </label>

                  <label className="md:col-span-3 min-w-0 space-y-1">
                    <span className="block text-[11px] font-medium text-slate-700">
                      Grado / Nivel
                    </span>
                    <select
                      value={newMaestraGrado}
                      onChange={(e) => {
                        const nextGrado = e.target.value as GradoEscolar;
                        setNewMaestraGrado(nextGrado);
                        if (!newMaestraUsuarioTouched && newMaestraNombre.trim()) {
                          setNewMaestraUsuario(
                            suggestUniqueTeacherUsername(
                              newMaestraNombre,
                              nextGrado,
                              maestras,
                              undefined,
                              currentAdminUsuario,
                              profesoresExtraacademica,
                              supervisores,
                              administradores
                            )
                          );
                        }
                      }}
                      className="w-full min-w-0 px-2 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                    >
                      {GRADOS_ESCOLARES.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="md:col-span-4 min-w-0 space-y-1">
                    <span className="block text-[11px] font-medium text-slate-700">
                      Usuario de acceso
                    </span>
                    <div className="flex flex-wrap sm:flex-nowrap gap-1.5">
                      <input
                        type="text"
                        value={newMaestraUsuario}
                        onChange={(e) => {
                          setNewMaestraUsuarioTouched(true);
                          setNewMaestraUsuario(e.target.value);
                          if (teacherFormFeedback) setTeacherFormFeedback(null);
                        }}
                        placeholder="ej. maria.perez"
                        className="w-full min-w-0 flex-1 px-2.5 py-1.5 text-xs font-mono-code border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                      />
                      <button
                        type="submit"
                        className="w-full sm:w-auto px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        Registrar
                      </button>
                    </div>
                  </label>
                </div>

                {newMaestraUsuario.trim() && (
                  <p className="text-[11px] text-slate-500">
                    Usuario normalizado para iniciar sesión:{' '}
                    <strong className="font-mono-code text-slate-800">
                      {normalizeTeacherUsername(newMaestraUsuario) || '—'}
                    </strong>
                  </p>
                )}

                {isInicialNivel(newMaestraGrado) && (
                  <p className="text-[11px] text-blue-700">
                    Nota: Al elegir Educación Inicial, esta maestra quedará compartida automáticamente para 1er, 2do y 3er Nivel.
                  </p>
                )}

                {teacherFormFeedback && (
                  <div
                    className={`p-2.5 rounded-lg border text-xs ${
                      teacherFormFeedback.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-red-50 border-red-200 text-red-900'
                    }`}
                  >
                    {teacherFormFeedback.text}
                  </div>
                )}
              </form>
            </div>

            {onSaveProfesorExtra && (
              <div className="lg:col-span-12 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Users className="w-4 h-4 text-indigo-700 shrink-0" />
                      <span>
                        Profesores de Extraacadémicas (Robótica, Inglés y Música)
                      </span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Registran sus propios indicadores y estimaciones por grado para su área. No visualizan ni editan la boleta oficial, pero las maestras ven sus estimaciones.
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {profesoresExtraacademica.length} registrado
                    {profesoresExtraacademica.length === 1 ? '' : 's'}
                  </span>
                </div>

                {profesoresExtraacademica.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-500 text-center">
                    Aún no hay profesores de extraacadémica registrados. Agrega uno en el formulario inferior.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                    {profesoresExtraacademica.map((p) => {
                      const draftUsuario = editingExtraUsuarioById[p.id] ?? p.usuario;
                      const userDirty =
                        normalizeTeacherUsername(draftUsuario) !==
                        normalizeTeacherUsername(p.usuario);
                      const userCheck = validateExtraTeacherUsername(
                        p.usuario,
                        profesoresExtraacademica,
                        maestras,
                        p.id,
                        currentAdminUsuario,
                        supervisores,
                        administradores
                      );
                      const hasValidAccess = p.activa && userCheck.valid;
                      const rowFb = extraRowFeedback[p.id];

                      return (
                        <div key={p.id} className="p-3 space-y-2 bg-white">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex-1 min-w-[180px]">
                              <input
                                type="text"
                                value={p.nombre}
                                onChange={(e) =>
                                  void onSaveProfesorExtra({
                                    ...p,
                                    nombre: e.target.value,
                                  })
                                }
                                className="text-xs font-semibold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-indigo-600 focus:outline-none w-full"
                              />
                              <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                                <span className="text-indigo-700 font-medium">
                                  {p.materia} · Todos los grados
                                </span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    hasValidAccess
                                      ? 'text-emerald-700 font-medium'
                                      : 'text-amber-700 font-semibold'
                                  }
                                >
                                  {hasValidAccess
                                    ? 'Acceso extraacadémico habilitado'
                                    : !p.activa
                                      ? 'Sin acceso (cuenta inactiva)'
                                      : 'Sin usuario válido'}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                value={p.materia}
                                onChange={(e) =>
                                  void onSaveProfesorExtra({
                                    ...p,
                                    materia: e.target.value as MateriaExtraacademica,
                                  })
                                }
                                aria-label="Área extraacadémica"
                                className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-white cursor-pointer"
                              >
                                {MATERIAS_EXTRAACADEMICAS.map((mat) => (
                                  <option key={mat} value={mat}>
                                    {mat}
                                  </option>
                                ))}
                              </select>

                              <button
                                type="button"
                                onClick={() =>
                                  void onSaveProfesorExtra({
                                    ...p,
                                    activa: !p.activa,
                                  })
                                }
                                className={`px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer whitespace-nowrap ${
                                  p.activa
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                    : 'bg-slate-100 border-slate-200 text-slate-500'
                                }`}
                              >
                                {p.activa ? 'Activa' : 'Inactiva'}
                              </button>

                              {onDeleteProfesorExtra && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteProfesorExtra(p.id)}
                                  title="Eliminar profesor de extraacadémica"
                                  aria-label={`Eliminar a ${p.nombre}`}
                                  className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                              <span className="font-medium shrink-0">Usuario:</span>
                              <input
                                type="text"
                                value={draftUsuario}
                                onChange={(e) =>
                                  setEditingExtraUsuarioById((prev) => ({
                                    ...prev,
                                    [p.id]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void handleSaveExistingExtraUsuario(p);
                                  }
                                }}
                                placeholder="usuario"
                                className="w-40 px-2 py-1 text-xs font-mono-code bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-indigo-600"
                              />
                            </label>
                            {userDirty && (
                              <button
                                type="button"
                                onClick={() => void handleSaveExistingExtraUsuario(p)}
                                className="px-2.5 py-1 text-[11px] font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer whitespace-nowrap"
                              >
                                Guardar usuario
                              </button>
                            )}
                            {rowFb && (
                              <span
                                className={`text-[11px] font-medium ${
                                  rowFb.type === 'ok'
                                    ? 'text-emerald-700'
                                    : 'text-red-600'
                                }`}
                              >
                                {rowFb.text}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <form
                  onSubmit={handleAddProfesorExtra}
                  className="pt-3 border-t border-slate-100 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5 text-indigo-700" />
                      <span>
                        Registrar profesor de extraacadémica y crear su usuario de acceso
                      </span>
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                    <label className="md:col-span-5 space-y-1 min-w-0">
                      <span className="block text-[11px] font-medium text-slate-700">
                        Nombre completo
                      </span>
                      <input
                        type="text"
                        value={newExtraNombre}
                        onChange={(e) => {
                          const nextName = e.target.value;
                          setNewExtraNombre(nextName);
                          if (!newExtraUsuarioTouched) {
                            setNewExtraUsuario(
                              nextName.trim()
                                ? suggestUniqueExtraTeacherUsername(
                                    nextName,
                                    newExtraMateria,
                                    profesoresExtraacademica,
                                    maestras,
                                    undefined,
                                    currentAdminUsuario,
                                    supervisores,
                                    administradores
                                  )
                                : ''
                            );
                          }
                          if (extraFormFeedback) setExtraFormFeedback(null);
                        }}
                        placeholder="Ej. Carlos Mendoza"
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-indigo-600"
                      />
                    </label>

                    <label className="md:col-span-3 space-y-1 min-w-0">
                      <span className="block text-[11px] font-medium text-slate-700">
                        Extraacadémica
                      </span>
                      <select
                        value={newExtraMateria}
                        onChange={(e) => {
                          const nextMat = e.target.value as MateriaExtraacademica;
                          setNewExtraMateria(nextMat);
                          if (!newExtraUsuarioTouched && newExtraNombre.trim()) {
                            setNewExtraUsuario(
                              suggestUniqueExtraTeacherUsername(
                                newExtraNombre,
                                nextMat,
                                profesoresExtraacademica,
                                maestras,
                                undefined,
                                currentAdminUsuario,
                                supervisores,
                                administradores
                              )
                            );
                          }
                        }}
                        className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                      >
                        {MATERIAS_EXTRAACADEMICAS.map((mat) => (
                          <option key={mat} value={mat}>
                            {mat}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="md:col-span-4 space-y-1 min-w-0">
                      <span className="block text-[11px] font-medium text-slate-700">
                        Usuario de acceso
                      </span>
                      <div className="flex flex-wrap sm:flex-nowrap gap-1.5">
                        <input
                          type="text"
                          value={newExtraUsuario}
                          onChange={(e) => {
                            setNewExtraUsuarioTouched(true);
                            setNewExtraUsuario(e.target.value);
                            if (extraFormFeedback) setExtraFormFeedback(null);
                          }}
                          placeholder="ej. carlos.mendoza"
                          className="w-full min-w-0 px-2.5 py-1.5 text-xs font-mono-code border border-slate-200 rounded-md focus:outline-none focus:border-indigo-600"
                        />
                        <button
                          type="submit"
                          className="w-full sm:w-auto px-3 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-md cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          Registrar
                        </button>
                      </div>
                    </label>
                  </div>

                  {newExtraUsuario.trim() && (
                    <p className="text-[11px] text-slate-500">
                      Usuario normalizado para iniciar sesión:{' '}
                      <strong className="font-mono-code text-slate-800">
                        {normalizeTeacherUsername(newExtraUsuario) || '—'}
                      </strong>
                    </p>
                  )}

                  {extraFormFeedback && (
                    <div
                      className={`p-2.5 rounded-lg border text-xs ${
                        extraFormFeedback.type === 'ok'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-red-50 border-red-200 text-red-900'
                      }`}
                    >
                      {extraFormFeedback.text}
                    </div>
                  )}
                </form>
              </div>
            )}

            {onSaveSupervisor && (
              <div className="lg:col-span-12 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>
                        Supervisores (Supervisión Académica y Extraacadémica)
                      </span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Pueden revisar las boletas, indicadores y evaluaciones de todas las maestras y extraacadémicas, y editar indicadores, evaluaciones o datos de alumnos previa confirmación. No pueden editar la plantilla ni gestionar usuarios.
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {supervisores.length} registrado
                    {supervisores.length === 1 ? '' : 's'}
                  </span>
                </div>

                {supervisores.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-500 text-center">
                    Aún no hay supervisores registrados. Agrega uno en el formulario inferior.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                    {supervisores.map((s) => {
                      const draftUsuario = editingSupUsuarioById[s.id] ?? s.usuario;
                      const userDirty =
                        normalizeTeacherUsername(draftUsuario) !==
                        normalizeTeacherUsername(s.usuario);
                      const userCheck = validateSupervisorUsername(
                        s.usuario,
                        supervisores,
                        maestras,
                        profesoresExtraacademica,
                        s.id,
                        currentAdminUsuario,
                        administradores
                      );
                      const hasValidAccess = s.activa && userCheck.valid;
                      const rowFb = supRowFeedback[s.id];
                      const confirmingDelete = pendingDeleteSupId === s.id;

                      return (
                        <div key={s.id} className="p-3 space-y-2 bg-white">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex-1 min-w-[180px]">
                              <input
                                type="text"
                                value={s.nombre}
                                onChange={(e) =>
                                  void onSaveSupervisor({
                                    ...s,
                                    nombre: e.target.value,
                                  })
                                }
                                className="text-xs font-semibold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-amber-600 focus:outline-none w-full"
                              />
                              <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                                <span className="text-amber-700 font-medium">
                                  Supervisor · Todos los grados y extraacadémicas
                                </span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    hasValidAccess
                                      ? 'text-emerald-700 font-medium'
                                      : 'text-amber-700 font-semibold'
                                  }
                                >
                                  {hasValidAccess
                                    ? 'Acceso de supervisión habilitado'
                                    : !s.activa
                                      ? 'Sin acceso (cuenta inactiva)'
                                      : 'Sin usuario válido'}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  void onSaveSupervisor({
                                    ...s,
                                    activa: !s.activa,
                                  })
                                }
                                className={`px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer whitespace-nowrap ${
                                  s.activa
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                    : 'bg-slate-100 border-slate-200 text-slate-500'
                                }`}
                              >
                                {s.activa ? 'Activa' : 'Inactiva'}
                              </button>

                              {onDeleteSupervisor &&
                                (confirmingDelete ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteSupervisor(s.id);
                                        setPendingDeleteSupId(null);
                                      }}
                                      className="px-2 py-1 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                                    >
                                      Confirmar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPendingDeleteSupId(null)}
                                      className="px-2 py-1 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteSupId(s.id)}
                                    title="Eliminar supervisor"
                                    aria-label={`Eliminar a ${s.nombre}`}
                                    className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                              <span className="font-medium shrink-0">Usuario:</span>
                              <input
                                type="text"
                                value={draftUsuario}
                                onChange={(e) =>
                                  setEditingSupUsuarioById((prev) => ({
                                    ...prev,
                                    [s.id]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void handleSaveExistingSupUsuario(s);
                                  }
                                }}
                                placeholder="usuario"
                                className="w-40 px-2 py-1 text-xs font-mono-code bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-amber-600"
                              />
                            </label>
                            {userDirty && (
                              <button
                                type="button"
                                onClick={() => void handleSaveExistingSupUsuario(s)}
                                className="px-2.5 py-1 text-[11px] font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer whitespace-nowrap"
                              >
                                Guardar usuario
                              </button>
                            )}
                            {rowFb && (
                              <span
                                className={`text-[11px] font-medium ${
                                  rowFb.type === 'ok'
                                    ? 'text-emerald-700'
                                    : 'text-red-600'
                                }`}
                              >
                                {rowFb.text}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <form
                  onSubmit={handleAddSupervisor}
                  className="pt-3 border-t border-slate-100 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5 text-amber-700" />
                      <span>
                        Registrar supervisor y crear su usuario de acceso
                      </span>
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                    <label className="md:col-span-6 space-y-1 min-w-0">
                      <span className="block text-[11px] font-medium text-slate-700">
                        Nombre completo
                      </span>
                      <input
                        type="text"
                        value={newSupNombre}
                        onChange={(e) => {
                          const nextName = e.target.value;
                          setNewSupNombre(nextName);
                          if (!newSupUsuarioTouched) {
                            setNewSupUsuario(
                              nextName.trim()
                                ? suggestUniqueSupervisorUsername(
                                    nextName,
                                    supervisores,
                                    maestras,
                                    profesoresExtraacademica,
                                    undefined,
                                    currentAdminUsuario,
                                    administradores
                                  )
                                : ''
                            );
                          }
                          if (supFormFeedback) setSupFormFeedback(null);
                        }}
                        placeholder="Ej. Luisa Fernanda Gómez"
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-amber-600"
                      />
                    </label>

                    <label className="md:col-span-6 space-y-1 min-w-0">
                      <span className="block text-[11px] font-medium text-slate-700">
                        Usuario de acceso
                      </span>
                      <div className="flex flex-wrap sm:flex-nowrap gap-1.5">
                        <input
                          type="text"
                          value={newSupUsuario}
                          onChange={(e) => {
                            setNewSupUsuarioTouched(true);
                            setNewSupUsuario(e.target.value);
                            if (supFormFeedback) setSupFormFeedback(null);
                          }}
                          placeholder="ej. luisa.gomez"
                          className="w-full min-w-0 px-2.5 py-1.5 text-xs font-mono-code border border-slate-200 rounded-md focus:outline-none focus:border-amber-600"
                        />
                        <button
                          type="submit"
                          className="w-full sm:w-auto px-3 py-1.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-md cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          Registrar
                        </button>
                      </div>
                    </label>
                  </div>

                  {newSupUsuario.trim() && (
                    <p className="text-[11px] text-slate-500">
                      Usuario normalizado para iniciar sesión:{' '}
                      <strong className="font-mono-code text-slate-800">
                        {normalizeTeacherUsername(newSupUsuario) || '—'}
                      </strong>
                    </p>
                  )}

                  {supFormFeedback && (
                    <div
                      className={`p-2.5 rounded-lg border text-xs ${
                        supFormFeedback.type === 'ok'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-red-50 border-red-200 text-red-900'
                      }`}
                    >
                      {supFormFeedback.text}
                    </div>
                  )}
                </form>
              </div>
            )}

            {isSuperAdmin && onSaveAdministrador && (
              <div className="lg:col-span-12 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <UserCog className="w-4 h-4 text-blue-700 shrink-0" />
                      <span>
                        Administradores (sin acceso a Supabase ni Instrumentos)
                      </span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Pueden gestionar boletas, estudiantes, indicadores, lapsos, perfiles (maestras, extraacadémicas y supervisores), importación de PDFs y plantilla. No tienen acceso al módulo de Supabase, Instrumentos de Evaluación, vaciar base de datos ni credenciales de Administración.
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {administradores.length} registrado
                    {administradores.length === 1 ? '' : 's'}
                  </span>
                </div>

                {administradores.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-500 text-center">
                    Aún no hay administradores estándar registrados. Agrega uno en el formulario inferior.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                    {administradores.map((a) => {
                      const draftUsuario = editingAdmUsuarioById[a.id] ?? a.usuario;
                      const userDirty =
                        normalizeTeacherUsername(draftUsuario) !==
                        normalizeTeacherUsername(a.usuario);
                      const userCheck = validateAdministradorUsername(
                        a.usuario,
                        administradores,
                        maestras,
                        profesoresExtraacademica,
                        supervisores,
                        a.id,
                        currentAdminUsuario
                      );
                      const hasValidAccess = a.activa && userCheck.valid;
                      const rowFb = admRowFeedback[a.id];
                      const confirmingDelete = pendingDeleteAdmId === a.id;

                      return (
                        <div key={a.id} className="p-3 space-y-2 bg-white">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex-1 min-w-[180px]">
                              <input
                                type="text"
                                value={a.nombre}
                                onChange={(e) =>
                                  void onSaveAdministrador({
                                    ...a,
                                    nombre: e.target.value,
                                  })
                                }
                                className="text-xs font-semibold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-blue-600 focus:outline-none w-full"
                              />
                              <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                                <span className="text-blue-700 font-medium">
                                  Administrador · Sin Supabase ni Instrumentos
                                </span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    hasValidAccess
                                      ? 'text-emerald-700 font-medium'
                                      : 'text-amber-700 font-semibold'
                                  }
                                >
                                  {hasValidAccess
                                    ? 'Acceso administrativo habilitado'
                                    : !a.activa
                                      ? 'Sin acceso (cuenta inactiva)'
                                      : 'Sin usuario válido'}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  void onSaveAdministrador({
                                    ...a,
                                    activa: !a.activa,
                                  })
                                }
                                className={`px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer whitespace-nowrap ${
                                  a.activa
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                    : 'bg-slate-100 border-slate-200 text-slate-500'
                                }`}
                              >
                                {a.activa ? 'Activa' : 'Inactiva'}
                              </button>

                              {onDeleteAdministrador &&
                                (confirmingDelete ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteAdministrador(a.id);
                                        setPendingDeleteAdmId(null);
                                      }}
                                      className="px-2 py-1 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                                    >
                                      Confirmar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPendingDeleteAdmId(null)}
                                      className="px-2 py-1 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteAdmId(a.id)}
                                    title="Eliminar administrador"
                                    aria-label={`Eliminar a ${a.nombre}`}
                                    className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                              <span className="font-medium shrink-0">Usuario:</span>
                              <input
                                type="text"
                                value={draftUsuario}
                                onChange={(e) =>
                                  setEditingAdmUsuarioById((prev) => ({
                                    ...prev,
                                    [a.id]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void handleSaveExistingAdmUsuario(a);
                                  }
                                }}
                                placeholder="usuario"
                                className="w-40 px-2 py-1 text-xs font-mono-code bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-blue-600"
                              />
                            </label>
                            {userDirty && (
                              <button
                                type="button"
                                onClick={() => void handleSaveExistingAdmUsuario(a)}
                                className="px-2.5 py-1 text-[11px] font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer whitespace-nowrap"
                              >
                                Guardar usuario
                              </button>
                            )}
                            {rowFb && (
                              <span
                                className={`text-[11px] font-medium ${
                                  rowFb.type === 'ok'
                                    ? 'text-emerald-700'
                                    : 'text-red-600'
                                }`}
                              >
                                {rowFb.text}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <form
                  onSubmit={handleAddAdministrador}
                  className="pt-3 border-t border-slate-100 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5 text-blue-700" />
                      <span>
                        Registrar administrador y crear su usuario de acceso
                      </span>
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                    <label className="md:col-span-6 space-y-1 min-w-0">
                      <span className="block text-[11px] font-medium text-slate-700">
                        Nombre completo
                      </span>
                      <input
                        type="text"
                        value={newAdmNombre}
                        onChange={(e) => {
                          const nextName = e.target.value;
                          setNewAdmNombre(nextName);
                          if (!newAdmUsuarioTouched) {
                            setNewAdmUsuario(
                              nextName.trim()
                                ? suggestUniqueAdministradorUsername(
                                    nextName,
                                    administradores,
                                    maestras,
                                    profesoresExtraacademica,
                                    supervisores,
                                    undefined,
                                    currentAdminUsuario
                                  )
                                : ''
                            );
                          }
                          if (admFormFeedback) setAdmFormFeedback(null);
                        }}
                        placeholder="Ej. Ana María Rodríguez"
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                      />
                    </label>

                    <label className="md:col-span-6 space-y-1 min-w-0">
                      <span className="block text-[11px] font-medium text-slate-700">
                        Usuario de acceso
                      </span>
                      <div className="flex flex-wrap sm:flex-nowrap gap-1.5">
                        <input
                          type="text"
                          value={newAdmUsuario}
                          onChange={(e) => {
                            setNewAdmUsuarioTouched(true);
                            setNewAdmUsuario(e.target.value);
                            if (admFormFeedback) setAdmFormFeedback(null);
                          }}
                          placeholder="ej. ana.rodriguez"
                          className="w-full min-w-0 px-2.5 py-1.5 text-xs font-mono-code border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                        />
                        <button
                          type="submit"
                          className="w-full sm:w-auto px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          Registrar
                        </button>
                      </div>
                    </label>
                  </div>

                  {newAdmUsuario.trim() && (
                    <p className="text-[11px] text-slate-500">
                      Usuario normalizado para iniciar sesión:{' '}
                      <strong className="font-mono-code text-slate-800">
                        {normalizeTeacherUsername(newAdmUsuario) || '—'}
                      </strong>
                    </p>
                  )}

                  {admFormFeedback && (
                    <div
                      className={`p-2.5 rounded-lg border text-xs ${
                        admFormFeedback.type === 'ok'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-red-50 border-red-200 text-red-900'
                      }`}
                    >
                      {admFormFeedback.text}
                    </div>
                  )}
                </form>
              </div>
            )}

            {isSuperAdmin && onOpenClearDatabaseModal && (
              <div className="lg:col-span-12 bg-red-50/70 border border-red-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-red-100 text-red-700 flex items-center justify-center shrink-0 mt-0.5">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-red-950">
                      Zona de peligro · Vaciar base de datos
                    </h2>
                    <p className="text-xs text-red-800 mt-0.5 leading-relaxed">
                      Elimina todos los estudiantes, boletas e indicadores de la aplicación
                      {supabaseReady
                        ? ' y de Supabase (también puedes incluir las cuentas de maestras, extraacadémicas y supervisores)'
                        : ' (con opción de incluir las maestras, extraacadémicas y supervisores)'}
                      . Requiere confirmación doble y frase de seguridad.
                    </p>
                    <p className="text-[11px] font-semibold text-red-900 mt-1 tabular-nums">
                      Actualmente registrados: {estudiantes.length} estudiantes ·{' '}
                      {boletas.length} boletas · {totalGradeBankIndicatorsCount}{' '}
                      indicadores en bancos · {maestras.length} maestras
                      {profesoresExtraacademica.length > 0
                        ? ` · ${profesoresExtraacademica.length} extraacadémica`
                        : ''}
                      {supervisores.length > 0
                        ? ` · ${supervisores.length} supervisor${supervisores.length === 1 ? '' : 'es'}`
                        : ''}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onOpenClearDatabaseModal}
                  className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer shrink-0 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Vaciar base de datos...</span>
                </button>
              </div>
            )}
          </div>
        </div>
      ) : isAdmin && activeSection === 'importar_pdfs' && onBatchImportPdfRosters ? (
        <AdminPdfImportView
          plantel={plantel}
          maestras={maestras}
          estudiantes={estudiantes}
          supabaseReady={supabaseReady}
          onSyncDatabaseBeforeCheck={onSyncDatabaseBeforeCheck}
          onConfirmBatchImport={onBatchImportPdfRosters}
          onRetrySyncAllToSupabase={onRetrySyncAllToSupabase}
          onGoToBoletas={() => setActiveSection('boletas')}
        />
      ) : isSuperAdmin &&
        activeSection === 'instrumentos_beta' &&
        onSaveInstrumentoEvaluacion &&
        onDeleteInstrumentoEvaluacion ? (
        <AdminInstrumentosBetaView
          plantel={plantel}
          maestras={maestras}
          estudiantes={estudiantes}
          gradeIndicatorsBank={gradeIndicatorsBank}
          instrumentos={instrumentosEvaluacion}
          supabaseReady={supabaseReady}
          onSaveInstrumento={onSaveInstrumentoEvaluacion}
          onDeleteInstrumento={onDeleteInstrumentoEvaluacion}
          onReportUnsavedChanges={onReportUnsavedChanges}
          onGuardUnsavedAction={onGuardUnsavedAction}
        />
      ) : activeSection === 'todas_boletas' ? (
        <TodasLasBoletasView
          session={session}
          plantel={plantel}
          maestras={maestras}
          estudiantes={roleAccessibleStudents}
          boletas={boletas}
          activeTemplate={activeTemplate}
          extraIndicadoresBanco={extraIndicadoresBanco}
          extraEvaluaciones={extraEvaluaciones}
          indicadoresOrdenPorGrado={indicadoresOrdenPorGrado}
          indicadoresOrdenPorEstudiante={indicadoresOrdenPorEstudiante}
          availableGrados={availableGradosForUser}
          canFilterAcrossGrades={canViewAllGrades || isMultiGradeTeacher}
          gradeFilter={gradeFilter}
          onChangeGradeFilter={(next) => setGradeFilter(next)}
          searchQuery={searchQuery}
          onChangeSearchQuery={setSearchQuery}
          onEditStudentBoleta={(id) => {
            setSelectedStudentId(id);
            setMobilePane('boleta');
          }}
          onOpenVerificarEvaluacion={(g) => {
            setVerifyEvalInitialGrado(
              g === 'Todos' && (canViewAllGrades || isMultiGradeTeacher)
                ? 'Todos'
                : g !== 'Todos' && availableGradosForUser.includes(g)
                  ? g
                  : availableGradosForUser[0] ?? '1er Grado'
            );
            setVerifyEvalOpen(true);
          }}
          onOpenBatchDownloadModal={openBatchDownloadModal}
        />
      ) : (
        /* Sección principal: Barra rápida de Fecha de entrega general + Lista + Boleta + Vista previa */
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* Barra siempre visible: Fecha de entrega general */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isReadOnlyLapso) return;
              applyGeneralFechaEntrega(
                canViewAllGrades || isMultiGradeTeacher
                  ? generalFechaScope
                  : session.grado ?? '1er Grado',
                generalFechaInput
              );
            }}
            className="bg-white border-b border-slate-200 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2.5 shrink-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Calendar className="w-3.5 h-3.5 text-blue-700 shrink-0" />
              <span className="text-xs font-semibold text-slate-800 whitespace-nowrap">
                Fecha de entrega general:
              </span>
              {!canViewAllGrades && !isMultiGradeTeacher && (
                <span className="text-[11px] font-medium text-blue-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md whitespace-nowrap">
                  {session.grado}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:justify-end min-w-0">
              {(canViewAllGrades || isMultiGradeTeacher) && (
                <select
                  disabled={isReadOnlyLapso}
                  value={generalFechaScope}
                  onChange={(e) => {
                    const nextScope = e.target.value as GradoEscolar | 'Todos';
                    setGeneralFechaScope(nextScope);
                    const resolved = resolveHeaderDefaultsForScope(nextScope);
                    setGeneralFechaInput(resolved.fechaEntrega);
                  }}
                  aria-label="Alcance para fecha de entrega general"
                  className="max-w-full min-w-0 px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-600 cursor-pointer disabled:opacity-50"
                >
                  <option value="Todos">
                    {canViewAllGrades ? 'Todos los grados' : 'Todos mis niveles'}
                  </option>
                  {availableGradosForUser.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              )}

              <div className="flex items-center border border-slate-200 rounded-md bg-white focus-within:border-blue-600 overflow-hidden">
                <input
                  type="text"
                  disabled={isReadOnlyLapso}
                  value={generalFechaInput}
                  onChange={(e) => setGeneralFechaInput(e.target.value)}
                  placeholder="DD/MM/AAAA"
                  aria-label="Fecha de entrega general"
                  className="w-28 sm:w-32 px-2.5 py-1 text-xs font-mono-code focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
                />
                <label
                  title="Elegir en calendario"
                  className={`relative px-2 py-1 text-slate-500 hover:text-blue-700 hover:bg-slate-50 border-l border-slate-200 flex items-center ${
                    isReadOnlyLapso ? 'pointer-events-none opacity-45' : 'cursor-pointer'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <input
                    type="date"
                    disabled={isReadOnlyLapso}
                    value={slashDateToIso(generalFechaInput)}
                    onChange={(e) => {
                      if (e.target.value) {
                        setGeneralFechaInput(isoDateToSlash(e.target.value));
                      }
                    }}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    tabIndex={-1}
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={isReadOnlyLapso || !generalFechaInput.trim() || generalScopeBoletasCount === 0}
                className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-45 rounded-md max-w-full whitespace-nowrap cursor-pointer transition-colors"
              >
                {generalFechaSaved ? (
                  <>
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>Aplicada</span>
                  </>
                ) : (
                  <span>Aplicar a todas ({generalScopeBoletasCount})</span>
                )}
              </button>
            </div>
          </form>

          {isSupervisor && (
            <div className="bg-amber-50 border-b border-amber-200 px-3 sm:px-5 py-1.5 flex items-center gap-2 text-[11px] text-amber-950 shrink-0">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>
                <strong>Modo Supervisión:</strong> ves todas las boletas, indicadores y evaluaciones (maestras y extraacadémicas). Cualquier modificación o evaluación pedirá confirmación antes de guardarse.
              </span>
            </div>
          )}

          {/* Selector compacto de panel en móvil y tablet (< lg) */}
          <div className="lg:hidden bg-white border-b border-slate-200 px-2.5 py-1.5 shrink-0">
            <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setMobilePane('alumnos')}
                className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mobilePane === 'alumnos'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Alumnos ({scopedStudents.length})
              </button>
              <button
                type="button"
                onClick={() => setMobilePane('boleta')}
                className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mobilePane === 'boleta'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Editar Boleta
              </button>
              <button
                type="button"
                onClick={() => setMobilePane('documento')}
                className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mobilePane === 'documento'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Ver Boleta
              </button>
            </div>
          </div>

          <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Columna izquierda: Estudiantes */}
          <aside
            className={`w-full lg:w-64 xl:w-72 2xl:w-80 bg-white lg:border-r border-slate-200 flex-col shrink-0 min-w-0 overflow-hidden ${
              mobilePane === 'alumnos' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            <div className="p-3 border-b border-slate-200 space-y-2.5 min-w-0">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <h2 className="text-xs font-bold text-slate-900 truncate">
                  {canViewAllGrades
                    ? `Estudiantes (${scopedStudents.length})`
                    : isMultiGradeTeacher
                      ? `${isSharedInicialTeacher ? 'Ed. Inicial' : 'Mis Grados'} (${scopedStudents.length})`
                      : `Alumnos · ${session.grado}`}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {canTransferStudents && (
                  <button
                    type="button"
                    disabled={isReadOnlyLapso || roleAccessibleStudents.length === 0}
                    onClick={() => {
                      setTransferInitialStudent(null);
                      setTransferModalOpen(true);
                    }}
                    title="Transferir uno o varios estudiantes de grado"
                    className="flex-1 min-w-[100px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 disabled:opacity-45 rounded-md cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
                    <span>Transferir</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={isReadOnlyLapso}
                  onClick={() => setShowNewStudentForm(true)}
                  className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-45 rounded-md cursor-pointer transition-colors whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>Agregar alumno</span>
                </button>
              </div>

              {(canViewAllGrades || isMultiGradeTeacher) && (
                <div
                  className={`grid gap-1 p-0.5 bg-slate-100 rounded-md ${
                    canViewAllGrades ? 'grid-cols-5' : 'grid-cols-4'
                  }`}
                >
                  {(['Todos', ...availableGradosForUser] as const).map((g) => {
                    const shortLabel =
                      g === 'Todos'
                        ? 'Todos'
                        : canViewAllGrades
                          ? g.replace(' Nivel', '°N').replace(' Grado', '°G')
                          : g.replace(' Nivel', '° Niv');
                    return (
                      <button
                        key={g}
                        type="button"
                        title={g}
                        onClick={() => handleSelectGradeFilter(g)}
                        className={`min-w-0 px-1 py-1 text-[10px] font-semibold rounded transition-colors truncate cursor-pointer ${
                          gradeFilter === g
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {shortLabel}
                      </button>
                    );
                  })}
                </div>
              )}

              {searchQuery.trim() && (
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-blue-50 border border-blue-200 rounded-md text-[11px] text-blue-900 min-w-0">
                  <span className="truncate">
                    Filtro: <strong>“{searchQuery.trim()}”</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="font-semibold text-blue-700 hover:underline shrink-0 cursor-pointer"
                  >
                    Ver todos
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={roleAccessibleStudents.length === 0}
                onClick={openBatchDownloadModal}
                className="w-full min-w-0 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md disabled:opacity-45 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {canViewAllGrades || isMultiGradeTeacher
                    ? 'Descargar por grado / todas'
                    : `Descargar todas (${roleAccessibleStudents.length})`}
                </span>
              </button>

              <button
                type="button"
                disabled={roleAccessibleStudents.length === 0}
                onClick={() => {
                  const fallbackGrado: 'Todos' | GradoEscolar =
                    gradeFilter === 'Todos' &&
                    (canViewAllGrades || isMultiGradeTeacher)
                      ? 'Todos'
                      : gradeFilter !== 'Todos' &&
                          availableGradosForUser.includes(gradeFilter)
                        ? gradeFilter
                        : selectedStudent?.grado &&
                            availableGradosForUser.includes(selectedStudent.grado)
                          ? selectedStudent.grado
                          : availableGradosForUser[0] ?? '1er Grado';
                  setVerifyEvalInitialGrado(fallbackGrado);
                  setVerifyEvalOpen(true);
                }}
                className="w-full min-w-0 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md disabled:opacity-45 cursor-pointer transition-colors"
              >
                <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Verificar evaluación</span>
              </button>
            </div>

            {/* Lista */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {scopedStudents.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No hay estudiantes registrados en este grado.
                </div>
              ) : (
                scopedStudents.map((est) => {
                  const active = selectedStudent?.id === est.id;
                  const bol = boletas.find((b) => b.estudianteId === est.id);
                  return (
                    <button
                      key={est.id}
                      type="button"
                      onClick={() => {
                        setSelectedStudentId(est.id);
                        setMobilePane('boleta');
                      }}
                      className={`w-full px-3.5 py-3 text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-50/80 border-r-2 border-blue-700'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {est.nombres} {est.apellidos}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 truncate">
                        <span>{est.grado}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-code">
                          {est.tipoCedula ?? 'C.E.'} {est.cedulaEscolar || 'S/N'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 flex items-center justify-between gap-2 tabular-nums">
                        <span className="truncate">{est.representante}</span>
                        <span className="shrink-0">
                          {(bol?.indicadores.length ?? 0) +
                            getExtraacademicaIndicadoresForStudent(
                              est.id,
                              est.grado,
                              extraIndicadoresBanco,
                              extraEvaluaciones
                            ).length}{' '}
                          ind.
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Centro + Derecha: Editor de Estudiante/Boleta/Indicadores + Vista Previa en vivo solo lectura */}
          <main
            className={`flex-1 min-w-0 overflow-hidden flex-col lg:flex-row ${
              mobilePane === 'alumnos' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            {selectedStudent && selectedBoleta ? (
              <>
                {/* Columna de edición de estudiante, maestra e indicadores */}
                <div
                  className={`flex-1 min-w-0 overflow-y-auto p-3 sm:p-5 space-y-4 ${
                    mobilePane === 'boleta' ? 'block' : 'hidden lg:block'
                  }`}
                >
                  {/* Cabecera alumno */}
                  <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-slate-900 leading-snug break-words">
                        {selectedStudent.nombres} {selectedStudent.apellidos}
                      </h2>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed break-words">
                        {selectedStudent.grado} · Representante: {selectedStudent.representante}
                        {canViewAllGrades && (
                          <>
                            {' · Maestra: '}
                            <strong className="text-slate-700 font-semibold">
                              {selectedBoleta.docenteNombre ||
                                (maestrasByGrado.get(selectedStudent.grado) ?? []).join(', ') ||
                                'Sin asignar'}
                            </strong>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setExpandedPreviewOpen(true)}
                        className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span>Ver boleta</span>
                      </button>

                      {canTransferStudents && (
                        <button
                          type="button"
                          disabled={isReadOnlyLapso}
                          onClick={() => {
                            setTransferInitialStudent(selectedStudent);
                            setTransferModalOpen(true);
                          }}
                          title="Transferir este estudiante a otro grado"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 disabled:opacity-45 rounded-md cursor-pointer whitespace-nowrap"
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
                          <span>Transferir de grado</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isReadOnlyLapso}
                        onClick={() => openDeleteStudentModal(selectedStudent)}
                        title="Eliminar estudiante"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50/70 hover:bg-red-100 border border-red-200/80 disabled:opacity-45 rounded-md cursor-pointer whitespace-nowrap sm:ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Eliminar alumno</span>
                      </button>
                    </div>

                    <AdminAuditInfo
                      isAdmin={isAdmin}
                      audit={
                        auditoriaActualizaciones?.boletas?.[selectedStudent.id]
                      }
                      label="Última actualización en boleta"
                    />
                  </div>

                  {/* 1. Datos personales del estudiante */}
                  {(() => {
                    const activeStudentValues =
                      isSupervisor && supStudentDraft?.id === selectedStudent.id
                        ? supStudentDraft
                        : selectedStudent;
                    const activeFechaEntregaValue =
                      isSupervisor && supStudentDraft?.id === selectedStudent.id
                        ? supFechaEntregaDraft
                        : selectedBoleta.fechaEntrega;

                    const applyStudentGradeChange = (
                      baseStudent: Estudiante,
                      nextG: GradoEscolar
                    ) => {
                      const nextGradeBank = gradeIndicatorsBank[nextG] ?? [];
                      const applicableNextBank = nextGradeBank.filter((base) =>
                        doesIndicatorApplyToStudent(base, baseStudent.id)
                      );
                      const mappedIndicadores: IndicadorEvaluado[] =
                        applicableNextBank.map((base) => {
                          const normDesc = normalizeIndicatorCompareText(
                            base.descripcion
                          );
                          const prevMatch =
                            selectedBoleta.indicadores.find(
                              (ind) => ind.id === base.id
                            ) ??
                            selectedBoleta.indicadores.find(
                              (ind) =>
                                normalizeIndicatorCompareText(ind.descripcion) ===
                                normDesc
                            );
                          return {
                            id: base.id,
                            area: base.area,
                            descripcion: base.descripcion,
                            nivel: prevMatch?.nivel ?? '',
                            vineta: normalizeIndicadorVineta(base.vineta),
                          };
                        });
                      const nextGradeTeacher = (maestrasByGrado.get(nextG) ?? []).join(' / ');
                      onUpdateStudent({ ...baseStudent, grado: nextG });
                      onUpdateBoleta({
                        ...selectedBoleta,
                        grado: nextG,
                        ...(nextGradeTeacher ? { docenteNombre: nextGradeTeacher } : {}),
                        fechaEntrega: activeFechaEntregaValue,
                        indicadores:
                          nextGradeBank.length > 0
                            ? mappedIndicadores
                            : selectedBoleta.indicadores,
                      });
                    };

                    const updateStudentDraftOrCommit = (patch: Partial<Estudiante>) => {
                      if (isReadOnlyLapso) return;
                      if (isSupervisor) {
                        setSupStudentDraft((prev) =>
                          prev && prev.id === selectedStudent.id
                            ? { ...prev, ...patch }
                            : { ...selectedStudent, ...patch }
                        );
                      } else {
                        onUpdateStudent({ ...selectedStudent, ...patch });
                      }
                    };

                    const updateFechaDraftOrCommit = (nextFecha: string) => {
                      if (isReadOnlyLapso) return;
                      if (isSupervisor) {
                        setSupFechaEntregaDraft(nextFecha);
                      } else {
                        onUpdateBoleta({
                          ...selectedBoleta,
                          fechaEntrega: nextFecha,
                        });
                      }
                    };

                    const isSupSection1Dirty =
                      !isReadOnlyLapso &&
                      isSupervisor &&
                      supStudentDraft?.id === selectedStudent.id &&
                      (supStudentDraft.nombres !== selectedStudent.nombres ||
                        supStudentDraft.apellidos !== selectedStudent.apellidos ||
                        (supStudentDraft.tipoCedula ?? 'C.E.') !==
                          (selectedStudent.tipoCedula ?? 'C.E.') ||
                        (supStudentDraft.cedulaEscolar ?? '') !==
                          (selectedStudent.cedulaEscolar ?? '') ||
                        (supStudentDraft.seccion ?? 'A') !==
                          (selectedStudent.seccion ?? 'A') ||
                        (supStudentDraft.sexo ?? '') !==
                          (selectedStudent.sexo ?? '') ||
                        supStudentDraft.edad !== selectedStudent.edad ||
                        supStudentDraft.representante !==
                          selectedStudent.representante ||
                        supStudentDraft.lugarNacimiento !==
                          selectedStudent.lugarNacimiento ||
                        supStudentDraft.fechaNacimiento !==
                          selectedStudent.fechaNacimiento ||
                        supStudentDraft.grado !== selectedStudent.grado ||
                        supFechaEntregaDraft !== selectedBoleta.fechaEntrega);

                    const handleSupervisorConfirmSection1 = () => {
                      if (isReadOnlyLapso || !isSupSection1Dirty || !supStudentDraft) return;
                      const changedFields: string[] = [];
                      if (
                        supStudentDraft.nombres !== selectedStudent.nombres ||
                        supStudentDraft.apellidos !== selectedStudent.apellidos
                      ) {
                        changedFields.push(
                          `Nombre: ${supStudentDraft.nombres} ${supStudentDraft.apellidos}`
                        );
                      }
                      if (
                        (supStudentDraft.tipoCedula ?? 'C.E.') !==
                          (selectedStudent.tipoCedula ?? 'C.E.') ||
                        (supStudentDraft.cedulaEscolar ?? '') !==
                          (selectedStudent.cedulaEscolar ?? '') ||
                        (supStudentDraft.seccion ?? 'A') !==
                          (selectedStudent.seccion ?? 'A')
                      ) {
                        changedFields.push(
                          `Documento: ${supStudentDraft.tipoCedula ?? 'C.E.'} ${supStudentDraft.cedulaEscolar || 'S/N'} · Sec. ${supStudentDraft.seccion || 'A'}`
                        );
                      }
                      if (
                        (supStudentDraft.sexo ?? '') !== (selectedStudent.sexo ?? '') ||
                        supStudentDraft.edad !== selectedStudent.edad
                      ) {
                        changedFields.push(
                          `Sexo: ${supStudentDraft.sexo || '—'} · Edad: ${supStudentDraft.edad ?? '—'}`
                        );
                      }
                      if (
                        supStudentDraft.representante !==
                        selectedStudent.representante
                      ) {
                        changedFields.push(
                          `Representante: ${supStudentDraft.representante}`
                        );
                      }
                      if (
                        supStudentDraft.lugarNacimiento !==
                          selectedStudent.lugarNacimiento ||
                        supStudentDraft.fechaNacimiento !==
                          selectedStudent.fechaNacimiento
                      ) {
                        changedFields.push(
                          `Nacimiento: ${supStudentDraft.lugarNacimiento} (${supStudentDraft.fechaNacimiento})`
                        );
                      }
                      if (supStudentDraft.grado !== selectedStudent.grado) {
                        changedFields.push(
                          `Grado: ${selectedStudent.grado} → ${supStudentDraft.grado}`
                        );
                      }
                      if (supFechaEntregaDraft !== selectedBoleta.fechaEntrega) {
                        changedFields.push(
                          `Fecha de entrega: ${supFechaEntregaDraft || 'Vacía'}`
                        );
                      }

                      const draftSnapshot = { ...supStudentDraft };
                      const fechaSnapshot = supFechaEntregaDraft;
                      runWithSupervisorConfirm(
                        {
                          title: 'Confirmar edición de datos del alumno',
                          description: `¿Deseas guardar los cambios realizados a ${selectedStudent.nombres} ${selectedStudent.apellidos}?`,
                          details: changedFields,
                          confirmLabel: 'Guardar cambios',
                        },
                        () => {
                          if (draftSnapshot.grado !== selectedStudent.grado) {
                            applyStudentGradeChange(
                              draftSnapshot,
                              draftSnapshot.grado
                            );
                          } else {
                            onUpdateStudent(draftSnapshot);
                            if (fechaSnapshot !== selectedBoleta.fechaEntrega) {
                              onUpdateBoleta({
                                ...selectedBoleta,
                                fechaEntrega: fechaSnapshot,
                              });
                            }
                          }
                        }
                      );
                    };

                    return (
                  <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold text-slate-800">
                        1. Datos del estudiante
                      </h3>
                      {isSupervisor && !isReadOnlyLapso && (
                        <span className="text-[10px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                          Requiere confirmación al guardar
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-500">Nombres</span>
                        <input
                          type="text"
                          disabled={isReadOnlyLapso}
                          value={activeStudentValues.nombres}
                          onChange={(e) =>
                            updateStudentDraftOrCommit({ nombres: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-600"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-500">Apellidos</span>
                        <input
                          type="text"
                          disabled={isReadOnlyLapso}
                          value={activeStudentValues.apellidos}
                          onChange={(e) =>
                            updateStudentDraftOrCommit({ apellidos: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-600"
                        />
                      </label>
                      <div className="grid grid-cols-12 gap-2">
                        <label className="col-span-4 space-y-1">
                          <span className="text-[11px] text-slate-500">
                            Tipo doc.
                          </span>
                          <select
                            disabled={isReadOnlyLapso}
                            value={activeStudentValues.tipoCedula ?? 'C.E.'}
                            onChange={(e) =>
                              updateStudentDraftOrCommit({
                                tipoCedula: e.target.value as TipoCedula,
                              })
                            }
                            className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-600"
                          >
                            <option value="C.E.">C. E.</option>
                            <option value="C.I.">C. I.</option>
                          </select>
                        </label>
                        <label className="col-span-5 space-y-1">
                          <span className="text-[11px] text-slate-500">
                            {activeStudentValues.tipoCedula === 'C.I.'
                              ? 'C. I. (Identidad)'
                              : 'C. E. (Escolar)'}
                          </span>
                          <input
                            type="text"
                            disabled={isReadOnlyLapso}
                            value={activeStudentValues.cedulaEscolar ?? ''}
                            onChange={(e) =>
                              updateStudentDraftOrCommit({
                                cedulaEscolar: e.target.value,
                              })
                            }
                            placeholder="Ej. 36987228"
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-600"
                          />
                        </label>
                        <label className="col-span-3 space-y-1">
                          <span className="text-[11px] text-slate-500">
                            Sección
                          </span>
                          <input
                            type="text"
                            disabled={isReadOnlyLapso}
                            value={activeStudentValues.seccion ?? 'A'}
                            onChange={(e) =>
                              updateStudentDraftOrCommit({
                                seccion: e.target.value,
                              })
                            }
                            placeholder="A"
                            className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-600"
                          />
                        </label>
                      </div>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-500">Representante</span>
                        <input
                          type="text"
                          disabled={isReadOnlyLapso}
                          value={activeStudentValues.representante}
                          onChange={(e) =>
                            updateStudentDraftOrCommit({
                              representante: e.target.value,
                            })
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-600"
                        />
                      </label>
                      <div className="grid grid-cols-12 gap-2">
                        <label className="col-span-5 space-y-1">
                          <span className="text-[11px] text-slate-500">
                            Lugar nac.
                          </span>
                          <input
                            type="text"
                            disabled={isReadOnlyLapso}
                            value={activeStudentValues.lugarNacimiento}
                            onChange={(e) =>
                              updateStudentDraftOrCommit({
                                lugarNacimiento: e.target.value,
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-600"
                          />
                        </label>
                        <label className="col-span-4 space-y-1">
                          <span className="text-[11px] text-slate-500">
                            Fecha nac.
                          </span>
                          <input
                            type="text"
                            disabled={isReadOnlyLapso}
                            value={activeStudentValues.fechaNacimiento}
                            onChange={(e) =>
                              updateStudentDraftOrCommit({
                                fechaNacimiento: e.target.value,
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-600"
                          />
                        </label>
                        <label className="col-span-3 space-y-1">
                          <span className="text-[11px] text-slate-500">Sexo</span>
                          <select
                            disabled={isReadOnlyLapso}
                            value={activeStudentValues.sexo ?? ''}
                            onChange={(e) =>
                              updateStudentDraftOrCommit({
                                sexo: e.target.value as 'M' | 'F' | '',
                              })
                            }
                            className="w-full px-1.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-600"
                          >
                            <option value="">—</option>
                            <option value="F">F</option>
                            <option value="M">M</option>
                          </select>
                        </label>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <label className="col-span-4 space-y-1">
                          <span className="text-[11px] text-slate-500">Edad</span>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            disabled={isReadOnlyLapso}
                            value={activeStudentValues.edad ?? ''}
                            onChange={(e) => {
                              const parsed = e.target.value.trim()
                                ? Number.parseInt(e.target.value.trim(), 10)
                                : undefined;
                              updateStudentDraftOrCommit({
                                edad:
                                  parsed !== undefined && Number.isFinite(parsed) && parsed > 0
                                    ? parsed
                                    : undefined,
                              });
                            }}
                            placeholder="Ej. 8"
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-600"
                          />
                        </label>
                        {(canViewAllGrades || isMultiGradeTeacher) && (
                          <label className="col-span-8 space-y-1">
                            <span className="text-[11px] text-slate-500">
                              Grado / Nivel
                            </span>
                            <select
                              disabled={isReadOnlyLapso}
                              value={activeStudentValues.grado}
                              onChange={(e) => {
                                const nextG = e.target.value as GradoEscolar;
                                if (isSupervisor) {
                                  updateStudentDraftOrCommit({ grado: nextG });
                                } else {
                                  applyStudentGradeChange(selectedStudent, nextG);
                                }
                              }}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white disabled:bg-slate-100 disabled:text-slate-600"
                            >
                              {availableGradosForUser.map((g) => (
                                <option key={g} value={g}>
                                  {g}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-500">
                            Fecha de entrega (esta boleta)
                          </span>
                          {generalFechaInput.trim() &&
                            activeFechaEntregaValue.trim() !==
                              generalFechaInput.trim() && (
                              <span className="text-[10px] font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                                Personalizada
                              </span>
                            )}
                        </div>
                        <div className="flex items-center border border-slate-200 rounded-md bg-white focus-within:border-blue-600 overflow-hidden">
                          <input
                            type="text"
                            disabled={isReadOnlyLapso}
                            value={activeFechaEntregaValue}
                            onChange={(e) => updateFechaDraftOrCommit(e.target.value)}
                            placeholder="Ej. 12/12/2025"
                            className="w-full px-2.5 py-1.5 text-xs font-mono-code focus:outline-none disabled:bg-slate-100 disabled:text-slate-600"
                          />
                          <label
                            title="Elegir fecha en calendario"
                            className={`relative px-2 py-1.5 text-slate-500 hover:text-blue-700 hover:bg-slate-50 border-l border-slate-200 flex items-center shrink-0 ${
                              isReadOnlyLapso ? 'pointer-events-none opacity-45' : 'cursor-pointer'
                            }`}
                          >
                            <Calendar className="w-3.5 h-3.5" />
                            <input
                              type="date"
                              disabled={isReadOnlyLapso}
                              value={slashDateToIso(activeFechaEntregaValue)}
                              onChange={(e) => {
                                if (e.target.value) {
                                  updateFechaDraftOrCommit(
                                    isoDateToSlash(e.target.value)
                                  );
                                }
                              }}
                              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                              tabIndex={-1}
                            />
                          </label>
                        </div>
                        {!isReadOnlyLapso && (
                          <div className="flex flex-wrap items-center gap-3 pt-0.5">
                            {generalFechaInput.trim() &&
                              activeFechaEntregaValue.trim() !==
                                generalFechaInput.trim() && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateFechaDraftOrCommit(generalFechaInput.trim())
                                  }
                                  className="text-[11px] font-medium text-blue-700 hover:underline cursor-pointer"
                                >
                                  Usar general ({generalFechaInput.trim()})
                                </button>
                              )}
                            {activeFechaEntregaValue.trim() && (
                              <button
                                type="button"
                                onClick={() =>
                                  applyGeneralFechaEntrega(
                                    canViewAllGrades || isMultiGradeTeacher
                                      ? selectedStudent.grado
                                      : session.grado ?? '1er Grado',
                                    activeFechaEntregaValue
                                  )
                                }
                                className="text-[11px] font-medium text-slate-600 hover:text-blue-700 hover:underline cursor-pointer"
                              >
                                Aplicar esta fecha a todo {selectedStudent.grado}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {isSupSection1Dirty && (
                      <div className="pt-2.5 border-t border-amber-200 flex flex-wrap items-center justify-between gap-2 bg-amber-50/70 -mx-1 px-3 py-2 rounded-lg">
                        <span className="text-[11px] font-medium text-amber-950">
                          Tienes cambios pendientes sin confirmar en los datos del estudiante.
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSupStudentDraft({ ...selectedStudent });
                              setSupFechaEntregaDraft(selectedBoleta.fechaEntrega);
                            }}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={handleSupervisorConfirmSection1}
                            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>Guardar cambios</span>
                          </button>
                        </div>
                      </div>
                    )}

                    <AdminAuditInfo
                      isAdmin={isAdmin}
                      audit={
                        auditoriaActualizaciones?.estudiantes?.[
                          selectedStudent.id
                        ]
                      }
                      label="Última edición de datos del alumno"
                    />
                  </section>
                    );
                  })()}

                  {/* 2. Evaluación de indicadores agregados (solo marcar el literal con botones check) */}
                  {(() => {
                    const totalExtraApplicableCount =
                      selectedStudentExtraAreas.reduce(
                        (sum, area) => sum + area.applicable.length,
                        0
                      );
                    const totalIndicadoresCount =
                      selectedBoleta.indicadores.length + totalExtraApplicableCount;
                    const canManageExtraEvaluacion = Boolean(
                      canViewAllGrades && onUpdateExtraEvaluacion
                    );
                    const hasCustomStudentOrder = Boolean(
                      indicadoresOrdenPorEstudiante[selectedStudent.id]?.length
                    );

                    return (
                      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
                        <div className="space-y-2.5">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-xs font-bold text-slate-800">
                                2. Evaluación de indicadores ({totalIndicadoresCount})
                              </h3>
                              {hasCustomStudentOrder && !isSupervisor && (
                                <span className="px-2 py-0.5 text-[10px] font-semibold text-blue-800 bg-blue-50 border border-blue-200 rounded">
                                  Orden personalizado
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 leading-relaxed">
                              {isSupervisor
                                ? 'Revisa cada indicador, su área, la estimación actual y redacta recomendaciones.'
                                : totalIndicadoresCount > 1
                                  ? 'Marca el literal que corresponde a este estudiante. Arrastra desde el icono lateral o usa las flechas para ordenar los indicadores de esta boleta.'
                                  : 'Marca el literal que corresponde a este estudiante en cada indicador.'}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                            {!isReadOnlyLapso && !isSupervisor && (
                              <button
                                type="button"
                                onClick={() => {
                                  setQuickStudentIndOpen((prev) => !prev);
                                  if (!quickIndStudentIds.includes(selectedStudent.id)) {
                                    setQuickIndStudentIds([selectedStudent.id]);
                                  }
                                  setQuickIndFeedback(null);
                                }}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border max-w-full text-left leading-snug cursor-pointer transition-colors ${
                                  quickStudentIndOpen
                                    ? 'bg-indigo-700 text-white border-indigo-700'
                                    : 'text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border-indigo-200'
                                }`}
                              >
                                <Plus className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  Agregar indicador solo para {selectedStudent.nombres.split(' ')[0] || 'este alumno'}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                if (canViewAllGrades || isMultiGradeTeacher) {
                                  handleSelectBankGrade(selectedStudent.grado, true);
                                } else {
                                  setActiveSection('indicadores');
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md whitespace-nowrap cursor-pointer"
                            >
                              <ListChecks className="w-3.5 h-3.5 shrink-0" />
                              <span>Indicadores del grado</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setVerifyEvalInitialGrado(
                                  isAdmin && gradeFilter === 'Todos'
                                    ? 'Todos'
                                    : availableGradosForUser.includes(
                                          selectedStudent.grado
                                        )
                                      ? selectedStudent.grado
                                      : availableGradosForUser[0] ?? '1er Grado'
                                );
                                setVerifyEvalOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md whitespace-nowrap cursor-pointer"
                            >
                              <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                              <span>Verificar evaluación</span>
                            </button>
                          </div>

                          {hasCustomStudentOrder && (
                            <AdminAuditInfo
                              isAdmin={isAdmin}
                              audit={
                                auditoriaActualizaciones
                                  ?.ordenPorEstudiante?.[selectedStudent.id]
                              }
                              label="Último ordenamiento en esta boleta"
                            />
                          )}
                        </div>

                        {!isReadOnlyLapso && quickStudentIndOpen && (() => {
                          const gradePeers = estudiantes
                            .filter((st) => st.grado === selectedStudent.grado)
                            .sort(compareEstudiantesByGradoAndName);
                          const firstName =
                            selectedStudent.nombres.split(' ')[0] ||
                            selectedStudent.nombres;
                          const otherSpecificInGrade = (
                            gradeIndicatorsBank[selectedStudent.grado] ?? []
                          ).filter(
                            (item) =>
                              Array.isArray(item.estudianteIds) &&
                              !item.estudianteIds.includes(selectedStudent.id)
                          );

                          return (
                            <div className="p-3.5 rounded-xl bg-indigo-50/40 border border-indigo-200 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-bold text-indigo-950">
                                    Nuevo indicador para {selectedStudent.nombres}{' '}
                                    {selectedStudent.apellidos}
                                  </span>
                                  {otherSpecificInGrade.length > 0 && (
                                    <div className="inline-flex rounded-md border border-indigo-200 bg-white p-0.5">
                                      <button
                                        type="button"
                                        onClick={() => setQuickIndTab('create')}
                                        className={`px-2 py-0.5 text-[11px] font-semibold rounded cursor-pointer ${
                                          quickIndTab === 'create'
                                            ? 'bg-indigo-700 text-white'
                                            : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                      >
                                        Escribir nuevo
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setQuickIndTab('existing')}
                                        className={`px-2 py-0.5 text-[11px] font-semibold rounded cursor-pointer ${
                                          quickIndTab === 'existing'
                                            ? 'bg-indigo-700 text-white'
                                            : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                      >
                                        Ya creados en el grado ({otherSpecificInGrade.length})
                                      </button>
                                    </div>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setQuickStudentIndOpen(false)}
                                  aria-label="Cerrar formulario rápido"
                                  className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>

                              {quickIndTab === 'existing' &&
                              otherSpecificInGrade.length > 0 ? (
                                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                                  {otherSpecificInGrade.map((existingInd) => (
                                    <div
                                      key={existingInd.id}
                                      className="flex items-center justify-between gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg"
                                    >
                                      <div className="min-w-0">
                                        <span className="block text-[10px] font-semibold text-slate-500">
                                          {existingInd.area || 'General'}
                                        </span>
                                        <p className="text-xs text-slate-800 leading-snug">
                                          {existingInd.descripcion}
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleQuickIncludeExistingIndicator(
                                            existingInd
                                          )
                                        }
                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-md shrink-0 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                        <span>Incluir</span>
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <form
                                  onSubmit={handleQuickAddIndicatorForSelectedStudent}
                                  className="space-y-2.5"
                                >
                                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                    <label className="sm:col-span-4 space-y-1">
                                      <span className="block text-[11px] font-semibold text-slate-700">
                                        Área
                                      </span>
                                      <input
                                        type="text"
                                        list="areas-indicadores-list"
                                        value={quickIndArea}
                                        onChange={(e) => setQuickIndArea(e.target.value)}
                                        placeholder="Ej. Lenguaje"
                                        className="w-full px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-md focus:outline-none focus:border-indigo-600"
                                      />
                                    </label>
                                    <label className="sm:col-span-8 space-y-1">
                                      <span className="block text-[11px] font-semibold text-slate-700">
                                        Descripción del indicador
                                      </span>
                                      <AutoGrowTextarea
                                        disallowLineBreaks
                                        value={quickIndDesc}
                                        onValueChange={(val) => {
                                          setQuickIndDesc(val);
                                          if (quickIndFeedback) setQuickIndFeedback(null);
                                        }}
                                        placeholder={`Escribe el indicador para ${firstName}...`}
                                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-indigo-600"
                                      />
                                      <IndicatorSpellCheckBar
                                        text={quickIndDesc}
                                        onApplyText={(next) => {
                                          setQuickIndDesc(next);
                                          if (quickIndFeedback) setQuickIndFeedback(null);
                                        }}
                                        showVerifiedHint
                                      />
                                    </label>
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setQuickIndOptionsOpen((prev) => !prev)
                                      }
                                      className="text-[11px] font-medium text-indigo-800 hover:underline cursor-pointer"
                                    >
                                      {quickIndOptionsOpen
                                        ? 'Ocultar opciones extra'
                                        : `Opciones (viñeta${gradePeers.length > 1 ? ' o incluir compañeros' : ''})`}
                                    </button>

                                    <button
                                      type="submit"
                                      disabled={
                                        !quickIndDesc.trim() ||
                                        quickIndStudentIds.length === 0
                                      }
                                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-45 rounded-lg max-w-full text-left leading-snug cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5 shrink-0" />
                                      <span>
                                        {quickIndStudentIds.length === 1
                                          ? `Agregar indicador solo para ${firstName}`
                                          : `Agregar a ${quickIndStudentIds.length} alumnos`}
                                      </span>
                                    </button>
                                  </div>

                                  {quickIndOptionsOpen && (
                                    <div className="pt-2 border-t border-indigo-200/70 space-y-2.5">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-[11px] font-medium text-slate-600">
                                          Viñeta:
                                        </span>
                                        <IndicadorVinetaSelector
                                          size="sm"
                                          value={quickIndVineta}
                                          onChange={setQuickIndVineta}
                                          ariaLabel="Viñeta para el indicador del estudiante"
                                        />
                                      </div>

                                      {gradePeers.length > 1 && (
                                        <div className="space-y-1.5">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setQuickIndPickerExpanded((prev) => !prev)
                                            }
                                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-800 hover:underline cursor-pointer"
                                          >
                                            <UserCheck className="w-3.5 h-3.5" />
                                            <span>
                                              {quickIndPickerExpanded
                                                ? 'Ocultar compañeros'
                                                : `Compartir también con compañeros (${quickIndStudentIds.length} seleccionado(s))`}
                                            </span>
                                          </button>

                                          {quickIndPickerExpanded && (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-1">
                                              {gradePeers.map((peer) => {
                                                const checked = quickIndStudentIds.includes(
                                                  peer.id
                                                );
                                                const isCurrent =
                                                  peer.id === selectedStudent.id;
                                                return (
                                                  <label
                                                    key={peer.id}
                                                    className={`flex items-center gap-2 px-2 py-1 text-xs rounded-md border cursor-pointer ${
                                                      checked
                                                        ? 'bg-white border-indigo-500 text-indigo-950 font-medium'
                                                        : 'bg-white/75 border-slate-200 text-slate-600'
                                                    }`}
                                                  >
                                                    <input
                                                      type="checkbox"
                                                      checked={checked}
                                                      onChange={() => {
                                                        setQuickIndStudentIds((prev) => {
                                                          if (prev.includes(peer.id)) {
                                                            if (prev.length === 1) return prev;
                                                            return prev.filter(
                                                              (id) => id !== peer.id
                                                            );
                                                          }
                                                          return [...prev, peer.id];
                                                        });
                                                      }}
                                                      className="w-3.5 h-3.5 rounded border-slate-300 text-indigo-700 shrink-0 cursor-pointer"
                                                    />
                                                    <span className="truncate">
                                                      {peer.nombres} {peer.apellidos}
                                                      {isCurrent ? ' (Actual)' : ''}
                                                    </span>
                                                  </label>
                                                );
                                              })}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </form>
                              )}

                              {quickIndFeedback && (
                                <div className="flex items-center gap-2 p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                  <span>{quickIndFeedback}</span>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {selectedBoleta.indicadores.length === 0 &&
                        totalExtraApplicableCount === 0 ? (
                          <div className="p-5 border border-dashed border-slate-200 rounded-lg text-center space-y-2">
                            <p className="text-xs text-slate-500">
                              No hay indicadores asignados a este estudiante en {selectedStudent.grado}.
                            </p>
                            <div className="flex flex-wrap items-center justify-center gap-2">
                              {!isReadOnlyLapso && !isSupervisor && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setQuickStudentIndOpen(true);
                                    setQuickIndStudentIds([selectedStudent.id]);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-md max-w-full text-center leading-snug cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    Agregar indicador solo para {selectedStudent.nombres.split(' ')[0] || 'este alumno'}
                                  </span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  if (canViewAllGrades || isMultiGradeTeacher) {
                                    handleSelectBankGrade(selectedStudent.grado, true);
                                  } else {
                                    setActiveSection('indicadores');
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md whitespace-nowrap cursor-pointer"
                              >
                                <ListChecks className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {isSupervisor
                                    ? 'Ir a Indicadores del grado'
                                    : 'Ir al banco de indicadores'}
                                </span>
                              </button>
                            </div>
                          </div>
                        ) : (() => {
                          const existingGradeIds = new Set(
                            selectedBoleta.indicadores.map((i) => i.id)
                          );
                          const gradeEvalEntries = selectedBoleta.indicadores.map(
                            (ind) => ({
                              kind: 'grade' as const,
                              id: ind.id,
                              ind,
                            })
                          );
                          const extraEvalEntries = selectedStudentExtraAreas.flatMap(
                            ({
                              materia,
                              applicable,
                              areaTeachers,
                              studentExtraEvals,
                            }) =>
                              applicable
                                .filter((ind) => !existingGradeIds.has(ind.id))
                                .map((ind) => ({
                                  kind: 'extra' as const,
                                  id: ind.id,
                                  materia,
                                  areaTeachers,
                                  studentExtraEvals,
                                  ind,
                                }))
                          );
                          const effectiveStudentOrderIds =
                            getEffectiveIndicatorOrderIds(
                              selectedStudent.grado,
                              selectedStudent.id,
                              indicadoresOrdenPorGrado,
                              indicadoresOrdenPorEstudiante
                            );
                          const unifiedEvalEntries = sortByIndicatorOrder(
                            [...gradeEvalEntries, ...extraEvalEntries],
                            (entry) => entry.id,
                            effectiveStudentOrderIds
                          );
                          const canReorderEval =
                            !isReadOnlyLapso &&
                            !isSupervisor &&
                            unifiedEvalEntries.length > 1 &&
                            Boolean(onSaveStudentIndicatorsOrder);
                          const reorderEvalIndicators = (
                            fromIdx: number,
                            toIdx: number
                          ) => {
                            if (!onSaveStudentIndicatorsOrder) return;
                            if (
                              fromIdx === toIdx ||
                              fromIdx < 0 ||
                              toIdx < 0 ||
                              fromIdx >= unifiedEvalEntries.length ||
                              toIdx >= unifiedEvalEntries.length
                            ) {
                              return;
                            }
                            const nextEntries = [...unifiedEvalEntries];
                            const [moved] = nextEntries.splice(fromIdx, 1);
                            nextEntries.splice(toIdx, 0, moved);
                            const movedDesc =
                              moved.kind === 'grade'
                                ? moved.ind.descripcion
                                : moved.ind.descripcion;
                            runWithSupervisorConfirm(
                              {
                                title: 'Confirmar reordenamiento en boleta',
                                description: `¿Deseas mover este indicador de la posición #${fromIdx + 1} a la #${toIdx + 1} en la boleta de ${selectedStudent.nombres} ${selectedStudent.apellidos}?`,
                                details: [movedDesc],
                                confirmLabel: 'Aplicar orden',
                              },
                              () =>
                                onSaveStudentIndicatorsOrder(
                                  selectedStudent.id,
                                  nextEntries.map((item) => item.id)
                                )
                            );
                          };

                          return (
                            <div className="space-y-3">
                              {unifiedEvalEntries.map((entry, idx) => {
                                const isDropTarget =
                                  canReorderEval &&
                                  dragOverEvalIndex === idx &&
                                  draggingEvalIndex !== idx;

                                if (entry.kind === 'grade') {
                                  const ind = entry.ind;
                                  const bankMatch = (
                                    gradeIndicatorsBank[selectedStudent.grado] ?? []
                                  ).find((b) => b.id === ind.id);
                                  const isSpecific = Array.isArray(
                                    bankMatch?.estudianteIds
                                  );
                                  const specificCount = isSpecific
                                    ? bankMatch!.estudianteIds!.length
                                    : 0;
                                  return (
                                    <div
                                      key={ind.id}
                                      draggable={canReorderEval}
                                      onDragStart={(e) => {
                                        if (!canReorderEval) return;
                                        setDraggingEvalIndex(idx);
                                        e.dataTransfer.effectAllowed = 'move';
                                        e.dataTransfer.setData(
                                          'text/plain',
                                          String(idx)
                                        );
                                      }}
                                      onDragOver={(e) => {
                                        if (!canReorderEval) return;
                                        e.preventDefault();
                                        e.dataTransfer.dropEffect = 'move';
                                        if (dragOverEvalIndex !== idx) {
                                          setDragOverEvalIndex(idx);
                                        }
                                      }}
                                      onDrop={(e) => {
                                        if (!canReorderEval) return;
                                        e.preventDefault();
                                        const fromIdx = draggingEvalIndex;
                                        setDraggingEvalIndex(null);
                                        setDragOverEvalIndex(null);
                                        if (fromIdx !== null) {
                                          reorderEvalIndicators(fromIdx, idx);
                                        }
                                      }}
                                      onDragEnd={() => {
                                        setDraggingEvalIndex(null);
                                        setDragOverEvalIndex(null);
                                      }}
                                      className={`p-3.5 border rounded-xl space-y-3 transition-all ${
                                        isDropTarget
                                          ? 'border-blue-600 bg-blue-50/50'
                                          : draggingEvalIndex === idx
                                            ? 'border-slate-300 bg-slate-100 opacity-65'
                                            : 'border-slate-200 bg-white'
                                      }`}
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                                          {canReorderEval && (
                                            <span
                                              title="Arrastrar para reordenar en esta boleta"
                                              className="shrink-0 p-1 -ml-1 text-slate-400 hover:text-slate-700 cursor-grab active:cursor-grabbing"
                                            >
                                              <GripVertical className="w-4 h-4" />
                                            </span>
                                          )}
                                          <span className="text-xs font-bold text-slate-900 tabular-nums shrink-0">
                                            Indicador #{idx + 1}
                                          </span>
                                          <span className="text-[11px] font-medium text-slate-500">
                                            · Área: {ind.area || 'General'}
                                          </span>
                                          {isSpecific && !isSupervisor && (
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded">
                                              <UserCheck className="w-3 h-3 shrink-0" />
                                              <span>
                                                {specificCount === 1
                                                  ? 'Solo este alumno'
                                                  : `Específico (${specificCount} alumnos)`}
                                              </span>
                                            </span>
                                          )}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                          {!isReadOnlyLapso && !isSupervisor && isSpecific && bankMatch && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                void handleQuickRemoveIndicatorFromSelectedStudent(
                                                  ind.id
                                                )
                                              }
                                              title="Quitar este indicador de la boleta de este alumno"
                                              className="text-[11px] font-medium text-red-600 hover:text-red-700 hover:underline cursor-pointer"
                                            >
                                              Quitar
                                            </button>
                                          )}
                                          {!isReadOnlyLapso && !isSupervisor && bankMatch && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                if (canViewAllGrades || isMultiGradeTeacher) {
                                                  handleSelectBankGrade(
                                                    selectedStudent.grado,
                                                    true
                                                  );
                                                } else {
                                                  setActiveSection('indicadores');
                                                }
                                                setBankAreaMode('general');
                                                setBankScopeFilter('all');
                                                setExpandedAssignIndId(ind.id);
                                              }}
                                              className="text-[11px] font-medium text-slate-500 hover:text-indigo-700 hover:underline cursor-pointer"
                                            >
                                              Editar asignación
                                            </button>
                                          )}
                                          <span
                                            className={`text-[11px] font-semibold ${
                                              ind.nivel
                                                ? 'text-blue-800'
                                                : 'text-amber-700'
                                            }`}
                                          >
                                            {ind.nivel
                                              ? `Literal: ${ind.nivel}`
                                              : 'Pendiente por marcar'}
                                          </span>
                                          {canReorderEval && (
                                            <div className="flex items-center gap-0.5 pl-1 border-l border-slate-200">
                                              <button
                                                type="button"
                                                disabled={idx === 0}
                                                onClick={() =>
                                                  reorderEvalIndicators(
                                                    idx,
                                                    idx - 1
                                                  )
                                                }
                                                title="Subir indicador"
                                                className="p-1.5 sm:p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                                              >
                                                <ArrowUp className="w-3.5 h-3.5" />
                                              </button>
                                              <button
                                                type="button"
                                                disabled={
                                                  idx ===
                                                  unifiedEvalEntries.length - 1
                                                }
                                                onClick={() =>
                                                  reorderEvalIndicators(
                                                    idx,
                                                    idx + 1
                                                  )
                                                }
                                                title="Bajar indicador"
                                                className="p-1.5 sm:p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                                              >
                                                <ArrowDown className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      <p className="text-xs text-slate-800 leading-relaxed">
                                        {ind.descripcion}
                                      </p>

                                      <LiteralCheckGroup
                                        label={`Marcar literal para Indicador #${idx + 1}:`}
                                        value={ind.nivel}
                                        vineta={ind.vineta}
                                        hideVineta={isSupervisor}
                                        disabled={isReadOnlyLapso}
                                        onChange={(nivel) => {
                                          if (!isReadOnlyLapso) {
                                            handleUpdateStudentIndicatorNivel(
                                              ind.id,
                                              nivel
                                            );
                                          }
                                        }}
                                      />

                                      {bankMatch &&
                                        (onSaveIndicatorSupervisorReview ||
                                          Boolean(bankMatch.revisionSupervisor?.recomendacion?.trim())) && (
                                        <IndicatorSupervisorReviewBox
                                          key={`${ind.id}_${supReviewResetSeed}`}
                                          indicatorId={ind.id}
                                          indicatorText={ind.descripcion}
                                          revision={bankMatch.revisionSupervisor}
                                          sessionRole={session.role}
                                          isReadOnly={isReadOnlyLapso}
                                          onDirtyChange={handleSupReviewDirtyChange}
                                          onSaveSupervisorReview={
                                            onSaveIndicatorSupervisorReview
                                              ? (revision) =>
                                                  void onSaveIndicatorSupervisorReview({
                                                    scope: 'grade',
                                                    grado: selectedStudent.grado,
                                                    indicatorId: ind.id,
                                                    revision,
                                                  })
                                              : undefined
                                          }
                                          onUseCorrectionAsIndicator={
                                            onUseCorrectionAsIndicator && !isSupervisor
                                              ? (correctedText) =>
                                                  void onUseCorrectionAsIndicator({
                                                    scope: 'grade',
                                                    grado: selectedStudent.grado,
                                                    indicatorId: ind.id,
                                                    correctedText,
                                                  })
                                              : undefined
                                          }
                                          onAcceptRecommendation={
                                            onAcceptIndicatorRecommendation &&
                                            !isSupervisor &&
                                            !isAdmin
                                              ? () =>
                                                  void onAcceptIndicatorRecommendation({
                                                    scope: 'grade',
                                                    grado: selectedStudent.grado,
                                                    indicatorId: ind.id,
                                                  })
                                              : undefined
                                          }
                                          compact
                                        />
                                      )}

                                      {isAdmin && (
                                        <div className="space-y-1">
                                          <AdminAuditInfo
                                            isAdmin={isAdmin}
                                            audit={
                                              auditoriaActualizaciones
                                                ?.indicadoresEvaluados?.[
                                                `${selectedStudent.id}::${ind.id}`
                                              ]
                                            }
                                            label="Última estimación"
                                          />
                                          <AdminAuditInfo
                                            isAdmin={isAdmin}
                                            audit={
                                              bankMatch?.actualizadoPor ??
                                              auditoriaActualizaciones
                                                ?.indicadoresBanco?.[ind.id]
                                            }
                                            label="Indicador editado por"
                                          />
                                        </div>
                                      )}
                                    </div>
                                  );
                                }

                                const {
                                  materia,
                                  areaTeachers,
                                  studentExtraEvals,
                                  ind,
                                } = entry;
                                const displayNum = idx + 1;
                                const nivel = studentExtraEvals[ind.id] ?? '';
                                const vineta = normalizeIndicadorVineta(ind.vineta);
                                const isSpecific =
                                  Array.isArray(ind.estudianteIds) &&
                                  ind.estudianteIds.length > 0;
                                const specificCount = isSpecific
                                  ? ind.estudianteIds!.length
                                  : 0;

                                return (
                                  <div
                                    key={`${materia}_${ind.id}`}
                                    draggable={canReorderEval}
                                    onDragStart={(e) => {
                                      if (!canReorderEval) return;
                                      setDraggingEvalIndex(idx);
                                      e.dataTransfer.effectAllowed = 'move';
                                      e.dataTransfer.setData(
                                        'text/plain',
                                        String(idx)
                                      );
                                    }}
                                    onDragOver={(e) => {
                                      if (!canReorderEval) return;
                                      e.preventDefault();
                                      e.dataTransfer.dropEffect = 'move';
                                      if (dragOverEvalIndex !== idx) {
                                        setDragOverEvalIndex(idx);
                                      }
                                    }}
                                    onDrop={(e) => {
                                      if (!canReorderEval) return;
                                      e.preventDefault();
                                      const fromIdx = draggingEvalIndex;
                                      setDraggingEvalIndex(null);
                                      setDragOverEvalIndex(null);
                                      if (fromIdx !== null) {
                                        reorderEvalIndicators(fromIdx, idx);
                                      }
                                    }}
                                    onDragEnd={() => {
                                      setDraggingEvalIndex(null);
                                      setDragOverEvalIndex(null);
                                    }}
                                    className={`p-3.5 border rounded-xl space-y-3 transition-all ${
                                      isDropTarget
                                        ? 'border-blue-600 bg-blue-50/50'
                                        : draggingEvalIndex === idx
                                          ? 'border-slate-300 bg-slate-100 opacity-65'
                                          : 'border-slate-200 bg-slate-50/40'
                                    }`}
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                                        {canReorderEval && (
                                          <span
                                            title="Arrastrar para reordenar en esta boleta"
                                            className="shrink-0 p-1 -ml-1 text-slate-400 hover:text-slate-700 cursor-grab active:cursor-grabbing"
                                          >
                                            <GripVertical className="w-4 h-4" />
                                          </span>
                                        )}
                                        <span className="text-xs font-bold text-slate-900 tabular-nums shrink-0">
                                          Indicador #{displayNum}
                                        </span>
                                        <span className="text-[11px] font-semibold text-indigo-800">
                                          · Extraacadémica: {materia}
                                        </span>
                                        {areaTeachers.length > 0 && (
                                          <span className="text-[11px] text-slate-500 truncate">
                                            (Prof. {areaTeachers.join(', ')})
                                          </span>
                                        )}
                                        {isSpecific && !isSupervisor && (
                                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded">
                                            <UserCheck className="w-3 h-3 shrink-0" />
                                            <span>
                                              {specificCount === 1
                                                ? 'Solo este alumno'
                                                : `Específico (${specificCount} alumnos)`}
                                            </span>
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex flex-wrap items-center gap-2">
                                        {!isReadOnlyLapso && !isSupervisor && canManageExtraEvaluacion && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setBankAreaMode(materia);
                                              handleSelectBankGrade(
                                                selectedStudent.grado,
                                                true
                                              );
                                              setBankScopeFilter('all');
                                              setExpandedAssignIndId(ind.id);
                                            }}
                                            className="text-[11px] font-medium text-slate-500 hover:text-indigo-700 hover:underline cursor-pointer"
                                          >
                                            Editar en banco
                                          </button>
                                        )}
                                        {!isReadOnlyLapso && canManageExtraEvaluacion && nivel && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              runWithSupervisorConfirm(
                                                {
                                                  title: 'Confirmar limpieza de estimación',
                                                  description: `¿Deseas quitar la estimación de ${materia} para ${selectedStudent.nombres} ${selectedStudent.apellidos}?`,
                                                  details: [
                                                    ind.descripcion,
                                                    `Estimación actual: ${nivel} → Sin evaluar`,
                                                  ],
                                                  confirmLabel: 'Limpiar estimación',
                                                },
                                                () =>
                                                  onUpdateExtraEvaluacion?.(
                                                    selectedStudent.id,
                                                    ind.id,
                                                    ''
                                                  )
                                              )
                                            }
                                            className="text-[11px] font-medium text-slate-500 hover:text-red-600 hover:underline cursor-pointer"
                                          >
                                            Limpiar
                                          </button>
                                        )}
                                        <span
                                          className={`text-[11px] font-semibold ${
                                            nivel
                                              ? 'text-blue-800'
                                              : 'text-amber-700'
                                          }`}
                                        >
                                          {nivel
                                            ? `Estimación: ${nivel}`
                                            : 'Pendiente por evaluar'}
                                        </span>
                                        {canReorderEval && (
                                          <div className="flex items-center gap-0.5 pl-1 border-l border-slate-200">
                                            <button
                                              type="button"
                                              disabled={idx === 0}
                                              onClick={() =>
                                                reorderEvalIndicators(
                                                  idx,
                                                  idx - 1
                                                )
                                              }
                                              title="Subir indicador"
                                              className="p-1.5 sm:p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                                            >
                                              <ArrowUp className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              disabled={
                                                idx ===
                                                unifiedEvalEntries.length - 1
                                              }
                                              onClick={() =>
                                                reorderEvalIndicators(
                                                  idx,
                                                  idx + 1
                                                )
                                              }
                                              title="Bajar indicador"
                                              className="p-1.5 sm:p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                                            >
                                              <ArrowDown className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    <p className="text-xs text-slate-800 leading-relaxed">
                                      {ind.descripcion}
                                    </p>

                                    <LiteralCheckGroup
                                      label={
                                        canManageExtraEvaluacion && !isReadOnlyLapso
                                          ? `Estimación para Indicador #${displayNum} (${materia}):`
                                          : `Estimación de ${materia} (Solo lectura):`
                                      }
                                      value={nivel}
                                      vineta={vineta}
                                      hideVineta={isSupervisor}
                                      disabled={!canManageExtraEvaluacion || isReadOnlyLapso}
                                      onChange={(nextNivel) => {
                                        if (isReadOnlyLapso) return;
                                        runWithSupervisorConfirm(
                                          {
                                            title: 'Confirmar estimación extraacadémica',
                                            description: `¿Deseas asignar "${nextNivel}" en ${materia} para ${selectedStudent.nombres} ${selectedStudent.apellidos}?`,
                                            details: [
                                              ind.descripcion,
                                              `Estimación: ${nivel || 'Sin evaluar'} → ${nextNivel}`,
                                            ],
                                            confirmLabel: 'Confirmar estimación',
                                          },
                                          () =>
                                            onUpdateExtraEvaluacion?.(
                                              selectedStudent.id,
                                              ind.id,
                                              nextNivel
                                            )
                                        );
                                      }}
                                    />

                                    {(onSaveIndicatorSupervisorReview ||
                                      Boolean(ind.revisionSupervisor?.recomendacion?.trim())) && (
                                      <IndicatorSupervisorReviewBox
                                        key={`${materia}_${ind.id}_${supReviewResetSeed}`}
                                        indicatorId={ind.id}
                                        indicatorText={ind.descripcion}
                                        revision={ind.revisionSupervisor}
                                        sessionRole={session.role}
                                        isReadOnly={isReadOnlyLapso}
                                        onDirtyChange={handleSupReviewDirtyChange}
                                        onSaveSupervisorReview={
                                          onSaveIndicatorSupervisorReview
                                            ? (revision) =>
                                                void onSaveIndicatorSupervisorReview({
                                                  scope: 'extra',
                                                  grado: selectedStudent.grado,
                                                  indicatorId: ind.id,
                                                  materia,
                                                  revision,
                                                })
                                            : undefined
                                        }
                                        onUseCorrectionAsIndicator={
                                          isAdmin && onUseCorrectionAsIndicator
                                            ? (correctedText) =>
                                                void onUseCorrectionAsIndicator({
                                                  scope: 'extra',
                                                  grado: selectedStudent.grado,
                                                  indicatorId: ind.id,
                                                  materia,
                                                  correctedText,
                                                })
                                            : undefined
                                        }
                                        compact
                                      />
                                    )}

                                    {isAdmin && (
                                      <div className="space-y-1">
                                        <AdminAuditInfo
                                          isAdmin={isAdmin}
                                          audit={
                                            auditoriaActualizaciones
                                              ?.indicadoresEvaluados?.[
                                              `${selectedStudent.id}::${ind.id}`
                                            ]
                                          }
                                          label="Última estimación"
                                        />
                                        <AdminAuditInfo
                                          isAdmin={isAdmin}
                                          audit={
                                            ind.actualizadoPor ??
                                            auditoriaActualizaciones
                                              ?.indicadoresBanco?.[ind.id]
                                          }
                                          label="Indicador editado por"
                                        />
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </section>
                    );
                  })()}

                  {/* 3. Recomendaciones */}
                  {(() => {
                    const activeRecomendacionesValue =
                      isSupervisor && supStudentDraft?.id === selectedStudent.id
                        ? supRecomendacionesDraft
                        : selectedBoleta.recomendaciones;
                    const isSupRecDirty =
                      !isReadOnlyLapso &&
                      isSupervisor &&
                      supStudentDraft?.id === selectedStudent.id &&
                      supRecomendacionesDraft !== selectedBoleta.recomendaciones;

                    return (
                  <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold text-slate-800">
                        3. Observaciones y recomendaciones
                      </h3>
                      {isSupervisor && !isReadOnlyLapso && (
                        <span className="text-[10px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                          Requiere confirmación al guardar
                        </span>
                      )}
                    </div>
                    <AutoGrowTextarea
                      disallowLineBreaks
                      disabled={isReadOnlyLapso}
                      value={activeRecomendacionesValue}
                      onValueChange={(val) => {
                        if (isReadOnlyLapso) return;
                        if (isSupervisor) {
                          setSupRecomendacionesDraft(val);
                        } else {
                          onUpdateBoleta({
                            ...selectedBoleta,
                            recomendaciones: val,
                          });
                        }
                      }}
                      placeholder="Escribe las recomendaciones pedagógicas para el estudiante y representante..."
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-600"
                    />
                    {isSupRecDirty && (
                      <div className="pt-2 border-t border-amber-200 flex flex-wrap items-center justify-between gap-2 bg-amber-50/70 px-3 py-2 rounded-lg">
                        <span className="text-[11px] font-medium text-amber-950">
                          Observaciones modificadas pendientes por confirmar.
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setSupRecomendacionesDraft(
                                selectedBoleta.recomendaciones
                              )
                            }
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const recSnapshot = supRecomendacionesDraft;
                              runWithSupervisorConfirm(
                                {
                                  title: 'Confirmar observaciones y recomendaciones',
                                  description: `¿Deseas guardar las observaciones de la boleta de ${selectedStudent.nombres} ${selectedStudent.apellidos}?`,
                                  details: [
                                    recSnapshot.trim()
                                      ? recSnapshot.trim()
                                      : '(Observaciones vacías)',
                                  ],
                                  confirmLabel: 'Guardar recomendaciones',
                                },
                                () => {
                                  onUpdateBoleta({
                                    ...selectedBoleta,
                                    recomendaciones: recSnapshot,
                                  });
                                }
                              );
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>Guardar recomendaciones</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                    );
                  })()}
                </div>

                {/* Columna derecha en escritorio / pestaña Documento en móvil: Boleta en vivo (SOLO LECTURA) */}
                {previewCollapsed && mobilePane !== 'documento' ? (
                  <aside
                    aria-label="Vista previa retraída"
                    className="hidden lg:flex w-14 border-l border-slate-200 bg-white flex-col items-center py-3 gap-2.5 shrink-0"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewCollapsed(false)}
                      title="Expandir vista previa de la boleta"
                      aria-label="Expandir vista previa de la boleta"
                      className="w-10 h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4 stroke-[2.75]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPreviewCollapsed(false)}
                      title={
                        previewOverflow?.isOverflowing
                          ? `Atención: la boleta excede 1 página (+${previewOverflow.excessMm.toFixed(1)} mm)`
                          : 'Ver vista previa'
                      }
                      aria-label="Ver vista previa"
                      className={`relative w-10 h-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                        previewOverflow?.isOverflowing
                          ? 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300'
                          : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
                      }`}
                    >
                      <Eye className="w-4 h-4" />
                      {previewOverflow?.isOverflowing && (
                        <span
                          aria-hidden="true"
                          className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-red-600 ring-2 ring-white"
                        />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadStudentPdf}
                      title="Descargar PDF"
                      aria-label="Descargar PDF"
                      className="w-10 h-10 rounded-lg bg-blue-700 hover:bg-blue-800 text-white shadow-xs flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setExpandedPreviewOpen(true)}
                      title="Ampliar documento"
                      aria-label="Ampliar documento"
                      className="w-10 h-10 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Maximize2 className="w-4 h-4" />
                    </button>

                    <div className="mt-auto pb-2 select-none">
                      <span className="[writing-mode:vertical-rl] rotate-180 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Vista previa
                      </span>
                    </div>
                  </aside>
                ) : (
                  <aside
                    className={`w-full lg:w-[360px] xl:w-[440px] 2xl:w-[510px] min-w-0 lg:border-l border-slate-200 bg-slate-100 flex-col shrink-0 overflow-hidden ${
                      mobilePane === 'documento' ? 'flex flex-1' : 'hidden lg:flex'
                    }`}
                  >
                    <div className="bg-white border-b border-slate-200 px-3 sm:px-4 py-2.5 space-y-2 shrink-0 min-w-0">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="min-w-0 flex-1">
                          <h3 className="text-xs font-bold text-slate-900 truncate">
                            Vista previa del documento
                          </h3>
                          <p className="text-[11px] text-slate-500 truncate">
                            Solo lectura · Actualización en vivo
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setExpandedPreviewOpen(true)}
                            title="Ampliar documento"
                            aria-label="Ampliar documento"
                            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer transition-colors"
                          >
                            <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                            <span className="hidden xl:inline">Ampliar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPreviewCollapsed(true)}
                            title="Retraer vista previa"
                            aria-label="Retraer vista previa"
                            className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-md shadow-xs cursor-pointer whitespace-nowrap transition-colors"
                          >
                            <span>Retraer</span>
                            <ChevronRight className="w-3.5 h-3.5 stroke-[2.75]" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={handleDownloadStudentPdf}
                          className="flex-1 min-w-[100px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5 shrink-0" />
                          <span>Descargar PDF</span>
                        </button>

                        <button
                          type="button"
                          disabled={roleAccessibleStudents.length === 0}
                          onClick={openBatchDownloadModal}
                          title="Descargar boletas por grado o todos los grados"
                          className="flex-1 min-w-[92px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md disabled:opacity-45 cursor-pointer whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5 shrink-0" />
                          <span>Por grado</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleShareStudentBoleta}
                          title="Compartir boleta en PDF"
                          className="flex-1 min-w-[92px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                        >
                          <Share2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Compartir</span>
                        </button>
                      </div>
                    </div>

                    {shareFeedback && (
                      <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2 text-xs text-emerald-900 font-medium shrink-0">
                        {shareFeedback}
                      </div>
                    )}

                    {previewOverflow?.isOverflowing && (
                      <div
                        role="alert"
                        className="bg-red-600 text-white border-b border-red-700 px-4 py-2 text-xs flex items-start gap-2 shrink-0"
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>
                          <strong>Excede 1 página (+{previewOverflow.excessMm.toFixed(1)} mm):</strong>{' '}
                          la boleta debe caber en una sola hoja. Reduce textos o ajusta el espacio en la plantilla.
                        </span>
                      </div>
                    )}

                    <div className="flex-1 overflow-auto drafting-desk-bg p-5 flex justify-center items-start">
                      <BoletaPreviewSheet
                        template={activeTemplate}
                        plantel={plantel}
                        estudiante={selectedStudent}
                        boleta={selectedBoletaForDocument ?? selectedBoleta}
                        zoom={0.56}
                        onOverflowChange={setPreviewOverflow}
                      />
                    </div>

                    {isAdmin && onRepairBoletaTable && (
                      <div className="bg-white border-t border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 shrink-0">
                        <span>Plantilla: {activeTemplate.name}</span>
                        <button
                          type="button"
                          onClick={onRepairBoletaTable}
                          className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:text-amber-800 hover:underline cursor-pointer"
                        >
                          <Wrench className="w-3 h-3" />
                          <span>Corregir tabla</span>
                        </button>
                      </div>
                    )}
                  </aside>
                )}
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-6">
                <div className="text-center max-w-sm">
                  <p className="text-sm font-semibold text-slate-700">
                    Selecciona un estudiante
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Elige un alumno de la lista izquierda o registra uno nuevo para editar su boleta y ver el documento en vivo.
                  </p>
                </div>
              </div>
            )}
          </main>
          </div>
        </div>
      )}

      {/* Modal ampliado del documento (solo lectura + descarga/impresión/compartir) */}
      {expandedPreviewOpen && selectedStudent && selectedBoleta && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px] z-50 flex items-center justify-center p-4"
          onClick={() => setExpandedPreviewOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold text-slate-900 truncate">
                  Boleta de {selectedStudent.nombres} {selectedStudent.apellidos}
                </h3>
                <p className="text-xs text-slate-500">
                  Documento generado solo lectura · {selectedStudent.grado}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 max-w-full">
                <button
                  type="button"
                  onClick={handleDownloadStudentPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>Descargar PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareStudentBoleta}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Compartir</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5 shrink-0" />
                  <span>Imprimir</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedPreviewOpen(false)}
                  aria-label="Cerrar vista ampliada"
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {previewOverflow?.isOverflowing && (
              <div
                role="alert"
                className="px-5 py-2.5 bg-red-600 text-white text-xs flex items-center gap-2 shrink-0"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  <strong>¡Atención! Excede 1 página (+{previewOverflow.excessMm.toFixed(1)} mm):</strong>{' '}
                  el contenido marcado en rojo sobrepasa el límite de una hoja.
                </span>
              </div>
            )}

            <div className="flex-1 overflow-auto drafting-desk-bg p-6">
              <BoletaPreviewSheet
                template={activeTemplate}
                plantel={plantel}
                estudiante={selectedStudent}
                boleta={selectedBoletaForDocument ?? selectedBoleta}
                zoom={0.85}
                onOverflowChange={setPreviewOverflow}
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal de verificación estricta para eliminar alumno */}
      {studentPendingDelete && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-student-modal-title"
          onClick={closeDeleteStudentModal}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              closeDeleteStudentModal();
            }
          }}
        >
          <form
            onSubmit={handleConfirmDeleteStudent}
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-red-200 rounded-xl shadow-2xl w-full max-w-md max-h-[92dvh] overflow-y-auto"
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-red-100 bg-red-50/70 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-red-100 text-red-700 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h3
                    id="delete-student-modal-title"
                    className="text-sm font-bold text-red-950"
                  >
                    Verificación para eliminar alumno
                  </h3>
                  <p className="text-[11px] text-red-800 mt-0.5">
                    Esta acción es permanente y no se puede deshacer.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDeleteStudentModal}
                aria-label="Cerrar ventana"
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <div className="text-[11px] text-slate-500">
                  Se eliminará al estudiante junto con toda su boleta y sus literales evaluados:
                </div>
                <div className="text-sm font-bold text-slate-900 select-none">
                  {expectedDeleteStudentName}
                </div>
                <div className="text-[11px] text-slate-600">
                  {studentPendingDelete.grado} · Representante:{' '}
                  {studentPendingDelete.representante}
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deleteConfirmAcknowledged}
                  onChange={(e) =>
                    setDeleteConfirmAcknowledged(e.target.checked)
                  }
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-500 shrink-0 cursor-pointer"
                />
                <span className="text-xs text-slate-800 leading-relaxed">
                  Estoy completamente seguro(a) de eliminar a este alumno y
                  entiendo que se perderá su boleta de forma definitiva.
                </span>
              </label>

              <div className="space-y-1.5">
                <label
                  htmlFor="confirm-delete-student-name"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Para confirmar, escribe el nombre completo tal cual aparece arriba:
                </label>
                <input
                  id="confirm-delete-student-name"
                  type="text"
                  value={deleteConfirmNameInput}
                  onChange={(e) => setDeleteConfirmNameInput(e.target.value)}
                  placeholder="Escribe el nombre completo tal cual..."
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  autoFocus
                  className={`w-full px-3 py-2 text-xs rounded-lg border focus:outline-none ${
                    isDeleteNameExactMatch
                      ? 'border-emerald-500 bg-emerald-50/40 text-slate-900'
                      : deleteConfirmNameInput.length > 0
                        ? 'border-red-300 bg-red-50/30 text-slate-900 focus:border-red-500'
                        : 'border-slate-300 bg-white text-slate-900 focus:border-red-500'
                  }`}
                />
                {deleteConfirmNameInput.length > 0 && !isDeleteNameExactMatch && (
                  <p className="text-[11px] text-red-700">
                    {deleteConfirmNameInput.trim().toLowerCase() ===
                    expectedDeleteStudentName.toLowerCase()
                      ? 'Casi coincide: respeta mayúsculas, minúsculas y tildes tal cual.'
                      : 'Escribe el nombre y apellido exactamente igual que arriba.'}
                  </p>
                )}
                {isDeleteNameExactMatch && (
                  <p className="text-[11px] text-emerald-700 font-medium flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>Nombre verificado correctamente.</span>
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeDeleteStudentModal}
                  className="w-full sm:w-auto px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!canConfirmDeleteStudent}
                  className={`w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    canConfirmDeleteStudent
                      ? 'bg-red-600 hover:bg-red-700 text-white cursor-pointer'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar alumno definitivamente</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal de confirmación para eliminar indicador del grado */}
      {indicatorPendingDelete && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] z-50 flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-indicator-modal-title"
          onClick={closeDeleteIndicatorModal}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              closeDeleteIndicatorModal();
            }
          }}
        >
          <form
            onSubmit={handleConfirmDeleteIndicator}
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-red-200 rounded-xl shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto"
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-red-100 bg-red-50/70 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-red-100 text-red-700 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h3
                    id="delete-indicator-modal-title"
                    className="text-sm font-bold text-red-950"
                  >
                    Confirmar eliminación de indicador
                  </h3>
                  <p className="text-[11px] text-red-800 mt-0.5">
                    Grado afectado: {activeBankGrado}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDeleteIndicatorModal}
                aria-label="Cerrar ventana"
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-700">
                  Área: {indicatorPendingDelete.area || 'Sin área'}
                </div>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {indicatorPendingDelete.descripcion}
                </p>
                <div className="pt-1 text-[11px] text-slate-600 tabular-nums">
                  Se quitará de{' '}
                  <strong>{affectedStudentsInBankGrade}</strong> boleta(s) de{' '}
                  {activeBankGrado}
                  {pendingIndicatorEvaluatedCount > 0 && (
                    <span className="text-amber-800 font-semibold">
                      {' '}
                      ({pendingIndicatorEvaluatedCount} ya tiene(n) literal evaluado)
                    </span>
                  )}
                  .
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deleteIndConfirmed}
                  onChange={(e) => setDeleteIndConfirmed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-500 shrink-0 cursor-pointer"
                />
                <span className="text-xs text-slate-800 leading-relaxed">
                  Confirmo que deseo eliminar este indicador del banco de{' '}
                  <strong>{activeBankGrado}</strong> y de todas las boletas de
                  ese grado.
                </span>
              </label>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeDeleteIndicatorModal}
                  className="w-full sm:w-auto px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!deleteIndConfirmed}
                  className={`w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    deleteIndConfirmed
                      ? 'bg-red-600 hover:bg-red-700 text-white cursor-pointer'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar indicador</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Popup modal: Indicador duplicado en el mismo grado */}
      {duplicateIndicatorModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dup-ind-modal-title"
          onClick={() => setDuplicateIndicatorModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-xl border border-amber-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 bg-amber-50 border-b border-amber-200 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h3
                    id="dup-ind-modal-title"
                    className="text-sm font-bold text-amber-950"
                  >
                    No se puede registrar indicador duplicado
                  </h3>
                  <p className="text-[11px] text-amber-800 mt-0.5">
                    Ya hay un indicador igual registrado en el mismo grado.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDuplicateIndicatorModal(null)}
                aria-label="Cerrar aviso"
                className="p-1 text-amber-700 hover:text-amber-950 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              <p className="text-xs text-slate-700 leading-relaxed">
                No es posible registrar nuevamente el indicador{' '}
                <strong className="text-slate-900">
                  “{duplicateIndicatorModal.descripcion}”
                </strong>{' '}
                porque ya existe en:
              </p>

              <div className="space-y-2 max-h-48 overflow-y-auto">
                {duplicateIndicatorModal.matches.map((m) => {
                  const matchGradeStudents = estudiantes.filter(
                    (st) => st.grado === m.grado
                  );
                  const scopeInfo = describeIndicatorScope(
                    m.existing.estudianteIds,
                    matchGradeStudents
                  );
                  return (
                    <div
                      key={`${m.grado}_${m.existing.id}`}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-900">
                        <span>{m.grado}</span>
                        <span className="text-slate-500 font-medium">
                          Área: {m.existing.area || 'General'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700">
                        {m.existing.descripcion}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] text-indigo-800 font-medium">
                        <UserCheck className="w-3 h-3 shrink-0" />
                        <span>Alcance actual: {scopeInfo.badgeText}</span>
                        {scopeInfo.namesPreview && (
                          <span className="text-slate-500 font-normal">
                            ({scopeInfo.namesPreview})
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {(() => {
                const singleMatch =
                  duplicateIndicatorModal.matches.length === 1
                    ? duplicateIndicatorModal.matches[0]
                    : null;
                const requested = duplicateIndicatorModal.requestedStudentIds ?? [];
                const canMergeNewStudents =
                  Boolean(singleMatch) &&
                  Array.isArray(singleMatch?.existing.estudianteIds) &&
                  requested.some(
                    (id) => !singleMatch!.existing.estudianteIds!.includes(id)
                  );
                return (
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    {canMergeNewStudents && (
                      <button
                        type="button"
                        onClick={() => void handleMergeRequestedStudentsIntoDuplicate()}
                        className="px-3.5 py-2 text-xs font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg cursor-pointer"
                      >
                        Asignar también a los alumnos seleccionados
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDuplicateIndicatorModal(null)}
                      className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                    >
                      Entendido
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Descargar todas las boletas por grado o todos los grados */}
      {batchDownloadOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="batch-download-modal-title"
          onClick={() => {
            if (!batchDownloadBusy) setBatchDownloadOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                  <Download className="w-4 h-4" />
                </div>
                <div>
                  <h3
                    id="batch-download-modal-title"
                    className="text-sm font-bold text-slate-900"
                  >
                    Descargar boletas en lote
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {canViewAllGrades
                      ? 'Descarga un grado específico o todos los grados del plantel.'
                      : isMultiGradeTeacher
                        ? 'Descarga un nivel específico o todos tus niveles asignados.'
                        : `Descarga todas las boletas de ${session.grado}.`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={batchDownloadBusy}
                onClick={() => setBatchDownloadOpen(false)}
                aria-label="Cerrar"
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {canViewAllGrades || isMultiGradeTeacher ? (
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-800">
                    Grado / Alcance a descargar
                  </span>
                  <select
                    value={batchDownloadScope}
                    disabled={batchDownloadBusy}
                    onChange={(e) => {
                      setBatchDownloadScope(
                        e.target.value as GradoEscolar | 'Todos' | 'Educacion Inicial'
                      );
                      setBatchDownloadFeedback(null);
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700 cursor-pointer"
                  >
                    <option value="Todos">
                      {canViewAllGrades
                        ? `Todos los grados (${roleAccessibleStudents.length} boletas)`
                        : `Todos mis niveles (${roleAccessibleStudents.length} boletas)`}
                    </option>
                    {availableGradosForUser.filter((g) => isInicialNivel(g)).length >
                      1 && (
                      <option value="Educacion Inicial">
                        Educación Inicial (1er-3er Nivel) (
                        {
                          roleAccessibleStudents.filter(
                            (est) =>
                              isInicialNivel(est.grado) &&
                              boletaByStudentId.has(est.id)
                          ).length
                        }{' '}
                        boletas)
                      </option>
                    )}
                    {availableGradosForUser.map((g) => {
                      const count = roleAccessibleStudents.filter(
                        (est) => est.grado === g && boletaByStudentId.has(est.id)
                      ).length;
                      return (
                        <option key={g} value={g}>
                          {g} ({count} {count === 1 ? 'boleta' : 'boletas'})
                        </option>
                      );
                    })}
                  </select>
                </label>
              ) : (
                <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-blue-950">
                    Grado asignado: {session.grado}
                  </span>
                  <span className="font-bold text-blue-800 tabular-nums">
                    {batchTargetEntries.length} boleta(s)
                  </span>
                </div>
              )}

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-800">
                  Formato de descarga
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={batchDownloadBusy}
                    onClick={() => setBatchDownloadFormat('zip')}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      batchDownloadFormat === 'zip'
                        ? 'border-blue-700 bg-blue-50/70 text-blue-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold">Archivo ZIP ordenado</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Carpetas por Educación Inicial y grados, con un PDF por alumno
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={batchDownloadBusy}
                    onClick={() => setBatchDownloadFormat('combined_pdf')}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      batchDownloadFormat === 'combined_pdf'
                        ? 'border-blue-700 bg-blue-50/70 text-blue-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold">PDF único</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Todas las boletas juntas en un solo archivo .pdf
                    </div>
                  </button>
                </div>

                {batchDownloadFormat === 'zip' &&
                  (canViewAllGrades || isMultiGradeTeacher) && (
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed">
                      <strong className="text-slate-800 block mb-0.5">
                        Estructura ordenada al extraer el ZIP:
                      </strong>
                      <span className="font-mono-code text-[10px] text-slate-700">
                        01 - Educacion Inicial/ (01 - 1er Nivel, 02 - 2do Nivel, 03 - 3er Nivel) → 02 - 1er Grado/ → 03 - 2do Grado/ … → 07 - 6to Grado/
                      </span>
                    </div>
                  )}
              </div>

              {batchTargetEntries.length === 0 && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  No hay estudiantes con boleta registrados en este alcance.
                </div>
              )}

              {batchDownloadBusy && batchDownloadProgress && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-medium text-slate-700 tabular-nums">
                    <span>Generando boletas en PDF...</span>
                    <span>
                      {batchDownloadProgress.current} / {batchDownloadProgress.total}
                    </span>
                  </div>
                  <progress
                    value={batchDownloadProgress.current}
                    max={Math.max(1, batchDownloadProgress.total)}
                    className="w-full h-2 rounded-full overflow-hidden appearance-none [&::-webkit-progress-bar]:bg-slate-100 [&::-webkit-progress-value]:bg-blue-700 [&::-moz-progress-bar]:bg-blue-700"
                  />
                </div>
              )}

              {batchDownloadFeedback && (
                <div
                  className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 ${
                    batchDownloadFeedback.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {batchDownloadFeedback.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  )}
                  <span>{batchDownloadFeedback.text}</span>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={batchDownloadBusy}
                  onClick={() => setBatchDownloadOpen(false)}
                  className="w-full sm:w-auto px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  disabled={batchDownloadBusy || batchTargetEntries.length === 0}
                  onClick={() => void handleExecuteBatchDownload()}
                  className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-45"
                >
                  {batchDownloadBusy ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Generando...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        Descargar ({batchTargetEntries.length})
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal obligatorio de confirmación para acciones de Supervisor */}
      {pendingSupervisorConfirm && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="supervisor-confirm-modal-title"
          onClick={() => {
            if (supervisorConfirmBusy) return;
            pendingSupervisorConfirm.onCancel?.();
            setPendingSupervisorConfirm(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !supervisorConfirmBusy) {
              pendingSupervisorConfirm.onCancel?.();
              setPendingSupervisorConfirm(null);
            }
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md bg-white rounded-xl border shadow-2xl overflow-hidden ${
              pendingSupervisorConfirm.danger
                ? 'border-red-200'
                : 'border-amber-200'
            }`}
          >
            <div
              className={`px-4 sm:px-5 py-3.5 border-b flex items-start justify-between gap-3 ${
                pendingSupervisorConfirm.danger
                  ? 'bg-red-50 border-red-100'
                  : 'bg-amber-50 border-amber-200'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                    pendingSupervisorConfirm.danger
                      ? 'bg-red-100 text-red-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3
                    id="supervisor-confirm-modal-title"
                    className={`text-sm font-bold ${
                      pendingSupervisorConfirm.danger
                        ? 'text-red-950'
                        : 'text-amber-950'
                    }`}
                  >
                    {pendingSupervisorConfirm.title}
                  </h3>
                  <p
                    className={`text-[11px] mt-0.5 ${
                      pendingSupervisorConfirm.danger
                        ? 'text-red-800'
                        : 'text-amber-800'
                    }`}
                  >
                    Confirmación obligatoria de supervisión
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={supervisorConfirmBusy}
                onClick={() => {
                  pendingSupervisorConfirm.onCancel?.();
                  setPendingSupervisorConfirm(null);
                }}
                aria-label="Cancelar operación"
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5">
              <p className="text-xs text-slate-800 leading-relaxed">
                {pendingSupervisorConfirm.description}
              </p>

              {pendingSupervisorConfirm.details &&
                pendingSupervisorConfirm.details.length > 0 && (
                  <ul className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1 text-[11px] text-slate-700 max-h-40 overflow-y-auto">
                    {pendingSupervisorConfirm.details.map((detail, idx) => (
                      <li key={idx} className="leading-snug">
                        • {detail}
                      </li>
                    ))}
                  </ul>
                )}

              <p className="text-[11px] text-slate-500">
                Si realizaste este cambio por error, pulsa <strong>Cancelar</strong> y no se guardará nada.
              </p>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={supervisorConfirmBusy}
                  onClick={() => {
                    pendingSupervisorConfirm.onCancel?.();
                    setPendingSupervisorConfirm(null);
                  }}
                  className="w-full sm:w-auto px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer disabled:opacity-45"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={supervisorConfirmBusy}
                  onClick={async () => {
                    setSupervisorConfirmBusy(true);
                    try {
                      await pendingSupervisorConfirm.onConfirm();
                      setPendingSupervisorConfirm(null);
                    } finally {
                      setSupervisorConfirmBusy(false);
                    }
                  }}
                  className={`w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer disabled:opacity-50 ${
                    pendingSupervisorConfirm.danger
                      ? 'bg-red-600 hover:bg-red-700'
                      : (pendingSupervisorConfirm.confirmLabel ?? '')
                            .toLowerCase()
                            .includes('guardar')
                        ? 'bg-green-700 hover:bg-green-800'
                        : 'bg-amber-700 hover:bg-amber-800'
                  }`}
                >
                  {supervisorConfirmBusy ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {pendingSupervisorConfirm.confirmLabel ||
                          'Confirmar cambio'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <VerificarEvaluacionModal
        isOpen={verifyEvalOpen}
        onClose={() => setVerifyEvalOpen(false)}
        mode="boleta"
        sessionRole={session.role}
        availableGrados={availableGradosForUser}
        initialGrado={verifyEvalInitialGrado}
        estudiantes={roleAccessibleStudents}
        boletas={boletas}
        extraIndicadoresBanco={extraIndicadoresBanco}
        extraEvaluaciones={extraEvaluaciones}
        indicadoresOrdenPorGrado={indicadoresOrdenPorGrado}
        indicadoresOrdenPorEstudiante={indicadoresOrdenPorEstudiante}
        onSelectStudent={(est) => {
          if (
            (canViewAllGrades || isMultiGradeTeacher) &&
            gradeFilter !== 'Todos' &&
            gradeFilter !== est.grado
          ) {
            setGradeFilter(est.grado);
          }
          if (
            searchQuery.trim() &&
            !matchesStudentGlobalSearch(
              est,
              boletaByStudentId.get(est.id),
              searchQuery
            )
          ) {
            setSearchQuery('');
          }
          setSelectedStudentId(est.id);
          setMobilePane('boleta');
        }}
      />

      <StudentRegisterModal
        isOpen={showNewStudentForm && !isReadOnlyLapso}
        onClose={() => setShowNewStudentForm(false)}
        availableGrados={availableGradosForUser}
        defaultGrado={
          gradeFilter !== 'Todos' && availableGradosForUser.includes(gradeFilter)
            ? gradeFilter
            : session.grado ?? availableGradosForUser[0] ?? '1er Grado'
        }
        existingStudents={estudiantes}
        requireSupervisorConfirm={isSupervisor}
        onCreate={handleRegisterStudentFromModal}
      />

      {canTransferStudents && onTransferStudents && (
        <TransferStudentsModal
          isOpen={transferModalOpen && !isReadOnlyLapso}
          onClose={() => {
            setTransferModalOpen(false);
            setTransferInitialStudent(null);
          }}
          estudiantes={estudiantes}
          boletas={boletas}
          initialStudent={transferInitialStudent}
          initialGradoFilter={gradeFilter}
          onConfirmTransfer={onTransferStudents}
        />
      )}
    </div>
  );
};
