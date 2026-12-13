import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ClipboardList,
  Columns2,
  Copy,
  Download,
  Eraser,
  FlaskConical,
  LayoutGrid,
  MousePointerClick,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Users,
} from 'lucide-react';
import { SUPABASE_INSTRUMENTOS_SQL } from '../data/supabaseSchemaSql';
import { AutoGrowTextarea } from './AutoGrowTextarea';
import {
  ConfiguracionPlantel,
  CriterioInstrumento,
  EscalaEstimacionColumna,
  Estudiante,
  GRADOS_ESCOLARES,
  GradoEscolar,
  IndicadorBase,
  InstrumentoEvaluacion,
  Maestra,
  TipoInstrumentoEvaluacion,
  compareEstudiantesByGradoAndName,
  getMaestraGrados,
} from '../types/school';
import {
  downloadInstrumentoHorizontalPdf,
  groupCriteriosByAspecto,
} from '../utils/instrumentoPdfRenderer';
import type { UnsavedModuleChanges } from './UnsavedNavigationModal';

interface AdminInstrumentosBetaViewProps {
  plantel: ConfiguracionPlantel;
  maestras: Maestra[];
  estudiantes: Estudiante[];
  gradeIndicatorsBank: Record<GradoEscolar, IndicadorBase[]>;
  instrumentos: InstrumentoEvaluacion[];
  supabaseReady?: boolean;
  onSaveInstrumento: (
    instrumento: InstrumentoEvaluacion
  ) => Promise<{ ok: boolean; missingTable?: boolean; error?: string }>;
  onDeleteInstrumento: (
    id: string
  ) => Promise<{ ok: boolean; missingTable?: boolean; error?: string }>;
  onReportUnsavedChanges?: (state: UnsavedModuleChanges | null) => void;
  onGuardUnsavedAction?: (targetLabel: string, onProceed: () => void) => void;
}

const TIPOS_INSTRUMENTO: TipoInstrumentoEvaluacion[] = [
  'Escala de Estimación',
  'Lista de Cotejo',
  'Rúbrica Analítica',
  'Registro de Observación',
];

const ASPECTOS_SUGERIDOS = [
  'Desarrollo de la Actividad',
  'Material Presentado',
  'Lenguaje y Comunicación',
  'Matemática',
  'Ciencias Naturales',
  'Ciencias Sociales',
  'Valores y Convivencia',
];

const PRESETS_ESCALA: Array<{
  id: string;
  label: string;
  escalas: EscalaEstimacionColumna[];
}> = [
  {
    id: 'inicial_primaria',
    label: 'I (Iniciado) · EP (En proceso) · A (Alcanzado) · D (Destacado)',
    escalas: [
      { id: 'esc_i', codigo: 'I', etiqueta: 'Iniciado' },
      { id: 'esc_ep', codigo: 'EP', etiqueta: 'En proceso' },
      { id: 'esc_a', codigo: 'A', etiqueta: 'Alcanzado' },
      { id: 'esc_d', codigo: 'D', etiqueta: 'Destacado' },
    ],
  },
  {
    id: 'descriptiva_3',
    label: 'I (Iniciado) · EP (En proceso) · L (Logrado)',
    escalas: [
      { id: 'esc_i', codigo: 'I', etiqueta: 'Iniciado' },
      { id: 'esc_ep', codigo: 'EP', etiqueta: 'En proceso' },
      { id: 'esc_l', codigo: 'L', etiqueta: 'Logrado' },
    ],
  },
  {
    id: 'cotejo_3',
    label: 'S (Sí) · EP (En proceso) · N (No)',
    escalas: [
      { id: 'esc_s', codigo: 'S', etiqueta: 'Sí' },
      { id: 'esc_ep', codigo: 'EP', etiqueta: 'En proceso' },
      { id: 'esc_n', codigo: 'N', etiqueta: 'No' },
    ],
  },
];

function getEscalaCellClass(codigo: string, etiqueta: string): string {
  const txt = `${codigo} ${etiqueta}`.toLowerCase();
  if (txt.includes('proceso') || codigo.toUpperCase() === 'EP') {
    return 'bg-blue-50 text-blue-900 border-blue-300';
  }
  if (txt.includes('iniciado') || codigo.toUpperCase() === 'I') {
    return 'bg-amber-50 text-amber-900 border-amber-300';
  }
  if (
    txt.includes('alcanzado') ||
    txt.includes('logrado') ||
    txt.includes('sí') ||
    codigo.toUpperCase() === 'A' ||
    codigo.toUpperCase() === 'L' ||
    codigo.toUpperCase() === 'S'
  ) {
    return 'bg-emerald-50 text-emerald-900 border-emerald-300';
  }
  if (txt.includes('destacado') || codigo.toUpperCase() === 'D') {
    return 'bg-indigo-50 text-indigo-900 border-indigo-300';
  }
  if (txt.includes('no') || codigo.toUpperCase() === 'N') {
    return 'bg-rose-50 text-rose-900 border-rose-300';
  }
  return 'bg-slate-100 text-slate-900 border-slate-300';
}

function createEmptyInstrumento(
  grado: GradoEscolar,
  anioEscolar: string,
  fromBank?: IndicadorBase[]
): InstrumentoEvaluacion {
  const now = new Date().toISOString();
  const [y, m, d] = now.slice(0, 10).split('-');
  const todaySlash = `${d}/${m}/${y}`;

  const criterios: CriterioInstrumento[] =
    fromBank && fromBank.length > 0
      ? fromBank.slice(0, 10).map((ind, idx) => ({
          id: `crit_${Date.now()}_${idx + 1}`,
          aspecto: ind.area || 'Desarrollo',
          descripcion: ind.descripcion,
        }))
      : [
          {
            id: `crit_${Date.now()}_1`,
            aspecto: 'Desarrollo de la Actividad',
            descripcion: 'Puntualidad y responsabilidad',
          },
          {
            id: `crit_${Date.now()}_2`,
            aspecto: 'Desarrollo de la Actividad',
            descripcion: 'Dominio del tema / contenido',
          },
          {
            id: `crit_${Date.now()}_3`,
            aspecto: 'Desarrollo de la Actividad',
            descripcion: 'Expresa ideas con claridad',
          },
          {
            id: `crit_${Date.now()}_4`,
            aspecto: 'Material Presentado',
            descripcion: 'Capacidad de síntesis',
          },
          {
            id: `crit_${Date.now()}_5`,
            aspecto: 'Material Presentado',
            descripcion: 'Ilustración y presentación',
          },
        ];

  return {
    id: `inst_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    grado,
    titulo: `Instrumento de Evaluación · ${grado}`,
    tipo: 'Escala de Estimación',
    areaAprendizaje: 'Todas las áreas',
    proyectoAprendizaje: '',
    lapso: anioEscolar || '1er Lapso',
    fechaAplicacion: todaySlash,
    escalas: PRESETS_ESCALA[0].escalas.map((e) => ({ ...e })),
    criterios,
    observaciones: '',
    evaluaciones: {},
    createdAt: now,
    updatedAt: now,
  };
}

export const AdminInstrumentosBetaView: React.FC<
  AdminInstrumentosBetaViewProps
> = ({
  plantel,
  maestras,
  estudiantes,
  gradeIndicatorsBank,
  instrumentos,
  supabaseReady = false,
  onSaveInstrumento,
  onDeleteInstrumento,
  onReportUnsavedChanges,
  onGuardUnsavedAction,
}) => {
  const [activeGrado, setActiveGrado] = useState<GradoEscolar>('1er Grado');
  const [layoutMode, setLayoutMode] = useState<'horizontal' | 'split'>(
    'horizontal'
  );
  const [previewZoom, setPreviewZoom] = useState<number>(1);
  const [studentSide, setStudentSide] = useState<'left' | 'right'>('right');
  const [seccionFilter, setSeccionFilter] = useState<string>('Todas');
  const [blankPrintMode, setBlankPrintMode] = useState<boolean>(false);

  // Herramienta de marcado rápido: 'cycle' alterna escalas; 'erase' limpia; o escalaId específico
  const [activeBrush, setActiveBrush] = useState<string>('cycle');

  const [selectedInstrumentoId, setSelectedInstrumentoId] = useState<
    string | null
  >(null);
  const [draft, setDraft] = useState<InstrumentoEvaluacion | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  // Inputs para agregar criterio o escala
  const [newCritAspecto, setNewCritAspecto] = useState(
    'Desarrollo de la Actividad'
  );
  const [newCritDesc, setNewCritDesc] = useState('');
  const [newEscalaCodigo, setNewEscalaCodigo] = useState('');
  const [newEscalaEtiqueta, setNewEscalaEtiqueta] = useState('');

  // Estado de guardado / errores SQL
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
    missingTable?: boolean;
  } | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  const gradeInstrumentos = useMemo(
    () =>
      instrumentos
        .filter((inst) => inst.grado === activeGrado)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [instrumentos, activeGrado]
  );

  const countByGrado = useMemo(() => {
    const map = new Map<GradoEscolar, number>();
    for (const g of GRADOS_ESCOLARES) map.set(g, 0);
    for (const inst of instrumentos) {
      map.set(inst.grado, (map.get(inst.grado) ?? 0) + 1);
    }
    return map;
  }, [instrumentos]);

  const gradeStudentsAll = useMemo(
    () =>
      estudiantes
        .filter((e) => e.grado === activeGrado)
        .sort(compareEstudiantesByGradoAndName),
    [estudiantes, activeGrado]
  );

  const availableSections = useMemo(() => {
    const set = new Set<string>();
    gradeStudentsAll.forEach((st) => {
      const sec = (st.seccion || 'A').trim().toUpperCase();
      if (sec) set.add(sec);
    });
    return Array.from(set).sort();
  }, [gradeStudentsAll]);

  const visibleStudents = useMemo(() => {
    if (seccionFilter === 'Todas') return gradeStudentsAll;
    return gradeStudentsAll.filter(
      (st) => (st.seccion || 'A').trim().toUpperCase() === seccionFilter
    );
  }, [gradeStudentsAll, seccionFilter]);

  const gradeTeacher = useMemo(
    () =>
      maestras.find((m) => getMaestraGrados(m).includes(activeGrado)) ?? null,
    [maestras, activeGrado]
  );

  useEffect(() => {
    setSeccionFilter('Todas');
    setSaveFeedback(null);
    if (gradeInstrumentos.length > 0) {
      const first = gradeInstrumentos[0];
      setSelectedInstrumentoId(first.id);
      setDraft(structuredClone(first));
      setIsDirty(false);
    } else {
      setSelectedInstrumentoId(null);
      setDraft(null);
      setIsDirty(false);
    }
  }, [activeGrado]);

  useEffect(() => {
    if (
      !draft &&
      gradeInstrumentos.length > 0 &&
      selectedInstrumentoId === null
    ) {
      const first = gradeInstrumentos[0];
      setSelectedInstrumentoId(first.id);
      setDraft(structuredClone(first));
      setIsDirty(false);
    }
  }, [gradeInstrumentos, draft, selectedInstrumentoId]);

  const discardLocalUnsavedRef = useRef<() => void>(() => {});
  discardLocalUnsavedRef.current = () => {
    setIsDirty(false);
    setNewCritDesc('');
  };

  const unsavedReport = useMemo<UnsavedModuleChanges | null>(() => {
    const items: string[] = [];
    if (isDirty && draft) {
      items.push(
        `Instrumento «${draft.titulo.trim() || 'Sin título'}» (${draft.grado}) con cambios sin guardar en BD`
      );
    }
    const cleanCrit = newCritDesc.trim();
    if (cleanCrit) {
      const preview =
        cleanCrit.length > 65 ? `${cleanCrit.slice(0, 65)}...` : cleanCrit;
      items.push(`Criterio escrito sin agregar («${preview}»)`);
    }
    if (items.length === 0) return null;
    return {
      moduleLabel: 'Instrumentos (Beta)',
      items,
      onDiscard: () => discardLocalUnsavedRef.current(),
    };
  }, [isDirty, draft, newCritDesc]);

  useEffect(() => {
    onReportUnsavedChanges?.(unsavedReport);
  }, [onReportUnsavedChanges, unsavedReport]);

  useEffect(() => {
    return () => {
      onReportUnsavedChanges?.(null);
    };
  }, [onReportUnsavedChanges]);

  const runWithLocalGuard = useCallback(
    (targetLabel: string, proceed: () => void) => {
      if (onGuardUnsavedAction) {
        onGuardUnsavedAction(targetLabel, proceed);
      } else {
        proceed();
      }
    },
    [onGuardUnsavedAction]
  );

  const selectInstrumento = (inst: InstrumentoEvaluacion) => {
    if (selectedInstrumentoId === inst.id) return;
    runWithLocalGuard(`Instrumento «${inst.titulo}»`, () => {
      setSelectedInstrumentoId(inst.id);
      setDraft(structuredClone(inst));
      setIsDirty(false);
      setSaveFeedback(null);
    });
  };

  const handleCreateNewInstrumento = (importFromBank = false) => {
    runWithLocalGuard('Nuevo instrumento', () => {
      const bank = importFromBank ? gradeIndicatorsBank[activeGrado] : undefined;
      const fresh = createEmptyInstrumento(
        activeGrado,
        plantel.anioEscolar,
        bank
      );
      setSelectedInstrumentoId(fresh.id);
      setDraft(fresh);
      setIsDirty(true);
      setSaveFeedback(null);
    });
  };

  const updateDraft = (
    updater: (prev: InstrumentoEvaluacion) => InstrumentoEvaluacion
  ) => {
    setDraft((prev) => {
      if (!prev) return prev;
      setIsDirty(true);
      return updater(prev);
    });
  };

  const handleSaveCurrent = async () => {
    if (!draft) return;
    setIsSaving(true);
    setSaveFeedback(null);
    const stamped: InstrumentoEvaluacion = {
      ...draft,
      titulo: draft.titulo.trim() || `Instrumento · ${draft.grado}`,
      updatedAt: new Date().toISOString(),
    };
    const res = await onSaveInstrumento(stamped);
    setIsSaving(false);

    if (res.ok) {
      setDraft(stamped);
      setSelectedInstrumentoId(stamped.id);
      setIsDirty(false);
      setSaveFeedback({
        type: 'ok',
        text: supabaseReady
          ? 'Instrumento y evaluaciones guardados localmente y en Supabase.'
          : 'Instrumento guardado localmente (configura Supabase para respaldo remoto).',
      });
    } else {
      setIsDirty(false);
      setSaveFeedback({
        type: 'error',
        missingTable: res.missingTable,
        text: res.missingTable
          ? 'Se guardó localmente, pero falta crear la tabla "instrumentos_evaluacion" en tu Supabase.'
          : `Se guardó localmente, pero Supabase devolvió un error: ${
              res.error ?? 'Error desconocido'
            }`,
      });
    }
  };

  const handleDeleteCurrent = async () => {
    if (!draft) return;
    const targetId = draft.id;
    const existsInSaved = instrumentos.some((i) => i.id === targetId);
    if (existsInSaved) {
      const res = await onDeleteInstrumento(targetId);
      if (!res.ok) {
        setSaveFeedback({
          type: 'error',
          missingTable: res.missingTable,
          text: `No se pudo eliminar de Supabase: ${res.error ?? 'Error'}`,
        });
        return;
      }
    }
    const remaining = gradeInstrumentos.filter((i) => i.id !== targetId);
    if (remaining.length > 0) {
      selectInstrumento(remaining[0]);
    } else {
      setSelectedInstrumentoId(null);
      setDraft(null);
      setIsDirty(false);
    }
  };

  const handleAddCriterio = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !newCritDesc.trim()) return;
    const nextCrit: CriterioInstrumento = {
      id: `crit_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      aspecto: newCritAspecto.trim() || 'Criterios Generales',
      descripcion: newCritDesc.trim(),
    };
    updateDraft((prev) => ({
      ...prev,
      criterios: [...prev.criterios, nextCrit],
    }));
    setNewCritDesc('');
  };

  const handleImportGradeIndicators = () => {
    if (!draft) return;
    const bank = gradeIndicatorsBank[activeGrado] ?? [];
    if (bank.length === 0) return;

    updateDraft((prev) => {
      const existingSet = new Set(
        prev.criterios.map((c) => c.descripcion.trim().toLowerCase())
      );
      const additions: CriterioInstrumento[] = [];
      bank.forEach((ind, idx) => {
        const key = ind.descripcion.trim().toLowerCase();
        if (!existingSet.has(key)) {
          existingSet.add(key);
          additions.push({
            id: `crit_${Date.now()}_${idx}`,
            aspecto: ind.area || 'Criterios Generales',
            descripcion: ind.descripcion,
          });
        }
      });
      return {
        ...prev,
        criterios: [...prev.criterios, ...additions],
      };
    });
  };

  const handleMoveCriterio = (index: number, direction: -1 | 1) => {
    updateDraft((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.criterios.length) return prev;
      const copy = [...prev.criterios];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return { ...prev, criterios: copy };
    });
  };

  const handleAddEscala = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !newEscalaEtiqueta.trim()) return;
    const label = newEscalaEtiqueta.trim();
    const code =
      newEscalaCodigo.trim() ||
      label
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 3);
    updateDraft((prev) => ({
      ...prev,
      escalas: [
        ...prev.escalas,
        {
          id: `esc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          codigo: code,
          etiqueta: label,
        },
      ],
    }));
    setNewEscalaCodigo('');
    setNewEscalaEtiqueta('');
  };

  const handleMoveEscala = (index: number, direction: -1 | 1) => {
    updateDraft((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.escalas.length) return prev;
      const copy = [...prev.escalas];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return { ...prev, escalas: copy };
    });
  };

  const handleCellClick = (studentId: string, criterioId: string) => {
    if (!draft || blankPrintMode || draft.escalas.length === 0) return;
    updateDraft((prev) => {
      const evals = { ...(prev.evaluaciones ?? {}) };
      const stMarks = { ...(evals[studentId] ?? {}) };
      const currentEscalaId = stMarks[criterioId] ?? '';

      if (activeBrush === 'erase') {
        delete stMarks[criterioId];
      } else if (activeBrush === 'cycle') {
        if (!currentEscalaId) {
          stMarks[criterioId] = prev.escalas[0].id;
        } else {
          const idx = prev.escalas.findIndex((e) => e.id === currentEscalaId);
          if (idx === -1 || idx === prev.escalas.length - 1) {
            delete stMarks[criterioId];
          } else {
            stMarks[criterioId] = prev.escalas[idx + 1].id;
          }
        }
      } else {
        if (currentEscalaId === activeBrush) {
          delete stMarks[criterioId];
        } else {
          stMarks[criterioId] = activeBrush;
        }
      }

      evals[studentId] = stMarks;
      return { ...prev, evaluaciones: evals };
    });
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_INSTRUMENTOS_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      setCopiedSql(false);
    }
  };

  const bankCountForGrado = (gradeIndicatorsBank[activeGrado] ?? []).length;

  const renderHorizontalMatrixSheet = () => {
    if (!draft) return null;

    const escalaById = new Map(draft.escalas.map((e) => [e.id, e]));
    const aspectoGroups = groupCriteriosByAspecto(draft.criterios);

    const matrixRows: Array<{
      key: string;
      num: number;
      student: Estudiante | null;
    }> =
      blankPrintMode || visibleStudents.length === 0
        ? Array.from(
            { length: Math.max(12, visibleStudents.length || 12) },
            (_, idx) => ({
              key: `blank_${idx + 1}`,
              num: idx + 1,
              student: null,
            })
          )
        : visibleStudents.map((st, idx) => ({
            key: st.id,
            num: idx + 1,
            student: st,
          }));

    // Ancho dinámico del documento para adaptarse si hay muchos criterios
    const critColWidthPx = draft.criterios.length > 12 ? 44 : 52;
    const minSheetWidthPx = Math.max(
      1040,
      340 + draft.criterios.length * critColWidthPx
    );

    const renderStudentHeaderBlock = () => (
      <th
        rowSpan={2}
        className="border border-slate-700 bg-slate-50 px-3 py-2 align-middle text-slate-900 min-w-[250px] w-[270px]"
      >
        <div className="flex flex-col justify-between h-44 py-1">
          <div
            className={`text-[10px] font-extrabold uppercase tracking-wide text-blue-900 ${
              studentSide === 'left' ? 'text-right' : 'text-left'
            }`}
          >
            {studentSide === 'left'
              ? 'CRITERIOS A EVALUAR →'
              : '← CRITERIOS A EVALUAR'}
          </div>

          <div className="border-t border-slate-300 pt-2">
            <div className="text-xs font-extrabold uppercase text-slate-900">
              N° · Estudiantes ({activeGrado}
              {seccionFilter !== 'Todas' ? ` · Sec. ${seccionFilter}` : ''})
            </div>
            <div className="text-[10px] font-normal text-slate-500 mt-0.5 tabular-nums">
              {blankPrintMode
                ? 'Modo plantilla en blanco para imprimir'
                : `${visibleStudents.length} estudiante${
                    visibleStudents.length === 1 ? '' : 's'
                  } del grado`}
            </div>
          </div>
        </div>
      </th>
    );

    const renderTotalHeaderBlock = () => (
      <th
        rowSpan={2}
        className="border border-slate-700 bg-slate-100 px-1 py-2 align-middle text-center w-16"
      >
        <div className="h-44 flex items-center justify-center">
          <span
            className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900 whitespace-nowrap"
            style={{
              writingMode: 'vertical-rl',
              transform: 'rotate(180deg)',
            }}
          >
            TOTAL
          </span>
        </div>
      </th>
    );

    const renderCriteriaHeaderRow1 = () =>
      draft.criterios.length === 0 ? (
        <th
          rowSpan={2}
          className="border border-slate-700 bg-slate-50 px-4 py-6 text-center text-xs italic text-slate-500"
        >
          Agrega criterios arriba para ver las columnas verticales
        </th>
      ) : (
        aspectoGroups.map((grp, gIdx) => (
          <th
            key={`${grp.label}_${gIdx}`}
            colSpan={grp.criterios.length}
            className="border border-slate-700 bg-blue-900 text-white px-2 py-2 text-center text-[10px] font-extrabold uppercase tracking-wide"
          >
            {grp.label}
          </th>
        ))
      );

    const renderCriteriaHeaderRow2 = () =>
      draft.criterios.map((crit, cIdx) => (
        <th
          key={crit.id}
          style={{ width: `${critColWidthPx}px`, minWidth: `${critColWidthPx}px` }}
          className="border border-slate-700 bg-slate-50/90 px-1 py-2 align-bottom text-center"
        >
          <div className="h-36 flex items-center justify-center overflow-hidden">
            <span
              className="text-[10px] font-semibold text-slate-900 leading-tight text-left"
              style={{
                writingMode: 'vertical-rl',
                transform: 'rotate(180deg)',
                maxHeight: '138px',
              }}
              title={`${cIdx + 1}. ${crit.aspecto}: ${crit.descripcion}`}
            >
              {crit.descripcion}
            </span>
          </div>
        </th>
      ));

    return (
      <div className="space-y-3">
        {/* Barra superior de Vista Previa + Pincel de estimación */}
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Users className="w-4 h-4 text-blue-700 shrink-0" />
                <span>Vista Previa Horizontal · Todos los Estudiantes</span>
              </div>

              {availableSections.length > 1 && (
                <select
                  value={seccionFilter}
                  onChange={(e) => setSeccionFilter(e.target.value)}
                  className="px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-800"
                >
                  <option value="Todas">
                    Todas las secciones ({gradeStudentsAll.length})
                  </option>
                  {availableSections.map((sec) => (
                    <option key={sec} value={sec}>
                      Sección {sec}
                    </option>
                  ))}
                </select>
              )}

              <div
                className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg"
                title="Posición de la columna de estudiantes"
              >
                <button
                  type="button"
                  onClick={() => setStudentSide('right')}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                    studentSide === 'right'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Estudiantes a la derecha
                </button>
                <button
                  type="button"
                  onClick={() => setStudentSide('left')}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                    studentSide === 'left'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Estudiantes a la izquierda
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setBlankPrintMode((v) => !v)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                  blankPrintMode
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {blankPrintMode ? 'Mostrando formato en blanco' : 'Ver formato en blanco'}
              </button>

              <div
                className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg"
                aria-label="Zoom de hoja"
              >
                {[0.75, 0.9, 1].map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setPreviewZoom(z)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer tabular-nums ${
                      previewZoom === z
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {Math.round(z * 100)}%
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  downloadInstrumentoHorizontalPdf({
                    instrumento: draft,
                    plantel,
                    maestra: gradeTeacher,
                    students: visibleStudents,
                    seccionLabel: seccionFilter,
                    blankMode: blankPrintMode,
                    studentSide,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Descargar PDF Horizontal</span>
              </button>
            </div>
          </div>

          {/* Barra de Pincel de Estimación rápida */}
          {!blankPrintMode && visibleStudents.length > 0 && (
            <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-600 mr-1">
                Marcado rápido en la matriz:
              </span>
              <button
                type="button"
                onClick={() => setActiveBrush('cycle')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md border cursor-pointer ${
                  activeBrush === 'cycle'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <MousePointerClick className="w-3 h-3" />
                <span>Alternar al hacer clic</span>
              </button>

              {draft.escalas.map((esc) => {
                const active = activeBrush === esc.id;
                return (
                  <button
                    key={esc.id}
                    type="button"
                    onClick={() => setActiveBrush(esc.id)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border cursor-pointer transition-colors ${
                      active
                        ? 'ring-2 ring-blue-600 ' +
                          getEscalaCellClass(esc.codigo, esc.etiqueta)
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <strong>{esc.codigo || esc.etiqueta.slice(0, 2)}</strong> ·{' '}
                    {esc.etiqueta}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setActiveBrush('erase')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer ${
                  activeBrush === 'erase'
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Eraser className="w-3 h-3" />
                <span>Limpiar</span>
              </button>
            </div>
          )}
        </div>

        {/* Hoja Horizontal Escala Carta / Oficio con Matriz Estudiantes × Criterios */}
        <div className="bg-slate-200/75 border border-slate-300 rounded-xl p-3 sm:p-5 overflow-x-auto">
          <div
            className="mx-auto bg-white border border-slate-400 shadow-md text-slate-900 transition-transform origin-top-left"
            style={{
              width: `${minSheetWidthPx}px`,
              padding: '24px 28px',
              transform: previewZoom === 1 ? undefined : `scale(${previewZoom})`,
              marginBottom:
                previewZoom < 1 ? `${-(1 - previewZoom) * 520}px` : undefined,
            }}
          >
            {/* Cabecera estilo hoja escolar oficial */}
            <div className="mb-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span className="font-semibold uppercase">
                  {plantel.nombrePlantel} · {plantel.codigoPlantel}
                </span>
                <span>{draft.lapso || plantel.anioEscolar}</span>
              </div>

              <h2 className="text-center text-sm font-extrabold uppercase tracking-wide text-slate-950">
                {draft.titulo || 'INSTRUMENTO DE EVALUACIÓN'}
              </h2>

              <div className="text-[11px] text-slate-800 space-y-1 pt-1">
                <div className="border-b border-slate-300 pb-0.5">
                  <strong className="uppercase">Tema / Proyecto: </strong>
                  <span>{draft.proyectoAprendizaje || '—'}</span>
                </div>
                <div className="grid grid-cols-12 gap-3 border-b border-slate-300 pb-0.5">
                  <div className="col-span-4 truncate">
                    <strong className="uppercase">Área: </strong>
                    {draft.areaAprendizaje || 'General'}
                  </div>
                  <div className="col-span-2 truncate">
                    <strong className="uppercase">Fecha: </strong>
                    {draft.fechaAplicacion || '—'}
                  </div>
                  <div className="col-span-3 truncate">
                    <strong className="uppercase">Grado y Sección: </strong>
                    {draft.grado}
                    {seccionFilter !== 'Todas' ? ` (${seccionFilter})` : ''}
                  </div>
                  <div className="col-span-3 truncate">
                    <strong className="uppercase">Docente: </strong>
                    {gradeTeacher?.nombre || 'Por asignar'}
                  </div>
                </div>
              </div>
            </div>

            {/* Tabla matriz: Criterios arriba (rotados) y todos los estudiantes en filas */}
            <table className="w-full border-collapse border border-slate-700 text-xs">
              <thead>
                <tr>
                  {studentSide === 'left' ? (
                    <>
                      {renderStudentHeaderBlock()}
                      {renderCriteriaHeaderRow1()}
                      {renderTotalHeaderBlock()}
                    </>
                  ) : (
                    <>
                      {renderTotalHeaderBlock()}
                      {renderCriteriaHeaderRow1()}
                      {renderStudentHeaderBlock()}
                    </>
                  )}
                </tr>
                {draft.criterios.length > 0 && (
                  <tr>{renderCriteriaHeaderRow2()}</tr>
                )}
              </thead>

              <tbody>
                {matrixRows.map((row, rIdx) => {
                  const st = row.student;
                  const marks = st ? draft.evaluaciones?.[st.id] ?? {} : {};

                  const countsByCode = new Map<string, number>();
                  if (st && !blankPrintMode) {
                    for (const crit of draft.criterios) {
                      const escId = marks[crit.id];
                      const esc = escId ? escalaById.get(escId) : undefined;
                      if (esc) {
                        const code =
                          esc.codigo.trim() ||
                          esc.etiqueta.slice(0, 2).toUpperCase();
                        countsByCode.set(code, (countsByCode.get(code) ?? 0) + 1);
                      }
                    }
                  }

                  const totalSummary = Array.from(countsByCode.entries())
                    .map(([code, qty]) => `${qty}${code}`)
                    .join(' ');

                  const studentCells = (
                    <td
                      className={`border border-slate-700 px-2.5 py-1.5 text-slate-900 ${
                        rIdx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-600 w-6 text-right tabular-nums shrink-0">
                          {row.num}.
                        </span>
                        <span className="font-medium truncate">
                          {st ? `${st.apellidos}, ${st.nombres}` : ''}
                        </span>
                      </div>
                    </td>
                  );

                  const totalCell = (
                    <td
                      className={`border border-slate-700 px-1 py-1 text-center text-[10px] font-bold text-slate-800 tabular-nums ${
                        rIdx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'
                      }`}
                    >
                      {!blankPrintMode && totalSummary ? totalSummary : ''}
                    </td>
                  );

                  const criteriaCells =
                    draft.criterios.length === 0 ? (
                      <td className="border border-slate-700 px-2 py-1.5 text-center text-slate-400">
                        —
                      </td>
                    ) : (
                      draft.criterios.map((crit) => {
                        const escId =
                          st && !blankPrintMode ? marks[crit.id] : undefined;
                        const esc = escId ? escalaById.get(escId) : undefined;
                        const code = esc
                          ? esc.codigo.trim() ||
                            esc.etiqueta.slice(0, 2).toUpperCase()
                          : '';

                        return (
                          <td
                            key={crit.id}
                            className={`border border-slate-700 p-0 text-center align-middle ${
                              rIdx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'
                            }`}
                          >
                            {st && !blankPrintMode ? (
                              <button
                                type="button"
                                onClick={() => handleCellClick(st.id, crit.id)}
                                title={`${st.apellidos}, ${st.nombres} · ${crit.descripcion}${
                                  esc ? ` (${esc.etiqueta})` : ''
                                }`}
                                className={`w-full h-7 text-[11px] font-extrabold transition-colors cursor-pointer flex items-center justify-center ${
                                  esc
                                    ? getEscalaCellClass(esc.codigo, esc.etiqueta)
                                    : 'text-slate-300 hover:bg-blue-50/60 hover:text-blue-600'
                                }`}
                              >
                                {code || '·'}
                              </button>
                            ) : (
                              <div className="h-7" />
                            )}
                          </td>
                        );
                      })
                    );

                  return (
                    <tr key={row.key}>
                      {studentSide === 'left' ? (
                        <>
                          {studentCells}
                          {criteriaCells}
                          {totalCell}
                        </>
                      ) : (
                        <>
                          {totalCell}
                          {criteriaCells}
                          {studentCells}
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Leyenda y firmas al pie de la hoja */}
            <div className="mt-4 pt-2 flex flex-wrap items-end justify-between gap-6 text-[11px]">
              <div className="space-y-1 max-w-xl">
                <div className="text-slate-800">
                  <strong className="uppercase">Leyenda de estimación: </strong>
                  {draft.escalas.map((esc, i) => (
                    <span key={esc.id}>
                      {i > 0 ? ' · ' : ''}
                      <strong>{esc.codigo || esc.etiqueta}</strong> ={' '}
                      {esc.etiqueta}
                    </span>
                  ))}
                </div>
                {draft.observaciones?.trim() && (
                  <div className="text-slate-600">
                    <strong>Observaciones: </strong>
                    {draft.observaciones}
                  </div>
                )}
              </div>

              <div className="flex items-end gap-10 pt-4 text-center">
                <div>
                  <div className="border-t border-slate-500 px-4 pt-1 font-bold text-slate-900">
                    {gradeTeacher?.nombre || `Docente de ${draft.grado}`}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Docente · {draft.grado}
                  </div>
                </div>
                <div>
                  <div className="border-t border-slate-500 px-4 pt-1 font-bold text-slate-900">
                    {plantel.nombreDirectora || 'Dirección'}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {plantel.cargoDirectora || 'Directora'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto p-3 sm:p-5 lg:p-6 bg-slate-100">
      <datalist id="instrumentos-aspectos-list">
        {ASPECTOS_SUGERIDOS.map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>

      <div className="max-w-[1460px] mx-auto space-y-4">
        {/* Encabezado principal */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-blue-700 shrink-0" />
              <h1 className="text-base sm:text-lg font-bold text-slate-900">
                Instrumentos de Evaluación
              </h1>
              <span className="text-xs font-medium text-slate-500">
                · Modo Beta · {activeGrado}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Matriz horizontal grupal por grado: los criterios van arriba en
              columnas y todos los estudiantes en filas para evaluar con
              Iniciado, En proceso, Alcanzado o tu propia escala.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg"
              role="tablist"
              aria-label="Disposición de la página"
            >
              <button
                type="button"
                role="tab"
                aria-selected={layoutMode === 'horizontal'}
                onClick={() => setLayoutMode('horizontal')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                  layoutMode === 'horizontal'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Vista Horizontal</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={layoutMode === 'split'}
                onClick={() => setLayoutMode('split')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                  layoutMode === 'split'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>Vista Dividida</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleCreateNewInstrumento(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuevo instrumento</span>
            </button>

            {draft && (
              <button
                type="button"
                onClick={handleSaveCurrent}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 disabled:opacity-60 rounded-lg shadow-xs cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {isSaving
                    ? 'Guardando...'
                    : isDirty
                      ? 'Guardar cambios en BD *'
                      : 'Guardar en base de datos'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Selector de Grado + Selector de Instrumentos guardados */}
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg">
            {GRADOS_ESCOLARES.map((g) => {
              const count = countByGrado.get(g) ?? 0;
              const selected = activeGrado === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    if (g === activeGrado) return;
                    runWithLocalGuard(g, () => setActiveGrado(g));
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                    selected
                      ? 'bg-white text-blue-900 font-semibold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {g}
                  {count > 0 ? ` (${count})` : ''}
                </button>
              );
            })}
          </div>

          {gradeInstrumentos.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 mr-1">
                  Guardados en {activeGrado}:
                </span>
                {gradeInstrumentos.map((inst) => {
                  const active = selectedInstrumentoId === inst.id;
                  return (
                    <button
                      key={inst.id}
                      type="button"
                      onClick={() => selectInstrumento(inst)}
                      className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-50 border-blue-300 text-blue-900 font-semibold'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {inst.titulo}
                    </button>
                  );
                })}
              </div>

              {draft && (
                <button
                  type="button"
                  onClick={handleDeleteCurrent}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded-md cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar instrumento</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Alerta de guardado / SQL */}
        {saveFeedback && (
          <div
            className={`border rounded-xl p-3.5 text-xs flex flex-col gap-2.5 ${
              saveFeedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-medium">
                {saveFeedback.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                )}
                <span>{saveFeedback.text}</span>
              </div>

              {saveFeedback.missingTable && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopySql}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-md cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>
                      {copiedSql
                        ? 'SQL copiado al portapapeles'
                        : 'Copiar SQL de tabla para Supabase'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCurrent}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reintentar guardar</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Estado vacío */}
        {!draft ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto">
              <ClipboardList className="w-6 h-6" />
            </div>
            <div className="max-w-md mx-auto space-y-1">
              <h2 className="text-sm font-bold text-slate-900">
                Sin instrumentos registrados para {activeGrado}
              </h2>
              <p className="text-xs text-slate-500">
                Crea una matriz horizontal con los criterios de evaluación en la
                parte superior y los {gradeStudentsAll.length} estudiantes de{' '}
                {activeGrado} listados para marcar Iniciado, En proceso o tu
                escala.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => handleCreateNewInstrumento(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Crear instrumento nuevo</span>
              </button>
              {bankCountForGrado > 0 && (
                <button
                  type="button"
                  onClick={() => handleCreateNewInstrumento(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer tabular-nums"
                >
                  <ClipboardList className="w-4 h-4" />
                  <span>
                    Crear usando {bankCountForGrado} indicadores de {activeGrado}
                  </span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div
            className={
              layoutMode === 'split'
                ? 'grid grid-cols-1 xl:grid-cols-12 gap-4 items-start'
                : 'space-y-4'
            }
          >
            {/* Constructor */}
            <div
              className={
                layoutMode === 'split'
                  ? 'xl:col-span-4 space-y-4'
                  : 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start'
              }
            >
              {/* Bloque 1: Datos y Escala de Estimación */}
              <div
                className={`bg-white border border-slate-200 rounded-xl p-4 space-y-4 ${
                  layoutMode === 'horizontal' ? 'lg:col-span-6' : ''
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    1. Datos y Escala de Estimación
                  </h2>
                  <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                    {draft.escalas.length} opciones
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <label className="sm:col-span-8 space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Título del instrumento
                    </span>
                    <input
                      type="text"
                      value={draft.titulo}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, titulo: e.target.value }))
                      }
                      placeholder="Ej. Instrumento de Evaluación para Exposiciones"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                    />
                  </label>

                  <label className="sm:col-span-4 space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Tipo
                    </span>
                    <select
                      value={draft.tipo}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          tipo: e.target.value as TipoInstrumentoEvaluacion,
                        }))
                      }
                      className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
                    >
                      {TIPOS_INSTRUMENTO.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="sm:col-span-5 space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Área
                    </span>
                    <input
                      type="text"
                      list="instrumentos-aspectos-list"
                      value={draft.areaAprendizaje}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          areaAprendizaje: e.target.value,
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                    />
                  </label>

                  <label className="sm:col-span-4 space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Lapso / Año
                    </span>
                    <input
                      type="text"
                      value={draft.lapso}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, lapso: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                    />
                  </label>

                  <label className="sm:col-span-3 space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Fecha
                    </span>
                    <input
                      type="text"
                      value={draft.fechaAplicacion}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          fechaAplicacion: e.target.value,
                        }))
                      }
                      placeholder="DD/MM/AAAA"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                    />
                  </label>

                  <label className="sm:col-span-12 space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Tema / Proyecto de aprendizaje
                    </span>
                    <input
                      type="text"
                      value={draft.proyectoAprendizaje}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          proyectoAprendizaje: e.target.value,
                        }))
                      }
                      placeholder="Ej. Exposición sobre el cuidado del ambiente"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                    />
                  </label>
                </div>

                {/* Escalas */}
                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-700">
                      Valores de Estimación (En proceso, Iniciado, etc.)
                    </span>
                    <select
                      value=""
                      onChange={(e) => {
                        const preset = PRESETS_ESCALA.find(
                          (p) => p.id === e.target.value
                        );
                        if (!preset) return;
                        updateDraft((p) => ({
                          ...p,
                          escalas: preset.escalas.map((s) => ({ ...s })),
                        }));
                      }}
                      className="px-2 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded-md text-slate-700"
                    >
                      <option value="">Aplicar escala predefinida...</option>
                      {PRESETS_ESCALA.map((preset) => (
                        <option key={preset.id} value={preset.id}>
                          {preset.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    {draft.escalas.map((esc, idx) => (
                      <div
                        key={esc.id}
                        className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-md p-1.5"
                      >
                        <input
                          type="text"
                          value={esc.codigo}
                          maxLength={5}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              escalas: p.escalas.map((item) =>
                                item.id === esc.id
                                  ? { ...item, codigo: e.target.value }
                                  : item
                              ),
                            }))
                          }
                          placeholder="Sigla"
                          className="w-16 px-2 py-1 text-xs font-bold text-center bg-white border border-slate-200 rounded"
                        />
                        <input
                          type="text"
                          value={esc.etiqueta}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              escalas: p.escalas.map((item) =>
                                item.id === esc.id
                                  ? { ...item, etiqueta: e.target.value }
                                  : item
                              ),
                            }))
                          }
                          placeholder="Nombre de la estimación"
                          className="flex-1 px-2 py-1 text-xs bg-white border border-slate-200 rounded"
                        />
                        <button
                          type="button"
                          onClick={() => handleMoveEscala(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveEscala(idx, 1)}
                          disabled={idx === draft.escalas.length - 1}
                          className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (draft.escalas.length <= 2) return;
                            updateDraft((p) => ({
                              ...p,
                              escalas: p.escalas.filter((x) => x.id !== esc.id),
                            }));
                          }}
                          disabled={draft.escalas.length <= 2}
                          className="p-1 text-red-600 hover:bg-red-50 rounded disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={handleAddEscala}
                    className="flex items-center gap-1.5 pt-1"
                  >
                    <input
                      type="text"
                      value={newEscalaCodigo}
                      maxLength={5}
                      onChange={(e) => setNewEscalaCodigo(e.target.value)}
                      placeholder="Sigla (EP)"
                      className="w-20 px-2 py-1.5 text-xs border border-slate-200 rounded-md"
                    />
                    <input
                      type="text"
                      value={newEscalaEtiqueta}
                      onChange={(e) => setNewEscalaEtiqueta(e.target.value)}
                      placeholder="Nueva estimación (ej. En proceso...)"
                      className="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-md"
                    />
                    <button
                      type="submit"
                      disabled={!newEscalaEtiqueta.trim()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Añadir</span>
                    </button>
                  </form>
                </div>
              </div>

              {/* Bloque 2: Criterios superiores */}
              <div
                className={`bg-white border border-slate-200 rounded-xl p-4 space-y-3 ${
                  layoutMode === 'horizontal' ? 'lg:col-span-6' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                      2. Criterios a Evaluar (Columnas Superiores)
                    </h2>
                    <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                      ({draft.criterios.length})
                    </span>
                  </div>

                  {bankCountForGrado > 0 && (
                    <button
                      type="button"
                      onClick={handleImportGradeIndicators}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer tabular-nums"
                    >
                      <Plus className="w-3 h-3" />
                      <span>
                        Importar de {activeGrado} ({bankCountForGrado})
                      </span>
                    </button>
                  )}
                </div>

                <form
                  onSubmit={handleAddCriterio}
                  className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-2"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="text"
                      list="instrumentos-aspectos-list"
                      value={newCritAspecto}
                      onChange={(e) => setNewCritAspecto(e.target.value)}
                      placeholder="Bloque / Aspecto"
                      className="sm:col-span-5 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                    />
                    <input
                      type="text"
                      value={newCritDesc}
                      onChange={(e) => setNewCritDesc(e.target.value)}
                      placeholder="Criterio (ej. Dominio del tema)"
                      className="sm:col-span-7 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={!newCritDesc.trim()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 rounded-md cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agregar criterio</span>
                    </button>
                  </div>
                </form>

                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                  {draft.criterios.map((crit, idx) => (
                    <div
                      key={crit.id}
                      className="flex items-start gap-1.5 p-2 bg-white border border-slate-200 rounded-lg"
                    >
                      <span className="text-[11px] font-bold text-slate-400 pt-1.5 w-5 text-center tabular-nums shrink-0">
                        {idx + 1}
                      </span>
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                        <input
                          type="text"
                          value={crit.aspecto}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              criterios: p.criterios.map((c) =>
                                c.id === crit.id
                                  ? { ...c, aspecto: e.target.value }
                                  : c
                              ),
                            }))
                          }
                          placeholder="Bloque"
                          className="sm:col-span-5 px-2 py-1 text-xs font-semibold border border-slate-200 rounded"
                        />
                        <input
                          type="text"
                          value={crit.descripcion}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              criterios: p.criterios.map((c) =>
                                c.id === crit.id
                                  ? { ...c, descripcion: e.target.value }
                                  : c
                              ),
                            }))
                          }
                          placeholder="Criterio"
                          className="sm:col-span-7 px-2 py-1 text-xs border border-slate-200 rounded"
                        />
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0 pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleMoveCriterio(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveCriterio(idx, 1)}
                          disabled={idx === draft.criterios.length - 1}
                          className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              criterios: p.criterios.filter(
                                (c) => c.id !== crit.id
                              ),
                            }))
                          }
                          className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <label className="block space-y-1 pt-1">
                  <span className="text-[11px] font-semibold text-slate-700">
                    Observaciones del instrumento (opcional)
                  </span>
                  <AutoGrowTextarea
                    disallowLineBreaks
                    value={draft.observaciones ?? ''}
                    onValueChange={(val) =>
                      updateDraft((p) => ({
                        ...p,
                        observaciones: val,
                      }))
                    }
                    placeholder="Notas o indicaciones..."
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                  />
                </label>
              </div>
            </div>

            {/* Vista Previa Horizontal con todos los estudiantes y criterios arriba */}
            <div className={layoutMode === 'split' ? 'xl:col-span-8' : ''}>
              {renderHorizontalMatrixSheet()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
