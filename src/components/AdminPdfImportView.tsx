import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  FileSpreadsheet,
  FileUp,
  Loader2,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { SUPABASE_MIGRATION_GRADOS_SQL } from '../data/supabaseSchemaSql';
import {
  ConfiguracionPlantel,
  Estudiante,
  GRADOS_ESCOLARES,
  GradoEscolar,
  INICIAL_NIVELES,
  Maestra,
  TipoCedula,
  getGradoOrderIndex,
  getMaestraGrados,
  isInicialNivel,
} from '../types/school';
import {
  ParsedPdfStudent,
  ParsedSapceRoster,
  parseSapceRosterPdfFile,
} from '../utils/pdfRosterParser';
import {
  normalizeTeacherUsername,
  suggestUniqueTeacherUsername,
} from '../utils/teacherAccounts';

export interface ImportableStudentDraft extends ParsedPdfStudent {
  selected: boolean;
}

export interface ImportableRosterDraft {
  id: string;
  fileName: string;
  plantelNombre: string;
  codigoOmad: string;
  anioEscolar: string;
  grado: GradoEscolar;
  seccion: string;
  docenteNombre: string;
  docenteUsuario?: string;
  totalPages: number;
  warnings: string[];
  students: ImportableStudentDraft[];
}

export type DuplicateImportMode = 'skip' | 'upsert';

export interface BatchPdfImportPayload {
  rosters: ImportableRosterDraft[];
  updateAnioEscolar: boolean;
  targetAnioEscolar: string;
  updatePlantelInfo: boolean;
  targetPlantelNombre: string;
  targetPlantelCodigo: string;
  duplicateMode: DuplicateImportMode;
}

export interface BatchImportProgress {
  phase: 'preparando' | 'plantel' | 'maestras' | 'estudiantes' | 'boletas' | 'verificando';
  label: string;
  current: number;
  total: number;
  percent: number;
}

export interface BatchImportResult {
  addedCount: number;
  updatedCount: number;
  skippedCount: number;
  teachersUpdated: number;
  dbPersisted: boolean;
  verifiedCount?: number;
  expectedSavedCount?: number;
  dbError?: string;
}

interface AdminPdfImportViewProps {
  plantel: ConfiguracionPlantel;
  maestras: Maestra[];
  estudiantes: Estudiante[];
  supabaseReady?: boolean;
  onSyncDatabaseBeforeCheck?: () => Promise<boolean>;
  onConfirmBatchImport: (
    payload: BatchPdfImportPayload,
    onProgress?: (progress: BatchImportProgress) => void
  ) => Promise<BatchImportResult>;
  onRetrySyncAllToSupabase?: () => Promise<{ ok: boolean; message: string }>;
  onGoToBoletas: () => void;
}

interface StudentMatchAnalysis {
  existsInDb: boolean;
  existsInBatch: boolean;
  matchReason?: 'Misma cédula' | 'Mismo nombre y apellido' | 'Repetido en otro PDF del lote';
  existingStudent?: Estudiante;
  duplicateFileSource?: string;
}

function normalizeCompareText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeDigits(value: string | undefined): string {
  return (value ?? '').replace(/\D/g, '');
}

function normalizeFullNameKey(nombres: string, apellidos: string): string {
  return `${normalizeCompareText(nombres)}::${normalizeCompareText(apellidos)}`;
}

export function sortDraftsByGrado(
  list: ImportableRosterDraft[]
): ImportableRosterDraft[] {
  return [...list].sort((a, b) => {
    const gradeDiff = getGradoOrderIndex(a.grado) - getGradoOrderIndex(b.grado);
    if (gradeDiff !== 0) return gradeDiff;
    const secDiff = a.seccion.localeCompare(b.seccion, 'es', { sensitivity: 'base' });
    if (secDiff !== 0) return secDiff;
    return a.fileName.localeCompare(b.fileName, 'es', { sensitivity: 'base' });
  });
}

export const AdminPdfImportView: React.FC<AdminPdfImportViewProps> = ({
  plantel,
  maestras,
  estudiantes,
  supabaseReady,
  onSyncDatabaseBeforeCheck,
  onConfirmBatchImport,
  onRetrySyncAllToSupabase,
  onGoToBoletas,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [isSyncingDb, setIsSyncingDb] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [copiedMigrationSql, setCopiedMigrationSql] = useState(false);
  const [importProgress, setImportProgress] = useState<BatchImportProgress | null>(null);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<ImportableRosterDraft[]>([]);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [mobilePane, setMobilePane] = useState<'menu' | 'datos'>('menu');
  const [rowStatusFilter, setRowStatusFilter] = useState<
    'all' | 'new_only' | 'existing_only'
  >('all');
  const [studentSearch, setStudentSearch] = useState('');
  const [showImportSettings, setShowImportSettings] = useState(false);

  const [updateAnioEscolar, setUpdateAnioEscolar] = useState(true);
  const [anioEscolarInput, setAnioEscolarInput] = useState(plantel.anioEscolar);
  const [updatePlantelInfo, setUpdatePlantelInfo] = useState(false);
  const [plantelNombreInput, setPlantelNombreInput] = useState(plantel.nombrePlantel);
  const [plantelCodigoInput, setPlantelCodigoInput] = useState(
    plantel.codigoPlantel ?? 'PD-00130705'
  );
  // Por defecto: omitir existentes en la BD para no volver a registrarlos
  const [duplicateMode, setDuplicateMode] = useState<DuplicateImportMode>('skip');
  const [importResult, setImportResult] = useState<BatchImportResult | null>(null);

  useEffect(() => {
    if (!isImporting) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isImporting]);

  const processPdfFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (files.length === 0) {
      setParseErrors(['Selecciona al menos un archivo con extensión .pdf.']);
      return;
    }

    setIsParsing(true);
    setParseErrors([]);
    setImportResult(null);

    if (supabaseReady && onSyncDatabaseBeforeCheck) {
      try {
        await onSyncDatabaseBeforeCheck();
      } catch {
        // Continúa verificando contra los registros locales si la red falla
      }
    }

    const nextDrafts: ImportableRosterDraft[] = [];
    const errors: string[] = [];

    for (const file of files) {
      try {
        const parsed: ParsedSapceRoster = await parseSapceRosterPdfFile(file);
        if (parsed.students.length === 0) {
          errors.push(
            `${file.name}: no se detectaron estudiantes en formato nómina SAPCE.`
          );
          continue;
        }
        const isInicialParsed = isInicialNivel(parsed.grado);
        const sharedInicialDraft = isInicialParsed
          ? nextDrafts.find(
              (d) => isInicialNivel(d.grado) && d.docenteNombre.trim()
            ) ??
            drafts.find(
              (d) => isInicialNivel(d.grado) && d.docenteNombre.trim()
            )
          : undefined;
        const matchedExistingTeacher =
          maestras.find((m) => m.activa && getMaestraGrados(m).includes(parsed.grado)) ??
          maestras.find((m) => getMaestraGrados(m).includes(parsed.grado));

        const fallbackGradeTeacherName = isInicialParsed
          ? 'Docente Educación Inicial'
          : `Docente ${parsed.grado}`;

        const resolvedTeacher =
          parsed.docenteNombre.trim() ||
          sharedInicialDraft?.docenteNombre.trim() ||
          matchedExistingTeacher?.nombre.trim() ||
          fallbackGradeTeacherName;

        const virtualBatchMaestras: Maestra[] = [...drafts, ...nextDrafts]
          .filter((d) => !(isInicialParsed && isInicialNivel(d.grado)))
          .filter((d) => Boolean(d.docenteUsuario?.trim()))
          .map((d) => ({
            id: `virtual_${d.id}`,
            nombre: d.docenteNombre,
            grado: d.grado,
            grados: [d.grado],
            usuario: d.docenteUsuario ?? '',
            activa: true,
            createdAt: '',
          }));
        const poolForSuggestion = [...maestras, ...virtualBatchMaestras];

        const existingUserNormalized = matchedExistingTeacher
          ? normalizeTeacherUsername(matchedExistingTeacher.usuario ?? '')
          : '';
        const resolvedTeacherUser =
          (isInicialParsed
            ? normalizeTeacherUsername(sharedInicialDraft?.docenteUsuario ?? '')
            : '') ||
          (existingUserNormalized && existingUserNormalized.length >= 3
            ? existingUserNormalized
            : '') ||
          suggestUniqueTeacherUsername(
            resolvedTeacher,
            parsed.grado,
            poolForSuggestion,
            matchedExistingTeacher?.id
          );

        nextDrafts.push({
          id: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          fileName: parsed.fileName,
          plantelNombre: parsed.plantelNombre,
          codigoOmad: parsed.codigoOmad,
          anioEscolar: parsed.anioEscolar,
          grado: parsed.grado,
          seccion: parsed.seccion,
          docenteNombre: resolvedTeacher,
          docenteUsuario: resolvedTeacherUser,
          totalPages: parsed.totalPages,
          warnings: parsed.warnings,
          students: parsed.students.map((st) => ({ ...st, selected: true })),
        });
      } catch (err) {
        errors.push(
          `${file.name}: error al leer el PDF (${
            err instanceof Error ? err.message : 'archivo inválido'
          }).`
        );
      }
    }

    if (nextDrafts.length > 0) {
      const mergedSorted = sortDraftsByGrado([...drafts, ...nextDrafts]);
      setDrafts(mergedSorted);
      setActiveDraftId((prevId) => {
        if (prevId && mergedSorted.some((d) => d.id === prevId)) {
          return prevId;
        }
        return mergedSorted[0]?.id ?? null;
      });
      setMobilePane('datos');

      const firstWithYear = mergedSorted.find((d) => d.anioEscolar);
      if (firstWithYear?.anioEscolar) {
        const lapsoPrefixMatch = plantel.anioEscolar.match(
          /^(\d+(?:er|do|to)\s+LAPSO,\s*)/i
        );
        const prefix = lapsoPrefixMatch ? lapsoPrefixMatch[1] : '';
        setAnioEscolarInput(`${prefix}AÑO ESCOLAR ${firstWithYear.anioEscolar}`);
      }
      const firstWithPlantel = mergedSorted.find(
        (d) => d.plantelNombre || d.codigoOmad
      );
      if (firstWithPlantel?.plantelNombre) {
        setPlantelNombreInput(firstWithPlantel.plantelNombre);
      }
      if (firstWithPlantel?.codigoOmad) {
        setPlantelCodigoInput(firstWithPlantel.codigoOmad);
      }
    }

    setParseErrors(errors);
    setIsParsing(false);
  };

  // Siempre en orden canónico: 1er Nivel -> 2do Nivel -> 3er Nivel -> 1er Grado -> ... -> 6to Grado
  const orderedDrafts = useMemo(() => sortDraftsByGrado(drafts), [drafts]);

  const inicialDrafts = useMemo(
    () => orderedDrafts.filter((d) => isInicialNivel(d.grado)),
    [orderedDrafts]
  );

  const primariaDrafts = useMemo(
    () => orderedDrafts.filter((d) => !isInicialNivel(d.grado)),
    [orderedDrafts]
  );

  // Analizar duplicados contra la base de datos existente y entre múltiples archivos subidos en orden canónico
  const analysisByDraftId = useMemo(() => {
    const dbByCedula = new Map<string, Estudiante>();
    const dbByName = new Map<string, Estudiante>();

    for (const est of estudiantes) {
      const ced = normalizeDigits(est.cedulaEscolar);
      if (ced.length >= 5) {
        dbByCedula.set(ced, est);
      }
      const nameKey = normalizeFullNameKey(est.nombres, est.apellidos);
      if (nameKey !== '::') {
        dbByName.set(nameKey, est);
      }
    }

    const batchSeenCedula = new Map<string, string>();
    const batchSeenName = new Map<string, string>();

    const map = new Map<
      string,
      {
        rows: StudentMatchAnalysis[];
        newToRegisterCount: number;
        existingDbCount: number;
        batchDuplicateCount: number;
        toUpdateCount: number;
        teacherAction: string;
      }
    >();

    for (const d of orderedDrafts) {
      const rows: StudentMatchAnalysis[] = [];
      let newToRegisterCount = 0;
      let existingDbCount = 0;
      let batchDuplicateCount = 0;
      let toUpdateCount = 0;

      for (const st of d.students) {
        const ced = normalizeDigits(st.cedula);
        const nameKey = normalizeFullNameKey(st.nombres, st.apellidos);

        let match: Estudiante | undefined;
        let reason: StudentMatchAnalysis['matchReason'];
        if (ced.length >= 5 && dbByCedula.has(ced)) {
          match = dbByCedula.get(ced);
          reason = 'Misma cédula';
        } else if (nameKey !== '::' && dbByName.has(nameKey)) {
          match = dbByName.get(nameKey);
          reason = 'Mismo nombre y apellido';
        }

        if (match) {
          existingDbCount += 1;
          if (st.selected && duplicateMode === 'upsert') {
            toUpdateCount += 1;
          }
          rows.push({
            existsInDb: true,
            existsInBatch: false,
            matchReason: reason,
            existingStudent: match,
          });
          continue;
        }

        const dupSource =
          (ced.length >= 5 ? batchSeenCedula.get(ced) : undefined) ??
          (nameKey !== '::' ? batchSeenName.get(nameKey) : undefined);

        if (dupSource) {
          batchDuplicateCount += 1;
          rows.push({
            existsInDb: false,
            existsInBatch: true,
            matchReason: 'Repetido en otro PDF del lote',
            duplicateFileSource: dupSource,
          });
          continue;
        }

        if (st.selected) {
          newToRegisterCount += 1;
          if (ced.length >= 5) batchSeenCedula.set(ced, `${d.grado} (${d.fileName})`);
          if (nameKey !== '::') {
            batchSeenName.set(nameKey, `${d.grado} (${d.fileName})`);
          }
        }

        rows.push({
          existsInDb: false,
          existsInBatch: false,
        });
      }

      const existingTeacher =
        maestras.find((m) => m.activa && getMaestraGrados(m).includes(d.grado)) ??
        maestras.find((m) => getMaestraGrados(m).includes(d.grado));
      const cleanTeacher =
        d.docenteNombre.trim() ||
        existingTeacher?.nombre.trim() ||
        (isInicialNivel(d.grado)
          ? 'Docente Educación Inicial'
          : `Docente ${d.grado}`);
      const scopeLabel = isInicialNivel(d.grado)
        ? 'Educación Inicial (1er, 2do y 3er Nivel compartida)'
        : d.grado;

      const existingUserNorm = existingTeacher
        ? normalizeTeacherUsername(existingTeacher.usuario ?? '')
        : '';
      const previewUser =
        normalizeTeacherUsername(d.docenteUsuario ?? '') ||
        (existingUserNorm.length >= 3 ? existingUserNorm : '') ||
        suggestUniqueTeacherUsername(
          cleanTeacher,
          d.grado,
          maestras,
          existingTeacher?.id
        );

      let teacherAction: string;
      if (existingTeacher) {
        const hasValidExistingUser =
          existingUserNorm.length >= 3 && existingTeacher.activa;
        teacherAction =
          hasValidExistingUser && existingTeacher.nombre === cleanTeacher
            ? `Mantiene maestra de ${scopeLabel}: ${cleanTeacher} (usuario: ${previewUser})`
            : `Creará/actualizará acceso de ${scopeLabel}: ${cleanTeacher} (usuario: ${previewUser})`;
      } else {
        teacherAction = `Creará maestra y usuario de ${scopeLabel}: ${cleanTeacher} (usuario: ${previewUser})`;
      }

      map.set(d.id, {
        rows,
        newToRegisterCount,
        existingDbCount,
        batchDuplicateCount,
        toUpdateCount,
        teacherAction,
      });
    }

    return map;
  }, [orderedDrafts, estudiantes, maestras, duplicateMode]);

  const activeDraftIndex = useMemo(() => {
    if (orderedDrafts.length === 0) return -1;
    const foundIdx = orderedDrafts.findIndex((d) => d.id === activeDraftId);
    return foundIdx >= 0 ? foundIdx : 0;
  }, [orderedDrafts, activeDraftId]);

  const activeDraft =
    activeDraftIndex >= 0 ? orderedDrafts[activeDraftIndex] : null;

  const activeAnalysis = activeDraft
    ? analysisByDraftId.get(activeDraft.id)
    : undefined;

  const summaryStats = useMemo(() => {
    let totalExtracted = 0;
    let totalNewToRegister = 0;
    let totalExistingInDb = 0;
    let totalToUpdate = 0;
    let totalBatchDuplicates = 0;
    let ceNewCount = 0;
    let ciNewCount = 0;

    for (const d of orderedDrafts) {
      const analysis = analysisByDraftId.get(d.id);
      if (!analysis) continue;
      totalExtracted += d.students.length;
      totalNewToRegister += analysis.newToRegisterCount;
      totalExistingInDb += analysis.existingDbCount;
      totalToUpdate += analysis.toUpdateCount;
      totalBatchDuplicates += analysis.batchDuplicateCount;

      d.students.forEach((st, idx) => {
        const rowA = analysis.rows[idx];
        const willBeSaved =
          st.selected &&
          !rowA?.existsInBatch &&
          (!rowA?.existsInDb || duplicateMode === 'upsert');
        if (willBeSaved) {
          if (st.tipoCedula === 'C.I.') ciNewCount += 1;
          else ceNewCount += 1;
        }
      });
    }

    return {
      totalExtracted,
      totalNewToRegister,
      totalExistingInDb,
      totalToUpdate,
      totalBatchDuplicates,
      totalWillProcess: totalNewToRegister + totalToUpdate,
      ceNewCount,
      ciNewCount,
    };
  }, [orderedDrafts, analysisByDraftId, duplicateMode]);

  const updateDraft = (draftId: string, patch: Partial<ImportableRosterDraft>) => {
    setDrafts((prev) => {
      const target = prev.find((d) => d.id === draftId);
      const nextGrado = patch.grado ?? target?.grado;
      const teacherChanged = typeof patch.docenteNombre === 'string';
      const userChanged = typeof patch.docenteUsuario === 'string';

      const mapped = prev.map((d) => {
        if (d.id === draftId) {
          return { ...d, ...patch };
        }
        // Si se edita la maestra en un archivo de Educación Inicial, sincroniza los 3 niveles
        if (
          (teacherChanged || userChanged) &&
          nextGrado &&
          isInicialNivel(nextGrado) &&
          isInicialNivel(d.grado)
        ) {
          return {
            ...d,
            docenteNombre: patch.docenteNombre ?? d.docenteNombre,
            docenteUsuario: patch.docenteUsuario ?? d.docenteUsuario,
          };
        }
        return d;
      });

      return sortDraftsByGrado(mapped);
    });
  };

  const removeDraft = (draftId: string) => {
    setDrafts((prev) => {
      const remaining = sortDraftsByGrado(prev.filter((d) => d.id !== draftId));
      if (activeDraftId === draftId) {
        setActiveDraftId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
  };

  const updateStudentInDraft = (
    draftId: string,
    studentIdx: number,
    patch: Partial<ImportableStudentDraft>
  ) => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== draftId) return d;
        return {
          ...d,
          students: d.students.map((st, idx) =>
            idx === studentIdx ? { ...st, ...patch } : st
          ),
        };
      })
    );
  };

  const toggleAllNewInDraft = (draftId: string, checked: boolean) => {
    const analysis = analysisByDraftId.get(draftId);
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== draftId) return d;
        return {
          ...d,
          students: d.students.map((st, idx) => {
            const rowA = analysis?.rows[idx];
            if (duplicateMode === 'skip' && (rowA?.existsInDb || rowA?.existsInBatch)) {
              return st;
            }
            return { ...st, selected: checked };
          }),
        };
      })
    );
  };

  const handleConfirmImport = async () => {
    if (
      isImporting ||
      orderedDrafts.length === 0 ||
      summaryStats.totalWillProcess === 0
    ) {
      return;
    }

    const sanitizedRosters: ImportableRosterDraft[] = orderedDrafts.map((d) => {
      const analysis = analysisByDraftId.get(d.id);
      return {
        ...d,
        students: d.students.map((st, idx) => {
          const rowA = analysis?.rows[idx];
          if (rowA?.existsInBatch) {
            return { ...st, selected: false };
          }
          if (duplicateMode === 'skip' && rowA?.existsInDb) {
            return { ...st, selected: false };
          }
          return st;
        }),
      };
    });

    setIsImporting(true);
    setImportResult(null);
    setImportProgress({
      phase: 'preparando',
      label: `Preparando ${summaryStats.totalWillProcess} estudiante(s) y cuentas docentes...`,
      current: 0,
      total: summaryStats.totalWillProcess,
      percent: 4,
    });

    try {
      const result = await onConfirmBatchImport(
        {
          rosters: sanitizedRosters,
          updateAnioEscolar,
          targetAnioEscolar: anioEscolarInput.trim() || plantel.anioEscolar,
          updatePlantelInfo,
          targetPlantelNombre: plantelNombreInput.trim() || plantel.nombrePlantel,
          targetPlantelCodigo:
            plantelCodigoInput.trim() || (plantel.codigoPlantel ?? ''),
          duplicateMode,
        },
        (progress) => {
          setImportProgress(progress);
        }
      );
      setImportResult(result);
      if (result.dbPersisted) {
        setDrafts([]);
        setActiveDraftId(null);
        setStudentSearch('');
      }
    } catch (err) {
      setImportResult({
        addedCount: 0,
        updatedCount: 0,
        skippedCount: 0,
        teachersUpdated: 0,
        dbPersisted: false,
        dbError:
          err instanceof Error
            ? err.message
            : 'Error inesperado al insertar los registros en la base de datos.',
      });
    } finally {
      setIsImporting(false);
      setImportProgress(null);
    }
  };

  const handleRetrySyncAll = async () => {
    if (!onRetrySyncAllToSupabase || isImporting) return;
    setIsImporting(true);
    setImportProgress({
      phase: 'verificando',
      label: 'Reintentando sincronización completa con Supabase...',
      current: 0,
      total: estudiantes.length,
      percent: 35,
    });
    try {
      const res = await onRetrySyncAllToSupabase();
      if (res.ok) {
        setImportResult((prev) =>
          prev
            ? {
                ...prev,
                dbPersisted: true,
                dbError: undefined,
                verifiedCount: estudiantes.length,
              }
            : {
                addedCount: 0,
                updatedCount: 0,
                skippedCount: 0,
                teachersUpdated: 0,
                dbPersisted: true,
                verifiedCount: estudiantes.length,
              }
        );
        setDrafts([]);
        setActiveDraftId(null);
        setStudentSearch('');
      } else {
        setImportResult((prev) =>
          prev
            ? { ...prev, dbPersisted: false, dbError: res.message }
            : {
                addedCount: 0,
                updatedCount: 0,
                skippedCount: 0,
                teachersUpdated: 0,
                dbPersisted: false,
                dbError: res.message,
              }
        );
      }
    } finally {
      setIsImporting(false);
      setImportProgress(null);
    }
  };

  const renderSidebarDraftButton = (d: ImportableRosterDraft) => {
    const analysis = analysisByDraftId.get(d.id);
    const isActive = activeDraft?.id === d.id;
    const newCount = analysis?.newToRegisterCount ?? 0;
    const existingCount =
      (analysis?.existingDbCount ?? 0) + (analysis?.batchDuplicateCount ?? 0);

    return (
      <div
        key={d.id}
        role="button"
        tabIndex={0}
        onClick={() => {
          setActiveDraftId(d.id);
          setMobilePane('datos');
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setActiveDraftId(d.id);
            setMobilePane('datos');
          }
        }}
        className={`group rounded-lg border px-3 py-2.5 cursor-pointer transition-all ${
          isActive
            ? 'bg-blue-50/90 border-blue-600 ring-1 ring-blue-500/30 shadow-2xs'
            : 'bg-white border-slate-200 hover:border-blue-300 hover:bg-slate-50/70'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={`text-xs font-bold truncate ${
                  isActive ? 'text-blue-950' : 'text-slate-900'
                }`}
              >
                {d.grado} · Sec. “{d.seccion}”
              </span>
            </div>
            <div className="text-[11px] text-slate-500 truncate mt-0.5">
              {d.fileName}
            </div>
          </div>

          <button
            type="button"
            title="Quitar archivo"
            onClick={(e) => {
              e.stopPropagation();
              removeDraft(d.id);
            }}
            className="p-1 text-slate-400 hover:text-red-600 rounded opacity-75 group-hover:opacity-100 cursor-pointer shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="text-[11px] text-slate-600 truncate mt-1">
          Docente:{' '}
          <span className="font-medium text-slate-800">
            {d.docenteNombre.trim() || 'Por asignar'}
          </span>
        </div>

        <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between text-[11px] tabular-nums">
          <span className="font-semibold text-emerald-700">
            {newCount} nuevo{newCount === 1 ? '' : 's'}
          </span>
          {existingCount > 0 ? (
            <span className="font-medium text-amber-800">
              {existingCount} ya en BD
            </span>
          ) : (
            <span className="text-slate-400">{d.students.length} total</span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-slate-50">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        onChange={(e) => {
          if (e.target.files?.length) {
            void processPdfFiles(e.target.files);
          }
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Cabecera superior compacta */}
      <div className="bg-white border-b border-slate-200 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <FileSpreadsheet className="w-4 h-4 text-blue-700 shrink-0" />
            <h1 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
              Carga Interactiva de Nóminas PDF (Solo Administrador)
            </h1>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            Orden automático desde Educación Inicial (1er-3er Nivel) hasta 6to Grado · Verificación anti-duplicados ({estudiantes.length} alumnos en BD)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full">
          <button
            type="button"
            disabled={isParsing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md cursor-pointer whitespace-nowrap"
          >
            {isParsing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <FileUp className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{orderedDrafts.length > 0 ? 'Añadir más PDFs' : 'Subir PDFs'}</span>
          </button>

          {supabaseReady && onSyncDatabaseBeforeCheck && (
            <button
              type="button"
              disabled={isSyncingDb}
              onClick={async () => {
                setIsSyncingDb(true);
                try {
                  await onSyncDatabaseBeforeCheck();
                } finally {
                  setIsSyncingDb(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${isSyncingDb ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Verificar con Supabase</span>
            </button>
          )}

          <button
            type="button"
            onClick={onGoToBoletas}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap"
          >
            Volver a Boletas
          </button>
        </div>
      </div>

      {/* Preloader bloqueante mientras se insertan y verifican todos los registros */}
      {isImporting && (
        <div
          role="dialog"
          aria-modal="true"
          aria-live="assertive"
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900">
                  Insertando registros en la base de datos...
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  No cierres ni reinicies el sistema hasta finalizar.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-slate-700 gap-2">
                <span className="truncate">
                  {importProgress?.label ?? 'Procesando inserción masiva...'}
                </span>
                <span className="font-mono-code font-bold text-blue-700 shrink-0 tabular-nums">
                  {importProgress?.percent ?? 10}%
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/80">
                <div
                  className="h-full bg-blue-700 transition-all duration-300 ease-out rounded-full"
                  style={{ width: `${importProgress?.percent ?? 10}%` }}
                />
              </div>
              {importProgress && importProgress.total > 0 && (
                <div className="text-[11px] text-slate-500 text-right tabular-nums">
                  {importProgress.current} de {importProgress.total} registros procesados
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Resultado exitoso o errores */}
      {importResult && importResult.dbPersisted && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-950">
              <strong>Importación guardada y verificada:</strong>{' '}
              <strong>{importResult.addedCount}</strong> nuevo(s) registrado(s),{' '}
              <strong>{importResult.skippedCount}</strong> omitido(s) por existir en BD,{' '}
              <strong>{importResult.updatedCount}</strong> actualizado(s) y{' '}
              <strong>{importResult.teachersUpdated}</strong> maestra(s) configurada(s).
              {typeof importResult.verifiedCount === 'number' &&
                importResult.verifiedCount > 0 && (
                  <span className="ml-1 font-semibold text-emerald-800">
                    ({importResult.verifiedCount} confirmados en BD)
                  </span>
                )}
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToBoletas}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
          >
            Ver en Boletas
          </button>
        </div>
      )}

      {importResult && !importResult.dbPersisted && (() => {
        const isConstraintErr =
          importResult.dbError?.includes('grado_check') ||
          importResult.dbError?.includes('check constraint');
        return (
          <div className="bg-red-50 border-b border-red-200 px-4 sm:px-5 py-3 space-y-2.5 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <div className="text-xs text-red-950 space-y-1">
                  <div>
                    <strong>Error al guardar todos los registros en Supabase:</strong>{' '}
                    <span>{importResult.dbError}</span>
                  </div>
                  {isConstraintErr && (
                    <p className="text-[11px] text-red-800 leading-relaxed">
                      Tu tabla en Supabase tiene la restricción antigua de grados (solo 1er a 3er Grado). Copia el SQL de actualización, ejecútalo en el <strong>SQL Editor</strong> de Supabase para habilitar Educación Inicial (1er-3er Nivel) y 4to-6to Grado, y luego presiona <strong>Reintentar guardar en Supabase</strong>.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isConstraintErr && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(SUPABASE_MIGRATION_GRADOS_SQL);
                        setCopiedMigrationSql(true);
                        setTimeout(() => setCopiedMigrationSql(false), 2500);
                      } catch {
                        // Ignore clipboard error
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-900 bg-white hover:bg-red-100 border border-red-300 rounded-md cursor-pointer"
                  >
                    {copiedMigrationSql ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        <span>SQL copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar SQL de corrección</span>
                      </>
                    )}
                  </button>
                )}
                {onRetrySyncAllToSupabase && (
                  <button
                    type="button"
                    disabled={isImporting}
                    onClick={() => void handleRetrySyncAll()}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 disabled:opacity-50 rounded-md cursor-pointer"
                  >
                    Reintentar guardar en Supabase
                  </button>
                )}
              </div>
            </div>
            {isConstraintErr && (
              <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono-code overflow-x-auto leading-relaxed">
                {SUPABASE_MIGRATION_GRADOS_SQL}
              </pre>
            )}
          </div>
        );
      })()}

      {parseErrors.length > 0 && (
        <div className="bg-red-50 border-b border-red-200 px-4 sm:px-5 py-2.5 space-y-1 shrink-0">
          {parseErrors.map((errMsg, idx) => (
            <div key={idx} className="flex items-start gap-2 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errMsg}</span>
            </div>
          ))}
        </div>
      )}

      {/* Estado inicial (sin archivos cargados) */}
      {orderedDrafts.length === 0 ? (
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 flex items-center justify-center">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.length) {
                void processPdfFiles(e.dataTransfer.files);
              }
            }}
            className={`w-full max-w-2xl bg-white border-2 border-dashed rounded-2xl p-6 sm:p-10 text-center transition-colors ${
              isDragging
                ? 'border-blue-600 bg-blue-50/50'
                : 'border-slate-300 hover:border-blue-400'
            }`}
          >
            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto mb-4">
              {isParsing ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : (
                <FileUp className="w-7 h-7" />
              )}
            </div>

            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              {isParsing
                ? 'Procesando PDFs y ordenando desde Educación Inicial hasta 6to Grado...'
                : 'Arrastra aquí todos tus PDFs de nómina escolar'}
            </h2>
            <p className="text-xs text-slate-500 mt-2 max-w-lg mx-auto leading-relaxed">
              No importa en qué orden subas los archivos: el sistema ordenará automáticamente los niveles de{' '}
              <strong className="text-slate-700">Educación Inicial (1er, 2do y 3er Nivel)</strong> primero y luego{' '}
              <strong className="text-slate-700">1er a 6to Grado</strong>, detectando qué estudiantes ya existen en la base de datos.
            </p>

            <div className="mt-5">
              <button
                type="button"
                disabled={isParsing}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <FileUp className="w-4 h-4" />
                <span>Seleccionar archivos PDF</span>
              </button>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-left text-[11px] text-slate-600">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="font-bold text-slate-800">1. Orden automático</div>
                <div className="mt-0.5">
                  Inicial (1er, 2do, 3er Nivel) siempre primero y luego 1er a 6to Grado.
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="font-bold text-slate-800">2. Maestra Inicial única</div>
                <div className="mt-0.5">
                  La misma docente cubre los tres niveles de Educación Inicial.
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="font-bold text-slate-800">3. Sin duplicados</div>
                <div className="mt-0.5">
                  Compara contra los {estudiantes.length} alumnos registrados antes de guardar.
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Espacio de trabajo interactivo: Menú izquierdo por grado + Datos al lado derecho */
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* Selector de vista en dispositivos pequeños (< lg) */}
          <div className="lg:hidden bg-white border-b border-slate-200 px-3 py-1.5 shrink-0">
            <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setMobilePane('menu')}
                className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mobilePane === 'menu'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Grados cargados ({orderedDrafts.length})
              </button>
              <button
                type="button"
                onClick={() => setMobilePane('datos')}
                className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors truncate cursor-pointer ${
                  mobilePane === 'datos'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                {activeDraft ? `Datos · ${activeDraft.grado}` : 'Ver datos'}
              </button>
            </div>
          </div>

          <div className="flex-1 flex min-h-0 overflow-hidden">
            {/* MENÚ IZQUIERDO: Selección ordenada de Inicial -> 6to Grado + Confirmación */}
            <aside
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.length) {
                  void processPdfFiles(e.dataTransfer.files);
                }
              }}
              className={`w-full lg:w-80 xl:w-96 bg-white lg:border-r border-slate-200 flex-col min-h-0 shrink-0 ${
                mobilePane === 'menu' ? 'flex' : 'hidden lg:flex'
              }`}
            >
              {/* Barra superior del menú izquierdo (arrastrar más archivos / limpiar) */}
              <div
                className={`px-3 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 transition-colors shrink-0 ${
                  isDragging ? 'bg-blue-50 border-blue-300' : 'bg-slate-50/70'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">
                    Menú de grados ({orderedDrafts.length})
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {isDragging
                      ? 'Suelta aquí los PDFs para añadirlos'
                      : 'Haz clic en un grado para ver sus datos'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDrafts([]);
                    setActiveDraftId(null);
                    setParseErrors([]);
                    setStudentSearch('');
                  }}
                  className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 border border-slate-200 rounded bg-white cursor-pointer shrink-0"
                >
                  Limpiar
                </button>
              </div>

              {/* Lista ordenada de grados y niveles */}
              <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
                {inicialDrafts.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="px-1 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800">
                        Educación Inicial (1° a 3° Nivel)
                      </span>
                      <span className="text-[10px] text-blue-700 font-medium">
                        Maestra compartida
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {inicialDrafts.map(renderSidebarDraftButton)}
                    </div>
                  </div>
                )}

                {primariaDrafts.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="px-1 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Educación Primaria (1° a 6° Grado)
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {primariaDrafts.map(renderSidebarDraftButton)}
                    </div>
                  </div>
                )}
              </div>

              {/* Pie fijo del menú izquierdo: resumen, opciones y botón Confirmar */}
              <div className="border-t border-slate-200 bg-slate-50/90 p-3 space-y-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowImportSettings((v) => !v)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Settings2 className="w-3.5 h-3.5 text-slate-500" />
                    <span>Opciones de plantel y duplicados</span>
                  </span>
                  <span className="text-blue-700">
                    {showImportSettings ? 'Ocultar' : 'Configurar'}
                  </span>
                </button>

                {showImportSettings && (
                  <div className="p-2.5 bg-white border border-slate-200 rounded-lg space-y-2.5 text-xs">
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={updateAnioEscolar}
                        onChange={(e) => setUpdateAnioEscolar(e.target.checked)}
                        className="mt-0.5 w-3.5 h-3.5 rounded border-slate-300 text-blue-700 cursor-pointer"
                      />
                      <span className="text-[11px] text-slate-700">
                        Actualizar año escolar en Plantel
                      </span>
                    </label>
                    {updateAnioEscolar && (
                      <input
                        type="text"
                        value={anioEscolarInput}
                        onChange={(e) => setAnioEscolarInput(e.target.value)}
                        placeholder="Ej. 1er LAPSO, AÑO ESCOLAR 2026-2027"
                        className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                      />
                    )}

                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={updatePlantelInfo}
                        onChange={(e) => setUpdatePlantelInfo(e.target.checked)}
                        className="mt-0.5 w-3.5 h-3.5 rounded border-slate-300 text-blue-700 cursor-pointer"
                      />
                      <span className="text-[11px] text-slate-700">
                        Actualizar nombre y código DEA/OMAD
                      </span>
                    </label>
                    {updatePlantelInfo && (
                      <div className="space-y-1.5">
                        <input
                          type="text"
                          value={plantelNombreInput}
                          onChange={(e) => setPlantelNombreInput(e.target.value)}
                          placeholder="Nombre del plantel"
                          className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                        />
                        <input
                          type="text"
                          value={plantelCodigoInput}
                          onChange={(e) => setPlantelCodigoInput(e.target.value)}
                          placeholder="Código OMAD / DEA"
                          className="w-full px-2 py-1 text-xs font-mono-code bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                        />
                      </div>
                    )}

                    <div className="space-y-1 pt-1.5 border-t border-slate-100">
                      <span className="block text-[11px] font-semibold text-slate-700">
                        Si el alumno ya existe en la BD:
                      </span>
                      <select
                        value={duplicateMode}
                        onChange={(e) =>
                          setDuplicateMode(e.target.value as DuplicateImportMode)
                        }
                        className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                      >
                        <option value="skip">
                          Omitir (no volver a registrar)
                        </option>
                        <option value="upsert">
                          Actualizar sus datos sin duplicarlo
                        </option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-600 grid grid-cols-2 gap-x-3 gap-y-1 tabular-nums">
                  <div className="flex items-center justify-between">
                    <span>Nuevos:</span>
                    <strong className="text-emerald-700">
                      {summaryStats.totalNewToRegister}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Ya en BD:</span>
                    <strong className="text-amber-800">
                      {duplicateMode === 'skip'
                        ? summaryStats.totalExistingInDb +
                          summaryStats.totalBatchDuplicates
                        : summaryStats.totalBatchDuplicates}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>C.E.:</span>
                    <strong className="text-slate-900">{summaryStats.ceNewCount}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>C.I.:</span>
                    <strong className="text-slate-900">{summaryStats.ciNewCount}</strong>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isImporting || summaryStats.totalWillProcess === 0}
                  onClick={() => void handleConfirmImport()}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-45 rounded-lg cursor-pointer"
                >
                  {isImporting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  <span>
                    {isImporting
                      ? 'Insertando en la base de datos...'
                      : summaryStats.totalWillProcess > 0
                        ? `Confirmar e importar ${summaryStats.totalWillProcess} alumno(s)`
                        : 'Todos los alumnos ya existen en BD'}
                  </span>
                </button>
              </div>
            </aside>

            {/* PANEL DERECHO: Datos detallados e interactivos del grado seleccionado */}
            <main
              className={`flex-1 min-w-0 flex-col min-h-0 overflow-hidden bg-slate-50 ${
                mobilePane === 'datos' ? 'flex' : 'hidden lg:flex'
              }`}
            >
              {activeDraft && activeAnalysis ? (
                <>
                  {/* Cabecera y configuración editable del grado seleccionado */}
                  <div className="bg-white border-b border-slate-200 p-4 space-y-3 shrink-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-900">
                            <Database className="w-3.5 h-3.5 text-blue-700" />
                            {isInicialNivel(activeDraft.grado)
                              ? `Educación Inicial → ${activeDraft.grado}`
                              : `Educación Primaria → ${activeDraft.grado}`}
                          </span>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs font-semibold text-slate-800">
                            Sección “{activeDraft.seccion}”
                          </span>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-[11px] text-slate-500">
                            Archivo: {activeDraft.fileName}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600">
                          Destino en BD: <strong>Estudiantes y Boletas ({activeDraft.grado})</strong> · {activeAnalysis.teacherAction}
                        </p>
                      </div>

                      {/* Navegación rápida entre grados cargados */}
                      {orderedDrafts.length > 1 && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={activeDraftIndex <= 0}
                            onClick={() => {
                              const prevD = orderedDrafts[activeDraftIndex - 1];
                              if (prevD) setActiveDraftId(prevD.id);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-md cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <span>Anterior</span>
                          </button>
                          <span className="text-[11px] font-medium text-slate-500 tabular-nums px-1">
                            {activeDraftIndex + 1} / {orderedDrafts.length}
                          </span>
                          <button
                            type="button"
                            disabled={activeDraftIndex >= orderedDrafts.length - 1}
                            onClick={() => {
                              const nextD = orderedDrafts[activeDraftIndex + 1];
                              if (nextD) setActiveDraftId(nextD.id);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-md cursor-pointer"
                          >
                            <span>Siguiente</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <label className="sm:col-span-3 space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-700">
                          Nivel / Grado destino
                        </span>
                        <select
                          value={activeDraft.grado}
                          onChange={(e) => {
                            const nextGrado = e.target.value as GradoEscolar;
                            const matchedObj = maestras.find((m) =>
                              getMaestraGrados(m).includes(nextGrado)
                            );
                            const nextName =
                              matchedObj?.nombre || activeDraft.docenteNombre;
                            const nextUser =
                              matchedObj?.usuario ||
                              activeDraft.docenteUsuario ||
                              (nextName
                                ? suggestUniqueTeacherUsername(
                                    nextName,
                                    nextGrado,
                                    maestras
                                  )
                                : '');
                            updateDraft(activeDraft.id, {
                              grado: nextGrado,
                              docenteNombre: nextName,
                              docenteUsuario: nextUser,
                            });
                          }}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                        >
                          <optgroup label="Educación Inicial (maestra compartida)">
                            {INICIAL_NIVELES.map((g) => (
                              <option key={g} value={g}>
                                {g}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Educación Primaria">
                            {GRADOS_ESCOLARES.filter((g) => !isInicialNivel(g)).map(
                              (g) => (
                                <option key={g} value={g}>
                                  {g}
                                </option>
                              )
                            )}
                          </optgroup>
                        </select>
                      </label>

                      <label className="sm:col-span-2 space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-700">
                          Sección
                        </span>
                        <input
                          type="text"
                          value={activeDraft.seccion}
                          onChange={(e) =>
                            updateDraft(activeDraft.id, { seccion: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                        />
                      </label>

                      <label className="sm:col-span-2 space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-700">
                          Año escolar
                        </span>
                        <input
                          type="text"
                          value={activeDraft.anioEscolar}
                          onChange={(e) =>
                            updateDraft(activeDraft.id, {
                              anioEscolar: e.target.value,
                            })
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                        />
                      </label>

                      <label className="sm:col-span-3 space-y-1">
                        <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                          <UserCheck className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                          <span className="truncate">
                            {isInicialNivel(activeDraft.grado)
                              ? 'Maestra Inicial (3 niveles)'
                              : `Docente (${activeDraft.grado})`}
                          </span>
                        </span>
                        <input
                          type="text"
                          value={activeDraft.docenteNombre}
                          onChange={(e) => {
                            const nextName = e.target.value;
                            const matchedTeacher = maestras.find((m) =>
                              getMaestraGrados(m).includes(activeDraft.grado)
                            );
                            const prevSuggested = suggestUniqueTeacherUsername(
                              activeDraft.docenteNombre ||
                                (isInicialNivel(activeDraft.grado)
                                  ? 'Docente Educación Inicial'
                                  : `Docente ${activeDraft.grado}`),
                              activeDraft.grado,
                              maestras,
                              matchedTeacher?.id
                            );
                            const currentUser = normalizeTeacherUsername(
                              activeDraft.docenteUsuario ?? ''
                            );
                            const shouldAutoUpdateUser =
                              !matchedTeacher?.usuario ||
                              !currentUser ||
                              currentUser === prevSuggested;

                            updateDraft(activeDraft.id, {
                              docenteNombre: nextName,
                              ...(shouldAutoUpdateUser
                                ? {
                                    docenteUsuario: suggestUniqueTeacherUsername(
                                      nextName.trim() ||
                                        (isInicialNivel(activeDraft.grado)
                                          ? 'Docente Educación Inicial'
                                          : `Docente ${activeDraft.grado}`),
                                      activeDraft.grado,
                                      maestras,
                                      matchedTeacher?.id
                                    ),
                                  }
                                : {}),
                            });
                          }}
                          placeholder="Nombre del profesor(a)..."
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-blue-300 rounded-md focus:outline-none focus:border-blue-700"
                        />
                      </label>

                      <label className="sm:col-span-2 space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-700 truncate">
                          Usuario de acceso
                        </span>
                        <input
                          type="text"
                          value={activeDraft.docenteUsuario ?? ''}
                          onChange={(e) =>
                            updateDraft(activeDraft.id, {
                              docenteUsuario: normalizeTeacherUsername(
                                e.target.value
                              ),
                            })
                          }
                          placeholder="ej. grado4"
                          className="w-full px-2.5 py-1.5 text-xs font-mono-code bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                        />
                      </label>
                    </div>

                    {isInicialNivel(activeDraft.grado) && (
                      <div className="px-3 py-1.5 bg-blue-50/70 border border-blue-200 rounded-lg text-[11px] text-blue-950 flex items-center gap-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                        <span>
                          La maestra asignada en Educación Inicial se comparte automáticamente entre{' '}
                          <strong>1er Nivel, 2do Nivel y 3er Nivel</strong>.
                        </span>
                      </div>
                    )}

                    {activeDraft.warnings.length > 0 && (
                      <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 space-y-0.5">
                        {activeDraft.warnings.map((w, i) => (
                          <div key={i}>• {w}</div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Barra interactiva de búsqueda y filtro de estudiantes del grado */}
                  <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-500 mr-0.5" />
                      <button
                        type="button"
                        onClick={() => setRowStatusFilter('all')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                          rowStatusFilter === 'all'
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        Todos ({activeDraft.students.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setRowStatusFilter('new_only')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                          rowStatusFilter === 'new_only'
                            ? 'bg-emerald-700 text-white'
                            : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        }`}
                      >
                        Nuevos ({activeAnalysis.newToRegisterCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setRowStatusFilter('existing_only')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                          rowStatusFilter === 'existing_only'
                            ? 'bg-amber-700 text-white'
                            : 'bg-amber-50 text-amber-900 hover:bg-amber-100'
                        }`}
                      >
                        Ya en BD (
                        {activeAnalysis.existingDbCount +
                          activeAnalysis.batchDuplicateCount}
                        )
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 flex-1 justify-end min-w-[220px]">
                      <div className="relative flex-1 max-w-xs min-w-[170px]">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={studentSearch}
                          onChange={(e) => setStudentSearch(e.target.value)}
                          placeholder="Buscar en este grado..."
                          className="w-full pl-8 pr-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-blue-600"
                        />
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleAllNewInDraft(activeDraft.id, true)}
                          className="text-[11px] font-medium text-blue-700 hover:underline cursor-pointer"
                        >
                          Marcar nuevos
                        </button>
                        <span className="text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={() => toggleAllNewInDraft(activeDraft.id, false)}
                          className="text-[11px] font-medium text-slate-600 hover:underline cursor-pointer"
                        >
                          Desmarcar
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Tabla editable a pantalla completa del grado seleccionado */}
                  <div className="flex-1 overflow-auto bg-white">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10 text-[11px] text-slate-600">
                        <tr>
                          <th className="py-2.5 px-2.5 w-8 text-center">Inc.</th>
                          <th className="py-2.5 px-2 w-9">Nº</th>
                          <th className="py-2.5 px-2 min-w-[195px]">
                            Estado en BD / Destino
                          </th>
                          <th className="py-2.5 px-2 min-w-[140px]">Apellidos</th>
                          <th className="py-2.5 px-2 min-w-[140px]">Nombres</th>
                          <th className="py-2.5 px-2 w-24">Tipo Doc.</th>
                          <th className="py-2.5 px-2 min-w-[115px]">Cédula</th>
                          <th className="py-2.5 px-2 w-12 text-center">Sex</th>
                          <th className="py-2.5 px-2 min-w-[92px]">F. Nac.</th>
                          <th className="py-2.5 px-2 min-w-[125px]">Lugar Nac.</th>
                          <th className="py-2.5 px-2 min-w-[175px]">Representante</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeDraft.students.map((st, idx) => {
                          const rowA = activeAnalysis.rows[idx];
                          const isBlockedSkip =
                            rowA?.existsInBatch ||
                            (duplicateMode === 'skip' && rowA?.existsInDb);

                          if (
                            rowStatusFilter === 'new_only' &&
                            (rowA?.existsInDb || rowA?.existsInBatch)
                          ) {
                            return null;
                          }
                          if (
                            rowStatusFilter === 'existing_only' &&
                            !rowA?.existsInDb &&
                            !rowA?.existsInBatch
                          ) {
                            return null;
                          }

                          const q = normalizeCompareText(studentSearch);
                          if (q) {
                            const searchable = normalizeCompareText(
                              `${st.nombres} ${st.apellidos} ${st.cedula} ${st.representante} ${st.lugarNacimiento}`
                            );
                            if (!searchable.includes(q)) return null;
                          }

                          return (
                            <tr
                              key={`${st.rowNumber}_${idx}`}
                              className={
                                isBlockedSkip
                                  ? 'bg-amber-50/40 text-slate-500'
                                  : st.selected
                                    ? 'bg-white hover:bg-slate-50/50'
                                    : 'bg-slate-50/70 opacity-60'
                              }
                            >
                              <td className="py-1.5 px-2.5 text-center">
                                <input
                                  type="checkbox"
                                  disabled={Boolean(isBlockedSkip)}
                                  checked={!isBlockedSkip && st.selected}
                                  onChange={(e) =>
                                    updateStudentInDraft(activeDraft.id, idx, {
                                      selected: e.target.checked,
                                    })
                                  }
                                  className="w-3.5 h-3.5 rounded border-slate-300 text-blue-700 cursor-pointer disabled:cursor-not-allowed"
                                />
                              </td>
                              <td className="py-1.5 px-2 text-[11px] font-mono-code text-slate-500">
                                {st.rowNumber}
                              </td>
                              <td className="py-1.5 px-2">
                                {rowA?.existsInDb ? (
                                  <div className="space-y-0.5">
                                    <span className="inline-block px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-900">
                                      {duplicateMode === 'skip'
                                        ? 'Ya existe en BD (No se registra)'
                                        : 'Ya en BD (Se actualizará)'}
                                    </span>
                                    <div className="text-[10px] text-slate-500 leading-tight">
                                      {rowA.matchReason} · En{' '}
                                      {rowA.existingStudent?.grado} (Sec.{' '}
                                      {rowA.existingStudent?.seccion || 'A'})
                                    </div>
                                  </div>
                                ) : rowA?.existsInBatch ? (
                                  <div className="space-y-0.5">
                                    <span className="inline-block px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-200 text-slate-800">
                                      Duplicado en lote (Omitido)
                                    </span>
                                    <div className="text-[10px] text-slate-500 leading-tight">
                                      Ya incluido en {rowA.duplicateFileSource}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
                                    Nuevo → {activeDraft.grado} · “
                                    {activeDraft.seccion}”
                                  </span>
                                )}
                              </td>
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={st.apellidos}
                                  onChange={(e) =>
                                    updateStudentInDraft(activeDraft.id, idx, {
                                      apellidos: e.target.value,
                                    })
                                  }
                                  className="w-full px-1.5 py-1 text-xs border border-transparent hover:border-slate-200 focus:border-blue-600 rounded bg-transparent focus:bg-white focus:outline-none"
                                />
                              </td>
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={st.nombres}
                                  onChange={(e) =>
                                    updateStudentInDraft(activeDraft.id, idx, {
                                      nombres: e.target.value,
                                    })
                                  }
                                  className="w-full px-1.5 py-1 text-xs border border-transparent hover:border-slate-200 focus:border-blue-600 rounded bg-transparent focus:bg-white focus:outline-none"
                                />
                              </td>
                              <td className="py-1.5 px-2">
                                <select
                                  value={st.tipoCedula}
                                  onChange={(e) =>
                                    updateStudentInDraft(activeDraft.id, idx, {
                                      tipoCedula: e.target.value as TipoCedula,
                                    })
                                  }
                                  className={`px-1.5 py-1 text-[11px] font-semibold rounded border cursor-pointer ${
                                    st.tipoCedula === 'C.I.'
                                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                                      : 'bg-blue-50 border-blue-200 text-blue-900'
                                  }`}
                                >
                                  <option value="C.E.">C.E.</option>
                                  <option value="C.I.">C.I.</option>
                                </select>
                              </td>
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={st.cedula}
                                  onChange={(e) =>
                                    updateStudentInDraft(activeDraft.id, idx, {
                                      cedula: e.target.value,
                                    })
                                  }
                                  className="w-full px-1.5 py-1 text-xs font-mono-code border border-transparent hover:border-slate-200 focus:border-blue-600 rounded bg-transparent focus:bg-white focus:outline-none"
                                />
                              </td>
                              <td className="py-1.5 px-2 text-center text-[11px] text-slate-600">
                                {st.sexo || '—'}
                              </td>
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={st.fechaNacimiento}
                                  onChange={(e) =>
                                    updateStudentInDraft(activeDraft.id, idx, {
                                      fechaNacimiento: e.target.value,
                                    })
                                  }
                                  className="w-full px-1.5 py-1 text-xs border border-transparent hover:border-slate-200 focus:border-blue-600 rounded bg-transparent focus:bg-white focus:outline-none"
                                />
                              </td>
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={st.lugarNacimiento}
                                  onChange={(e) =>
                                    updateStudentInDraft(activeDraft.id, idx, {
                                      lugarNacimiento: e.target.value,
                                    })
                                  }
                                  className="w-full px-1.5 py-1 text-xs border border-transparent hover:border-slate-200 focus:border-blue-600 rounded bg-transparent focus:bg-white focus:outline-none"
                                />
                              </td>
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={st.representante}
                                  onChange={(e) =>
                                    updateStudentInDraft(activeDraft.id, idx, {
                                      representante: e.target.value,
                                    })
                                  }
                                  placeholder="Sin representante"
                                  className="w-full px-1.5 py-1 text-xs border border-transparent hover:border-slate-200 focus:border-blue-600 rounded bg-transparent focus:bg-white focus:outline-none"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center p-6 text-xs text-slate-500">
                  Selecciona un grado o nivel en el menú izquierdo para inspeccionar y editar sus estudiantes.
                </div>
              )}
            </main>
          </div>
        </div>
      )}
    </div>
  );
};
