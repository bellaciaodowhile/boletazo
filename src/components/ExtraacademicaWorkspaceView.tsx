import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ClipboardCheck,
  GripVertical,
  Layers,
  ListChecks,
  Lock,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Estudiante,
  ExtraacademicaEvaluacionesMap,
  ExtraacademicaIndicadoresBanco,
  GRADOS_ESCOLARES,
  GradoEscolar,
  INICIAL_NIVELES,
  IndicadorBase,
  IndicadorNivel,
  IndicadorVineta,
  LAPSO_SHORT_LABELS,
  MateriaExtraacademica,
  NIVELES_INDICADOR,
  NumeroLapso,
  UserSession,
  WorkspaceSection,
  compareEstudiantesByGradoAndName,
  doesIndicatorApplyToStudent,
  isInicialNivel,
  matchesStudentGlobalSearch,
  normalizeEstudianteIds,
  normalizeIndicadorVineta,
  normalizeSearchText,
} from '../types/school';
import { AutoGrowTextarea, stripTextareaLineBreaks } from './AutoGrowTextarea';
import { IndicatorSpellCheckBar } from './IndicatorSpellCheckBar';
import { IndicatorSupervisorReviewBox } from './IndicatorSupervisorReviewBox';
import {
  IndicadorVinetaIcon,
  IndicadorVinetaSelector,
} from './IndicadorVinetaIcon';
import { VerificarEvaluacionModal } from './VerificarEvaluacionModal';
import type { UnsavedModuleChanges } from './UnsavedNavigationModal';

interface ExtraacademicaWorkspaceViewProps {
  session: UserSession;
  estudiantes: Estudiante[];
  extraIndicadoresBanco: ExtraacademicaIndicadoresBanco;
  extraEvaluaciones: ExtraacademicaEvaluacionesMap;
  activeSection: 'extraacademica_evaluar' | 'extraacademica_indicadores';
  onChangeSection: (section: WorkspaceSection, grado?: GradoEscolar | null) => void;
  routeGrado: GradoEscolar | null;
  onChangeRouteGrado: (grado: GradoEscolar, section: 'extraacademica_evaluar' | 'extraacademica_indicadores') => void;
  selectedStudentIdFromUrl: string | null;
  onSelectStudentIdInUrl: (studentId: string | null, grado: GradoEscolar) => void;
  onSaveExtraIndicatorsBank: (
    materia: MateriaExtraacademica,
    grado: GradoEscolar,
    nextBank: IndicadorBase[]
  ) => Promise<{ ok: boolean; error?: string }> | void;
  onAddExtraIndicatorToGrades: (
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
  onUpdateExtraEvaluacion: (
    studentId: string,
    indicadorId: string,
    nivel: IndicadorNivel | ''
  ) => void;
  activeLapso?: NumeroLapso;
  isActiveLapsoClosed?: boolean;
  isReadOnlyLapso?: boolean;
  onUseExtraCorrectionAsIndicator?: (params: {
    grado: GradoEscolar;
    indicatorId: string;
    materia: MateriaExtraacademica;
    correctedText: string;
  }) => Promise<void> | void;
  onAcceptExtraRecommendation?: (params: {
    grado: GradoEscolar;
    indicatorId: string;
    materia: MateriaExtraacademica;
  }) => Promise<void> | void;
  supabaseSyncError?: string | null;
  onDismissSupabaseSyncError?: () => void;
  onReportUnsavedChanges?: (state: UnsavedModuleChanges | null) => void;
  onGuardUnsavedAction?: (targetLabel: string, onProceed: () => void) => void;
}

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

function normalizeCompareText(txt: string): string {
  return txt.trim().replace(/\s+/g, ' ').toLowerCase();
}

function areStudentScopesEqual(a?: string[], b?: string[]): boolean {
  if (a === undefined && b === undefined) return true;
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  const normA = Array.from(new Set(a)).sort();
  const normB = Array.from(new Set(b)).sort();
  return (
    normA.length === normB.length &&
    normA.every((id, idx) => id === normB[idx])
  );
}

function describeIndicatorScope(
  estudianteIds: string[] | undefined,
  gradeStudents: Estudiante[]
): {
  isAll: boolean;
  count: number;
  badgeText: string;
  namesPreview: string;
  validIds: string[];
} {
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
}

export const ExtraacademicaWorkspaceView: React.FC<
  ExtraacademicaWorkspaceViewProps
> = ({
  session,
  estudiantes,
  extraIndicadoresBanco,
  extraEvaluaciones,
  activeSection,
  onChangeSection,
  routeGrado,
  onChangeRouteGrado,
  selectedStudentIdFromUrl,
  onSelectStudentIdInUrl,
  onSaveExtraIndicatorsBank,
  onAddExtraIndicatorToGrades,
  onUpdateExtraIndicatorAcrossGrades,
  onUpdateExtraEvaluacion,
  activeLapso = 1,
  isActiveLapsoClosed = false,
  isReadOnlyLapso = false,
  onUseExtraCorrectionAsIndicator,
  onAcceptExtraRecommendation,
  supabaseSyncError,
  onDismissSupabaseSyncError,
  onReportUnsavedChanges,
  onGuardUnsavedAction,
}) => {
  const materia: MateriaExtraacademica =
    session.materiaExtraacademica ?? 'Robótica';

  const firstPopulatedGrado = useMemo<GradoEscolar>(() => {
    const withStudents = GRADOS_ESCOLARES.find((g) =>
      estudiantes.some((e) => e.grado === g)
    );
    return withStudents ?? '1er Grado';
  }, [estudiantes]);

  const activeGrado: GradoEscolar = routeGrado ?? firstPopulatedGrado;

  const materiaBank = useMemo(
    () => extraIndicadoresBanco[materia] ?? {},
    [extraIndicadoresBanco, materia]
  );

  const activeGradeIndicators = useMemo(
    () => materiaBank[activeGrado] ?? [],
    [materiaBank, activeGrado]
  );

  const gradeStudents = useMemo(
    () =>
      estudiantes
        .filter((e) => e.grado === activeGrado)
        .sort(compareEstudiantesByGradoAndName),
    [estudiantes, activeGrado]
  );

  const gradeStudentMap = useMemo(
    () => new Map(gradeStudents.map((s) => [s.id, s])),
    [gradeStudents]
  );

  const totalMateriaIndicatorsCount = useMemo(
    () =>
      GRADOS_ESCOLARES.reduce(
        (sum, g) => sum + (materiaBank[g]?.length ?? 0),
        0
      ),
    [materiaBank]
  );

  // Mobile pane toggle for Evaluación
  const [mobilePane, setMobilePane] = useState<'alumnos' | 'evaluar'>('alumnos');
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [verifyEvalOpen, setVerifyEvalOpen] = useState(false);

  const filteredGradeStudents = useMemo(() => {
    if (!studentSearchQuery.trim()) return gradeStudents;
    return gradeStudents.filter((e) =>
      matchesStudentGlobalSearch(e, undefined, studentSearchQuery)
    );
  }, [gradeStudents, studentSearchQuery]);

  const selectedStudent = useMemo(() => {
    if (selectedStudentIdFromUrl) {
      const fromUrl = gradeStudents.find((e) => e.id === selectedStudentIdFromUrl);
      if (fromUrl) return fromUrl;
    }
    return filteredGradeStudents[0] ?? gradeStudents[0] ?? null;
  }, [selectedStudentIdFromUrl, gradeStudents, filteredGradeStudents]);

  useEffect(() => {
    if (selectedStudentIdFromUrl) {
      const existsInGrade = gradeStudents.some(
        (e) => e.id === selectedStudentIdFromUrl
      );
      if (existsInGrade) {
        setMobilePane('evaluar');
      }
    }
  }, [selectedStudentIdFromUrl, gradeStudents]);

  // Quick-add specific indicator inside Evaluación
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickTab, setQuickTab] = useState<'create' | 'existing'>('create');
  const [quickOptionsOpen, setQuickOptionsOpen] = useState(false);
  const [quickArea, setQuickArea] = useState<string>(materia);
  const [quickDesc, setQuickDesc] = useState('');
  const [quickVineta, setQuickVineta] = useState<IndicadorVineta>('check');
  const [quickStudentIds, setQuickStudentIds] = useState<string[]>([]);
  const [quickPickerExpanded, setQuickPickerExpanded] = useState(false);
  const [quickFeedback, setQuickFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setQuickArea(materia);
    if (!selectedStudent) {
      setQuickStudentIds([]);
      return;
    }
    setQuickStudentIds([selectedStudent.id]);
    setQuickTab('create');
    setQuickOptionsOpen(false);
    setQuickPickerExpanded(false);
    setQuickFeedback(null);
  }, [selectedStudent?.id, materia]);

  // Indicator bank management state
  const [addIndTargetMode, setAddIndTargetMode] = useState<'single' | 'multi'>(
    'single'
  );
  const [addIndTargetGrades, setAddIndTargetGrades] = useState<GradoEscolar[]>([
    activeGrado,
  ]);
  const [addIndStudentScope, setAddIndStudentScope] = useState<
    'all' | 'one' | 'specific'
  >('all');
  const [addIndSingleStudentId, setAddIndSingleStudentId] = useState<string>('');
  const [addIndSelectedStudentIds, setAddIndSelectedStudentIds] = useState<
    string[]
  >([]);
  const [addIndStudentSearch, setAddIndStudentSearch] = useState('');
  const [newIndArea, setNewIndArea] = useState<string>(materia);
  const [newIndDesc, setNewIndDesc] = useState('');
  const [newIndVineta, setNewIndVineta] = useState<IndicadorVineta>('check');
  const [addIndFeedback, setAddIndFeedback] = useState<string | null>(null);

  const [bankScopeFilter, setBankScopeFilter] = useState<string>('all');
  const [bankIndSearch, setBankIndSearch] = useState('');
  const [expandedAssignIndId, setExpandedAssignIndId] = useState<string | null>(
    null
  );
  const [assignIndStudentSearch, setAssignIndStudentSearch] = useState('');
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
  const [expandedGradesIndId, setExpandedGradesIndId] = useState<string | null>(
    null
  );
  const [savingIndId, setSavingIndId] = useState<string | null>(null);
  const [indSaveFeedback, setIndSaveFeedback] = useState<
    Record<string, { type: 'ok' | 'error'; text: string }>
  >({});
  const [bankHeaderFeedback, setBankHeaderFeedback] = useState<string | null>(
    null
  );

  // Drag & drop reorder
  const [draggingIndIndex, setDraggingIndIndex] = useState<number | null>(null);
  const [dragOverIndIndex, setDragOverIndIndex] = useState<number | null>(null);

  // Duplicate & delete confirmation modals
  const [duplicateModal, setDuplicateModal] = useState<{
    descripcion: string;
    matches: Array<{ grado: GradoEscolar; existing: IndicadorBase }>;
    requestedStudentIds?: string[];
  } | null>(null);
  const [indicatorPendingDelete, setIndicatorPendingDelete] =
    useState<IndicadorBase | null>(null);
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);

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
    if (addIndTargetMode === 'single') {
      setAddIndTargetGrades([activeGrado]);
    }
  }, [activeGrado, addIndTargetMode]);

  useEffect(() => {
    setNewIndArea(materia);
  }, [materia]);

  const discardUnsavedRef = useRef<() => void>(() => {});
  discardUnsavedRef.current = () => {
    setEditingIndDrafts({});
    setEditIndGradeScopeMap({});
    setExpandedGradesIndId(null);
    setNewIndDesc('');
  };

  const unsavedModuleChanges = useMemo<UnsavedModuleChanges | null>(() => {
    const items: string[] = [];
    const currentBank = materiaBank[activeGrado] ?? [];
    const bankById = new Map(currentBank.map((it) => [it.id, it]));
    let dirtyEditedCount = 0;

    for (const [id, draft] of Object.entries(editingIndDrafts)) {
      const saved = bankById.get(id);
      if (!saved) continue;
      const isRowDirty =
        draft.area.trim() !== saved.area.trim() ||
        stripTextareaLineBreaks(draft.descripcion).trim() !==
          saved.descripcion.trim() ||
        draft.vineta !== normalizeIndicadorVineta(saved.vineta) ||
        !areStudentScopesEqual(draft.estudianteIds, saved.estudianteIds);
      if (isRowDirty) dirtyEditedCount += 1;
    }

    if (dirtyEditedCount > 0) {
      items.push(
        `${dirtyEditedCount} indicador${dirtyEditedCount === 1 ? '' : 'es'} de ${materia} editado${dirtyEditedCount === 1 ? '' : 's'} sin guardar en ${activeGrado}`
      );
    }

    const cleanNewDesc = stripTextareaLineBreaks(newIndDesc).trim();
    if (cleanNewDesc) {
      const preview =
        cleanNewDesc.length > 65
          ? `${cleanNewDesc.slice(0, 65)}...`
          : cleanNewDesc;
      items.push(`Nuevo indicador escrito sin agregar («${preview}»)`);
    }

    if (items.length === 0) return null;
    return {
      moduleLabel: `Indicadores de ${materia}`,
      items,
      onDiscard: () => discardUnsavedRef.current(),
    };
  }, [materiaBank, activeGrado, editingIndDrafts, newIndDesc, materia]);

  useEffect(() => {
    onReportUnsavedChanges?.(unsavedModuleChanges);
  }, [onReportUnsavedChanges, unsavedModuleChanges]);

  useEffect(() => {
    return () => {
      onReportUnsavedChanges?.(null);
    };
  }, [onReportUnsavedChanges]);

  const effectiveAddTargetGrades =
    addIndTargetMode === 'single' ? [activeGrado] : addIndTargetGrades;
  const isSingleGradeAddMode = effectiveAddTargetGrades.length === 1;

  const toggleAddTargetGrade = (g: GradoEscolar) => {
    setAddIndTargetGrades((prev) =>
      prev.includes(g) ? prev.filter((item) => item !== g) : [...prev, g]
    );
    if (addIndFeedback) setAddIndFeedback(null);
  };

  const handleAddBankIndicator = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyLapso) return;
    if (!newIndDesc.trim() || effectiveAddTargetGrades.length === 0) return;

    const resolvedSingleStudentId =
      addIndSingleStudentId && gradeStudentMap.has(addIndSingleStudentId)
        ? addIndSingleStudentId
        : gradeStudents[0]?.id ?? '';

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
    const scopedStudentIds =
      isSingleGradeAddMode && addIndStudentScope === 'one'
        ? [resolvedSingleStudentId]
        : isSingleGradeAddMode && addIndStudentScope === 'specific'
          ? normalizeEstudianteIds(
              addIndSelectedStudentIds.filter((id) => gradeStudentMap.has(id))
            )
          : undefined;

    const payload: Omit<IndicadorBase, 'id'> = {
      area: newIndArea.trim() || materia,
      descripcion: cleanDesc,
      vineta: newIndVineta,
      ...(scopedStudentIds !== undefined
        ? { estudianteIds: scopedStudentIds }
        : {}),
    };

    const res = onAddExtraIndicatorToGrades(
      materia,
      effectiveAddTargetGrades,
      payload
    );
    if (!res.ok && res.duplicates && res.duplicates.length > 0) {
      setDuplicateModal({
        descripcion: cleanDesc,
        matches: res.duplicates,
        requestedStudentIds: scopedStudentIds,
      });
      return;
    }

    if (!effectiveAddTargetGrades.includes(activeGrado)) {
      onChangeRouteGrado(effectiveAddTargetGrades[0], 'extraacademica_indicadores');
    }

    setNewIndDesc('');
    if (scopedStudentIds !== undefined) {
      const targetStudent =
        scopedStudentIds.length === 1
          ? gradeStudentMap.get(scopedStudentIds[0])
          : undefined;
      setAddIndFeedback(
        targetStudent
          ? `Indicador de ${materia} agregado solo para ${targetStudent.nombres} ${targetStudent.apellidos}.`
          : scopedStudentIds.length === 1
            ? `Indicador de ${materia} agregado en ${activeGrado} solo para 1 estudiante.`
            : `Indicador de ${materia} agregado en ${activeGrado} para ${scopedStudentIds.length} estudiantes seleccionados.`
      );
      if (addIndStudentScope === 'specific') {
        setAddIndSelectedStudentIds([]);
      }
    } else if (effectiveAddTargetGrades.length === 1) {
      setAddIndFeedback(
        `Indicador de ${materia} agregado a todo ${effectiveAddTargetGrades[0]}.`
      );
    } else {
      setAddIndFeedback(
        `Indicador de ${materia} agregado a ${effectiveAddTargetGrades.length} grados: ${effectiveAddTargetGrades.join(', ')}.`
      );
    }
    setTimeout(() => setAddIndFeedback(null), 3500);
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
    setEditingIndDrafts((prev) => {
      const baseDraft = prev[item.id] ?? {
        area: item.area,
        descripcion: item.descripcion,
        vineta: normalizeIndicadorVineta(item.vineta),
        estudianteIds: Array.isArray(item.estudianteIds)
          ? [...item.estudianteIds]
          : undefined,
      };
      return {
        ...prev,
        [item.id]: {
          ...baseDraft,
          ...patch,
        },
      };
    });
    setIndSaveFeedback((prev) => {
      if (!prev[item.id]) return prev;
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
  };

  const getMatchingGradesForIndicator = (item: IndicadorBase): GradoEscolar[] => {
    const normDesc = normalizeCompareText(item.descripcion);
    return GRADOS_ESCOLARES.filter((g) => {
      const list = materiaBank[g] ?? [];
      if (g === activeGrado) {
        return list.some((entry) => entry.id === item.id);
      }
      return list.some((entry) => normalizeCompareText(entry.descripcion) === normDesc);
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
        targetGrades: [activeGrado],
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
    const nextArea =
      (overridePatch?.area ?? draft?.area ?? item.area).trim() || materia;
    const nextDesc = stripTextareaLineBreaks(
      overridePatch?.descripcion ?? draft?.descripcion ?? item.descripcion
    ).trim();
    const nextVineta = normalizeIndicadorVineta(
      overridePatch?.vineta ?? draft?.vineta ?? item.vineta
    );
    const hasOverrideIds =
      overridePatch !== undefined &&
      Object.prototype.hasOwnProperty.call(overridePatch, 'estudianteIds');
    const rawIds = hasOverrideIds
      ? overridePatch.estudianteIds
      : draft
        ? draft.estudianteIds
        : item.estudianteIds;
    const nextEstudianteIds = normalizeEstudianteIds(rawIds);
    const hasScopeChangedInDraft =
      hasOverrideIds ||
      (draft !== undefined &&
        !areStudentScopesEqual(draft.estudianteIds, item.estudianteIds));

    if (!nextDesc) {
      setIndSaveFeedback((prev) => ({
        ...prev,
        [item.id]: {
          type: 'error',
          text: 'La descripción no puede estar vacía.',
        },
      }));
      return;
    }

    const editScopeConfig = editIndGradeScopeMap[item.id];
    const isMultiGradeEdit = editScopeConfig?.mode === 'multi';
    const selectedTargetGrades = isMultiGradeEdit
      ? Array.from(new Set(editScopeConfig.targetGrades))
      : [activeGrado];

    if (isMultiGradeEdit && selectedTargetGrades.length === 0) {
      setIndSaveFeedback((prev) => ({
        ...prev,
        [item.id]: {
          type: 'error',
          text: 'Selecciona al menos un grado para aplicar la edición.',
        },
      }));
      return;
    }

    const requiresMultiGradeRoute =
      isMultiGradeEdit &&
      (selectedTargetGrades.length > 1 || selectedTargetGrades[0] !== activeGrado);

    if (requiresMultiGradeRoute && onUpdateExtraIndicatorAcrossGrades) {
      const createIfMissing = editScopeConfig?.createIfMissing ?? true;
      const matchingSet = new Set(getMatchingGradesForIndicator(item));
      const existingTargets = selectedTargetGrades.filter((g) => matchingSet.has(g));
      const missingTargets = selectedTargetGrades.filter((g) => !matchingSet.has(g));

      if (existingTargets.length === 0 && !createIfMissing) {
        setIndSaveFeedback((prev) => ({
          ...prev,
          [item.id]: {
            type: 'error',
            text: 'Este indicador no existe en los grados marcados. Activa la opción para crearlo o marca donde ya existe.',
          },
        }));
        return;
      }

      setSavingIndId(item.id);
      try {
        const res = await onUpdateExtraIndicatorAcrossGrades({
          materia,
          sourceGrado: activeGrado,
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
        if (!res.ok) {
          setIndSaveFeedback((prev) => ({
            ...prev,
            [item.id]: {
              type: 'error',
              text: res.error ?? 'No se pudo guardar en la base de datos.',
            },
          }));
          return;
        }

        setEditingIndDrafts((prev) => {
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
        setEditIndGradeScopeMap((prev) => {
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
        setExpandedGradesIndId((prev) => (prev === item.id ? null : prev));

        const totalTouched =
          (res.updatedCount ?? existingTargets.length) +
          (res.createdCount ?? (createIfMissing ? missingTargets.length : 0));
        setIndSaveFeedback((prev) => ({
          ...prev,
          [item.id]: {
            type: 'ok',
            text: `Guardado en ${totalTouched} grado${totalTouched === 1 ? '' : 's'}`,
          },
        }));
        setBankHeaderFeedback(
          `Indicador actualizado en ${totalTouched} grado${totalTouched === 1 ? '' : 's'}`
        );
        window.setTimeout(() => {
          setBankHeaderFeedback(null);
          setIndSaveFeedback((prev) => {
            const next = { ...prev };
            if (next[item.id]?.type === 'ok') {
              delete next[item.id];
            }
            return next;
          });
        }, 2500);
      } finally {
        setSavingIndId(null);
      }
      return;
    }

    const nextBank = activeGradeIndicators.map((it) => {
      if (it.id !== item.id) return it;
      const updated: IndicadorBase = {
        id: it.id,
        area: nextArea,
        descripcion: nextDesc,
        vineta: nextVineta,
        ...(it.revisionSupervisor ? { revisionSupervisor: it.revisionSupervisor } : {}),
        ...(it.actualizadoPor ? { actualizadoPor: it.actualizadoPor } : {}),
      };
      if (nextEstudianteIds !== undefined) {
        updated.estudianteIds = nextEstudianteIds;
      }
      return updated;
    });

    setSavingIndId(item.id);
    try {
      const res = await Promise.resolve(
        onSaveExtraIndicatorsBank(materia, activeGrado, nextBank)
      );
      if (res && !res.ok) {
        setIndSaveFeedback((prev) => ({
          ...prev,
          [item.id]: {
            type: 'error',
            text: res.error ?? 'No se pudo guardar en la base de datos.',
          },
        }));
        return;
      }

      setEditingIndDrafts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      setEditIndGradeScopeMap((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      setExpandedGradesIndId((prev) => (prev === item.id ? null : prev));
      setIndSaveFeedback((prev) => ({
        ...prev,
        [item.id]: {
          type: 'ok',
          text: 'Guardado',
        },
      }));
      window.setTimeout(() => {
        setIndSaveFeedback((prev) => {
          const next = { ...prev };
          if (next[item.id]?.type === 'ok') {
            delete next[item.id];
          }
          return next;
        });
      }, 2200);
    } finally {
      setSavingIndId(null);
    }
  };

  const handleMoveIndicator = async (fromIdx: number, toIdx: number) => {
    if (isReadOnlyLapso) return;
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= activeGradeIndicators.length ||
      toIdx >= activeGradeIndicators.length
    ) {
      return;
    }
    const reordered = [...activeGradeIndicators];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    await Promise.resolve(
      onSaveExtraIndicatorsBank(materia, activeGrado, reordered)
    );
    setBankHeaderFeedback('Orden guardado');
    window.setTimeout(() => setBankHeaderFeedback(null), 1800);
  };

  const handleApplyVinetaToAll = async (vineta: IndicadorVineta) => {
    if (isReadOnlyLapso || activeGradeIndicators.length === 0) return;
    const updated = activeGradeIndicators.map((it) => ({ ...it, vineta }));
    await Promise.resolve(
      onSaveExtraIndicatorsBank(materia, activeGrado, updated)
    );
    setBankHeaderFeedback('Viñetas actualizadas');
    window.setTimeout(() => setBankHeaderFeedback(null), 1800);
  };

  const handleQuickAddForStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyLapso) return;
    if (!selectedStudent || !quickDesc.trim() || quickStudentIds.length === 0) {
      return;
    }
    const cleanDesc = stripTextareaLineBreaks(quickDesc).trim();
    const normNew = normalizeCompareText(cleanDesc);
    const existing = activeGradeIndicators.find(
      (it) => normalizeCompareText(it.descripcion) === normNew
    );

    if (existing) {
      if (!Array.isArray(existing.estudianteIds)) {
        setQuickFeedback({
          type: 'error',
          text: 'Este indicador ya existe para todo el grado.',
        });
        return;
      }
      const merged = Array.from(
        new Set([...existing.estudianteIds, ...quickStudentIds])
      );
      const nextBank = activeGradeIndicators.map((it) =>
        it.id === existing.id ? { ...it, estudianteIds: merged } : it
      );
      void onSaveExtraIndicatorsBank(materia, selectedStudent.grado, nextBank);
      setQuickDesc('');
      setQuickFeedback({
        type: 'ok',
        text: 'El indicador existente se asignó también a este alumno.',
      });
      setTimeout(() => setQuickFeedback(null), 2600);
      return;
    }

    const res = onAddExtraIndicatorToGrades(materia, [selectedStudent.grado], {
      area: quickArea.trim() || materia,
      descripcion: cleanDesc,
      vineta: quickVineta,
      estudianteIds: normalizeEstudianteIds(quickStudentIds),
    });

    if (res.ok) {
      setQuickDesc('');
      setQuickFeedback({
        type: 'ok',
        text:
          quickStudentIds.length === 1
            ? `Indicador de ${materia} creado solo para ${selectedStudent.nombres}.`
            : `Indicador de ${materia} creado para ${quickStudentIds.length} alumnos.`,
      });
      setTimeout(() => setQuickFeedback(null), 2600);
    }
  };

  const handleQuickIncludeExistingIndicator = async (ind: IndicadorBase) => {
    if (isReadOnlyLapso || !selectedStudent) return;
    if (!Array.isArray(ind.estudianteIds)) return;
    const merged = Array.from(
      new Set([...ind.estudianteIds, selectedStudent.id])
    );
    const nextBank = activeGradeIndicators.map((it) =>
      it.id === ind.id ? { ...it, estudianteIds: merged } : it
    );
    await Promise.resolve(
      onSaveExtraIndicatorsBank(materia, selectedStudent.grado, nextBank)
    );
    setQuickFeedback({
      type: 'ok',
      text: `Indicador incluido para ${selectedStudent.nombres} ${selectedStudent.apellidos}.`,
    });
    setTimeout(() => setQuickFeedback(null), 2600);
  };

  const handleQuickRemoveFromStudent = async (indId: string) => {
    if (isReadOnlyLapso || !selectedStudent) return;
    const target = activeGradeIndicators.find((it) => it.id === indId);
    if (!target || !Array.isArray(target.estudianteIds)) return;
    const nextIds = target.estudianteIds.filter(
      (id) => id !== selectedStudent.id
    );
    const nextBank = activeGradeIndicators.map((it) =>
      it.id === indId ? { ...it, estudianteIds: nextIds } : it
    );
    await Promise.resolve(
      onSaveExtraIndicatorsBank(materia, selectedStudent.grado, nextBank)
    );
  };

  const selectedStudentApplicableIndicators = useMemo(() => {
    if (!selectedStudent) return [];
    return activeGradeIndicators.filter((ind) =>
      doesIndicatorApplyToStudent(ind, selectedStudent.id)
    );
  }, [activeGradeIndicators, selectedStudent]);

  const selectedStudentEvalMap = useMemo(
    () => (selectedStudent ? extraEvaluaciones[selectedStudent.id] ?? {} : {}),
    [extraEvaluaciones, selectedStudent]
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50">
      {/* Barra superior del módulo extraacadémico (sin acceso a boletas) */}
      <div className="bg-white border-b border-slate-200 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
              <ListChecks className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                Extraacadémica · {materia}
              </h1>
              <p className="text-[11px] text-slate-500 truncate">
                Indicadores y estimación por grado ({totalMateriaIndicatorsCount} indicadores registrados)
              </p>
            </div>
          </div>

          <div className="inline-flex flex-wrap max-w-full rounded-lg bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => onChangeSection('extraacademica_evaluar', activeGrado)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === 'extraacademica_evaluar'
                  ? 'bg-white text-blue-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>Evaluar estudiantes</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeSection('extraacademica_indicadores', activeGrado)
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === 'extraacademica_indicadores'
                  ? 'bg-white text-blue-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5 shrink-0" />
              <span>Indicadores por grado</span>
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs w-full sm:w-auto min-w-0">
          <span className="font-semibold text-slate-600 whitespace-nowrap shrink-0">
            Grado:
          </span>
          <select
            value={activeGrado}
            onChange={(e) => {
              const nextGrado = e.target.value as GradoEscolar;
              if (nextGrado === activeGrado) return;
              const proceed = () => onChangeRouteGrado(nextGrado, activeSection);
              if (onGuardUnsavedAction) {
                onGuardUnsavedAction(nextGrado, proceed);
              } else {
                proceed();
              }
            }}
            aria-label="Seleccionar grado escolar"
            className="w-full sm:w-auto max-w-full min-w-0 px-2.5 py-1.5 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer"
          >
            {GRADOS_ESCOLARES.map((g) => {
              const stCount = estudiantes.filter((e) => e.grado === g).length;
              const indCount = (materiaBank[g] ?? []).length;
              return (
                <option key={g} value={g}>
                  {g} · {stCount} alum. · {indCount} ind.
                </option>
              );
            })}
          </select>
        </label>
      </div>

      <div className="bg-slate-50 border-b border-slate-200 px-3 sm:px-5 py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-600">
            Momento escolar activo:
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-bold rounded-md bg-blue-700 text-white">
            <span>{LAPSO_SHORT_LABELS[activeLapso]}</span>
          </span>
          {isActiveLapsoClosed && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-amber-900 bg-amber-100 border border-amber-200 rounded">
              <Lock className="w-3 h-3" />
              <span>Cerrado · Solo lectura</span>
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => onChangeSection('lapsos_historial')}
          className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
        >
          Historial escolar →
        </button>
      </div>

      {isReadOnlyLapso && (
        <div className="bg-amber-50 border-b border-amber-200 px-3 sm:px-5 py-2 flex items-center gap-2 text-xs text-amber-950 shrink-0">
          <Lock className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            <strong>{LAPSO_SHORT_LABELS[activeLapso]} cerrado (solo lectura):</strong> puedes consultar todos los indicadores, recomendaciones y estimaciones registradas, pero no es posible editar hasta que el Administrador reabra el lapso.
          </span>
        </div>
      )}

      {supabaseSyncError && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2 text-xs text-red-900 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span className="truncate">{supabaseSyncError}</span>
          </div>
          {onDismissSupabaseSyncError && (
            <button
              type="button"
              onClick={onDismissSupabaseSyncError}
              className="p-1 text-red-600 hover:text-red-900 rounded cursor-pointer shrink-0"
              aria-label="Cerrar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {activeSection === 'extraacademica_indicadores' ? (
        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          <div className="max-w-4xl mx-auto space-y-5">
            {/* Cabecera banco de indicadores extraacadémicos */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-bold text-slate-900">
                  Indicadores de {materia} — {activeGrado}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 break-words">
                  Registra indicadores para todo {activeGrado} o asígnalos únicamente a los estudiantes que selecciones.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onChangeSection('extraacademica_evaluar', activeGrado)
                }
                className="px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md max-w-full text-center leading-snug cursor-pointer"
              >
                Ir a evaluar {activeGrado}
              </button>
            </div>

            {/* Formulario para añadir nuevo indicador */}
            {!isReadOnlyLapso && (() => {
              const resolvedSingleStudentId =
                addIndSingleStudentId && gradeStudentMap.has(addIndSingleStudentId)
                  ? addIndSingleStudentId
                  : gradeStudents[0]?.id ?? '';
              const selectedSingleStudent = resolvedSingleStudentId
                ? gradeStudentMap.get(resolvedSingleStudentId)
                : undefined;

              return (
                <form
                  onSubmit={handleAddBankIndicator}
                  className="bg-white border border-blue-200 rounded-xl p-4 sm:p-5 space-y-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div>
                      <h3 className="text-xs font-bold text-blue-950">
                        Añadir indicador de {materia} en {activeGrado}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Elige si aplica a todo el grado, a un alumno específico o varios.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {addIndTargetMode === 'single' && (
                        <select
                          aria-label="Grado del nuevo indicador extraacadémico"
                          value={activeGrado}
                          onChange={(e) => {
                            const g = e.target.value as GradoEscolar;
                            if (addIndFeedback) setAddIndFeedback(null);
                            setAddIndTargetGrades([g]);
                            onChangeRouteGrado(g, 'extraacademica_indicadores');
                          }}
                          className="px-2.5 py-1 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:border-blue-600 cursor-pointer"
                        >
                          {GRADOS_ESCOLARES.map((g) => (
                            <option key={g} value={g}>
                              {g} ({(materiaBank[g] ?? []).length})
                            </option>
                          ))}
                        </select>
                      )}
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {activeGradeIndicators.length} en {activeGrado} ·{' '}
                        {totalMateriaIndicatorsCount} total
                      </span>
                    </div>
                  </div>

                  {/* Selector único: Todo el grado | Un alumno | Varios alumnos | Varios grados */}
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
                            setAddIndTargetGrades([activeGrado]);
                            setAddIndStudentScope('all');
                            if (addIndFeedback) setAddIndFeedback(null);
                          }}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                            addIndTargetMode === 'single' &&
                            addIndStudentScope === 'all'
                              ? 'bg-white text-blue-800 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Todo el grado ({gradeStudents.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAddIndTargetMode('single');
                            setAddIndTargetGrades([activeGrado]);
                            setAddIndStudentScope('one');
                            if (
                              !addIndSingleStudentId ||
                              !gradeStudentMap.has(addIndSingleStudentId)
                            ) {
                              const fromFilter =
                                bankScopeFilter !== 'all' &&
                                bankScopeFilter !== 'general' &&
                                bankScopeFilter !== 'specific' &&
                                gradeStudentMap.has(bankScopeFilter)
                                  ? bankScopeFilter
                                  : gradeStudents[0]?.id ?? '';
                              setAddIndSingleStudentId(fromFilter);
                            }
                            if (addIndFeedback) setAddIndFeedback(null);
                          }}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                            addIndTargetMode === 'single' &&
                            addIndStudentScope === 'one'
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
                            setAddIndTargetGrades([activeGrado]);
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
                        <button
                          type="button"
                          onClick={() => {
                            setAddIndTargetMode('multi');
                            setAddIndStudentScope('all');
                            setAddIndTargetGrades((prev) =>
                              prev.length > 0 ? prev : [activeGrado]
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
                      </div>
                    </div>

                    {addIndTargetMode === 'single' && addIndStudentScope === 'one' && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {gradeStudents.length === 0 ? (
                          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-2 w-full">
                            Aún no hay estudiantes registrados en {activeGrado}.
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
                              {gradeStudents.map((st) => (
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

                    {addIndTargetMode === 'single' &&
                      addIndStudentScope === 'specific' && (
                        <div className="pt-2 border-t border-slate-100 space-y-2">
                          {gradeStudents.length === 0 ? (
                            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-2">
                              Aún no hay estudiantes registrados en {activeGrado}.
                            </p>
                          ) : (
                            <>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="relative flex-1 min-w-[180px]">
                                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  <input
                                    type="text"
                                    value={addIndStudentSearch}
                                    onChange={(e) =>
                                      setAddIndStudentSearch(e.target.value)
                                    }
                                    placeholder="Buscar estudiante por nombre o cédula..."
                                    className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                                  />
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[11px] font-semibold text-blue-900 tabular-nums">
                                    {addIndSelectedStudentIds.length}{' '}
                                    seleccionado(s)
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setAddIndSelectedStudentIds(
                                        gradeStudents.map((s) => s.id)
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
                                {gradeStudents
                                  .filter((st) => {
                                    const q = addIndStudentSearch
                                      .trim()
                                      .toLowerCase();
                                    if (!q) return true;
                                    return `${st.nombres} ${st.apellidos} ${st.cedulaEscolar}`
                                      .toLowerCase()
                                      .includes(q);
                                  })
                                  .map((st) => {
                                    const checked =
                                      addIndSelectedStudentIds.includes(st.id);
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
                                                ? prev.filter(
                                                    (id) => id !== st.id
                                                  )
                                                : [...prev, st.id]
                                            );
                                            if (addIndFeedback) {
                                              setAddIndFeedback(null);
                                            }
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

                    {addIndTargetMode === 'multi' && (
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-600 font-medium">
                            Marca los grados ({addIndTargetGrades.length}{' '}
                            seleccionados):
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setAddIndTargetGrades([...INICIAL_NIVELES])
                              }
                              className="px-2 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded cursor-pointer"
                            >
                              Solo Inicial
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setAddIndTargetGrades(
                                  GRADOS_ESCOLARES.filter((g) => !isInicialNivel(g))
                                )
                              }
                              className="px-2 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded cursor-pointer"
                            >
                              Solo Primaria
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setAddIndTargetGrades([...GRADOS_ESCOLARES])
                              }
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
                          {GRADOS_ESCOLARES.map((g) => {
                            const checked = addIndTargetGrades.includes(g);
                            return (
                              <button
                                key={g}
                                type="button"
                                aria-pressed={checked}
                                onClick={() => toggleAddTargetGrade(g)}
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
                        Área / Componente
                      </span>
                      <input
                        type="text"
                        value={newIndArea}
                        onChange={(e) => setNewIndArea(e.target.value)}
                        placeholder={materia}
                        className="w-full px-2.5 py-2 text-xs font-medium bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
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
                            ? `Escribe el indicador de ${materia} para ${effectiveAddTargetGrades.length} grados...`
                            : addIndStudentScope === 'one' && selectedSingleStudent
                              ? `Escribe el indicador solo para ${selectedSingleStudent.nombres} ${selectedSingleStudent.apellidos}...`
                              : `Escribe el indicador de ${materia} para ${activeGrado}...`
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
                        Viñeta de marca
                      </span>
                      <IndicadorVinetaSelector
                        value={newIndVineta}
                        onChange={setNewIndVineta}
                        ariaLabel="Viñeta para el indicador"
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
                                : `Agregar a todo ${activeGrado}`}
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

            {/* Lista de indicadores configurados para el grado */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xs font-bold text-slate-900">
                      Indicadores de {materia} en {activeGrado} (
                      {activeGradeIndicators.length})
                    </h3>
                    {bankHeaderFeedback && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>{bankHeaderFeedback}</span>
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {isReadOnlyLapso
                      ? 'Lapso cerrado en modo solo lectura'
                      : bankScopeFilter === 'all' && !bankIndSearch.trim()
                        ? 'Arrastra desde el icono lateral o usa las flechas para ordenar'
                        : 'Mostrando resultados filtrados · Limpia la búsqueda y vuelve a «Todos» para reordenar'}
                  </span>
                </div>

                {!isReadOnlyLapso &&
                  activeGradeIndicators.length > 0 &&
                  (() => {
                    const firstVineta = normalizeIndicadorVineta(
                      activeGradeIndicators[0]?.vineta
                    );
                    const allSame = activeGradeIndicators.every(
                      (it) => normalizeIndicadorVineta(it.vineta) === firstVineta
                    );
                    return (
                      <div className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                        <span className="text-[11px] font-semibold text-slate-700 whitespace-nowrap">
                          Aplicar viñeta a todos:
                        </span>
                        <IndicadorVinetaSelector
                          size="sm"
                          value={allSame ? firstVineta : null}
                          onChange={(v) => void handleApplyVinetaToAll(v)}
                          ariaLabel="Aplicar viñeta a todos los indicadores"
                        />
                      </div>
                    );
                  })()}
              </div>

              {activeGradeIndicators.length > 0 && (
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

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        {
                          id: 'all',
                          label: `Todos (${activeGradeIndicators.length})`,
                        },
                        {
                          id: 'general',
                          label: `Todo el grado (${
                            activeGradeIndicators.filter(
                              (it) => !Array.isArray(it.estudianteIds)
                            ).length
                          })`,
                        },
                        {
                          id: 'specific',
                          label: `Por alumno (${
                            activeGradeIndicators.filter((it) =>
                              Array.isArray(it.estudianteIds)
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

                    {gradeStudents.length > 0 && (
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                        <span className="font-medium whitespace-nowrap">
                          Ver de alumno:
                        </span>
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
                          {gradeStudents.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.nombres} {st.apellidos}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                </div>
              )}

              {activeGradeIndicators.length === 0 ? (
                <div className="p-8 border border-dashed border-slate-200 rounded-lg text-center text-xs text-slate-500">
                  Aún no hay indicadores de {materia} en {activeGrado}. Usa el formulario superior para añadir para todo el grado o para estudiantes específicos.
                </div>
              ) : (
                (() => {
                  const normalizedSearch = normalizeSearchText(bankIndSearch);
                  const canReorder =
                    !isReadOnlyLapso &&
                    bankScopeFilter === 'all' &&
                    normalizedSearch.length === 0;
                  const visibleItems = activeGradeIndicators
                    .map((item, origIdx) => ({ item, origIdx }))
                    .filter(({ item, origIdx }) => {
                      if (bankScopeFilter !== 'all') {
                        if (bankScopeFilter === 'general') {
                          if (Array.isArray(item.estudianteIds)) return false;
                        } else if (bankScopeFilter === 'specific') {
                          if (!Array.isArray(item.estudianteIds)) return false;
                        } else if (
                          !doesIndicatorApplyToStudent(item, bankScopeFilter)
                        ) {
                          return false;
                        }
                      }

                      if (normalizedSearch) {
                        const recText =
                          item.revisionSupervisor?.recomendacion ?? '';
                        const haystack = normalizeSearchText(
                          `#${origIdx + 1} indicador ${origIdx + 1} ${item.area || materia} ${item.descripcion} ${recText}`
                        );
                        if (!haystack.includes(normalizedSearch)) return false;
                      }

                      return true;
                    });

                  if (visibleItems.length === 0) {
                    return (
                      <div className="p-6 border border-dashed border-slate-200 rounded-lg text-center space-y-2">
                        <p className="text-xs text-slate-500">
                          No hay indicadores de {materia} que coincidan con {normalizedSearch ? `«${bankIndSearch.trim()}»` : 'este filtro'}.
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
                    );
                  }

                  return (
                    <div className="space-y-3">
                      {visibleItems.map(({ item, origIdx }) => {
                        const draft = editingIndDrafts[item.id];
                        const currentArea = draft ? draft.area : item.area;
                        const currentDesc = draft
                          ? draft.descripcion
                          : item.descripcion;
                        const currentVineta = normalizeIndicadorVineta(
                          draft ? draft.vineta : item.vineta
                        );
                        const currentEstudianteIds = draft
                          ? draft.estudianteIds
                          : item.estudianteIds;
                        const isDirty = Boolean(
                          draft &&
                            (draft.area.trim() !== item.area.trim() ||
                              stripTextareaLineBreaks(draft.descripcion).trim() !==
                                item.descripcion.trim() ||
                              draft.vineta !==
                                normalizeIndicadorVineta(item.vineta) ||
                              !areStudentScopesEqual(
                                draft.estudianteIds,
                                item.estudianteIds
                              ))
                        );
                        const scopeInfo = describeIndicatorScope(
                          currentEstudianteIds,
                          gradeStudents
                        );
                        const isAssignExpanded =
                          expandedAssignIndId === item.id;
                        const isGradesExpanded =
                          expandedGradesIndId === item.id;
                        const matchingGrades =
                          getMatchingGradesForIndicator(item);
                        const editScopeConfig = editIndGradeScopeMap[item.id] ?? {
                          mode: 'single' as const,
                          targetGrades: [activeGrado],
                          createIfMissing: true,
                        };
                        const isMultiGradeEdit =
                          editScopeConfig.mode === 'multi';
                        const selectedEditGrades = isMultiGradeEdit
                          ? editScopeConfig.targetGrades
                          : [activeGrado];
                        const matchingSet = new Set(matchingGrades);
                        const existingTargetGrades = selectedEditGrades.filter(
                          (g) => matchingSet.has(g)
                        );
                        const missingTargetGrades = selectedEditGrades.filter(
                          (g) => !matchingSet.has(g)
                        );
                        const isSavingThis = savingIndId === item.id;
                        const rowFeedback = indSaveFeedback[item.id];
                        const validSelectedInGrade =
                          scopeInfo.validIds.length > 0
                            ? scopeInfo.validIds
                            : Array.isArray(currentEstudianteIds)
                              ? currentEstudianteIds
                              : [];

                        return (
                          <div
                            key={item.id}
                            draggable={canReorder}
                            onDragStart={
                              canReorder
                                ? () => setDraggingIndIndex(origIdx)
                                : undefined
                            }
                            onDragOver={
                              canReorder
                                ? (e) => {
                                    e.preventDefault();
                                    if (dragOverIndIndex !== origIdx) {
                                      setDragOverIndIndex(origIdx);
                                    }
                                  }
                                : undefined
                            }
                            onDrop={
                              canReorder
                                ? (e) => {
                                    e.preventDefault();
                                    if (draggingIndIndex !== null) {
                                      void handleMoveIndicator(
                                        draggingIndIndex,
                                        origIdx
                                      );
                                    }
                                    setDraggingIndIndex(null);
                                    setDragOverIndIndex(null);
                                  }
                                : undefined
                            }
                            onDragEnd={() => {
                              setDraggingIndIndex(null);
                              setDragOverIndIndex(null);
                            }}
                            className={`p-3.5 border rounded-xl space-y-2.5 transition-all ${
                              isDirty
                                ? 'bg-blue-50/40 border-blue-400 ring-1 ring-blue-300/60'
                                : dragOverIndIndex === origIdx &&
                                    draggingIndIndex !== origIdx
                                  ? 'bg-blue-50/60 border-blue-400 ring-1 ring-blue-300'
                                  : 'bg-white border-slate-200'
                            } ${draggingIndIndex === origIdx ? 'opacity-50' : ''}`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  title={
                                    canReorder
                                      ? 'Arrastra para reordenar'
                                      : undefined
                                  }
                                  className={`p-1 text-slate-400 ${
                                    canReorder
                                      ? 'hover:text-slate-700 cursor-grab active:cursor-grabbing'
                                      : 'opacity-40'
                                  }`}
                                >
                                  <GripVertical className="w-4 h-4" />
                                </span>
                                <span className="text-xs font-bold text-slate-900 tabular-nums">
                                  Indicador #{origIdx + 1}
                                </span>
                                <span
                                  className={`text-[11px] font-medium ${
                                    scopeInfo.isAll
                                      ? 'text-slate-500'
                                      : 'text-indigo-700 font-semibold'
                                  }`}
                                >
                                  · {scopeInfo.badgeText}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                {!isReadOnlyLapso && (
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
                                                : [activeGrado],
                                            createIfMissing: true,
                                          }));
                                        }
                                      }
                                    }}
                                    title="Elegir en qué grados aplicar cambios"
                                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer ${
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
                                      setExpandedAssignIndId((prev) =>
                                        prev === item.id ? null : item.id
                                      );
                                      setAssignIndStudentSearch('');
                                    }}
                                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer ${
                                      isAssignExpanded
                                        ? 'bg-indigo-700 text-white border-indigo-700'
                                        : 'bg-white text-indigo-800 border-indigo-200 hover:bg-indigo-50'
                                    }`}
                                  >
                                    <UserCheck className="w-3 h-3" />
                                    <span>Asignar alumnos</span>
                                  </button>
                                )}

                                {!isReadOnlyLapso &&
                                  (isDirty ||
                                    isSavingThis ||
                                    (isMultiGradeEdit &&
                                      missingTargetGrades.length > 0 &&
                                      editScopeConfig.createIfMissing)) && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isSavingThis}
                                        onClick={() =>
                                          handleDiscardIndicatorEdit(item.id)
                                        }
                                        className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer disabled:opacity-50"
                                      >
                                        Cancelar
                                      </button>
                                      <button
                                        type="button"
                                        disabled={
                                          isSavingThis ||
                                          !stripTextareaLineBreaks(currentDesc).trim() ||
                                          (isMultiGradeEdit &&
                                            (selectedEditGrades.length === 0 ||
                                              (existingTargetGrades.length === 0 &&
                                                !editScopeConfig.createIfMissing)))
                                        }
                                        onClick={() =>
                                          void handleCommitIndicatorEdit(item)
                                        }
                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-green-700 hover:bg-green-800 disabled:opacity-60 rounded-md cursor-pointer"
                                      >
                                        <Check className="w-3 h-3" />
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

                                {rowFeedback?.type === 'ok' && !isDirty && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>{rowFeedback.text}</span>
                                  </span>
                                )}

                                {canReorder && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={origIdx === 0}
                                      onClick={() =>
                                        void handleMoveIndicator(
                                          origIdx,
                                          origIdx - 1
                                        )
                                      }
                                      title="Subir indicador"
                                      className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={
                                        origIdx ===
                                        activeGradeIndicators.length - 1
                                      }
                                      onClick={() =>
                                        void handleMoveIndicator(
                                          origIdx,
                                          origIdx + 1
                                        )
                                      }
                                      title="Bajar indicador"
                                      className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  disabled={isReadOnlyLapso}
                                  onClick={() => {
                                    setIndicatorPendingDelete(item);
                                    setDeleteConfirmed(false);
                                  }}
                                  title="Eliminar indicador"
                                  className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                              <label className="sm:col-span-4 space-y-1">
                                <span className="block text-[11px] font-medium text-slate-500">
                                  Área / Componente
                                </span>
                                <input
                                  type="text"
                                  disabled={isReadOnlyLapso}
                                  value={currentArea}
                                  onChange={(e) => {
                                    if (!isReadOnlyLapso) {
                                      handleStageIndicatorEdit(item, {
                                        area: e.target.value,
                                      });
                                    }
                                  }}
                                  className="w-full px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-600"
                                />
                              </label>
                              <label className="sm:col-span-8 space-y-1">
                                <span className="block text-[11px] font-medium text-slate-500">
                                  Descripción del indicador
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
                                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-700"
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
                              <div className="p-3 rounded-lg bg-indigo-50/50 border border-indigo-200 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <span className="block text-xs font-semibold text-indigo-950">
                                      Asignación en {activeGrado}
                                    </span>
                                    <span className="block text-[11px] text-slate-600">
                                      Elige si aplica a todo el grado, a 1 alumno o a varios.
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
                                          gradeStudents[0]?.id;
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
                                  <div className="space-y-2 pt-1 border-t border-indigo-200/70">
                                    {gradeStudents.length === 0 ? (
                                      <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-2">
                                        No hay estudiantes registrados en{' '}
                                        {activeGrado}.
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
                                            {gradeStudents.map((st) => (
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
                                                setAssignIndStudentSearch(
                                                  e.target.value
                                                )
                                              }
                                              placeholder="Buscar estudiante para marcar varios..."
                                              className="w-full pl-8 pr-2.5 py-1 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-indigo-600"
                                            />
                                          </div>
                                          <div className="flex items-center gap-1.5">
                                            <span className="text-[11px] font-semibold text-indigo-900 tabular-nums">
                                              {validSelectedInGrade.length}{' '}
                                              seleccionado(s)
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleStageIndicatorEdit(item, {
                                                  estudianteIds:
                                                    gradeStudents.map(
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
                                          {gradeStudents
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
                                                validSelectedInGrade.includes(
                                                  st.id
                                                );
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
                                                      handleStageIndicatorEdit(
                                                        item,
                                                        {
                                                          estudianteIds: nextIds,
                                                        }
                                                      );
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
                                      setEditingIndDrafts((prev) => {
                                        const next = { ...prev };
                                        delete next[item.id];
                                        return next;
                                      });
                                      setExpandedAssignIndId(null);
                                    }}
                                    className="px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-md cursor-pointer"
                                  >
                                    Cerrar
                                  </button>
                                  {isDirty && (
                                    <button
                                      type="button"
                                      disabled={isSavingThis}
                                      onClick={async () => {
                                        await handleCommitIndicatorEdit(item);
                                        setExpandedAssignIndId(null);
                                      }}
                                      className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer disabled:opacity-50"
                                    >
                                      <Check className="w-3 h-3" />
                                      <span>
                                        {isSavingThis
                                          ? 'Guardando...'
                                          : 'Guardar asignación'}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}

                            {(isDirty || isGradesExpanded) && (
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
                                            targetGrades: [activeGrado],
                                          }))
                                        }
                                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                                          !isMultiGradeEdit
                                            ? 'bg-blue-700 text-white'
                                            : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                      >
                                        Solo {activeGrado}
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
                                                  : [activeGrado],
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
                                              targetGrades: GRADOS_ESCOLARES.filter(
                                                (g) => !isInicialNivel(g)
                                              ),
                                            }))
                                          }
                                          className="px-2 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded cursor-pointer"
                                        >
                                          Solo Primaria
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setEditScopeForIndicator(item, (prev) => ({
                                              ...prev,
                                              mode: 'multi',
                                              targetGrades: [...GRADOS_ESCOLARES],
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
                                      {GRADOS_ESCOLARES.map((g) => {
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
                                            : `Se actualizará en ${existingTargetGrades.length} grado(s) donde existe.`}
                                      </span>
                                      {draft &&
                                        !areStudentScopesEqual(
                                          draft.estudianteIds,
                                          item.estudianteIds
                                        ) && (
                                          <span className="text-indigo-700 font-medium">
                                            La asignación de alumnos aplica solo a {activeGrado}.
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
                                  Viñeta:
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
                                        void handleCommitIndicatorEdit(item, {
                                          vineta,
                                        });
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

                            {Boolean(item.revisionSupervisor?.recomendacion?.trim()) && (
                              <IndicatorSupervisorReviewBox
                                indicatorId={item.id}
                                indicatorText={item.descripcion}
                                revision={item.revisionSupervisor}
                                sessionRole={session.role}
                                isReadOnly={isReadOnlyLapso}
                                onUseCorrectionAsIndicator={
                                  onUseExtraCorrectionAsIndicator
                                    ? (correctedText) =>
                                        void onUseExtraCorrectionAsIndicator({
                                          grado: activeGrado,
                                          indicatorId: item.id,
                                          materia,
                                          correctedText,
                                        })
                                    : undefined
                                }
                                onAcceptRecommendation={
                                  onAcceptExtraRecommendation
                                    ? () =>
                                        void onAcceptExtraRecommendation({
                                          grado: activeGrado,
                                          indicatorId: item.id,
                                          materia,
                                        })
                                    : undefined
                                }
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Vista: Evaluar estudiantes (SIN vista de boleta) */
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* Selector móvil entre Alumnos y Evaluación (< lg) */}
          <div className="lg:hidden bg-white border-b border-slate-200 px-3 py-1.5 shrink-0">
            <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setMobilePane('alumnos')}
                className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mobilePane === 'alumnos'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Alumnos ({filteredGradeStudents.length})
              </button>
              <button
                type="button"
                onClick={() => setMobilePane('evaluar')}
                className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mobilePane === 'evaluar'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Estimación ({materia})
              </button>
            </div>
          </div>

          <div className="flex-1 flex min-h-0 overflow-hidden">
            {/* Lista de estudiantes del grado */}
            <aside
              className={`w-full lg:w-72 xl:w-80 min-w-0 bg-white lg:border-r border-slate-200 flex-col shrink-0 overflow-hidden ${
                mobilePane === 'alumnos' ? 'flex flex-1 lg:flex-none' : 'hidden lg:flex'
              }`}
            >
              <div className="p-3 border-b border-slate-200 space-y-2 shrink-0 min-w-0">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="text-xs font-bold text-slate-900 truncate">
                    {activeGrado}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 tabular-nums shrink-0">
                    {filteredGradeStudents.length} estudiante
                    {filteredGradeStudents.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={studentSearchQuery}
                    onChange={(e) => setStudentSearchQuery(e.target.value)}
                    placeholder="Buscar por nombre o cédula..."
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <button
                  type="button"
                  disabled={gradeStudents.length === 0}
                  onClick={() => setVerifyEvalOpen(true)}
                  className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md disabled:opacity-45 cursor-pointer transition-colors"
                >
                  <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Verificar evaluación</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                {filteredGradeStudents.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No hay estudiantes en {activeGrado} que coincidan con la búsqueda.
                  </div>
                ) : (
                  filteredGradeStudents.map((est) => {
                    const active = selectedStudent?.id === est.id;
                    const applicable = activeGradeIndicators.filter((ind) =>
                      doesIndicatorApplyToStudent(ind, est.id)
                    );
                    const estEval = extraEvaluaciones[est.id] ?? {};
                    const evaluatedCount = applicable.filter((ind) =>
                      Boolean(estEval[ind.id])
                    ).length;

                    return (
                      <button
                        key={est.id}
                        type="button"
                        onClick={() => {
                          onSelectStudentIdInUrl(est.id, est.grado);
                          setMobilePane('evaluar');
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
                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center justify-between gap-2 tabular-nums">
                          <span className="truncate">
                            Sec. “{est.seccion ?? 'A'}” ·{' '}
                            {est.tipoCedula ?? 'C.E.'}{' '}
                            {est.cedulaEscolar || 'S/N'}
                          </span>
                          <span
                            className={`shrink-0 font-semibold ${
                              applicable.length === 0
                                ? 'text-slate-400'
                                : evaluatedCount === applicable.length
                                  ? 'text-emerald-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {applicable.length === 0
                              ? 'Sin ind.'
                              : `${evaluatedCount}/${applicable.length}`}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </aside>

            {/* Panel derecho: Evaluación de indicadores de la extraacadémica (sin boleta) */}
            <main
              className={`flex-1 min-w-0 overflow-y-auto p-3 sm:p-6 ${
                mobilePane === 'evaluar' ? 'block' : 'hidden lg:block'
              }`}
            >
              {selectedStudent ? (
                <div className="max-w-3xl mx-auto space-y-4">
                  {/* Cabecera del alumno */}
                  <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h2 className="text-base font-bold text-slate-900 break-words">
                        {selectedStudent.nombres} {selectedStudent.apellidos}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5 break-words">
                        {selectedStudent.grado} · Sección “
                        {selectedStudent.seccion ?? 'A'}” ·{' '}
                        {selectedStudent.tipoCedula ?? 'C.E.'}{' '}
                        {selectedStudent.cedulaEscolar || 'S/N'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 max-w-full">
                      {!isReadOnlyLapso && (
                        <button
                          type="button"
                          onClick={() => {
                            setQuickOpen((prev) => !prev);
                            if (!quickStudentIds.includes(selectedStudent.id)) {
                              setQuickStudentIds([selectedStudent.id]);
                            }
                            setQuickFeedback(null);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border max-w-full text-left leading-snug cursor-pointer transition-colors ${
                            quickOpen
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
                        onClick={() =>
                          onChangeSection(
                            'extraacademica_indicadores',
                            selectedStudent.grado
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md max-w-full whitespace-nowrap cursor-pointer"
                      >
                        <ListChecks className="w-3.5 h-3.5 shrink-0" />
                        <span>Indicadores de {selectedStudent.grado}</span>
                      </button>
                    </div>
                  </div>

                  {/* Formulario rápido para añadir indicador específico */}
                  {!isReadOnlyLapso && quickOpen && (() => {
                    const firstName =
                      selectedStudent.nombres.split(' ')[0] ||
                      selectedStudent.nombres;
                    const otherSpecificInGrade = activeGradeIndicators.filter(
                      (item) =>
                        Array.isArray(item.estudianteIds) &&
                        !item.estudianteIds.includes(selectedStudent.id)
                    );
                    return (
                      <div className="p-3.5 rounded-xl bg-indigo-50/40 border border-indigo-200 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-indigo-950">
                              Nuevo indicador de {materia} para{' '}
                              {selectedStudent.nombres}{' '}
                              {selectedStudent.apellidos}
                            </span>
                            {otherSpecificInGrade.length > 0 && (
                              <div className="inline-flex rounded-md border border-indigo-200 bg-white p-0.5">
                                <button
                                  type="button"
                                  onClick={() => setQuickTab('create')}
                                  className={`px-2 py-0.5 text-[11px] font-semibold rounded cursor-pointer ${
                                    quickTab === 'create'
                                      ? 'bg-indigo-700 text-white'
                                      : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  Escribir nuevo
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setQuickTab('existing')}
                                  className={`px-2 py-0.5 text-[11px] font-semibold rounded cursor-pointer ${
                                    quickTab === 'existing'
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
                            onClick={() => setQuickOpen(false)}
                            aria-label="Cerrar formulario rápido"
                            className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {quickTab === 'existing' &&
                        otherSpecificInGrade.length > 0 ? (
                          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                            {otherSpecificInGrade.map((existingInd) => (
                              <div
                                key={existingInd.id}
                                className="flex items-center justify-between gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg"
                              >
                                <div className="min-w-0">
                                  <span className="block text-[10px] font-semibold text-slate-500">
                                    {existingInd.area || materia}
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
                            onSubmit={handleQuickAddForStudent}
                            className="space-y-2.5"
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                              <label className="sm:col-span-4 space-y-1">
                                <span className="block text-[11px] font-semibold text-slate-700">
                                  Área / Componente
                                </span>
                                <input
                                  type="text"
                                  value={quickArea}
                                  onChange={(e) => setQuickArea(e.target.value)}
                                  placeholder={materia}
                                  className="w-full px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-md focus:outline-none focus:border-indigo-600"
                                />
                              </label>
                              <label className="sm:col-span-8 space-y-1">
                                <span className="block text-[11px] font-semibold text-slate-700">
                                  Descripción del indicador
                                </span>
                                <AutoGrowTextarea
                                  disallowLineBreaks
                                  value={quickDesc}
                                  onValueChange={(val) => {
                                    setQuickDesc(val);
                                    if (quickFeedback) setQuickFeedback(null);
                                  }}
                                  placeholder={`Escribe el indicador de ${materia} para ${firstName}...`}
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-indigo-600"
                                />
                                <IndicatorSpellCheckBar
                                  text={quickDesc}
                                  onApplyText={(next) => {
                                    setQuickDesc(next);
                                    if (quickFeedback) setQuickFeedback(null);
                                  }}
                                  showVerifiedHint
                                />
                              </label>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setQuickOptionsOpen((prev) => !prev)
                                }
                                className="text-[11px] font-medium text-indigo-800 hover:underline cursor-pointer"
                              >
                                {quickOptionsOpen
                                  ? 'Ocultar opciones extra'
                                  : `Opciones (viñeta${gradeStudents.length > 1 ? ' o incluir compañeros' : ''})`}
                              </button>

                              <button
                                type="submit"
                                disabled={
                                  !quickDesc.trim() ||
                                  quickStudentIds.length === 0
                                }
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-45 rounded-lg max-w-full text-left leading-snug cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {quickStudentIds.length === 1
                                    ? `Agregar indicador solo para ${firstName}`
                                    : `Agregar a ${quickStudentIds.length} alumnos`}
                                </span>
                              </button>
                            </div>

                            {quickOptionsOpen && (
                              <div className="pt-2 border-t border-indigo-200/70 space-y-2.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[11px] font-medium text-slate-600">
                                    Viñeta:
                                  </span>
                                  <IndicadorVinetaSelector
                                    size="sm"
                                    value={quickVineta}
                                    onChange={setQuickVineta}
                                    ariaLabel="Viñeta para el indicador"
                                  />
                                </div>

                                {gradeStudents.length > 1 && (
                                  <div className="space-y-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setQuickPickerExpanded((prev) => !prev)
                                      }
                                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-800 hover:underline cursor-pointer"
                                    >
                                      <UserCheck className="w-3.5 h-3.5" />
                                      <span>
                                        {quickPickerExpanded
                                          ? 'Ocultar compañeros'
                                          : `Compartir también con compañeros (${quickStudentIds.length} seleccionado(s))`}
                                      </span>
                                    </button>

                                    {quickPickerExpanded && (
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-1">
                                        {gradeStudents.map((peer) => {
                                          const checked =
                                            quickStudentIds.includes(peer.id);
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
                                                  setQuickStudentIds((prev) => {
                                                    if (prev.includes(peer.id)) {
                                                      if (prev.length === 1)
                                                        return prev;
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

                        {quickFeedback && (
                          <div
                            className={`flex items-center gap-2 p-2 rounded-lg border text-xs font-medium ${
                              quickFeedback.type === 'ok'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                : 'bg-red-50 border-red-200 text-red-900'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>{quickFeedback.text}</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Lista de indicadores aplicables para marcar estimación */}
                  <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold text-slate-900">
                          Estimación de {materia} (
                          {selectedStudentApplicableIndicators.length})
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Las maestras de {selectedStudent.grado} verán automáticamente estas estimaciones en el panel del estudiante.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={gradeStudents.length === 0}
                        onClick={() => setVerifyEvalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md whitespace-nowrap disabled:opacity-45 cursor-pointer transition-colors"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>Verificar evaluación</span>
                      </button>
                    </div>

                    {selectedStudentApplicableIndicators.length === 0 ? (
                      <div className="p-6 border border-dashed border-slate-200 rounded-lg text-center space-y-2.5">
                        <p className="text-xs text-slate-500">
                          Aún no hay indicadores de {materia} asignados a este alumno en {selectedStudent.grado}.
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          {!isReadOnlyLapso && (
                            <button
                              type="button"
                              onClick={() => {
                                setQuickOpen(true);
                                setQuickStudentIds([selectedStudent.id]);
                              }}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-md max-w-full text-center leading-snug cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                Agregar indicador solo para {selectedStudent.nombres.split(' ')[0] || 'este alumno'}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onChangeSection(
                                'extraacademica_indicadores',
                                selectedStudent.grado
                              )
                            }
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md max-w-full text-center leading-snug cursor-pointer"
                          >
                            <ListChecks className="w-3.5 h-3.5 shrink-0" />
                            <span>Indicadores de {selectedStudent.grado}</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {selectedStudentApplicableIndicators.map((ind, idx) => {
                          const currentNivel =
                            selectedStudentEvalMap[ind.id] ?? '';
                          const isSpecific = Array.isArray(ind.estudianteIds);
                          const specificCount = isSpecific
                            ? ind.estudianteIds!.length
                            : 0;
                          const vineta = normalizeIndicadorVineta(ind.vineta);

                          return (
                            <div
                              key={ind.id}
                              className="p-3.5 border border-slate-200 rounded-xl space-y-3 bg-white"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                                <div className="flex flex-wrap items-center gap-2 min-w-0">
                                  <span className="text-xs font-bold text-slate-900 tabular-nums shrink-0">
                                    Indicador #{idx + 1}
                                  </span>
                                  <span className="text-[11px] font-medium text-slate-500">
                                    · {ind.area || materia}
                                  </span>
                                  {isSpecific && (
                                    <span className="text-[11px] font-semibold text-indigo-700">
                                      ·{' '}
                                      {specificCount === 1
                                        ? 'Solo este alumno'
                                        : `Específico (${specificCount} alumnos)`}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2">
                                  {!isReadOnlyLapso && isSpecific && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleQuickRemoveFromStudent(ind.id)
                                      }
                                      title="Quitar este indicador solo de este alumno"
                                      className="text-[11px] font-medium text-red-600 hover:text-red-700 hover:underline cursor-pointer"
                                    >
                                      Quitar
                                    </button>
                                  )}
                                  {!isReadOnlyLapso && currentNivel && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateExtraEvaluacion(
                                          selectedStudent.id,
                                          ind.id,
                                          ''
                                        )
                                      }
                                      className="text-[11px] text-slate-400 hover:text-slate-700 hover:underline cursor-pointer"
                                    >
                                      Quitar marca
                                    </button>
                                  )}
                                  <span
                                    className={`text-[11px] font-semibold ${
                                      currentNivel
                                        ? 'text-blue-800'
                                        : 'text-amber-700'
                                    }`}
                                  >
                                    {currentNivel
                                      ? `Estimación: ${currentNivel}`
                                      : 'Pendiente'}
                                  </span>
                                </div>
                              </div>

                              <p className="text-xs text-slate-800 leading-relaxed">
                                {ind.descripcion}
                              </p>

                              <div className="space-y-1.5">
                                <span className="block text-[11px] font-semibold text-slate-700">
                                  {isReadOnlyLapso
                                    ? 'Estimación registrada (Solo lectura):'
                                    : 'Marcar estimación:'}
                                </span>
                                <div
                                  role="radiogroup"
                                  aria-label={`Estimación para Indicador #${idx + 1}`}
                                  className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
                                >
                                  {NIVELES_INDICADOR.map((nivel) => {
                                    const checked = currentNivel === nivel;
                                    const style = NIVEL_CHECK_STYLES[nivel];
                                    return (
                                      <button
                                        key={nivel}
                                        type="button"
                                        role="radio"
                                        aria-checked={checked}
                                        disabled={isReadOnlyLapso}
                                        onClick={() => {
                                          if (!isReadOnlyLapso) {
                                            onUpdateExtraEvaluacion(
                                              selectedStudent.id,
                                              ind.id,
                                              nivel
                                            );
                                          }
                                        }}
                                        className={`flex items-center gap-2 px-2.5 py-2 sm:py-1.5 text-xs font-medium rounded-lg border transition-all text-left disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer ${
                                          checked
                                            ? style.activeButton
                                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                                        }`}
                                      >
                                        <span
                                          aria-hidden="true"
                                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                            checked
                                              ? style.activeBox
                                              : 'bg-white border-slate-300 text-transparent'
                                          }`}
                                        >
                                          <IndicadorVinetaIcon
                                            vineta={vineta}
                                            sizePx={11}
                                            strokeWidth={3}
                                          />
                                        </span>
                                        <span className="truncate">{nivel}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              {Boolean(ind.revisionSupervisor?.recomendacion?.trim()) && (
                                <IndicatorSupervisorReviewBox
                                  indicatorId={ind.id}
                                  indicatorText={ind.descripcion}
                                  revision={ind.revisionSupervisor}
                                  sessionRole={session.role}
                                  isReadOnly={isReadOnlyLapso}
                                  onUseCorrectionAsIndicator={
                                    onUseExtraCorrectionAsIndicator
                                      ? (correctedText) =>
                                          void onUseExtraCorrectionAsIndicator({
                                            grado: selectedStudent.grado,
                                            indicatorId: ind.id,
                                            materia,
                                            correctedText,
                                          })
                                      : undefined
                                  }
                                  onAcceptRecommendation={
                                    onAcceptExtraRecommendation
                                      ? () =>
                                          void onAcceptExtraRecommendation({
                                            grado: selectedStudent.grado,
                                            indicatorId: ind.id,
                                            materia,
                                          })
                                      : undefined
                                  }
                                  compact
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>
              ) : (
                <div className="flex-1 h-full flex items-center justify-center p-6">
                  <div className="text-center max-w-sm space-y-1">
                    <p className="text-sm font-semibold text-slate-700">
                      No hay estudiantes en {activeGrado}
                    </p>
                    <p className="text-xs text-slate-500">
                      Selecciona otro grado en el selector superior o pide al Administrador registrar alumnos en este grado.
                    </p>
                  </div>
                </div>
              )}
            </main>
          </div>
        </div>
      )}

      {/* Modal de indicador duplicado */}
      {duplicateModal && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px] z-50 flex items-center justify-center p-4"
          onClick={() => setDuplicateModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Indicador ya existente
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Ya existe un indicador de {materia} con el mismo texto en{' '}
                  <strong>
                    {duplicateModal.matches.map((m) => m.grado).join(', ')}
                  </strong>
                  :
                </p>
                <p className="text-xs text-slate-800 mt-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 italic">
                  “{duplicateModal.descripcion}”
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
              {duplicateModal.matches.length === 1 &&
                Array.isArray(duplicateModal.requestedStudentIds) &&
                duplicateModal.requestedStudentIds.length > 0 &&
                Array.isArray(duplicateModal.matches[0].existing.estudianteIds) && (
                  <button
                    type="button"
                    onClick={() => {
                      const match = duplicateModal.matches[0];
                      const merged = Array.from(
                        new Set([
                          ...(match.existing.estudianteIds ?? []),
                          ...(duplicateModal.requestedStudentIds ?? []),
                        ])
                      );
                      const nextBank = (materiaBank[match.grado] ?? []).map(
                        (it) =>
                          it.id === match.existing.id
                            ? { ...it, estudianteIds: merged }
                            : it
                      );
                      void onSaveExtraIndicatorsBank(
                        materia,
                        match.grado,
                        nextBank
                      );
                      setDuplicateModal(null);
                      setNewIndDesc('');
                      setAddIndSelectedStudentIds([]);
                      setAddIndFeedback(
                        `Se añadieron los alumnos al indicador existente en ${match.grado}.`
                      );
                      setTimeout(() => setAddIndFeedback(null), 3200);
                    }}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg cursor-pointer"
                  >
                    Añadir alumnos al indicador existente
                  </button>
                )}
              <button
                type="button"
                onClick={() => setDuplicateModal(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmación para eliminar indicador */}
      {indicatorPendingDelete && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px] z-50 flex items-center justify-center p-4"
          onClick={() => setIndicatorPendingDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  Eliminar indicador de {materia}
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Se quitará este indicador de <strong>{activeGrado}</strong> y las estimaciones marcadas sobre él.
                </p>
                <p className="text-xs text-slate-800 mt-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  {indicatorPendingDelete.descripcion}
                </p>
              </div>
            </div>

            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={deleteConfirmed}
                onChange={(e) => setDeleteConfirmed(e.target.checked)}
                className="mt-0.5 w-3.5 h-3.5 rounded border-slate-300 text-red-600 cursor-pointer"
              />
              <span>Confirmo que deseo eliminar este indicador.</span>
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIndicatorPendingDelete(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!deleteConfirmed}
                onClick={() => {
                  const targetId = indicatorPendingDelete.id;
                  const nextBank = activeGradeIndicators.filter(
                    (it) => it.id !== targetId
                  );
                  void onSaveExtraIndicatorsBank(
                    materia,
                    activeGrado,
                    nextBank
                  );
                  setIndicatorPendingDelete(null);
                  setDeleteConfirmed(false);
                }}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-45 rounded-lg cursor-pointer"
              >
                Eliminar indicador
              </button>
            </div>
          </div>
        </div>
      )}

      <VerificarEvaluacionModal
        isOpen={verifyEvalOpen}
        onClose={() => setVerifyEvalOpen(false)}
        mode="extraacademica"
        sessionRole={session.role}
        extraMateria={materia}
        availableGrados={GRADOS_ESCOLARES}
        initialGrado={activeGrado}
        estudiantes={estudiantes}
        extraIndicadoresBanco={extraIndicadoresBanco}
        extraEvaluaciones={extraEvaluaciones}
        onSelectStudent={(est) => {
          if (
            studentSearchQuery.trim() &&
            !matchesStudentGlobalSearch(est, undefined, studentSearchQuery)
          ) {
            setStudentSearchQuery('');
          }
          onSelectStudentIdInUrl(est.id, est.grado);
          setMobilePane('evaluar');
        }}
      />
    </div>
  );
};
